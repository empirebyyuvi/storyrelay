import { useEffect, useState } from "react";
import { ArrowRight, Check, ChevronRight, ClipboardPaste, Copy, Lightbulb, Play, Plus, Users } from "lucide-react";
import { AgentAvatar, Button, CrewChain, ProgressBar } from "@/components/ui";
import { toast } from "@/components/toast";
import { ROLES, ROLE_IDS } from "@/data/roles";
import { timeAgo, truncate } from "@/lib/format";
import { stepTemplate } from "@/lib/lint";
import { navigate } from "@/lib/router";
import { actions, useStore } from "@/store/store";
import type { Prompt, RoleId, WorkflowStep } from "@/types";
import { cn } from "@/utils/cn";

const CUSTOM = "custom-crew";
const DEFAULT_ROLES: RoleId[] = ["researcher", "scriptwriter", "storyboard", "editor", "packaging"];
const TONES = ["warm and curious", "playful and direct", "calm documentary", "bold and punchy"];
const DURATIONS = ["45 seconds", "3 minutes", "8 minutes", "30 minutes"];
const EXAMPLES = [
  "Why old libraries smell the way they do",
  "A beginner's week of learning to mend clothes",
  "How a small town decides where to plant its trees",
];

/** Survives navigating away and back, without persisting to disk. */
const memory = { idea: "", tone: "", duration: "", audience: "" };

function favouriteFirst(prompts: Prompt[]) {
  return [...prompts].sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt);
}

function Chips({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const custom = value && !options.includes(value) ? value : "";
  return (
    <fieldset>
      <legend className="eyebrow mb-1.5">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(value === option ? "" : option)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs transition",
              value === option
                ? "border-accent bg-accent-soft text-accent"
                : "border-line text-muted hover:border-line-strong hover:text-ink",
            )}
          >
            {option}
          </button>
        ))}
        <input
          aria-label={`Custom ${label.toLowerCase()}`}
          placeholder="custom…"
          value={custom}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "w-28 rounded-full border border-dashed bg-transparent px-2.5 py-1 text-xs outline-none placeholder:text-faint focus:border-accent",
            custom ? "border-accent text-accent" : "border-line",
          )}
        />
      </div>
    </fieldset>
  );
}

