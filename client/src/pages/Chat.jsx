import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Bot,
  MessageSquarePlus,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Terminal,
  FileCode2,
  BookOpen,
} from 'lucide-react';
import { useAiWorkspace } from '../context/AiWorkspaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, getErrorMessage, streamChatRequest } from '../services/api.js';
import { ProviderSelector } from '../components/ProviderSelector.jsx';
import { ModelSelector } from '../components/ModelSelector.jsx';
import { SuggestedModel } from '../components/SuggestedModel.jsx';
import { ChatMessage } from '../components/ChatMessage.jsx';
import { ChatInput } from '../components/ChatInput.jsx';
import { LoadingIndicator } from '../components/LoadingIndicator.jsx';
import { ErrorMessage } from '../components/ErrorMessage.jsx';

const STARTER_PROMPTS = [
  {
    label: 'Explain React hooks',
    text: 'Explain React hooks (useState, useEffect, useCallback) with a concise example.',
    icon: FileCode2,
  },
  {
    label: 'Compare async patterns',
    text: 'Compare async/await error handling patterns in Express.js REST APIs.',
    icon: Terminal,
  },
  {
    label: 'Summarize a concept',
    text: 'Give a clear technical overview of how JWT authentication works in MERN apps.',
    icon: BookOpen,
  },
];

