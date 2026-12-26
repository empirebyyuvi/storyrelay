/** Import / export: validation, merging and Markdown rendering. */
import { ROLES } from "@/data/roles";
import { uid } from "@/lib/format";
import { compileRunStep } from "@/lib/template";
import type {
  AppData,
  Prompt,
  PromptVersion,
  RoleId,
  Run,
  RunStep,
  VariableDef,
  Workflow,
  WorkflowStep,
} from "@/types";

export const FORMAT_ID = "storyrelay";
export const FORMAT_VERSION = 1;

export function serializeBundle(data: AppData): string {
  return JSON.stringify(
    { app: FORMAT_ID, formatVersion: FORMAT_VERSION, exportedAt: new Date().toISOString(), ...data },
    null,
    2,
  );
}

/** A shareable subset: one workflow plus every prompt its steps use. */
export function workflowPack(data: AppData, workflowId: string): AppData {
  const workflow = data.workflows.find((w) => w.id === workflowId);
  if (!workflow) return { prompts: [], workflows: [], runs: [] };
  const used = new Set(workflow.steps.map((s) => s.promptId));
  return { prompts: data.prompts.filter((p) => used.has(p.id)), workflows: [workflow], runs: [] };
}

// ---------------------------------------------------------------------------
// Validation. Never trust a file: coerce every field, drop what can't be saved.
// ---------------------------------------------------------------------------

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strings = (v: unknown) => [...new Set(list(v).filter((x): x is string => typeof x === "string"))];

/** Duplicate ids inside one item would make two rows edit each other. */
function uniqueIds<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item) => {
    const next = seen.has(item.id) ? { ...item, id: uid("s") } : item;
    seen.add(next.id);
    return next;
  });
}
const role = (v: unknown): RoleId =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(ROLES, v) ? (v as RoleId) : "custom";

function parsePrompt(raw: unknown): Prompt | null {
  if (!isObj(raw) || !str(raw.id) || typeof raw.title !== "string") return null;
  const now = Date.now();
  const versions: PromptVersion[] = list(raw.versions)
    .filter(isObj)
    .filter((v) => typeof v.body === "string")
    .map((v, i) => ({
      version: num(v.version, i + 1),
      body: str(v.body),
      note: str(v.note),
      createdAt: num(v.createdAt, now),
    }))
    .sort((a, b) => a.version - b.version);
  if (!versions.length) return null;
  // Version numbers must be unique and increasing.
  versions.forEach((v, i) => {
    if (i && v.version <= versions[i - 1].version) v.version = versions[i - 1].version + 1;
  });
  return {
    id: str(raw.id),
    title: raw.title,
    role: role(raw.role),
    description: str(raw.description),
    tags: strings(raw.tags),
    favorite: raw.favorite === true,
    versions,
    createdAt: num(raw.createdAt, now),
    updatedAt: num(raw.updatedAt, now),
  };
}

function parseVariables(raw: unknown): VariableDef[] {
  return list(raw)
    .filter(isObj)
    .filter((v) => str(v.name))
    .map((v) => ({
      name: str(v.name),
      label: str(v.label) || undefined,
      defaultValue: str(v.defaultValue) || undefined,
      options: strings(v.options).length ? strings(v.options) : undefined,
      multiline: v.multiline === true || undefined,
    }));
}

function parseStep(raw: unknown): WorkflowStep | null {
  if (!isObj(raw)) return null;
  return {
    id: str(raw.id) || uid("s"),
    name: str(raw.name, "Agent"),
    role: role(raw.role),
    promptId: str(raw.promptId),
    pinnedVersion: typeof raw.pinnedVersion === "number" ? raw.pinnedVersion : null,
    outputKey: str(raw.outputKey),
  };
}

function parseWorkflow(raw: unknown): Workflow | null {
  if (!isObj(raw) || !str(raw.id) || typeof raw.name !== "string") return null;
  const now = Date.now();
  return {
    id: str(raw.id),
    name: raw.name,
    description: str(raw.description),
    tags: strings(raw.tags),
    favorite: raw.favorite === true,
    steps: uniqueIds(list(raw.steps).map(parseStep).filter((s): s is WorkflowStep => s !== null)),
    variables: parseVariables(raw.variables),
    createdAt: num(raw.createdAt, now),
    updatedAt: num(raw.updatedAt, now),
  };
}

function parseRun(raw: unknown): Run | null {
  if (!isObj(raw) || !str(raw.id)) return null;
  const now = Date.now();
  const values: Record<string, string> = {};
  if (isObj(raw.values)) {
    for (const [key, value] of Object.entries(raw.values)) {
      if (typeof value === "string") values[key] = value;
    }
  }
  const steps: RunStep[] = list(raw.steps)
    .filter(isObj)
    .map((s) => ({
      id: str(s.id) || uid("s"),
      name: str(s.name, "Agent"),
      role: role(s.role),
      promptId: str(s.promptId),
      promptVersion: num(s.promptVersion, 1),
      template: str(s.template),
      outputKey: str(s.outputKey),
      output: str(s.output),
      done: s.done === true,
    }));
  return {
    id: str(raw.id),
    title: str(raw.title, "Untitled run"),
    workflowId: str(raw.workflowId) || null,
    workflowName: str(raw.workflowName, "Workflow"),
    values,
    variables: parseVariables(raw.variables),
    steps: uniqueIds(steps),
    skippedStepIds: strings(raw.skippedStepIds),
    favorite: raw.favorite === true,
    createdAt: num(raw.createdAt, now),
    updatedAt: num(raw.updatedAt, now),
  };
}

