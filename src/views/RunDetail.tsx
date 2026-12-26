import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  CopyPlus,
  Download,
  Eraser,
  History,
  NotebookPen,
  Package,
  PencilLine,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { CompiledPrompt, TokenLegend } from "@/components/CompiledPrompt";
import { toast } from "@/components/toast";
import { AgentAvatar, Button, CopyButton, EmptyState, ProgressBar, StarButton } from "@/components/ui";
import { VariableFields } from "@/components/VariableFields";
import { downloadFile } from "@/lib/clipboard";
import { slugify, tokenEstimate, wordCount } from "@/lib/format";
import { runToMarkdown } from "@/lib/io";
import { navigate } from "@/lib/router";
import { collectInputVariables, compileRunStep, resolveRunStep, segmentsToText } from "@/lib/template";
import { buildWorksheet } from "@/lib/worksheets";
import { actions, staleStepCount, useStore } from "@/store/store";
import type { Run } from "@/types";
import { cn } from "@/utils/cn";

const BUNDLE = "bundle";

export function RunDetail({ id }: { id: string }) {
  const run = useStore((s) => s.data.runs.find((r) => r.id === id));
  if (!run) {
    return (
      <EmptyState icon={History} title="Run not found">
        It may have been deleted. <a className="text-accent underline" href="#/runs">Back to run history</a>
      </EmptyState>
    );
  }
  return <RunWorkspace run={run} />;
}

function RunWorkspace({ run }: { run: Run }) {
  const workflows = useStore((s) => s.data.workflows);
  const prompts = useStore((s) => s.data.prompts);
  const [activeId, setActiveId] = useState(() => run.steps.find((s) => !s.done)?.id ?? BUNDLE);
  const [collapse, setCollapse] = useState(true);
  const stepper = useRef<HTMLOListElement>(null);

  // Keep the current agent visible when the stepper scrolls sideways on small screens.
  useEffect(() => {
    const list = stepper.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!list || !current) return;
    const overflow = current.getBoundingClientRect().right - list.getBoundingClientRect().right;
    const underflow = list.getBoundingClientRect().left - current.getBoundingClientRect().left;
    if (overflow > 0) list.scrollLeft += overflow + 8;
    else if (underflow > 0) list.scrollLeft -= underflow + 8;
  }, [activeId]);

  const done = run.steps.filter((s) => s.done).length;
  const index = run.steps.findIndex((s) => s.id === activeId);
  const stale = staleStepCount(run, workflows, prompts);
  const variables = collectInputVariables(run.steps, run.variables);
  const workflow = workflows.find((w) => w.id === run.workflowId);
  const file = slugify(run.title);

  const allPrompts = () =>
    run.steps
      .map((s, i) => `===== ${i + 1}. ${s.name.toUpperCase()} =====\n\n${compileRunStep(run.steps, i, run.values, run.variables)}`)
      .join("\n\n");

  const remove = () => {
    const undo = actions.deleteRun(run.id);
    navigate("/runs");
    toast("Run deleted", { action: { label: "Undo", run: undo } });
  };

  return (
    <div className="mx-auto max-w-7xl">
      <nav className="mb-3 flex items-center gap-1.5 text-xs text-muted">
        <a href="#/runs" className="flex items-center gap-1 hover:text-ink">
          <ChevronLeft className="size-3.5" /> Run history
        </a>
        <span className="text-faint">/</span>
        {workflow ? (
          <a href={`#/workflows/${workflow.id}`} className="truncate hover:text-ink">
            {workflow.name}
          </a>
        ) : (
          <span className="truncate">{run.workflowName} (deleted)</span>
        )}
      </nav>

      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-80 items-center gap-1">
          <StarButton active={run.favorite} label={run.title} onToggle={() => actions.updateRun(run.id, { favorite: !run.favorite })} />
          <input
            aria-label="Run title"
            value={run.title}
            onChange={(e) => actions.updateRun(run.id, { title: e.target.value })}
            className="font-display min-w-0 flex-1 rounded-md bg-transparent px-1 text-2xl outline-none focus:bg-raised"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={allPrompts} label="Copy all prompts" what="All prompts" />
          <Button
            size="sm"
            icon={Download}
            onClick={() => downloadFile(`${file}.md`, runToMarkdown(run, { prompts: true, outputs: true }), "text/markdown")}
          >
            Markdown
          </Button>
          <Button
            size="sm"
            icon={CopyPlus}
            onClick={() => {
              const copy = actions.duplicateRun(run.id);
              if (copy) navigate(`/runs/${copy}`);
              toast("Run duplicated");
            }}
          >
            Duplicate
          </Button>
          <Button size="sm" variant="danger" icon={Trash2} aria-label="Delete run" title="Delete run" onClick={remove} />
        </div>
      </header>

      <div className="mb-5 flex items-center gap-3">
        <ProgressBar value={done} total={run.steps.length} />
        <span className="shrink-0 text-xs text-muted">
          {done} of {run.steps.length} handed off
        </span>
      </div>

      {stale > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
          <span>
            The workflow or its prompts changed since this snapshot ({stale} step{stale === 1 ? "" : "s"}). Your outputs are
            kept if you update.
          </span>
          <Button
            size="sm"
            icon={RefreshCw}
            onClick={() => {
              const undo = actions.syncRun(run.id);
              toast("Run updated to the latest prompts", { action: { label: "Undo", run: undo } });
            }}
          >
            Update prompts
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="card p-4 lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] lg:overflow-y-auto">
          <h2 className="eyebrow mb-3">The brief</h2>
          <VariableFields
            idPrefix="run"
            variables={variables}
            defs={run.variables}
            values={run.values}
            onChange={(values) => actions.updateRun(run.id, { values })}
          />
        </aside>

        <div className="min-w-0">
          <ol ref={stepper} className="mb-4 flex gap-1 overflow-x-auto pb-1 lg:flex-wrap lg:gap-y-2" aria-label="Relay steps">
            {run.steps.map((step, i) => (
              <li key={step.id} className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-current={step.id === activeId ? "step" : undefined}
                  onClick={() => setActiveId(step.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl border py-1.5 pr-3 pl-1.5 text-left transition",
                    step.id === activeId ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong",
                  )}
                >
                  <span className="relative">
                    <AgentAvatar role={step.role} size="sm" />
                    {step.done && (
                      <span className="absolute -right-1 -bottom-1 flex size-3.5 items-center justify-center rounded-full bg-ok text-bg">
                        <Check className="size-2.5" strokeWidth={3.5} />
                      </span>
                    )}
                  </span>
                  <span className="text-xs">
                    <span className="block font-medium whitespace-nowrap">{step.name}</span>
                    <span className="block text-[10px] text-faint">
                      {step.done ? "Done" : step.output.trim() ? "Draft output" : `Step ${i + 1}`}
                    </span>
                  </span>
                </button>
                <ArrowRight className="size-3 text-faint" aria-hidden />
              </li>
            ))}
            <li className="flex shrink-0">
              <button
                type="button"
                aria-current={activeId === BUNDLE ? "step" : undefined}
                onClick={() => setActiveId(BUNDLE)}
                className={cn(
                  "flex min-h-[2.75rem] items-center gap-2 rounded-xl border px-3 text-xs font-medium transition",
                  activeId === BUNDLE ? "border-accent bg-accent-soft" : "border-dashed border-line-strong text-muted hover:text-ink",
                )}
              >
                <Package className="size-4" /> Final bundle
              </button>
            </li>
          </ol>

          {index >= 0 ? (
            <StepWorkspace
              key={activeId}
              run={run}
              index={index}
              collapse={collapse}
              onToggleCollapse={() => setCollapse(!collapse)}
              onNext={() => setActiveId(run.steps[index + 1]?.id ?? BUNDLE)}
            />
          ) : (
            <Bundle run={run} />
          )}
        </div>
      </div>
    </div>
  );
}

