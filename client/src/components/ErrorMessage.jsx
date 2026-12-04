import { AlertCircle, RefreshCw } from 'lucide-react';

export function ErrorMessage({ message, onRetry, retryLabel = 'Retry', className = '' }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/40 px-4 py-3 text-rose-800 dark:text-rose-200 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
        <p className="text-sm leading-relaxed">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 self-start sm:self-center shrink-0 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium px-3 py-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {retryLabel}
        </button>
      )}
    </div>
  );
}
