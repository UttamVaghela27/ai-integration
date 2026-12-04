import { useRef } from 'react';
import { Send, Square, RotateCcw } from 'lucide-react';

export function ChatInput({
  value,
  onChange,
  onSend,
  onStop,
  onClear,
  isGenerating = false,
  disabled = false,
  canClear = false,
  placeholder = 'Send a message to the selected AI model...',
}) {
  const textareaRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && !disabled && value.trim()) {
        onSend();
      }
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-2.5 shadow-sm focus-within:ring-2 focus-within:ring-indigo-500/30 focus-within:border-indigo-500 transition-all">
      <textarea
        ref={textareaRef}
        rows={2}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled && !isGenerating}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent px-2 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none max-h-48"
      />

      <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          {canClear && (
            <button
              type="button"
              onClick={onClear}
              disabled={isGenerating}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Clear chat
            </button>
          )}
          <span className="hidden sm:inline text-[11px] text-slate-400 dark:text-slate-500">
            Enter to send · Shift+Enter for new line
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isGenerating ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={disabled || !value.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
