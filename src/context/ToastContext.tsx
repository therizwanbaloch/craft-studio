import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue>({ showToast: () => undefined });

let nextId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'success') => {
      const id = nextId++;
      setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-md animate-soft-enter ${
              t.kind === 'error'
                ? 'bg-[#FDF4F2] border-[#E7C2B9] text-[#7A2F1F]'
                : t.kind === 'info'
                ? 'bg-[#FFFFFF] border-[#E6DDD1] text-[#292521]'
                : 'bg-[#FFFFFF] border-[#D8B99A] text-[#292521]'
            }`}
          >
            {t.kind === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#A63D2A]" />
            ) : t.kind === 'info' ? (
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#82776D]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#A65D43]" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-[#82776D] hover:text-[#292521] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
