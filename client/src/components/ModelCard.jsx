import { Check, Cpu, DollarSign, Layers, Sparkles } from 'lucide-react';

function formatPrice(val) {
  if (val === null || val === undefined) return null;
  if (val === 0) return 'Free';
  return `$${val}/1M`;
}

export function ModelCard({ model, selected = false, onSelect, onInspect }) {
  if (!model) return null;

  const inputPriceText = formatPrice(model.inputPrice);
  const outputPriceText = formatPrice(model.outputPrice);

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-4 transition-all ${
        selected
          ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/25 shadow-sm ring-1 ring-indigo-500/20'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
              {model.name || model.id}
            </h3>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {model.id}
            </p>
          </div>
          <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {model.provider}
          </span>
        </div>

        {model.description && (
          <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {model.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {model.contextLength && (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-300">
              <Layers className="w-3 h-3 text-indigo-500" />
              {model.contextLength.toLocaleString('en-US')} ctx
            </span>
          )}
          {(inputPriceText || outputPriceText) && (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-300">
              <DollarSign className="w-3 h-3" />
              {inputPriceText ?? '—'} in / {outputPriceText ?? '—'} out
            </span>
          )}
          {(model.capabilities || []).slice(0, 3).map((cap) => (
            <span
              key={cap}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 text-[11px] text-indigo-700 dark:text-indigo-300"
            >
              <Cpu className="w-2.5 h-2.5" />
              {cap}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
        {onInspect ? (
          <button
            type="button"
            onClick={() => onInspect(model)}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            Details
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => onSelect(model.id)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
            selected
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-indigo-600 dark:hover:bg-indigo-500 dark:hover:text-white'
          }`}
        >
          {selected ? (
            <>
              <Check className="w-3.5 h-3.5" /> Selected
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" /> Select Model
            </>
          )}
        </button>
      </div>
    </div>
  );
}
