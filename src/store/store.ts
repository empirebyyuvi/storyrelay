/**
 * A small external store with localStorage persistence.
 * All mutations live here so views stay declarative.
 */
import { useSyncExternalStore } from "react";
import { createSeedData } from "@/data/seed";
import { uid } from "@/lib/format";
import { mergeData, parseData, type ImportMode } from "@/lib/io";
import { latestVersion, stepTemplate } from "@/lib/lint";
import type { AppData, Prompt, RoleId, Run, RunStep, Theme, Workflow } from "@/types";

export const STORAGE_KEY = "storyrelay:v1";
const THEME_KEY = "storyrelay:theme";
const BACKUP_KEY = "storyrelay:backup";

interface State {
  data: AppData;
  /** Unsaved prompt editor contents, keyed by prompt id. */
  drafts: Record<string, string>;
  theme: Theme;
  storageError: string | null;
}

function readDrafts(raw: unknown): Record<string, string> {
  if (typeof raw !== "object" || raw === null) return {};
  return Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string"));
}

/** `write` is true when storage should be (re)written straight after loading. */
function load(): { state: State; write: boolean } {
  let theme: Theme = "dark";
  const fresh = (storageError: string | null): State => ({ data: createSeedData(), drafts: {}, theme, storageError });
  try {
    if (localStorage.getItem(THEME_KEY) === "light") theme = "light";
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { state: fresh(null), write: true };
    try {
      const saved = JSON.parse(raw);
      const { data, invalid } = parseData(saved.data);
      let storageError: string | null = null;
      if (invalid) {
        localStorage.setItem(BACKUP_KEY, raw);
        storageError = `${invalid} damaged item(s) were skipped. The original data is kept in localStorage under "${BACKUP_KEY}".`;
      }
      return { state: { data, drafts: readDrafts(saved.drafts), theme, storageError }, write: false };
    } catch {
      localStorage.setItem(BACKUP_KEY, raw);
      return {
        state: fresh(`Saved data was unreadable. A copy is kept in localStorage under "${BACKUP_KEY}".`),
        write: true,
      };
    }
  } catch {
    return {
      state: fresh("Browser storage is unavailable, so changes will not survive a reload. Export JSON to keep your work."),
      write: false,
    };
  }
}

const initial = load();
let state: State = initial.state;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  listeners.forEach((listener) => listener());
}

function persist() {
  clearTimeout(timer);
  timer = undefined;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ data: state.data, drafts: state.drafts }));
    localStorage.setItem(THEME_KEY, state.theme);
  } catch {
    if (!state.storageError) {
      state = { ...state, storageError: "Could not save to browser storage (it may be full). Export JSON now." };
      emit();
    }
  }
}

function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
  clearTimeout(timer);
  timer = setTimeout(persist, 250);
}

function setData(update: (data: AppData) => Partial<AppData>) {
  setState({ data: { ...state.data, ...update(state.data) } });
}

if (typeof window !== "undefined") {
  // Write the starter library on first visit so what you see is what is stored.
  if (initial.write) persist();
  const flush = () => {
    if (timer !== undefined) persist();
  };
  window.addEventListener("pagehide", flush);
  window.addEventListener("beforeunload", flush);
  // Keep multiple tabs in step (last write wins).
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      const saved = JSON.parse(event.newValue);
      state = { ...state, data: parseData(saved.data).data, drafts: readDrafts(saved.drafts) };
      emit();
    } catch {
      /* ignore malformed writes */
    }
  });
}

/** Selectors must return existing references (not new objects) to avoid render loops. */
export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => selector(state),
  );
}

export const getData = () => state.data;

function insertAt<T>(items: T[], index: number, item: T): T[] {
  return [...items.slice(0, index), item, ...items.slice(index)];
}

/** Remove by id and return an `undo` that puts the item back where it was. */
function removeWithUndo(key: keyof AppData, id: string): () => void {
  const items = state.data[key] as { id: string }[];
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return () => {};
  const removed = items[index];
  setData(() => ({ [key]: items.filter((item) => item.id !== id) }));
  return () => {
    const current = state.data[key] as { id: string }[];
    if (current.some((item) => item.id === id)) return;
    setData(() => ({ [key]: insertAt(current, index, removed) }));
  };
}

