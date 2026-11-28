import { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';

interface SnackbarProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

export function Snackbar({
  message,
  onDismiss,
  durationMs = 3500,
}: SnackbarProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-6 z-50 max-w-[calc(100vw-3rem)] animate-reveal"
    >
      <div className="flex items-center gap-3 rounded-lg bg-[#303030] px-4 py-3 text-sm text-[#F2F2F2] border border-[#444746]/40">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A8C7FA]" />
        <span className="whitespace-nowrap font-normal">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-1 rounded-full p-1 text-[#C4C7C5] hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
