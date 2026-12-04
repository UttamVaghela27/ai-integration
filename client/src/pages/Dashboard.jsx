import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Layers,
  MessageSquare,
  MessageSquarePlus,
  Sparkles,
  Terminal,
  FileText,
  Lightbulb,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useAiWorkspace } from '../context/AiWorkspaceContext.jsx';
import { ProviderSelector } from '../components/ProviderSelector.jsx';
import { ModelSelector } from '../components/ModelSelector.jsx';
import { SuggestedModel } from '../components/SuggestedModel.jsx';
import { ErrorMessage } from '../components/ErrorMessage.jsx';

const QUICK_PROMPTS = [
  {
    title: 'Explain React Hooks',
    prompt: 'Explain React useState, useEffect, and custom hooks with concise examples.',
    icon: Terminal,
  },
  {
    title: 'Architecture Review',
    prompt: 'What are the key security and scalability practices for a Node.js + MongoDB REST API?',
    icon: Layers,
  },
  {
    title: 'Draft Technical Summary',
    prompt: 'Summarize the trade-offs between OpenAI, NVIDIA NIM, and OpenRouter for enterprise AI apps.',
    icon: FileText,
  },
  {
    title: 'Debug Async Code',
    prompt: 'Show common pitfalls with Promise.all vs Promise.allSettled and how to handle errors cleanly.',
    icon: Lightbulb,
  },
];

export function Dashboard() {
  const { user } = useAuth();
  const {
    providers,
    selectedProvider,
    selectedModel,
    currentModels,
    currentModelObj,
    currentSuggestions,
    modelFetchMeta,
    modelsLoading,
    modelsError,
    suggestionsLoading,
    conversations,
    selectProvider,
    selectModel,
    fetchModels,
    fetchSuggestions,
  } = useAiWorkspace();

  const navigate = useNavigate();

  const handleRefresh = async () => {
    const loaded = await fetchModels(selectedProvider, { refresh: true });
    if (loaded.length > 0) {
      fetchSuggestions(selectedProvider, { refresh: false });
    }
  };

  const fetchMeta = modelFetchMeta[selectedProvider];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Welcome Hero */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-xs mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Unified Multi-Provider AI Studio
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {user?.name?.split(' ')[0] || 'Developer'}
            </h2>
            <p className="mt-1.5 text-sm text-indigo-100 max-w-2xl">
              Switch seamlessly between OpenAI, NVIDIA NIM, and OpenRouter, refresh live model
              catalogs, and chat using dynamically discovered models.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/chat')}
            className="inline-flex items-center gap-2 self-start md:self-center rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Start New Chat
          </button>
        </div>
      </section>

      {/* Provider + Model Selection */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              1. Select AI Provider
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose an AI provider to discover available models and start chatting
            </p>
          </div>
          {fetchMeta?.fetchedAt && (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="w-3 h-3" />
              {fetchMeta.count} models · updated{' '}
              {new Date(fetchMeta.fetchedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>

        <ProviderSelector
          providers={providers}
          selectedProvider={selectedProvider}
          onSelect={selectProvider}
        />

        {modelsError && (
          <ErrorMessage
            message={modelsError}
            onRetry={handleRefresh}
            retryLabel="Retry Fetch"
          />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-slate-900 dark:text-white">
              2. Active Model
            </label>
            <ModelSelector
              models={currentModels}
              selectedModel={selectedModel}
              onSelectModel={(id) => selectModel(id)}
              onRefresh={handleRefresh}
              loading={modelsLoading}
              providerLabel={selectedProvider.toUpperCase()}
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Selected Model Info
              </span>
              <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/70 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-700 dark:text-indigo-300">
                {selectedProvider}
              </span>
            </div>
            {currentModelObj ? (
              <div className="mt-2 space-y-1.5">
                <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {currentModelObj.name || currentModelObj.id}
                </div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {currentModelObj.id}
                </div>
                <div className="flex flex-wrap gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                  {currentModelObj.contextLength && (
                    <span>
                      Context: {currentModelObj.contextLength.toLocaleString('en-US')} tokens
                    </span>
                  )}
                  {currentModelObj.inputPrice !== null && (
                    <span>
                      Pricing: ${currentModelObj.inputPrice} / ${currentModelObj.outputPrice} per 1M
                    </span>
                  )}
                  {currentModelObj.capabilities?.length > 0 && (
                    <span>Capabilities: {currentModelObj.capabilities.join(', ')}</span>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No model selected yet. Refresh models or choose one from the dropdown.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Suggested Model */}
      <SuggestedModel
        suggestions={currentSuggestions}
        selectedModel={selectedModel}
        onSelectModel={(id) => selectModel(id)}
        loading={suggestionsLoading}
      />

      {/* Bottom grid: Quick Prompts + Recent Conversations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick Prompt Suggestions */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Quick Prompt Suggestions
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Click a prompt to launch a new chat using {selectedModel || 'your selected model'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {QUICK_PROMPTS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => navigate('/chat', { state: { initialPrompt: item.prompt } })}
                  className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-indigo-400 dark:hover:border-indigo-500/60 p-3.5 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between w-full">
                    <Icon className="w-4 h-4 text-indigo-500" />
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-medium text-sm text-slate-900 dark:text-white">
                    {item.title}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {item.prompt}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Conversations */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Recent Conversations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Resume a saved chat session
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/chat')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Open Chat
            </button>
          </div>

          {conversations.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No conversations yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Start your first AI conversation to see your history here.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {conversations.slice(0, 5).map((conv) => (
                <button
                  key={conv._id}
                  type="button"
                  onClick={() => navigate(`/chat/${conv._id}`)}
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/60 bg-slate-50/50 dark:bg-slate-950/40 px-3.5 py-2.5 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {conv.title || 'New Conversation'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {conv.provider} · <span className="font-mono">{conv.model}</span> ·{' '}
                      {conv.messages?.length || 0} msgs
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
