import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  CopyPlus,
  Download,
  GitFork,
  GripVertical,
  PencilLine,
  Play,
  Plus,
  Trash2,
  Workflow as WorkflowIcon,
} from "lucide-react";
import { CompiledPrompt, TokenLegend } from "@/components/CompiledPrompt";
import { allTags } from "@/components/FilterBar";
import { toast } from "@/components/toast";
import { AgentAvatar, Button, CopyButton, EmptyState, StarButton, TagInput } from "@/components/ui";
import { VariableFields } from "@/components/VariableFields";
import { ROLES, ROLE_IDS } from "@/data/roles";
import { downloadFile } from "@/lib/clipboard";
import { humanize, slugify, toKey, uid } from "@/lib/format";
import { serializeBundle, workflowPack } from "@/lib/io";
import { latestVersion, lintWorkflow, stepTemplate } from "@/lib/lint";
import { navigate } from "@/lib/router";
import { collectInputVariables, resolveRunStep, segmentsToText, type CrewVariable } from "@/lib/template";
import { actions, getData, useStore } from "@/store/store";
import type { Prompt, RoleId, RunStep, VariableDef, Workflow, WorkflowStep } from "@/types";
import { cn } from "@/utils/cn";

export function WorkflowEditor({ id }: { id: string }) {
  const workflow = useStore((s) => s.data.workflows.find((w) => w.id === id));
  if (!workflow) {
    return (
      <EmptyState icon={WorkflowIcon} title="Workflow not found">
        <a className="text-accent underline" href="#/workflows">Back to workflows</a>
      </EmptyState>
    );
  }
  return <Editor key={id} workflow={workflow} />;
}

function uniqueKey(base: string, steps: WorkflowStep[]) {
  let key = base;
  for (let n = 2; steps.some((s) => s.outputKey === key); n++) key = `${base}_${n}`;
  return key;
}

function starterPrompt(role: RoleId) {
  return actions.createPrompt({
    title: `${ROLES[role].label} prompt`,
    role,
    description: "Starter prompt. Make it yours.",
    body: `You are the ${ROLES[role].label} on a story team.

Story idea: {{topic}}
Tone: {{tone|warm and curious}}

Work from the previous agent:
---
{{previous_output|Nothing yet. Start from the story idea.}}
---

Deliver:
1. `,
  });
}

/** Adapt workflow steps into the shape the template engine resolves. */
function previewSteps(steps: WorkflowStep[], prompts: Prompt[]): RunStep[] {
  return steps.map((s) => {
    const resolved = stepTemplate(s, prompts);
    return {
      ...s,
      promptVersion: resolved?.version.version ?? 0,
      template: resolved?.version.body ?? "",
      output: "",
      done: false,
    };
  });
}

