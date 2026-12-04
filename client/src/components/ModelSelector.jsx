import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, RefreshCw, Search, Check, Sparkles } from 'lucide-react';

export function ModelSelector({
  models = [],
  selectedModel,
  onSelectModel,
  onRefresh,
  loading = false,
  providerLabel = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredModels = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.id.toLowerCase().includes(q) ||
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.capabilities && m.capabilities.some((c) => c.toLowerCase().includes(q)))
    );
  }, [models, query]);

  const activeModel = models.find((m) => m.id === selectedModel);
  const visibleModels = filteredModels.slice(0, 60);

  return (
    <div className="flex items-center gap-2 w-full" ref={containerRef}>
      <div className="relative flex-1 min-w-0">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          disabled={loading && models.length === 0}
          className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3.5 py-2 text-left text-sm shadow-xs hover:border-indigo-400 dark:hover:border-indigo-500/60 transition-colors cursor-pointer disabled:opacity-60"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="truncate font-medium text-slate-900 dark:text-slate-100">
              {activeModel
                ? activeModel.name || activeModel.id
                : selectedModel || (loading ? 'Loading models...' : `Select ${providerLabel} model`)}
            </span>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {open && (
          <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="p-2 border-b border-slate-100 dark:border-slate-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${models.length} models...`}
                  autoFocus
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-800/80 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
              {filteredModels.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {models.length === 0
                    ? 'No models loaded. Click Refresh to fetch models from provider.'
                    : 'No models match your search.'}
                </div>
              ) : (
                visibleModels.map((model) => {
                  const isSelected = model.id === selectedModel;
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => {
                        onSelectModel(model.id);
                        setOpen(false);
                        setQuery('');
                      }}
                      className={`w-full flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">
                          {model.name || model.id}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                          {model.id}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                        {model.contextLength && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {Math.round(model.contextLength / 1000)}k
                          </span>
                        )}
                        {isSelected && <Check className="w-4 h-4 text-indigo-500" />}
                      </div>
                    </button>
                  );
                })
              )}
              {filteredModels.length > 60 && (
                <div className="px-3 py-2 text-center text-[11px] text-slate-400 dark:text-slate-500 border-t border-slate-100 dark:border-slate-800 mt-1">
                  Showing first 60 of {filteredModels.length} matching models — type to narrow results
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        title="Refresh models from provider API"
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
      >
        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-indigo-500' : ''}`} />
        <span className="hidden sm:inline">{loading ? 'Refreshing...' : 'Refresh'}</span>
      </button>
    </div>
  );
}
