import { Cpu, Globe, Sparkles, CheckCircle2, KeyRound } from 'lucide-react';

const PROVIDER_UI = {
  openai: {
    label: 'OpenAI',
    subtitle: 'GPT & reasoning series',
    icon: Sparkles,
    accent: 'from-emerald-500/15 to-teal-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400',
  },
  nvidia: {
    label: 'NVIDIA NIM',
    subtitle: 'build.nvidia.com',
    icon: Cpu,
    accent: 'from-lime-500/15 to-green-500/10 border-lime-500/40 text-lime-600 dark:text-lime-400',
  },
  openrouter: {
    label: 'OpenRouter',
    subtitle: 'Multi-model gateway',
    icon: Globe,
    accent: 'from-indigo-500/15 to-violet-500/10 border-indigo-500/40 text-indigo-600 dark:text-indigo-400',
  },
};

export function ProviderSelector({
  providers = [],
  selectedProvider,
  onSelect,
  compact = false,
  disabled = false,
}) {
  const orderedIds = ['openrouter', 'openai', 'nvidia'];

  if (compact) {
    return (
      <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 border border-slate-200 dark:border-slate-700/70">
        {orderedIds.map((id) => {
          const ui = PROVIDER_UI[id];
          const active = selectedProvider === id;
          const info = providers.find((p) => p.id === id);
          return (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(id)}
              title={info?.configured === false ? `${ui.label} (API key not configured)` : ui.label}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer disabled:opacity-50 ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {ui.label}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {orderedIds.map((id) => {
        const ui = PROVIDER_UI[id];
        const Icon = ui.icon;
        const info = providers.find((p) => p.id === id);
        const active = selectedProvider === id;
        const configured = info?.configured;

        return (
          <button
            key={id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(id)}
            className={`group relative flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all cursor-pointer disabled:opacity-60 ${
              active
                ? `bg-gradient-to-br ${ui.accent} shadow-sm ring-1 ring-indigo-500/30`
                : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`p-2 rounded-xl ${
                  active
                    ? 'bg-white/80 dark:bg-slate-900/70'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              {configured !== undefined && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    configured
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {configured ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" /> Ready
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-3 h-3" /> Key Needed
                    </>
                  )}
                </span>
              )}
            </div>
            <div>
              <div className="font-semibold text-sm text-slate-900 dark:text-white">
                {ui.label}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {ui.subtitle}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