function patchById<T extends { id: string; updatedAt: number }>(
  items: T[],
  id: string,
  patch: (item: T) => NoInfer<Partial<T>>,
): T[] {
  return items.map((item) => (item.id === id ? { ...item, updatedAt: Date.now(), ...patch(item) } : item));
}

/** Starring something is not an edit, so it must not reorder "recently updated". */
function patchKeepingDate<T extends { id: string; updatedAt: number }>(items: T[], id: string, patch: object): T[] {
  const starOnly = Object.keys(patch).every((key) => key === "favorite");
  return items.map((item) =>
    item.id === id ? { ...item, ...patch, updatedAt: starOnly ? item.updatedAt : Date.now() } : item,
  );
}

function snapshotSteps(workflow: Workflow, prompts: Prompt[]): RunStep[] {
  return workflow.steps.map((step) => {
    const resolved = stepTemplate(step, prompts);
    return {
      id: step.id,
      name: step.name,
      role: step.role,
      promptId: step.promptId,
      promptVersion: resolved?.version.version ?? 0,
      template: resolved?.version.body ?? "",
      outputKey: step.outputKey,
      output: "",
      done: false,
    };
  });
}

/** How many steps of a run differ from what its workflow would produce today. */
export function staleStepCount(run: Run, workflows: Workflow[], prompts: Prompt[]): number {
  const workflow = workflows.find((w) => w.id === run.workflowId);
  if (!workflow) return 0;
  const fresh = snapshotSteps(workflow, prompts).filter((s) => !run.skippedStepIds.includes(s.id));
  let count = 0;
  for (const next of fresh) {
    const old = run.steps.find((s) => s.id === next.id);
    if (
      !old ||
      old.template !== next.template ||
      old.outputKey !== next.outputKey ||
      old.name !== next.name ||
      old.role !== next.role
    ) {
      count++;
    }
  }
  // Steps removed from the workflow only matter while they are still empty;
  // ones with output are deliberately kept by `syncRun`.
  count += run.steps.filter((s) => !s.output && !fresh.some((f) => f.id === s.id)).length;
  const order = (ids: string[], other: string[]) => ids.filter((id) => other.includes(id)).join();
  const before = run.steps.map((s) => s.id);
  const after = fresh.map((s) => s.id);
  if (!count && order(before, after) !== order(after, before)) count = 1;
  return count;
}

