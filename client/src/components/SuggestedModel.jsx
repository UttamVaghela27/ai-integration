import { useState } from 'react';
import { Sparkles, Code2, Zap, Coins, BookOpen, CheckCircle2, Info } from 'lucide-react';

const CATEGORY_TABS = [
  { id: 'general', label: 'General', icon: Sparkles },
  { id: 'coding', label: 'Coding', icon: Code2 },
  { id: 'fast', label: 'Fast', icon: Zap },
  { id: 'cost_effective', label: 'Cost-effective', icon: Coins },
  { id: 'long_context', label: 'Long context', icon: BookOpen },
];

export function SuggestedModel({
  suggestions = [],
  selectedModel,
  onSelectModel,
  loading = false,
  compact = false,
}) {
  const [activeCategory, setActiveCategory] = useState('general');

  const activeSuggestion =
    suggestions.find((s) => s.category === activeCategory) || suggestions[0] || null;

  return (
    <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/50 dark:from-indigo-950/30 dark:via-slate-900/90 dark:to-violet-950/20 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Suggested Model
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Transparent recommendation based on available provider metadata
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {CATEGORY_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-4 h-24 rounded-xl bg-slate-200/50 dark:bg-slate-800/50 animate-pulse" />
      ) : !activeSuggestion || !activeSuggestion.model ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400">
          Fetch or refresh models for this provider to view task-based model recommendations.
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <span className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {activeSuggestion.model.name || activeSuggestion.model.id}
                </span>
                <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                  {activeSuggestion.model.provider}
                </span>
                {(activeSuggestion.isHeuristic || activeSuggestion.isFallback) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-300">
                    <Info className="w-3 h-3" />
                    {activeSuggestion.isFallback ? 'Fallback' : 'Heuristic'}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {activeSuggestion.model.id}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onSelectModel(activeSuggestion.model.id)}
              disabled={selectedModel === activeSuggestion.model.id}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium shrink-0 transition-colors cursor-pointer disabled:cursor-default ${
                selectedModel === activeSuggestion.model.id
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {selectedModel === activeSuggestion.model.id ? 'Currently Selected' : 'Select Model'}
            </button>
          </div>

          {!compact && (
            <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeSuggestion.reason}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
