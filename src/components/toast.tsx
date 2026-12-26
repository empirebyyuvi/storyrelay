import { useSyncExternalStore } from "react";
import { AlertTriangle, Check, X } from "lucide-react";

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "error";
  action?: { label: string; run: () => void };
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function set(next: Toast[]) {
  toasts = next;
  listeners.forEach((l) => l());
}

const dismiss = (id: number) => set(toasts.filter((t) => t.id !== id));

export function toast(message: string, options: { tone?: Toast["tone"]; action?: Toast["action"] } = {}) {
  const id = nextId++;
  set([...toasts.slice(-2), { id, message, tone: options.tone ?? "ok", action: options.action }]);
  setTimeout(() => dismiss(id), options.action ? 7000 : 2600);
}

export function Toaster() {
  const items = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => toasts,
  );
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-16 z-[60] md:bottom-4 flex flex-col items-center gap-2 px-4"
      role="status"
      aria-live="polite"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className="animate-rise pointer-events-auto flex max-w-md items-center gap-3 rounded-xl border border-line-strong bg-raised py-2.5 pr-2 pl-3.5 text-sm shadow-2xl shadow-black/30"
        >
          {t.tone === "ok" ? (
            <Check className="size-4 shrink-0 text-ok" />
          ) : (
            <AlertTriangle className="size-4 shrink-0 text-danger" />
          )}
          <span>{t.message}</span>
          {t.action && (
            <button
              className="rounded-md px-2 py-1 font-semibold text-accent hover:bg-accent-soft"
              onClick={() => {
                t.action!.run();
                dismiss(t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
          <button aria-label="Dismiss" className="rounded-md p-1 text-faint hover:text-ink" onClick={() => dismiss(t.id)}>
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