export function Launchpad({ workflowId }: { workflowId?: string }) {
  const workflows = useStore((s) => s.data.workflows);
  const prompts = useStore((s) => s.data.prompts);
  const runs = useStore((s) => s.data.runs);

  const ordered = [...workflows].sort((a, b) => Number(b.favorite) - Number(a.favorite));
  const [selected, setSelected] = useState(() => workflowId ?? ordered[0]?.id ?? CUSTOM);
  const [idea, setIdea] = useState(memory.idea);
  const [tone, setTone] = useState(memory.tone);
  const [duration, setDuration] = useState(memory.duration);
  const [audience, setAudience] = useState(memory.audience);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [crew, setCrew] = useState<RoleId[]>(DEFAULT_ROLES);
  const [picks, setPicks] = useState<Partial<Record<RoleId, string>>>({});

  useEffect(() => {
    if (workflowId) setSelected(workflowId);
  }, [workflowId]);
  useEffect(() => {
    Object.assign(memory, { idea, tone, duration, audience });
  }, [idea, tone, duration, audience]);

  const workflow = workflows.find((w) => w.id === selected);
  const custom = !workflow;

  const availableRoles = ROLE_IDS.filter((r) => prompts.some((p) => p.role === r));
  const customSteps: WorkflowStep[] = availableRoles
    .filter((r) => crew.includes(r))
    .map((role) => {
      const options = favouriteFirst(prompts.filter((p) => p.role === role));
      const promptId = options.find((p) => p.id === picks[role])?.id ?? options[0].id;
      return { id: `s_${role}`, name: ROLES[role].label, role, promptId, pinnedVersion: null, outputKey: ROLES[role].outputKey };
    });

  const activeSteps = custom ? customSteps : workflow.steps.filter((s) => !skipped.includes(s.id));
  const toneOptions = workflow?.variables.find((v) => v.name === "tone")?.options ?? TONES;
  const durationDef = workflow?.variables.find((v) => v.name === "duration");
  const durationOptions = durationDef?.options ?? DURATIONS;
  const canStart = idea.trim().length > 0 && activeSteps.length > 0;

  const start = () => {
    if (!canStart) {
      toast(idea.trim() ? "Add at least one agent to the crew." : "Type a story idea first.", { tone: "error" });
      return;
    }
    const values: Record<string, string> = { topic: idea.trim() };
    if (tone) values.tone = tone;
    if (duration) values.duration = duration;
    if (audience.trim()) values.audience = audience.trim();

    let target = workflow?.id;
    if (!target) {
      target = actions.createWorkflow({
        name: `Crew: ${truncate(idea, 42)}`,
        description: "Assembled from the Launchpad. Edit it and reuse it for your next idea.",
        tags: ["custom-crew"],
        steps: customSteps,
        variables: [
          { name: "topic", label: "Story idea", multiline: true },
          { name: "tone", options: TONES },
          { name: "duration", defaultValue: "5 minutes", options: DURATIONS },
          { name: "audience" },
          { name: "platform", defaultValue: "YouTube" },
        ],
      });
      toast("Crew saved as a reusable workflow");
    }
    const runId = actions.createRun(target, values, truncate(idea, 70), custom ? [] : skipped);
    if (runId) {
      Object.assign(memory, { idea: "", tone: "", duration: "", audience: "" });
      navigate(`/runs/${runId}`);
    }
  };

  const recent = [...runs].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-6">
        <h1 className="font-display text-3xl leading-tight sm:text-4xl">
          One story idea. <span className="text-accent italic">A whole crew.</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted sm:text-base">
          Brief your agents once, then relay each answer into the next prompt. Works with any AI tool you already use,
          or with none at all.
        </p>
      </header>

      <form
        className="card overflow-hidden shadow-xl shadow-black/10"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <div className="p-4 sm:p-5">
          <label htmlFor="idea" className="eyebrow">
            1 · The story idea
          </label>
          <textarea
            id="idea"
            rows={2}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) start();
            }}
            placeholder="What do you want to make?"
            className="font-display mt-2 w-full resize-none bg-transparent text-xl outline-none placeholder:text-faint sm:text-2xl"
          />
          {!idea && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-faint">
              <Lightbulb className="size-3.5" />
              Try:
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setIdea(example)}
                  className="rounded-md bg-raised px-2 py-1 text-left text-muted hover:text-ink"
                >
                  {example}
                </button>
              ))}
            </div>
          )}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Chips label="Tone" options={toneOptions} value={tone} onChange={setTone} />
            <Chips label="Length" options={durationOptions} value={duration} onChange={setDuration} />
            <label className="sm:col-span-2">
              <span className="eyebrow mb-1.5 block">Audience (optional)</span>
              <input
                className="field"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="Who is this for? e.g. curious adults who are new to the subject"
              />
            </label>
          </div>
        </div>

        <div className="border-t border-line p-4 sm:p-5">
          <div className="eyebrow mb-2">2 · The crew</div>
          <div className="mb-4 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Choose a workflow">
            {ordered.map((w) => (
              <button
                key={w.id}
                type="button"
                role="radio"
                aria-checked={selected === w.id}
                onClick={() => {
                  setSelected(w.id);
                  setSkipped([]);
                }}
                className={cn(
                  "max-w-60 truncate rounded-lg border px-3 py-1.5 text-sm transition",
                  selected === w.id ? "border-accent bg-accent-soft text-ink" : "border-line text-muted hover:text-ink",
                )}
              >
                {w.name}
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={custom}
              onClick={() => setSelected(CUSTOM)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border border-dashed px-3 py-1.5 text-sm transition",
                custom ? "border-accent bg-accent-soft text-ink" : "border-line-strong text-muted hover:text-ink",
              )}
            >
              <Plus className="size-3.5" /> Build a new crew
            </button>
          </div>

          {custom && availableRoles.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              Your prompt library is empty.{" "}
              <a className="text-accent underline" href="#/prompts">
                Create a prompt
              </a>{" "}
              or{" "}
              <a className="text-accent underline" href="#/settings">
                restore the sample data
              </a>{" "}
              to assemble a crew.
            </p>
          )}

          {workflow && workflow.steps.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
              This workflow has no agents yet.{" "}
              <a className="text-accent underline" href={`#/workflows/${workflow.id}`}>
                Add some
              </a>
              .
            </p>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {custom
              ? availableRoles.map((role) => {
                  const on = crew.includes(role);
                  const options = favouriteFirst(prompts.filter((p) => p.role === role));
                  const picked = options.find((p) => p.id === picks[role]) ?? options[0];
                  return (
                    <div key={role} className={cn("rounded-xl border p-3 transition", on ? "border-line-strong bg-raised" : "border-line")}>
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => setCrew(on ? crew.filter((r) => r !== role) : [...crew, role])}
                        className={cn("block w-full text-left", !on && "opacity-50 hover:opacity-100")}
                      >
                        <span className="flex items-center justify-between">
                          <AgentAvatar role={role} size="sm" />
                          <span className={cn("flex size-4 items-center justify-center rounded border", on ? "border-accent bg-accent text-accent-ink" : "border-line-strong")}>
                            {on && <Check className="size-3" />}
                          </span>
                        </span>
                        <span className="mt-2 block text-sm font-medium">{ROLES[role].label}</span>
                        <span className="block text-[11px] leading-snug text-muted">{ROLES[role].blurb}</span>
                      </button>
                      {on && options.length > 1 && (
                        <select
                          aria-label={`Prompt for ${ROLES[role].label}`}
                          className="field mt-2 !px-2 !py-1 !text-[11px]"
                          value={picked.id}
                          onChange={(e) => setPicks({ ...picks, [role]: e.target.value })}
                        >
                          {options.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })
              : workflow.steps.map((step, i) => {
                  const on = !skipped.includes(step.id);
                  const resolved = stepTemplate(step, prompts);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      aria-pressed={on}
                      title={on ? "Click to skip this agent for this run" : "Click to include"}
                      onClick={() => setSkipped(on ? [...skipped, step.id] : skipped.filter((id) => id !== step.id))}
                      className={cn(
                        "flex flex-col justify-start rounded-xl border p-3 text-left transition",
                        on ? "border-line-strong bg-raised" : "border-dashed border-line opacity-45 hover:opacity-80",
                      )}
                    >
                      <span className="flex items-center justify-between">
                        <AgentAvatar role={step.role} size="sm" />
                        <span className="font-mono text-[10px] text-faint">{on ? String(i + 1).padStart(2, "0") : "skip"}</span>
                      </span>
                      <span className="mt-2 block truncate text-sm font-medium">{step.name}</span>
                      <span className="line-clamp-2 text-[11px] leading-snug text-muted">
                        {resolved ? `v${resolved.version.version} · ${resolved.prompt.title}` : "Missing prompt"}
                      </span>
                    </button>
                  );
                })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-raised/50 px-4 py-3 sm:px-5">
          <span className="flex items-center gap-2 text-xs text-muted">
            <Users className="size-4" />
            {activeSteps.length} agent{activeSteps.length === 1 ? "" : "s"}
            {custom ? " · this crew will be saved for reuse" : " · click an agent to skip it"}
          </span>
          <Button type="submit" variant="primary" size="lg" disabled={!canStart}>
            Start relay <ArrowRight className="size-4" />
          </Button>
        </div>
      </form>

      {recent.length > 0 && (
        <section className="mt-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl">Pick up where you left off</h2>
            <a href="#/runs" className="flex items-center text-xs text-muted hover:text-ink">
              All runs <ChevronRight className="size-3.5" />
            </a>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {recent.map((run) => {
              const done = run.steps.filter((s) => s.done).length;
              return (
                <a key={run.id} href={`#/runs/${run.id}`} className="card flex flex-col gap-3 p-4 transition hover:border-line-strong">
                  <CrewChain roles={run.steps.map((s) => s.role)} />
                  <div className="flex-1">
                    <div className="line-clamp-2 text-sm font-medium">{run.title}</div>
                    <div className="mt-0.5 text-xs text-faint">{timeAgo(run.updatedAt)}</div>
                  </div>
                  <ProgressBar value={done} total={run.steps.length} />
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>
                      {done}/{run.steps.length} handed off
                    </span>
                    <span className="truncate pl-2">{run.workflowName}</span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      <section className="mt-10 grid gap-3 text-sm sm:grid-cols-3">
        {[
          { icon: Play, title: "Brief once", body: "Your idea, tone and length flow into every agent's prompt as {{variables}}." },
          { icon: Copy, title: "Copy → run anywhere", body: "Paste each compiled prompt into the AI tool of your choice. No keys, no lock-in." },
          { icon: ClipboardPaste, title: "Paste back, hand off", body: "The reply becomes {{research}} or {{script}} for the next agent, automatically." },
        ].map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-xl border border-line p-4">
            <Icon className="mb-2 size-4 text-accent" />
            <div className="font-medium">{title}</div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