function Editor({ workflow }: { workflow: Workflow }) {
  const prompts = useStore((s) => s.data.prompts);
  const workflows = useStore((s) => s.data.workflows);
  const drafts = useStore((s) => s.drafts);
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string>();
  const [testValues, setTestValues] = useState<Record<string, string>>({});

  const update = (patch: Partial<Workflow>) => actions.updateWorkflow(workflow.id, patch);
  const { steps } = workflow;
  const issues = lintWorkflow(workflow, prompts);
  const compiledSteps = previewSteps(steps, prompts);
  const variables = collectInputVariables(compiledSteps, workflow.variables);
  const previewIndex = Math.max(0, steps.findIndex((s) => s.id === previewId));
  const segments = resolveRunStep(compiledSteps, previewIndex, testValues, workflow.variables);

  const setStep = (stepId: string, patch: Partial<WorkflowStep>) =>
    update({ steps: steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)) });

  const move = (from: number, to: number) => {
    if (to < 0 || to >= steps.length || from === to) return;
    const next = [...steps];
    next.splice(to, 0, ...next.splice(from, 1));
    update({ steps: next });
  };

  const addStep = (role: RoleId) => {
    const existing = prompts
      .filter((p) => p.role === role)
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt)[0];
    const promptId = existing?.id ?? starterPrompt(role);
    const step: WorkflowStep = {
      id: uid("s"),
      name: ROLES[role].label,
      role,
      promptId,
      pinnedVersion: null,
      outputKey: uniqueKey(ROLES[role].outputKey, steps),
    };
    update({ steps: [...steps, step] });
    if (!existing) toast(`Created a starter prompt for ${ROLES[role].label}`);
  };

  const removeStep = (stepId: string) => {
    const index = steps.findIndex((s) => s.id === stepId);
    const removed = steps[index];
    update({ steps: steps.filter((s) => s.id !== stepId) });
    toast(`Removed ${removed.name}`, {
      action: {
        label: "Undo",
        run: () => {
          const current = getData().workflows.find((w) => w.id === workflow.id);
          if (!current) return;
          const next = [...current.steps];
          next.splice(index, 0, removed);
          actions.updateWorkflow(workflow.id, { steps: next });
        },
      },
    });
  };

  return (
    <div className="mx-auto max-w-7xl">
      <a href="#/workflows" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-ink">
        <ChevronLeft className="size-3.5" /> Workflows
      </a>

      <header className="mb-6 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 basis-80 items-center gap-1">
            <StarButton active={workflow.favorite} label={workflow.name} onToggle={() => update({ favorite: !workflow.favorite })} />
            <input
              aria-label="Workflow name"
              value={workflow.name}
              placeholder="Workflow name"
              onChange={(e) => update({ name: e.target.value })}
              className="font-display min-w-0 flex-1 rounded-md bg-transparent px-1 text-2xl outline-none focus:bg-raised sm:text-3xl"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Play} disabled={!steps.length} onClick={() => navigate(`/launch/${workflow.id}`)}>
              Run
            </Button>
            <Button
              icon={Download}
              title="Download this workflow and its prompts as JSON"
              onClick={() => {
                downloadFile(`${slugify(workflow.name)}.storyrelay.json`, serializeBundle(workflowPack(getData(), workflow.id)), "application/json");
                toast("Workflow pack exported");
              }}
            >
              Share pack
            </Button>
            <Button
              icon={CopyPlus}
              onClick={() => {
                const copy = actions.duplicateWorkflow(workflow.id);
                if (copy) navigate(`/workflows/${copy}`);
                toast("Workflow duplicated");
              }}
            >
              Duplicate
            </Button>
            <Button
              variant="danger"
              icon={Trash2}
              aria-label="Delete workflow"
              title="Delete workflow"
              onClick={() => {
                const undo = actions.deleteWorkflow(workflow.id);
                navigate("/workflows");
                toast("Workflow deleted. Past runs are kept.", { action: { label: "Undo", run: undo } });
              }}
            />
          </div>
        </div>
        <textarea
          aria-label="Description"
          rows={2}
          className="field resize-none"
          placeholder="What is this crew for?"
          value={workflow.description}
          onChange={(e) => update({ description: e.target.value })}
        />
        <TagInput tags={workflow.tags} onChange={(tags) => update({ tags })} suggestions={allTags(workflows)} />
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <section aria-label="Agent pipeline">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="eyebrow">Pipeline · {steps.length} agents</h2>
            {steps.length > 0 && issues.length === 0 && (
              <span className="flex items-center gap-1 text-xs text-ok">
                <CheckCircle2 className="size-3.5" /> Hand-offs check out
              </span>
            )}
          </div>

          {issues.length > 0 && (
            <ul className="mb-3 space-y-1 rounded-xl border border-warn/40 bg-warn/10 p-3 text-xs">
              {issues.map((issue, i) => (
                <li key={i} className="flex gap-2">
                  <AlertTriangle className={cn("mt-0.5 size-3.5 shrink-0", issue.level === "error" ? "text-danger" : "text-warn")} />
                  {issue.message}
                </li>
              ))}
            </ul>
          )}

          <ol>
            {steps.map((step, index) => {
              const resolved = stepTemplate(step, prompts);
              return (
                <li
                  key={step.id}
                  draggable={armed === step.id}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", step.id);
                    setDrag({ from: index, over: index });
                  }}
                  onDragOver={(e) => {
                    if (!drag) return;
                    e.preventDefault();
                    if (drag.over !== index) setDrag({ ...drag, over: index });
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag) move(drag.from, index);
                  }}
                  onDragEnd={() => {
                    setDrag(null);
                    setArmed(null);
                  }}
                >
                  <div
                    className={cn(
                      "card p-3 transition sm:p-4",
                      drag?.from === index && "opacity-40",
                      drag && drag.over === index && drag.from !== index && "border-accent",
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="cursor-grab text-faint active:cursor-grabbing"
                        title="Drag to reorder"
                        onMouseDown={() => setArmed(step.id)}
                        onMouseUp={() => setArmed(null)}
                      >
                        <GripVertical className="size-4" />
                      </span>
                      <AgentAvatar role={step.role} />
                      <div className="min-w-0 flex-1">
                        <div className="eyebrow">Step {index + 1}</div>
                        <input
                          aria-label={`Name of step ${index + 1}`}
                          value={step.name}
                          onChange={(e) => setStep(step.id, { name: e.target.value })}
                          className="w-full rounded bg-transparent text-sm font-semibold outline-none focus:bg-raised"
                        />
                      </div>
                      <Button size="sm" variant="ghost" icon={ArrowUp} aria-label="Move up" disabled={index === 0} onClick={() => move(index, index - 1)} />
                      <Button size="sm" variant="ghost" icon={ArrowDown} aria-label="Move down" disabled={index === steps.length - 1} onClick={() => move(index, index + 1)} />
                      <Button size="sm" variant="danger" icon={Trash2} aria-label={`Remove ${step.name}`} onClick={() => removeStep(step.id)} />
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-6">
                      <label className="text-[11px] text-muted sm:col-span-3">
                        Agent type
                        <select
                          className="field mt-1 !text-xs"
                          value={step.role}
                          onChange={(e) => setStep(step.id, { role: e.target.value as RoleId })}
                        >
                          {ROLE_IDS.map((r) => (
                            <option key={r} value={r}>
                              {ROLES[r].label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-[11px] text-muted sm:col-span-3">
                        Output key
                        <input
                          className="field mt-1 !text-xs font-mono"
                          value={step.outputKey}
                          onChange={(e) => setStep(step.id, { outputKey: toKey(e.target.value) })}
                        />
                      </label>
                      <label className="text-[11px] text-muted sm:col-span-4">
                        Prompt template
                        <select
                          className="field mt-1 !text-xs"
                          value={resolved ? step.promptId : ""}
                          onChange={(e) => setStep(step.id, { promptId: e.target.value, pinnedVersion: null })}
                        >
                          {!resolved && <option value="">Choose a prompt…</option>}
                          {[...prompts]
                            .sort((a, b) => Number(b.role === step.role) - Number(a.role === step.role) || a.title.localeCompare(b.title))
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.title} ({ROLES[p.role].label})
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="text-[11px] text-muted sm:col-span-2">
                        Version
                        <select
                          className="field mt-1 !text-xs"
                          disabled={!resolved}
                          value={step.pinnedVersion ?? "latest"}
                          onChange={(e) => setStep(step.id, { pinnedVersion: e.target.value === "latest" ? null : Number(e.target.value) })}
                        >
                          <option value="latest">Latest{resolved ? ` (v${latestVersion(resolved.prompt).version})` : ""}</option>
                          {resolved &&
                            [...resolved.prompt.versions].reverse().map((v) => (
                              <option key={v.version} value={v.version}>
                                Pin v{v.version}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>
                    {resolved && drafts[step.promptId] !== undefined && (
                      <p className="mt-2 rounded-md bg-warn/10 px-2 py-1 text-[11px] text-warn">
                        This prompt has an unsaved draft. Runs use the last saved version until you save it.
                      </p>
                    )}
                    {resolved && (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <p className="min-w-0 flex-1 truncate text-xs text-faint">{resolved.prompt.description}</p>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={GitFork}
                          title="Copy this prompt for this step only, so edits don't affect other workflows"
                          onClick={() => {
                            const copy = actions.duplicatePrompt(step.promptId);
                            if (!copy) return;
                            actions.updatePrompt(copy, { title: `${resolved.prompt.title} (${workflow.name})` });
                            setStep(step.id, { promptId: copy, pinnedVersion: null });
                            toast("This step now has its own copy of the prompt");
                          }}
                        >
                          Fork
                        </Button>
                        <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => navigate(`/prompts/${step.promptId}`)}>
                          Edit prompt
                        </Button>
                      </div>
                    )}
                  </div>
                  {index < steps.length - 1 && (
                    <div className="flex items-center gap-2 py-1 pl-9 text-[11px] text-faint">
                      <span className="h-6 w-px bg-line-strong" />
                      hands off <code className="tok tok-handoff px-1 font-mono">{`{{${step.outputKey || "previous_output"}}}`}</code>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="mt-3 rounded-2xl border border-dashed border-line p-3">
            <div className="eyebrow mb-2">Add an agent</div>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_IDS.map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => addStep(role)}
                  className="flex items-center gap-1.5 rounded-lg border border-line py-1 pr-2.5 pl-1 text-xs text-muted transition hover:border-line-strong hover:text-ink"
                >
                  <AgentAvatar role={role} size="sm" className="!size-5 !rounded-md" />
                  {ROLES[role].label}
                  <Plus className="size-3" />
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="space-y-6">
          <section className="card overflow-hidden" aria-label="Live preview">
            <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
              <h2 className="eyebrow flex-1">Live preview</h2>
              <select
                aria-label="Step to preview"
                className="field !w-auto !py-1 !text-xs"
                value={steps[previewIndex]?.id ?? ""}
                onChange={(e) => setPreviewId(e.target.value)}
              >
                {steps.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {s.name}
                  </option>
                ))}
              </select>
              <CopyButton text={segmentsToText(segments)} label="Copy" what="Preview" disabled={!steps.length} />
            </div>
            {steps.length ? (
              <>
                <details className="border-b border-line px-4 py-2">
                  <summary className="text-xs text-muted">Try test values (not saved)</summary>
                  <div className="py-3">
                    <VariableFields idPrefix="test" variables={variables} defs={workflow.variables} values={testValues} onChange={setTestValues} />
                  </div>
                </details>
                <div className="max-h-96 overflow-y-auto bg-bg">
                  <CompiledPrompt segments={segments} />
                </div>
                <div className="border-t border-line px-3 py-2">
                  <TokenLegend segments={segments} />
                </div>
              </>
            ) : (
              <p className="p-4 text-sm text-muted">Add an agent to preview its prompt.</p>
            )}
          </section>

          <VariableSettings variables={variables} workflow={workflow} />
        </div>
      </div>
    </div>
  );
}

function VariableSettings({ variables, workflow }: { variables: CrewVariable[]; workflow: Workflow }) {
  const upsert = (name: string, patch: Partial<VariableDef>) => {
    const exists = workflow.variables.some((v) => v.name === name);
    actions.updateWorkflow(workflow.id, {
      variables: exists
        ? workflow.variables.map((v) => (v.name === name ? { ...v, ...patch } : v))
        : [...workflow.variables, { name, ...patch }],
    });
  };

  return (
    <section className="card p-4" aria-label="Variable settings">
      <h2 className="eyebrow">Variables · detected from the prompts</h2>
      <p className="mt-1 mb-3 text-xs text-muted">Set labels, defaults and quick-pick options. New runs copy these settings.</p>
      {variables.length === 0 && <p className="text-sm text-muted">No input variables yet.</p>}
      <div className="space-y-1.5">
        {variables.map((v) => {
          const def = workflow.variables.find((d) => d.name === v.name);
          return (
            <details key={v.name} className="rounded-lg border border-line px-3 py-2">
              <summary className="flex items-center gap-2 text-xs">
                <code className="tok tok-filled px-1 font-mono">{`{{${v.name}}}`}</code>
                <span className="min-w-0 flex-1 truncate text-muted">
                  {def?.defaultValue ? `default: ${def.defaultValue}` : v.fallback !== undefined ? "has fallback" : "required"}
                </span>
                <span className="shrink-0 text-faint">
                  {v.usedBy.length} step{v.usedBy.length === 1 ? "" : "s"}
                </span>
              </summary>
              <div className="mt-3 grid gap-2 pb-1">
                <label className="text-[11px] text-muted">
                  Label
                  <input className="field mt-1 !text-xs" value={def?.label ?? ""} placeholder={humanize(v.name)} onChange={(e) => upsert(v.name, { label: e.target.value })} />
                </label>
                <label className="text-[11px] text-muted">
                  Default value
                  <input className="field mt-1 !text-xs" value={def?.defaultValue ?? ""} placeholder={v.fallback || "None"} onChange={(e) => upsert(v.name, { defaultValue: e.target.value })} />
                </label>
                <label className="text-[11px] text-muted">
                  Quick-pick options (comma separated)
                  <input
                    key={def?.options?.join(",")}
                    className="field mt-1 !text-xs"
                    defaultValue={def?.options?.join(", ") ?? ""}
                    onBlur={(e) => {
                      const options = e.target.value.split(",").map((o) => o.trim()).filter(Boolean);
                      if (options.join() !== (def?.options ?? []).join()) upsert(v.name, { options: [...new Set(options)] });
                    }}
                    onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  />
                </label>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
