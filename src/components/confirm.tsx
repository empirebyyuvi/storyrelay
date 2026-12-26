import { useSyncExternalStore } from "react";
import { Button, Modal } from "@/components/ui";

interface Request {
  title: string;
  body: string;
  confirmLabel: string;
  resolve: (ok: boolean) => void;
}

let current: Request | null = null;
const listeners = new Set<() => void>();
const set = (next: Request | null) => {
  current = next;
  listeners.forEach((l) => l());
};

/** A promise-based replacement for `window.confirm`, which sandboxes often block. */
export function confirmDialog(options: Omit<Request, "resolve">): Promise<boolean> {
  return new Promise((resolve) => set({ ...options, resolve }));
}

export function ConfirmHost() {
  const request = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
  if (!request) return null;
  const answer = (ok: boolean) => {
    set(null);
    request.resolve(ok);
  };
  return (
    <Modal title={request.title} onClose={() => answer(false)}>
      <p className="text-sm text-muted">{request.body}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" onClick={() => answer(false)}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => answer(true)}>
          {request.confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