export function Chat() {
  const { id: routeConversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const {
    providers,
    selectedProvider,
    selectedModel,
    currentModels,
    currentSuggestions,
    modelsLoading,
    modelsError,
    suggestionsLoading,
    selectProvider,
    selectModel,
    fetchModels,
    fetchSuggestions,
    createConversation,
    updateConversation,
    loadConversations,
  } = useAiWorkspace();

  const [messages, setMessages] = useState([]);
  const [streamingContent, setStreamingContent] = useState('');
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingConv, setLoadingConv] = useState(false);
  const [chatError, setChatError] = useState('');
  const [showSuggested, setShowSuggested] = useState(false);
  const [activeTitle, setActiveTitle] = useState('New Conversation');

  const abortControllerRef = useRef(null);
  const skipNextFetchRef = useRef(null);
  const messagesEndRef = useRef(null);
  const initialPromptHandledRef = useRef(false);
  const selectModelRef = useRef(selectModel);
  selectModelRef.current = selectModel;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingContent, isGenerating, scrollToBottom]);

  // Load existing conversation when route :id changes
  useEffect(() => {
    if (!routeConversationId) {
      setMessages([]);
      setStreamingContent('');
      setChatError('');
      setActiveTitle('New Conversation');
      return;
    }

    if (skipNextFetchRef.current === routeConversationId) {
      skipNextFetchRef.current = null;
      return;
    }

    let cancelled = false;
    setLoadingConv(true);
    setChatError('');

    api
      .get(`/conversations/${routeConversationId}`)
      .then((res) => {
        if (cancelled) return;
        const conv = res.data.data.conversation;
        setMessages(conv.messages || []);
        setActiveTitle(conv.title || 'New Conversation');
        if (conv.provider && conv.model) {
          selectModelRef.current(conv.model, conv.provider);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.response?.status === 404) {
          toast.info('Previous conversation not found — started a fresh chat.');
          navigate('/chat', { replace: true });
          return;
        }
        setChatError(getErrorMessage(err, 'Unable to load conversation.'));
      })
      .finally(() => {
        if (!cancelled) setLoadingConv(false);
      });

    return () => {
      cancelled = true;
    };
  }, [routeConversationId, navigate, toast]);

  const handleSend = useCallback(
    async (overrideText) => {
      const promptText = (overrideText ?? input).trim();
      if (!promptText || isGenerating) return;

      if (!selectedModel) {
        const msg = `No model selected for ${selectedProvider.toUpperCase()}. Refresh or select a model first.`;
        setChatError(msg);
        toast.error(msg);
        return;
      }

      setChatError('');
      if (overrideText === undefined) {
        setInput('');
      }

      const userMessage = {
        role: 'user',
        content: promptText,
        createdAt: new Date().toISOString(),
      };

      const historyPayload = [...messages, userMessage].map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setMessages((prev) => [...prev, userMessage]);
      setStreamingContent('');
      setIsGenerating(true);

      let targetConvId = routeConversationId;

      try {
        if (!targetConvId) {
          const created = await createConversation({
            title: promptText.slice(0, 60),
            provider: selectedProvider,
            model: selectedModel,
          });
          targetConvId = created._id;
          setActiveTitle(created.title);
          skipNextFetchRef.current = targetConvId;
          navigate(`/chat/${targetConvId}`, { replace: true });
        }

        const controller = new AbortController();
        abortControllerRef.current = controller;

        let accumulated = '';
        await streamChatRequest({
          provider: selectedProvider,
          model: selectedModel,
          messages: historyPayload,
          conversationId: targetConvId,
          signal: controller.signal,
          onChunk: (chunk) => {
            accumulated += chunk;
            setStreamingContent(accumulated);
          },
          onDone: (doneData) => {
            const finalText = doneData?.content || accumulated;
            if (finalText) {
              setMessages((prev) => [
                ...prev,
                {
                  role: 'assistant',
                  content: finalText,
                  createdAt: new Date().toISOString(),
                },
              ]);
            }
            setStreamingContent('');
          },
        });

        loadConversations();
      } catch (err) {
        if (err.name === 'AbortError') {
          if (streamingContent) {
            setMessages((prev) => [
              ...prev,
              {
                role: 'assistant',
                content: streamingContent,
                createdAt: new Date().toISOString(),
              },
            ]);
          }
          setStreamingContent('');
          toast.info('Generation stopped');
        } else {
          const errMsg = getErrorMessage(err, 'Failed to get AI response.');
          setChatError(errMsg);
          toast.error(errMsg);
          setStreamingContent('');
        }
      } finally {
        setIsGenerating(false);
        abortControllerRef.current = null;
      }
    },
    [
      input,
      isGenerating,
      selectedModel,
      selectedProvider,
      messages,
      routeConversationId,
      createConversation,
      navigate,
      loadConversations,
      streamingContent,
      toast,
    ]
  );

  // Handle initialPrompt passed from Dashboard Quick Prompts
  useEffect(() => {
    const initialPrompt = location.state?.initialPrompt;
    if (initialPrompt && !initialPromptHandledRef.current && !routeConversationId) {
      initialPromptHandledRef.current = true;
      setInput(initialPrompt);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location, routeConversationId, navigate]);

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const handleClearChat = async () => {
    if (isGenerating) return;
    if (routeConversationId) {
      try {
        await updateConversation(routeConversationId, { messages: [] });
        setMessages([]);
        toast.success('Conversation cleared');
      } catch (err) {
        toast.error(getErrorMessage(err, 'Unable to clear conversation'));
      }
    } else {
      setMessages([]);
    }
  };

  const handleNewChat = () => {
    if (isGenerating) {
      abortControllerRef.current?.abort();
    }
    setMessages([]);
    setStreamingContent('');
    setChatError('');
    setActiveTitle('New Conversation');
    navigate('/chat');
  };

  const handleRefreshModels = async () => {
    const loaded = await fetchModels(selectedProvider, { refresh: true });
    if (loaded.length > 0) {
      fetchSuggestions(selectedProvider);
    }
  };

  return (
    <div className="max-w-5xl mx-auto h-[calc(100vh-7rem)] flex flex-col gap-3">
      {/* Top Chat Control Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3 sm:p-4 space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-xs sm:max-w-md">
              {activeTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSuggested((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Suggest Model
              {showSuggested ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              New Chat
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <ProviderSelector
            providers={providers}
            selectedProvider={selectedProvider}
            onSelect={selectProvider}
            compact
            disabled={isGenerating}
          />
          <div className="flex-1 min-w-0">
            <ModelSelector
              models={currentModels}
              selectedModel={selectedModel}
              onSelectModel={(id) => selectModel(id)}
              onRefresh={handleRefreshModels}
              loading={modelsLoading}
              providerLabel={selectedProvider.toUpperCase()}
            />
          </div>
        </div>

        {showSuggested && (
          <SuggestedModel
            suggestions={currentSuggestions}
            selectedModel={selectedModel}
            onSelectModel={(id) => {
              selectModel(id);
              setShowSuggested(false);
              toast.success(`Selected ${id}`);
            }}
            loading={suggestionsLoading}
            compact={false}
          />
        )}

        {(modelsError || chatError) && (
          <ErrorMessage
            message={chatError || modelsError}
            onRetry={modelsError ? handleRefreshModels : undefined}
            retryLabel="Refresh Models"
          />
        )}
      </div>

      {/* Messages Viewport */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 sm:p-6 space-y-4">
        {loadingConv ? (
          <div className="h-full flex items-center justify-center">
            <LoadingIndicator label="Loading conversation..." variant="spinner" />
          </div>
        ) : messages.length === 0 && !isGenerating ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto py-8">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
              <Bot className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Ready to chat with {selectedProvider.toUpperCase()}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Active model:{' '}
              <span className="font-mono text-indigo-600 dark:text-indigo-400">
                {selectedModel || 'None selected'}
              </span>
            </p>

            <div className="mt-6 grid grid-cols-1 gap-2.5 w-full">
              {STARTER_PROMPTS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleSend(item.text)}
                    disabled={!selectedModel}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500/60 px-4 py-3 text-left transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Icon className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.text}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => (
              <ChatMessage
                key={msg._id || `${msg.role}-${idx}`}
                message={msg}
                modelLabel={msg.role === 'assistant' ? `${selectedProvider} · ${selectedModel}` : undefined}
              />
            ))}

            {isGenerating && streamingContent && (
              <ChatMessage
                message={{ role: 'assistant', content: streamingContent }}
                modelLabel={`${selectedProvider} · ${selectedModel} (streaming)`}
              />
            )}

            {isGenerating && !streamingContent && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <LoadingIndicator label={`Waiting for ${selectedModel}...`} />
              </div>
            )}

            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Chat Input */}
      <div className="shrink-0">
        <ChatInput
          value={input}
          onChange={setInput}
          onSend={() => handleSend()}
          onStop={handleStop}
          onClear={handleClearChat}
          isGenerating={isGenerating}
          disabled={!selectedModel}
          canClear={messages.length > 0}
          placeholder={
            selectedModel
              ? `Message ${selectedModel}...`
              : 'Select or refresh a model above before sending a message...'
          }
        />
      </div>
    </div>
  );
}