function StepWorkspace({
  run,
  index,
  collapse,
  onToggleCollapse,
  onNext,
}: {
  run: Run;
  index: number;
  collapse: boolean;
  onToggleCollapse: () => void;
  onNext: () => void;
}) {
  const step = run.steps[index];
  const prompt = useStore((s) => s.data.prompts.find((p) => p.id === step.promptId));
  const segments = resolveRunStep(run.steps, index, run.values, run.variables);
  const compiled = segmentsToText(segments);
  const missing = [...new Set(segments.flatMap((s) => (s.type === "var" && s.state === "missing" ? [s.name] : [])))];
  const waiting = [...new Set(segments.flatMap((s) => (s.type === "var" && s.state === "pending" ? [s.from] : [])))];
  const hasHandoff = segments.some((s) => s.type === "var" && s.state === "handoff");
  const next = run.steps[index + 1];
  const hasOutput = Boolean(step.output.trim());

  const setOutput = (output: string) =>
    actions.updateRunStep(run.id, step.id, output.trim() ? { output } : { output, done: false });

  /** What the worksheet should assume: your input, else this prompt's or the workflow's defaults. */
  const effectiveValues = () => {
    const result: Record<string, string> = {};
    for (const def of run.variables) if (def.defaultValue) result[def.name] = def.defaultValue;
    for (const s of segments) {
      if (s.type === "var" && (s.state === "filled" || s.state === "default")) result[s.name] = s.value;
    }
    for (const [name, value] of Object.entries(run.values)) if (value.trim()) result[name] = value;
    return result;
  };

  const handOff = () => {
    if (!hasOutput) return;
    actions.updateRunStep(run.id, step.id, { done: true });
    toast(next ? `Handed off to ${next.name}` : "Relay complete. Your bundle is ready.");
    onNext();
  };

  return (
    <div className="animate-rise grid grid-cols-1 items-start gap-4 2xl:grid-cols-2">
      <section className="card min-w-0 overflow-hidden" aria-label="Compiled prompt">
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
          <AgentAvatar role={step.role} />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Prompt for {step.name}</h2>
            <div className="truncate text-xs text-muted">
              {prompt ? prompt.title : "Prompt deleted (snapshot kept)"} · v{step.promptVersion} · ~{tokenEstimate(compiled)} tokens
            </div>
          </div>
          {prompt && (
            <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => navigate(`/prompts/${prompt.id}`)}>
              Edit
            </Button>
          )}
          <CopyButton text={compiled} label="Copy prompt" what="Prompt" variant="primary" disabled={!step.template} />
        </div>

        {(missing.length > 0 || waiting.length > 0) && (
          <div className="space-y-0.5 border-b border-line bg-warn/10 px-4 py-2 text-xs">
            {missing.length > 0 && <div>Fill in the brief: {missing.join(", ")}.</div>}
            {waiting.length > 0 && <div>Not handed off yet: {waiting.join(", ")}. A placeholder or fallback is used.</div>}
          </div>
        )}

        <div className="max-h-[55vh] overflow-y-auto bg-bg">
          {step.template ? (
            <CompiledPrompt segments={segments} collapse={collapse} />
          ) : (
            <p className="p-4 text-sm text-muted">This step had no prompt when the run started. Fix the workflow, then update prompts.</p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2">
          <TokenLegend segments={segments} />
          {hasHandoff && (
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted">
              <input type="checkbox" className="accent-[var(--accent)]" checked={collapse} onChange={onToggleCollapse} />
              Collapse long hand-offs (copy is always full)
            </label>
          )}
        </div>
      </section>

      <section className="card min-w-0 overflow-hidden" aria-label="Agent output">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold">Output</h2>
            <div className="text-xs text-muted">
              Becomes <code className="tok tok-handoff px-1 font-mono">{`{{${step.outputKey || "previous_output"}}}`}</code> for later agents
            </div>
          </div>
          {hasOutput ? (
            <>
              <CopyButton text={step.output} label="Copy output" what="Output" />
              <Button
                size="sm"
                variant="ghost"
                icon={Eraser}
                onClick={() => {
                  const previous = { output: step.output, done: step.done };
                  setOutput("");
                  toast("Output cleared", {
                    action: { label: "Undo", run: () => actions.updateRunStep(run.id, step.id, previous) },
                  });
                }}
              >
                Clear
              </Button>
            </>
          ) : (
            <Button size="sm" icon={NotebookPen} onClick={() => setOutput(buildWorksheet(step.role, effectiveValues()))}>
              Blank worksheet
            </Button>
          )}
        </div>
        <textarea
          value={step.output}
          onChange={(e) => setOutput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              handOff();
            }
          }}
          aria-label={`Output from ${step.name}`}
          placeholder={`1. Copy the prompt.\n2. Run it in any AI tool, or do the work yourself.\n3. Paste the result here.\n\nIt is saved as you type.`}
          className="block h-[45vh] min-h-64 w-full resize-y bg-bg p-4 font-mono text-[13px] leading-relaxed outline-none placeholder:text-faint"
        />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2">
          <span className="text-[11px] text-faint">{wordCount(step.output)} words · ⌘/Ctrl + Enter to hand off</span>
          <div className="flex gap-2">
            {step.done && (
              <Button size="sm" variant="ghost" onClick={() => actions.updateRunStep(run.id, step.id, { done: false })}>
                Reopen
              </Button>
            )}
            <Button size="sm" variant="primary" disabled={!hasOutput} onClick={handOff}>
              {step.done ? "Next" : next ? "Mark done & hand off" : "Mark done"}
              <ArrowRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}

