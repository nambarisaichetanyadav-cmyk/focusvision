import { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

function ToastItem({ toast, onDismiss }: { toast: ToastMessage; onDismiss: (id: string) => void }) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 3200);
    return () => window.clearTimeout(timer);
  }, [onDismiss, toast.id]);

  const toneStyles: Record<ToastTone, { border: string; iconClass: string; Icon: typeof Info }> = {
    success: {
      border: 'border-emerald-400/25',
      iconClass: 'text-emerald-300',
      Icon: CheckCircle2,
    },
    info: {
      border: 'border-indigo-400/25',
      iconClass: 'text-sky-300',
      Icon: Info,
    },
    warning: {
      border: 'border-amber-400/30',
      iconClass: 'text-amber-300',
      Icon: AlertTriangle,
    },
    error: {
      border: 'border-rose-400/30',
      iconClass: 'text-rose-300',
      Icon: AlertTriangle,
    },
  };

  const { border, iconClass, Icon } = toneStyles[toast.tone];

  return (
    <div
      role="status"
      className={`animate-fv-toast-in pointer-events-auto flex items-center gap-3 rounded-xl border ${border} bg-[#0F1523]/95 px-4 py-3 text-sm text-slate-100 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.8)] backdrop-blur-md`}
    >
      <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} aria-hidden="true" />
      <span className="max-w-xs leading-snug text-xs font-medium text-slate-100">
        {toast.message}
      </span>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="ml-1 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
        aria-label="Dismiss notification"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2.5 sm:right-6 sm:bottom-6"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