export const actions = {
  setTheme(theme: Theme) {
    setState({ theme });
  },
  dismissStorageError() {
    setState({ storageError: null });
  },

  // Prompts -----------------------------------------------------------------
  createPrompt(input: { title: string; role: RoleId; body: string; description?: string; tags?: string[] }): string {
    const now = Date.now();
    const prompt: Prompt = {
      id: uid("p"),
      title: input.title,
      role: input.role,
      description: input.description ?? "",
      tags: input.tags ?? [],
      favorite: false,
      versions: [{ version: 1, body: input.body, note: "Created", createdAt: now }],
      createdAt: now,
      updatedAt: now,
    };
    setData((d) => ({ prompts: [prompt, ...d.prompts] }));
    return prompt.id;
  },
  updatePrompt(id: string, patch: Partial<Pick<Prompt, "title" | "role" | "description" | "tags" | "favorite">>) {
    setData((d) => ({ prompts: patchKeepingDate(d.prompts, id, patch) }));
  },
  savePromptVersion(id: string, body: string, note: string): number | null {
    const prompt = state.data.prompts.find((p) => p.id === id);
    if (!prompt) return null;
    actions.setDraft(id, null);
    const latest = latestVersion(prompt);
    if (latest.body === body) return null;
    const version = latest.version + 1;
    setData((d) => ({
      prompts: patchById(d.prompts, id, (p) => ({
        versions: [...p.versions, { version, body, note: note.trim(), createdAt: Date.now() }],
      })),
    }));
    return version;
  },
  duplicatePrompt(id: string): string | null {
    const source = state.data.prompts.find((p) => p.id === id);
    if (!source) return null;
    return actions.createPrompt({
      title: `${source.title} (copy)`,
      role: source.role,
      body: state.drafts[id] ?? latestVersion(source).body,
      description: source.description,
      tags: [...source.tags],
    });
  },
  deletePrompt(id: string) {
    return removeWithUndo("prompts", id);
  },
  setDraft(id: string, body: string | null) {
    const drafts = { ...state.drafts };
    if (body === null) delete drafts[id];
    else drafts[id] = body;
    setState({ drafts });
  },

  // Workflows ---------------------------------------------------------------
  createWorkflow(input: Partial<Workflow> & { name: string }): string {
    const now = Date.now();
    const workflow: Workflow = {
      description: "",
      tags: [],
      favorite: false,
      steps: [],
      variables: [],
      ...input,
      id: uid("w"),
      createdAt: now,
      updatedAt: now,
    };
    setData((d) => ({ workflows: [workflow, ...d.workflows] }));
    return workflow.id;
  },
  updateWorkflow(id: string, patch: Partial<Omit<Workflow, "id">>) {
    setData((d) => ({ workflows: patchKeepingDate(d.workflows, id, patch) }));
  },
  duplicateWorkflow(id: string): string | null {
    const source = state.data.workflows.find((w) => w.id === id);
    if (!source) return null;
    return actions.createWorkflow({
      ...structuredClone(source),
      name: `${source.name} (copy)`,
      favorite: false,
    });
  },
  deleteWorkflow(id: string) {
    return removeWithUndo("workflows", id);
  },

  // Runs --------------------------------------------------------------------
  createRun(workflowId: string, values: Record<string, string>, title: string, skip: string[] = []): string | null {
    const workflow = state.data.workflows.find((w) => w.id === workflowId);
    if (!workflow) return null;
    const now = Date.now();
    const run: Run = {
      id: uid("r"),
      title,
      workflowId,
      workflowName: workflow.name,
      values,
      variables: structuredClone(workflow.variables),
      steps: snapshotSteps(workflow, state.data.prompts).filter((s) => !skip.includes(s.id)),
      skippedStepIds: skip,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
    setData((d) => ({ runs: [run, ...d.runs] }));
    return run.id;
  },
  updateRun(id: string, patch: Partial<Pick<Run, "title" | "values" | "favorite">>) {
    setData((d) => ({ runs: patchKeepingDate(d.runs, id, patch) }));
  },
  updateRunStep(runId: string, stepId: string, patch: Partial<Pick<RunStep, "output" | "done">>) {
    setData((d) => ({
      runs: patchById(d.runs, runId, (run) => ({
        steps: run.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
      })),
    }));
  },
  /** Re-snapshot prompts from the workflow, keeping every output already written. */
  syncRun(runId: string): () => void {
    const run = state.data.runs.find((r) => r.id === runId);
    const workflow = state.data.workflows.find((w) => w.id === run?.workflowId);
    if (!run || !workflow) return () => {};
    const fresh = snapshotSteps(workflow, state.data.prompts)
      .filter((s) => !run.skippedStepIds.includes(s.id))
      .map((next) => {
        const old = run.steps.find((s) => s.id === next.id);
        return old ? { ...next, output: old.output, done: old.done } : next;
      });
    const orphans = run.steps.filter((s) => s.output && !fresh.some((f) => f.id === s.id));
    setData((d) => ({
      runs: patchById(d.runs, runId, () => ({
        steps: [...fresh, ...orphans],
        variables: structuredClone(workflow.variables),
        workflowName: workflow.name,
      })),
    }));
    return () => setData((d) => ({ runs: d.runs.map((r) => (r.id === runId ? run : r)) }));
  },
  duplicateRun(id: string): string | null {
    const source = state.data.runs.find((r) => r.id === id);
    if (!source) return null;
    const now = Date.now();
    const copy: Run = {
      ...structuredClone(source),
      id: uid("r"),
      title: `${source.title} (copy)`,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    };
    setData((d) => ({ runs: [copy, ...d.runs] }));
    return copy.id;
  },
  deleteRun(id: string) {
    return removeWithUndo("runs", id);
  },

  // Data --------------------------------------------------------------------
  importData(incoming: AppData, mode: ImportMode) {
    const { data, report } = mergeData(state.data, incoming, mode);
    setState({ data, drafts: mode === "replace" ? {} : state.drafts });
    return report;
  },
  resetToSeed() {
    setState({ data: createSeedData(), drafts: {} });
  },
  clearAll() {
    setState({ data: { prompts: [], workflows: [], runs: [] }, drafts: {} });
  },
};
