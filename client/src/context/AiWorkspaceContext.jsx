import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../services/api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const AiWorkspaceContext = createContext(null);

export function AiWorkspaceProvider({ children }) {
  const { isAuthenticated, settings, saveSettings } = useAuth();
  const toast = useToast();

  const [providers, setProviders] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState(
    settings?.selectedProvider || 'openrouter'
  );
  const [selectedModel, setSelectedModel] = useState(settings?.selectedModel || '');
  const selectedModelRef = useRef(selectedModel);
  selectedModelRef.current = selectedModel;

  const [modelsByProvider, setModelsByProvider] = useState({});
  const [modelFetchMeta, setModelFetchMeta] = useState({});
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState('');

  const [suggestionsByProvider, setSuggestionsByProvider] = useState({});
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [conversationsLoading, setConversationsLoading] = useState(false);

  // Sync provider/model from persisted user settings on login
  useEffect(() => {
    if (settings?.selectedProvider) {
      setSelectedProvider(settings.selectedProvider);
    }
    if (settings?.selectedModel !== undefined) {
      setSelectedModel(settings.selectedModel);
    }
  }, [settings?.selectedProvider, settings?.selectedModel]);

  const loadProviders = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await api.get('/ai/providers');
      setProviders(res.data.data.providers || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to load AI providers'));
    }
  }, [isAuthenticated, toast]);

  const fetchModels = useCallback(
    async (providerId, { refresh = false, silent = false } = {}) => {
      if (!isAuthenticated || !providerId) return [];
      setModelsLoading(true);
      setModelsError('');
      try {
        const res = await api.get(`/ai/models/${providerId}`, {
          params: refresh ? { refresh: 'true' } : undefined,
        });
        const { models, cached, fetchedAt } = res.data.data;

        setModelsByProvider((prev) => ({ ...prev, [providerId]: models }));
        setModelFetchMeta((prev) => ({
          ...prev,
          [providerId]: { cached, fetchedAt, count: models.length },
        }));

        // Clear invalid model selection if current model does not belong to this provider's models
        const currentModel = selectedModelRef.current;
        if (providerId === selectedProvider) {
          const isValid = currentModel && models.some((m) => m.id === currentModel);
          if (!isValid) {
            const preferredDefault =
              models.find((m) => m.id === 'openrouter/free') ||
              models.find((m) => m.id.endsWith(':free')) ||
              models.find((m) => m.id === 'gpt-4o-mini') ||
              models.find((m) => m.id === 'gpt-4o') ||
              models[0];
            const fallbackId = preferredDefault?.id || '';
            setSelectedModel(fallbackId);
            if (fallbackId !== currentModel) {
              saveSettings({ selectedProvider: providerId, selectedModel: fallbackId }).catch(() => {});
            }
          }
        }

        if (refresh && !silent) {
          toast.success(`Refreshed ${models.length} models from ${providerId.toUpperCase()}`);
        }
        return models;
      } catch (err) {
        const msg = getErrorMessage(err, `Failed to load models from ${providerId}`);
        setModelsError(msg);
        if (!silent) {
          toast.error(msg);
        }
        return [];
      } finally {
        setModelsLoading(false);
      }
    },
    [isAuthenticated, selectedProvider, saveSettings, toast]
  );

  const fetchSuggestions = useCallback(
    async (providerId, { category = 'all', refresh = false } = {}) => {
      if (!isAuthenticated || !providerId) return [];
      setSuggestionsLoading(true);
      try {
        const res = await api.get(`/ai/suggested/${providerId}`, {
          params: { category, ...(refresh ? { refresh: 'true' } : {}) },
        });
        const list = Array.isArray(res.data.data.suggestions)
          ? res.data.data.suggestions
          : [res.data.data.suggestions].filter(Boolean);
        setSuggestionsByProvider((prev) => ({ ...prev, [providerId]: list }));
        return list;
      } catch {
        // Error already surfaced by fetchModels if key missing
        return [];
      } finally {
        setSuggestionsLoading(false);
      }
    },
    [isAuthenticated]
  );

  const loadConversations = useCallback(async () => {
    if (!isAuthenticated) return [];
    setConversationsLoading(true);
    try {
      const res = await api.get('/conversations');
      const list = res.data.data.conversations || [];
      setConversations(list);
      return list;
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to load conversation history'));
      return [];
    } finally {
      setConversationsLoading(false);
    }
  }, [isAuthenticated, toast]);

  useEffect(() => {
    if (isAuthenticated) {
      loadProviders();
      loadConversations();
    } else {
      setProviders([]);
      setConversations([]);
      setModelsByProvider({});
      setSuggestionsByProvider({});
    }
  }, [isAuthenticated, loadProviders, loadConversations]);

  // Auto-load models when selectedProvider changes
  useEffect(() => {
    if (!isAuthenticated || !selectedProvider) return;
    if (!modelsByProvider[selectedProvider]) {
      fetchModels(selectedProvider, { silent: true }).then((loaded) => {
        if (loaded.length > 0) {
          fetchSuggestions(selectedProvider);
        }
      });
    } else if (!suggestionsByProvider[selectedProvider]) {
      fetchSuggestions(selectedProvider);
    }
  }, [
    isAuthenticated,
    selectedProvider,
    modelsByProvider,
    suggestionsByProvider,
    fetchModels,
    fetchSuggestions,
  ]);

  const selectProvider = useCallback(
    async (nextProvider) => {
      if (nextProvider === selectedProvider) return;
      setSelectedProvider(nextProvider);
      setModelsError('');

      const cachedList = modelsByProvider[nextProvider];
      let validModel = '';
      if (cachedList && cachedList.length > 0) {
        validModel = cachedList[0].id;
      }
      setSelectedModel(validModel);

      try {
        await saveSettings({ selectedProvider: nextProvider, selectedModel: validModel });
      } catch {
        // Non-blocking
      }
    },
    [selectedProvider, modelsByProvider, saveSettings]
  );

  const selectModel = useCallback(
    async (modelId, providerOverride) => {
      const targetProvider = providerOverride || selectedProvider;
      if (providerOverride && providerOverride !== selectedProvider) {
        setSelectedProvider(providerOverride);
      }
      setSelectedModel(modelId);
      try {
        await saveSettings({ selectedProvider: targetProvider, selectedModel: modelId });
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to save selected model'));
      }
    },
    [selectedProvider, saveSettings, toast]
  );

  const createConversation = useCallback(
    async ({ title = 'New Conversation', provider, model, messages = [] } = {}) => {
      const activeProvider = provider || selectedProvider;
      const activeModel = model || selectedModel;
      if (!activeModel) {
        throw new Error('Please select or refresh an AI model before starting a conversation.');
      }
      const res = await api.post('/conversations', {
        title,
        provider: activeProvider,
        model: activeModel,
        messages,
      });
      const created = res.data.data.conversation;
      setConversations((prev) => [created, ...prev]);
      return created;
    },
    [selectedProvider, selectedModel]
  );

  const updateConversation = useCallback(async (id, payload) => {
    const res = await api.put(`/conversations/${id}`, payload);
    const updated = res.data.data.conversation;
    setConversations((prev) =>
      prev.map((c) => (c._id === id ? updated : c)).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    );
    return updated;
  }, []);

  const deleteConversation = useCallback(
    async (id) => {
      await api.delete(`/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      toast.success('Conversation deleted');
    },
    [toast]
  );

  const currentModels = modelsByProvider[selectedProvider] || [];
  const currentModelObj = currentModels.find((m) => m.id === selectedModel) || null;
  const currentSuggestions = suggestionsByProvider[selectedProvider] || [];

  return (
    <AiWorkspaceContext.Provider
      value={{
        providers,
        selectedProvider,
        selectedModel,
        currentModels,
        currentModelObj,
        currentSuggestions,
        modelsByProvider,
        modelFetchMeta,
        modelsLoading,
        modelsError,
        suggestionsLoading,
        conversations,
        conversationsLoading,
        loadProviders,
        fetchModels,
        fetchSuggestions,
        selectProvider,
        selectModel,
        loadConversations,
        createConversation,
        updateConversation,
        deleteConversation,
        setConversations,
      }}
    >
      {children}
    </AiWorkspaceContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAiWorkspace() {
  const ctx = useContext(AiWorkspaceContext);
  if (!ctx) {
    throw new Error('useAiWorkspace must be used within AiWorkspaceProvider');
  }
  return ctx;
}