function parseCollection<T extends { id: string }>(
  raw: unknown,
  parse: (item: unknown) => T | null,
): { items: T[]; invalid: number } {
  const seen = new Set<string>();
  const items: T[] = [];
  let invalid = 0;
  for (const entry of list(raw)) {
    const item = parse(entry);
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      items.push(item);
    } else invalid++;
  }
  return { items, invalid };
}

export function parseData(raw: unknown): { data: AppData; invalid: number } {
  if (!isObj(raw)) throw new Error("Expected a JSON object.");
  if (!["prompts", "workflows", "runs"].some((key) => Array.isArray(raw[key]))) {
    throw new Error("No prompts, workflows or runs found. Is this a StoryRelay export?");
  }
  const prompts = parseCollection(raw.prompts, parsePrompt);
  const workflows = parseCollection(raw.workflows, parseWorkflow);
  const runs = parseCollection(raw.runs, parseRun);
  return {
    data: { prompts: prompts.items, workflows: workflows.items, runs: runs.items },
    invalid: prompts.invalid + workflows.invalid + runs.invalid,
  };
}

export function parseBundle(text: string): { data: AppData; invalid: number } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("That is not valid JSON.");
  }
  if (isObj(raw) && typeof raw.formatVersion === "number" && raw.formatVersion > FORMAT_VERSION) {
    throw new Error("This file was made by a newer version of StoryRelay.");
  }
  return parseData(raw);
}

// ---------------------------------------------------------------------------
// Merging
// ---------------------------------------------------------------------------

export type ImportMode = "merge" | "copy" | "replace";

export interface ImportReport {
  added: number;
  updated: number;
  skipped: number;
}

function asCopies(current: AppData, incoming: AppData): AppData {
  const promptIds = new Map(incoming.prompts.map((p) => [p.id, uid("p")]));
  const workflowIds = new Map(incoming.workflows.map((w) => [w.id, uid("w")]));
  const taken = new Set([
    ...current.prompts.map((p) => p.title),
    ...current.workflows.map((w) => w.name),
    ...current.runs.map((r) => r.title),
  ]);
  const label = (name: string) => (taken.has(name) ? `${name} (imported)` : name);
  const mapPrompt = (id: string) => promptIds.get(id) ?? id;

  return {
    prompts: incoming.prompts.map((p) => ({ ...p, id: promptIds.get(p.id)!, title: label(p.title) })),
    workflows: incoming.workflows.map((w) => ({
      ...w,
      id: workflowIds.get(w.id)!,
      name: label(w.name),
      steps: w.steps.map((s) => ({ ...s, promptId: mapPrompt(s.promptId) })),
    })),
    runs: incoming.runs.map((r) => ({
      ...r,
      id: uid("r"),
      title: label(r.title),
      workflowId: r.workflowId ? (workflowIds.get(r.workflowId) ?? r.workflowId) : null,
      steps: r.steps.map((s) => ({ ...s, promptId: mapPrompt(s.promptId) })),
    })),
  };
}

export function mergeData(
  current: AppData,
  incoming: AppData,
  mode: ImportMode,
): { data: AppData; report: ImportReport } {
  const report: ImportReport = { added: 0, updated: 0, skipped: 0 };
  if (mode === "replace") {
    report.added = incoming.prompts.length + incoming.workflows.length + incoming.runs.length;
    return { data: incoming, report };
  }
  const source = mode === "copy" ? asCopies(current, incoming) : incoming;

  const merge = <T extends { id: string; updatedAt: number }>(mine: T[], theirs: T[]): T[] => {
    const byId = new Map(mine.map((item) => [item.id, item]));
    const fresh: T[] = [];
    for (const item of theirs) {
      const existing = byId.get(item.id);
      if (!existing) {
        fresh.push(item);
        report.added++;
      } else if (item.updatedAt > existing.updatedAt) {
        byId.set(item.id, item);
        report.updated++;
      } else report.skipped++;
    }
    return [...fresh, ...mine.map((item) => byId.get(item.id)!)];
  };

  return {
    data: {
      prompts: merge(current.prompts, source.prompts),
      workflows: merge(current.workflows, source.workflows),
      runs: merge(current.runs, source.runs),
    },
    report,
  };
}

// ---------------------------------------------------------------------------
// Markdown
// ---------------------------------------------------------------------------

export function runToMarkdown(run: Run, include: { prompts: boolean; outputs: boolean }): string {
  const lines: string[] = [`# ${run.title}`, "", `Workflow: ${run.workflowName}`, ""];
  const values = Object.entries(run.values).filter(([, v]) => v.trim());
  if (values.length) {
    lines.push("## Brief", "");
    for (const [key, value] of values) lines.push(`- **${key}**: ${value.replace(/\n/g, " ")}`);
    lines.push("");
  }
  run.steps.forEach((step, i) => {
    lines.push(`## ${i + 1}. ${step.name}`, "");
    if (include.prompts) {
      const prompt = compileRunStep(run.steps, i, run.values, run.variables);
      lines.push("### Prompt", "", "````text", prompt, "````", "");
    }
    if (include.outputs) {
      if (include.prompts) lines.push("### Output", "");
      lines.push(step.output.trim() || "_No output yet._", "");
    }
  });
  return lines.join("\n");
}
