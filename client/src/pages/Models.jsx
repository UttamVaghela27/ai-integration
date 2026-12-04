import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  Search,
  X,
  MessageSquarePlus,
  Layers,
  DollarSign,
  Cpu,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const PAGE_SIZE = 10;

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push('ellipsis-start');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push('ellipsis-end');
  pages.push(totalPages);
  return pages;
}
import { useAiWorkspace } from '../context/AiWorkspaceContext.jsx';
import { ProviderSelector } from '../components/ProviderSelector.jsx';
import { SuggestedModel } from '../components/SuggestedModel.jsx';
import { ModelCard } from '../components/ModelCard.jsx';
import { ErrorMessage } from '../components/ErrorMessage.jsx';
import { LoadingIndicator } from '../components/LoadingIndicator.jsx';

export function Models() {
  const {
    providers,
    selectedProvider,
    selectedModel,
    currentModels,
    currentSuggestions,
    modelFetchMeta,
    modelsLoading,
    modelsError,
    suggestionsLoading,
    selectProvider,
    selectModel,
    fetchModels,
    fetchSuggestions,
  } = useAiWorkspace();

  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [capabilityFilter, setCapabilityFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [inspectedModel, setInspectedModel] = useState(null);

  const capabilities = useMemo(() => {
    const set = new Set(['all']);
    currentModels.forEach((m) => (m.capabilities || []).forEach((c) => set.add(c)));
    return Array.from(set);
  }, [currentModels]);

  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currentModels.filter((m) => {
      const matchesQuery =
        !q ||
        m.id.toLowerCase().includes(q) ||
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.description && m.description.toLowerCase().includes(q));

      const matchesCap =
        capabilityFilter === 'all' || (m.capabilities || []).includes(capabilityFilter);

      return matchesQuery && matchesCap;
    });
  }, [currentModels, search, capabilityFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedProvider, search, capabilityFilter]);

  const totalModels = filteredModels.length;
  const totalPages = Math.max(1, Math.ceil(totalModels / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedModels = useMemo(
    () => filteredModels.slice(startIdx, startIdx + PAGE_SIZE),
    [filteredModels, startIdx]
  );
  const pageNumbers = useMemo(
    () => getPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  const handleRefresh = async () => {
    const loaded = await fetchModels(selectedProvider, { refresh: true });
    if (loaded.length > 0) {
      fetchSuggestions(selectedProvider);
    }
  };

  const fetchMeta = modelFetchMeta[selectedProvider];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header + Provider Selector */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              AI Model Explorer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Dynamically discovered models from OpenAI, NVIDIA NIM, and OpenRouter
            </p>
          </div>
          <div className="flex items-center gap-2">
            {fetchMeta && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {fetchMeta.count} models {fetchMeta.cached ? '(cached)' : '(live)'}
              </span>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={modelsLoading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${modelsLoading ? 'animate-spin' : ''}`} />
              {modelsLoading ? 'Refreshing...' : 'Refresh Models'}
            </button>
          </div>
        </div>

        <ProviderSelector
          providers={providers}
          selectedProvider={selectedProvider}
          onSelect={(p) => {
            setCapabilityFilter('all');
            selectProvider(p);
          }}
        />

        {modelsError && (
          <ErrorMessage message={modelsError} onRetry={handleRefresh} retryLabel="Retry" />
        )}
      </div>

      {/* Suggested Models */}
      <SuggestedModel
        suggestions={currentSuggestions}
        selectedModel={selectedModel}
        onSelectModel={(id) => selectModel(id)}
        loading={suggestionsLoading}
      />

      {/* Search & Capability Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter models by name, ID, or description..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {capabilities.map((cap) => (
            <button
              key={cap}
              type="button"
              onClick={() => setCapabilityFilter(cap)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                capabilityFilter === cap
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cap}
            </button>
          ))}
        </div>
      </div>

      {/* Model Grid */}
      {modelsLoading && currentModels.length === 0 ? (
        <div className="py-16 flex justify-center">
          <LoadingIndicator label={`Fetching ${selectedProvider} models...`} variant="spinner" />
        </div>
      ) : filteredModels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No models available to display
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Try clearing your search filter or clicking Refresh Models above.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedModels.map((model) => (
              <ModelCard
                key={model.id}
                model={model}
                selected={model.id === selectedModel}
                onSelect={(id) => selectModel(id)}
                onInspect={(m) => setInspectedModel(m)}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-4 py-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing <span className="font-semibold text-slate-900 dark:text-white">{startIdx + 1}</span>–
                <span className="font-semibold text-slate-900 dark:text-white">
                  {Math.min(startIdx + PAGE_SIZE, totalModels)}
                </span>{' '}
                of <span className="font-semibold text-slate-900 dark:text-white">{totalModels}</span> models
              </p>

              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>

                {pageNumbers.map((item) =>
                  typeof item === 'string' ? (
                    <span key={item} className="px-2 text-xs text-slate-400">
                      ...
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setCurrentPage(item)}
                      className={`min-w-8 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        item === safePage
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Model Details Modal */}
      {inspectedModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-indigo-100 dark:bg-indigo-950 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-indigo-700 dark:text-indigo-300 mb-1.5">
                  {inspectedModel.provider}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white break-words">
                  {inspectedModel.name || inspectedModel.id}
                </h3>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                  {inspectedModel.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedModel(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectedModel.description && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {inspectedModel.description}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 mb-1">
                  <Layers className="w-3.5 h-3.5 text-indigo-500" />
                  Context Length
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {inspectedModel.contextLength
                    ? `${inspectedModel.contextLength.toLocaleString('en-US')} tokens`
                    : 'Not exposed by API'}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 mb-1">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                  Pricing (per 1M)
                </div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {inspectedModel.inputPrice !== null
                    ? `$${inspectedModel.inputPrice} in / $${inspectedModel.outputPrice} out`
                    : 'Not exposed by API'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" /> Capabilities
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(inspectedModel.capabilities || []).map((cap) => (
                  <span
                    key={cap}
                    className="rounded-lg bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                  >
                    {cap}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  selectModel(inspectedModel.id);
                  setInspectedModel(null);
                  navigate('/chat');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Chat with Model
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