function Bundle({ run }: { run: Run }) {
  const ready = run.steps.filter((s) => s.output.trim());
  const everything = () => ready.map((s) => `## ${s.name}\n\n${s.output.trim()}`).join("\n\n");

  if (!ready.length) {
    return (
      <EmptyState icon={Package} title="Nothing to bundle yet">
        Paste outputs into the steps and they collect here, ready to copy or download.
      </EmptyState>
    );
  }
  return (
    <div className="animate-rise space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-display text-lg">Final bundle</h2>
          <p className="text-xs text-muted">
            {ready.length} of {run.steps.length} outputs · {wordCount(everything())} words
          </p>
        </div>
        <div className="flex gap-2">
          <CopyButton text={everything} label="Copy everything" what="Bundle" variant="primary" />
          <Button
            size="sm"
            icon={Download}
            onClick={() =>
              downloadFile(`${slugify(run.title)}-outputs.md`, runToMarkdown(run, { prompts: false, outputs: true }), "text/markdown")
            }
          >
            Outputs .md
          </Button>
        </div>
      </div>
      {ready.map((step) => (
        <article key={step.id} className="card overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line p-3">
            <AgentAvatar role={step.role} size="sm" />
            <h3 className="flex-1 text-sm font-semibold">{step.name}</h3>
            <CopyButton text={step.output} what={`${step.name} output`} />
          </div>
          <pre className="max-h-80 overflow-y-auto p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap">{step.output}</pre>
        </article>
      ))}
    </div>
  );
}
