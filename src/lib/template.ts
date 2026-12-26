import type { RunStep, VariableDef } from "@/types";

/**
 * Template syntax
 *   {{topic}}                    a variable
 *   {{tone|warm and curious}}    a variable with an inline fallback
 *
 * A variable whose name matches an earlier step's `outputKey` (or the special
 * `previous_output`) is a *hand-off*: it is filled with that agent's output.
 */
const VARIABLE_PATTERN = /\{\{\s*([A-Za-z_]\w*)\s*(?:\|([^{}]*))?\}\}/g;

export const PREVIOUS_OUTPUT = "previous_output";

export type TokenState = "filled" | "default" | "handoff" | "pending" | "missing";

export interface TemplateVariable {
  name: string;
  fallback?: string;
}

export type Segment =
  | { type: "text"; value: string }
  | {
      type: "var";
      name: string;
      value: string;
      state: TokenState;
      /** Human-readable origin of a hand-off, e.g. "Researcher". */
      from?: string;
    };

export type Resolver = (
  name: string,
  fallback: string | undefined,
) => { value: string; state: TokenState; from?: string };

export type RawPart =
  | { type: "text"; value: string }
  | { type: "var"; raw: string; name: string; fallback?: string };

export function tokenize(template: string): RawPart[] {
  const parts: RawPart[] = [];
  let last = 0;
  for (const match of template.matchAll(VARIABLE_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ type: "text", value: template.slice(last, start) });
    parts.push({ type: "var", raw: match[0], name: match[1], fallback: match[2]?.trim() });
    last = start + match[0].length;
  }
  if (last < template.length) parts.push({ type: "text", value: template.slice(last) });
  return parts;
}

/** Unique variables in order of first appearance. The first fallback found wins. */
export function extractVariables(...templates: string[]): TemplateVariable[] {
  const found = new Map<string, TemplateVariable>();
  for (const template of templates) {
    for (const part of tokenize(template)) {
      if (part.type !== "var") continue;
      const existing = found.get(part.name);
      if (!existing) found.set(part.name, { name: part.name, fallback: part.fallback });
      else if (existing.fallback === undefined) existing.fallback = part.fallback;
    }
  }
  return [...found.values()];
}

export function renderSegments(template: string, resolve: Resolver): Segment[] {
  return tokenize(template).map((part) => {
    if (part.type === "text") return part;
    return { type: "var", name: part.name, ...resolve(part.name, part.fallback) };
  });
}

export function segmentsToText(segments: Segment[]): string {
  return segments.map((s) => s.value).join("");
}

/** Resolver for plain "input" variables (no hand-offs). */
export function inputResolver(
  values: Record<string, string>,
  defs: VariableDef[] = [],
): Resolver {
  return (name, fallback) => {
    const value = values[name];
    if (value?.trim()) return { value, state: "filled" };
    const def = defs.find((d) => d.name === name)?.defaultValue;
    if (def) return { value: def, state: "default" };
    if (fallback !== undefined) return { value: fallback, state: "default" };
    return { value: `{{${name}}}`, state: "missing" };
  };
}

/** Compile the prompt for step `index` of a run, wiring in earlier outputs. */
export function resolveRunStep(
  steps: RunStep[],
  index: number,
  values: Record<string, string>,
  defs: VariableDef[],
): Segment[] {
  const step = steps[index];
  if (!step) return [];
  const fromInput = inputResolver(values, defs);

  return renderSegments(step.template, (name, fallback) => {
    let source: RunStep | undefined;
    if (name === PREVIOUS_OUTPUT) source = steps[index - 1];
    else source = steps.slice(0, index).reverse().find((s) => s.outputKey === name);

    if (!source) {
      if (name === PREVIOUS_OUTPUT && fallback === undefined) {
        return { value: `{{${name}}}`, state: "missing" };
      }
      return fromInput(name, fallback);
    }
    if (source.output.trim()) {
      return { value: source.output.trim(), state: "handoff", from: source.name };
    }
    return {
      value: fallback ?? `[Waiting for the ${source.name} output]`,
      state: "pending",
      from: source.name,
    };
  });
}

export function compileRunStep(
  steps: RunStep[],
  index: number,
  values: Record<string, string>,
  defs: VariableDef[],
): string {
  return segmentsToText(resolveRunStep(steps, index, values, defs));
}

export interface CrewVariable extends TemplateVariable {
  /** True when the template works without it (inline fallback or saved default). */
  optional: boolean;
  usedBy: string[];
}

/**
 * The variables a human has to (or may) fill for a list of steps, i.e. everything
 * that is not produced by an earlier step.
 */
export function collectInputVariables(
  steps: { name: string; outputKey: string; template: string }[],
  defs: VariableDef[] = [],
): CrewVariable[] {
  const produced = new Set<string>([PREVIOUS_OUTPUT]);
  const found = new Map<string, CrewVariable>();

  for (const step of steps) {
    for (const v of extractVariables(step.template)) {
      if (produced.has(v.name)) continue;
      const hasDefault = Boolean(defs.find((d) => d.name === v.name)?.defaultValue);
      const optional = v.fallback !== undefined || hasDefault;
      const existing = found.get(v.name);
      if (existing) {
        existing.usedBy.push(step.name);
        existing.fallback ??= v.fallback;
        // Required anywhere means required overall.
        existing.optional &&= optional;
      } else {
        found.set(v.name, { ...v, optional, usedBy: [step.name] });
      }
    }
    if (step.outputKey) produced.add(step.outputKey);
  }

  // Variables with saved definitions come first, in the order they were defined.
  const order = (name: string) => {
    const i = defs.findIndex((d) => d.name === name);
    return i === -1 ? defs.length : i;
  };
  return [...found.values()].sort((a, b) => order(a.name) - order(b.name));
}
