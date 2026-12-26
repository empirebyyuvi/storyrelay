import { useState } from "react";
import { Download, FileUp, RotateCcw, Trash2 } from "lucide-react";
import { confirmDialog } from "@/components/confirm";
import { toast } from "@/components/toast";
import { Button, CopyButton, PageHeader } from "@/components/ui";
import { downloadFile } from "@/lib/clipboard";
import { parseBundle, serializeBundle, type ImportMode } from "@/lib/io";
import { actions, getData, STORAGE_KEY, useStore } from "@/store/store";
import type { AppData, Theme } from "@/types";
import { cn } from "@/utils/cn";

const MODES: { id: ImportMode; title: string; body: string }[] = [
  { id: "merge", title: "Merge", body: "Add what's new. If an item exists, the most recently edited one wins." },
  { id: "copy", title: "Add as copies", body: "Keep everything you have and add the file's items alongside. Best for shared packs." },
  { id: "replace", title: "Replace all", body: "Delete the current library and load only this file." },
];

export const backupName = () => `storyrelay-backup-${new Date().toISOString().slice(0, 10)}.json`;

export function exportBackup() {
  downloadFile(backupName(), serializeBundle(getData()), "application/json");
  toast("Backup downloaded");
}

function storageSize(): string {
  try {
    const bytes = new Blob([localStorage.getItem(STORAGE_KEY) ?? ""]).size;
    return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  } catch {
    return "unavailable";
  }
}

export function SettingsView() {
  const data = useStore((s) => s.data);
  const theme = useStore((s) => s.theme);
  const [pending, setPending] = useState<{ name: string; data: AppData; invalid: number } | null>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);

  const read = (name: string, text: string) => {
    try {
      setPending({ name, ...parseBundle(text) });
      setError("");
    } catch (e) {
      setPending(null);
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("That file is over 10 MB, more than browser storage can hold.");
      return;
    }
    read(file.name, await file.text());
  };

  const runImport = async () => {
    if (!pending) return;
    if (mode === "replace") {
      const ok = await confirmDialog({
        title: "Replace your whole library?",
        body: "Everything currently stored will be removed. Export a backup first if you might want it back.",
        confirmLabel: "Replace everything",
      });
      if (!ok) return;
    }
    const report = actions.importData(pending.data, mode);
    toast(`Imported: ${report.added} added, ${report.updated} updated, ${report.skipped} unchanged`);
    setPending(null);
    setPasted("");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title="Data & settings" subtitle="Everything lives in this browser. You own the files." />

      <section className="card p-5">
        <h2 className="font-display text-lg">Export</h2>
        <p className="mt-1 text-sm text-muted">
          {data.workflows.length} workflows · {data.prompts.length} prompts · {data.runs.length} runs · {storageSize()} stored
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" icon={Download} onClick={exportBackup}>
            Download JSON backup
          </Button>
          <CopyButton size="md" text={() => serializeBundle(getData())} label="Copy JSON" what="Backup JSON" />
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg">Import</h2>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            readFile(e.dataTransfer.files[0]);
          }}
          className={cn(
            "mt-3 flex cursor-pointer flex-col items-center gap-1 rounded-xl border border-dashed p-6 text-center text-sm transition focus-within:border-accent",
            over ? "border-accent bg-accent-soft" : "border-line-strong hover:bg-raised",
          )}
        >
          <FileUp className="size-5 text-muted" />
          <span>Drop a .json file here, or click to choose</span>
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              readFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <details className="mt-3">
          <summary className="text-xs text-muted">Or paste JSON</summary>
          <textarea
            aria-label="Paste JSON"
            rows={5}
            className="field mt-2 font-mono !text-xs"
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
          />
          <Button size="sm" className="mt-2" disabled={!pasted.trim()} onClick={() => read("pasted JSON", pasted)}>
            Check JSON
          </Button>
        </details>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        {pending && (
          <div className="animate-rise mt-4 rounded-xl border border-line-strong p-4">
            <div className="text-sm font-semibold break-all">{pending.name}</div>
            <p className="text-xs text-muted">
              {pending.data.workflows.length} workflows · {pending.data.prompts.length} prompts · {pending.data.runs.length} runs
              {pending.invalid > 0 && ` · ${pending.invalid} invalid or duplicate entries will be skipped`}
            </p>
            <fieldset className="mt-3 grid gap-2 sm:grid-cols-3">
              <legend className="sr-only">Import mode</legend>
              {MODES.map((m) => (
                <label key={m.id} className={cn("cursor-pointer rounded-lg border p-3 text-xs", mode === m.id ? "border-accent bg-accent-soft" : "border-line")}>
                  <input type="radio" name="mode" className="sr-only" checked={mode === m.id} onChange={() => setMode(m.id)} />
                  <span className="block text-sm font-medium">{m.title}</span>
                  <span className="text-muted">{m.body}</span>
                </label>
              ))}
            </fieldset>
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={runImport}>
                Import
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg">Appearance</h2>
        <div className="mt-3 inline-flex rounded-lg border border-line p-0.5">
          {(["dark", "light"] as Theme[]).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={theme === t}
              onClick={() => actions.setTheme(t)}
              className={cn("rounded-md px-4 py-1.5 text-sm capitalize", theme === t ? "bg-raised" : "text-muted")}
            >
              {t}
            </button>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-display text-lg">Keyboard shortcuts</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {[
            ["⌘/Ctrl + K", "Command palette: jump anywhere"],
            ["⌘/Ctrl + S", "Save a new prompt version"],
            ["⌘/Ctrl + Enter", "Start a relay, or hand off the current step"],
            ["Esc", "Close dialogs"],
          ].map(([key, what]) => (
            <div key={key} className="contents">
              <dt>
                <kbd className="rounded-md border border-line bg-raised px-2 py-0.5 font-mono text-xs">{key}</kbd>
              </dt>
              <dd className="text-muted">{what}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card border-danger/30 p-5">
        <h2 className="font-display text-lg">Reset</h2>
        <p className="mt-1 text-sm text-muted">
          No account and no server: clearing browser data removes your library, so keep backups.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            icon={RotateCcw}
            onClick={async () => {
              const ok = await confirmDialog({
                title: "Restore the sample library?",
                body: "Your current workflows, prompts and runs will be replaced by the starter examples.",
                confirmLabel: "Restore samples",
              });
              if (ok) {
                actions.resetToSeed();
                toast("Sample library restored");
              }
            }}
          >
            Restore sample data
          </Button>
          <Button
            variant="danger"
            icon={Trash2}
            onClick={async () => {
              const ok = await confirmDialog({
                title: "Delete everything?",
                body: "All workflows, prompts, drafts and runs will be permanently removed from this browser.",
                confirmLabel: "Delete everything",
              });
              if (ok) {
                actions.clearAll();
                toast("Library cleared");
              }
            }}
          >
            Delete everything
          </Button>
        </div>
      </section>
    </div>
  );
}
