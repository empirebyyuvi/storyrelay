import { useEffect, useRef, useState } from "react";
import { ChevronLeft, CopyPlus, GitCompare, RotateCcw, Save, Trash2 } from "lucide-react";
import { CompiledPrompt, TokenLegend } from "@/components/CompiledPrompt";
import { confirmDialog } from "@/components/confirm";
import { HighlightedEditor } from "@/components/HighlightedEditor";
import { toast } from "@/components/toast";
import { AgentAvatar, Button, CopyButton, Modal, StarButton, TagInput } from "@/components/ui";
import { VariableFields } from "@/components/VariableFields";
import { ROLES, ROLE_IDS } from "@/data/roles";
import { diffText } from "@/lib/diff";
import { formatDateTime, tokenEstimate, wordCount } from "@/lib/format";
import { latestVersion } from "@/lib/lint";
import { navigate } from "@/lib/router";
import {
  collectInputVariables,
  extractVariables,
  inputResolver,
  PREVIOUS_OUTPUT,
  renderSegments,
  segmentsToText,
} from "@/lib/template";
import { actions, useStore } from "@/store/store";
import type { Prompt, PromptVersion, RoleId } from "@/types";
import { cn } from "@/utils/cn";

const COMMON = ["topic", "tone", "duration", "audience", "platform"];
type Tab = "edit" | "preview" | "history";

const TAB_LABELS: Record<Tab, string> = { edit: "Template", preview: "Live preview", history: "History" };

function TabBar({
  tabs,
  active,
  onSelect,
  count,
  className,
}: {
  tabs: Tab[];
  active: Tab;
  onSelect: (tab: Tab) => void;
  count: number;
  className?: string;
}) {
  return (
    <div className={cn("flex gap-1 border-b border-line p-1", className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={active === t}
          onClick={() => onSelect(t)}
          className={cn(
            "flex-1 rounded-lg px-3 py-1.5 text-xs font-medium",
            active === t ? "bg-raised text-ink" : "text-muted hover:text-ink",
          )}
        >
          {TAB_LABELS[t]}
          {t === "history" && ` · ${count}`}
        </button>
      ))}
    </div>
  );
}

export function PromptEditor({ prompt, allTags }: { prompt: Prompt; allTags: string[] }) {
  const draft = useStore((s) => s.drafts[prompt.id]);
  const workflows = useStore((s) => s.data.workflows);
  const [note, setNote] = useState("");
  const [tab, setTab] = useState<Tab>("edit");
  const [values, setValues] = useState<Record<string, string>>({});
  const [diffing, setDiffing] = useState<PromptVersion | null>(null);

  const latest = latestVersion(prompt);
  const body = draft ?? latest.body;
  const dirty = draft !== undefined && draft !== latest.body;
  const usedIn = workflows.filter((w) => w.steps.some((s) => s.promptId === prompt.id));
  const handoffKeys = [
    ...new Set([...ROLE_IDS.map((r) => ROLES[r].outputKey), ...workflows.flatMap((w) => w.steps.map((s) => s.outputKey))]),
  ].filter((key) => key && !COMMON.includes(key));

  const variables = collectInputVariables([{ name: prompt.title, outputKey: "", template: body }]);
  // In a standalone preview, previous_output is just another field to fill.
  if (extractVariables(body).some((v) => v.name === PREVIOUS_OUTPUT)) {
    variables.push({ name: PREVIOUS_OUTPUT, optional: true, usedBy: [] });
  }
  const segments = renderSegments(body, inputResolver(values));
  const compiled = segmentsToText(segments);

  const setBody = (next: string) => actions.setDraft(prompt.id, next === latest.body ? null : next);

  const save = () => {
    if (!dirty) return;
    const version = actions.savePromptVersion(prompt.id, body, note);
    setNote("");
    if (version) toast(`Saved version ${version}`);
  };

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const remove = async () => {
    if (usedIn.length) {
      const ok = await confirmDialog({
        title: "Delete a prompt in use?",
        body: `"${prompt.title}" is used by ${usedIn.map((w) => w.name).join(", ")}. Those steps will need a new prompt. Past runs keep their snapshot.`,
        confirmLabel: "Delete prompt",
      });
      if (!ok) return;
    }
    const undo = actions.deletePrompt(prompt.id);
    navigate("/prompts");
    toast("Prompt deleted", { action: { label: "Undo", run: undo } });
  };

  return (
    <div className="min-w-0 space-y-4">
      <button type="button" onClick={() => navigate("/prompts")} className="flex items-center gap-1 text-xs text-muted lg:hidden">
        <ChevronLeft className="size-3.5" /> All prompts
      </button>

      <header className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-2">
          <AgentAvatar role={prompt.role} size="lg" />
          <input
            aria-label="Prompt title"
            value={prompt.title}
            placeholder="Prompt title"
            onChange={(e) => actions.updatePrompt(prompt.id, { title: e.target.value })}
            className="font-display min-w-0 flex-1 rounded-md bg-transparent px-1 text-2xl outline-none focus:bg-raised"
          />
          <StarButton active={prompt.favorite} label={prompt.title} onToggle={() => actions.updatePrompt(prompt.id, { favorite: !prompt.favorite })} />
        </div>
        <div className="flex gap-2">
          <CopyButton text={body} label="Copy template" what="Template" />
          <Button
            size="sm"
            icon={CopyPlus}
            onClick={() => {
              const id = actions.duplicatePrompt(prompt.id);
              if (id) navigate(`/prompts/${id}`);
              toast("Prompt duplicated");
            }}
          >
            Duplicate
          </Button>
          <Button size="sm" variant="danger" icon={Trash2} aria-label="Delete prompt" title="Delete prompt" onClick={remove} />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[12rem_1fr]">
        <select
          aria-label="Agent type"
          className="field"
          value={prompt.role}
          onChange={(e) => actions.updatePrompt(prompt.id, { role: e.target.value as RoleId })}
        >
          {ROLE_IDS.map((r) => (
            <option key={r} value={r}>
              {ROLES[r].label}
            </option>
          ))}
        </select>
        <input
          aria-label="Description"
          className="field"
          placeholder="What is this prompt good at?"
          value={prompt.description}
          onChange={(e) => actions.updatePrompt(prompt.id, { description: e.target.value })}
        />
      </div>
      <TagInput tags={prompt.tags} onChange={(tags) => actions.updatePrompt(prompt.id, { tags })} suggestions={allTags} />

      {/* Narrower screens show one panel at a time; very wide ones show the editor beside it. */}
      <TabBar tabs={["edit", "preview", "history"]} active={tab} onSelect={setTab} count={prompt.versions.length} className="2xl:hidden" />

      <div className="grid grid-cols-1 items-start gap-4 2xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className={cn("min-w-0 space-y-2", tab !== "edit" && "hidden 2xl:block")}>
          <div
            className={cn(
              // Fixed minimum height so starting a draft never shifts the editor.
              "flex min-h-[3.25rem] flex-wrap items-center gap-2 rounded-xl border p-2",
              dirty ? "border-accent bg-surface" : "border-line",
            )}
          >
            {dirty ? (
              <>
                <input
                  className="field !w-auto min-w-40 flex-1"
                  aria-label="Change note"
                  placeholder="What changed? (optional)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && save()}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const previous = body;
                    actions.setDraft(prompt.id, null);
                    toast("Draft discarded", { action: { label: "Undo", run: () => actions.setDraft(prompt.id, previous) } });
                  }}
                >
                  Discard
                </Button>
                <Button size="sm" variant="primary" icon={Save} onClick={save}>
                  Save v{latest.version + 1}
                </Button>
              </>
            ) : (
              <span className="px-1 text-xs text-muted">
                Version {latest.version} is saved. Edit the template to start v{latest.version + 1}.
              </span>
            )}
          </div>
          <HighlightedEditor
            label="Prompt template"
            value={body}
            onChange={setBody}
            handoffKeys={handoffKeys}
            suggestions={[...COMMON, PREVIOUS_OUTPUT, "research", "script"]}
          />
          <div className="flex flex-wrap justify-between gap-2 text-[11px] text-faint">
            <span>
              {wordCount(body)} words · ~{tokenEstimate(body)} tokens
            </span>
            <span>
              Syntax: <code className="font-mono">{"{{name}}"}</code> or <code className="font-mono">{"{{name|fallback}}"}</code>
            </span>
          </div>
        </div>

        <div className={cn("card min-w-0 overflow-hidden", tab === "edit" && "hidden 2xl:block")}>
          <TabBar
            tabs={["preview", "history"]}
            active={tab === "edit" ? "preview" : tab}
            onSelect={setTab}
            count={prompt.versions.length}
            className="hidden 2xl:flex"
          />

          {tab !== "history" ? (
            <div>
              <div className="border-b border-line p-4">
                <VariableFields idPrefix="preview" variables={variables} values={values} onChange={setValues} />
              </div>
              <div className="max-h-[50vh] overflow-y-auto bg-bg">
                <CompiledPrompt segments={segments} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
                <TokenLegend segments={segments} />
                <CopyButton text={compiled} label="Copy filled prompt" what="Filled prompt" variant="primary" />
              </div>
            </div>
          ) : (
            <ol className="divide-y divide-line">
              {[...prompt.versions].reverse().map((v) => (
                <li key={v.version} className="flex items-start gap-3 p-3">
                  <span className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-xs">v{v.version}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm">{v.note || "No note"}</div>
                    <div className="text-[11px] text-faint">
                      {formatDateTime(v.createdAt)} · {wordCount(v.body)} words
                      {v.version === latest.version && " · latest"}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" icon={GitCompare} aria-label={`Compare version ${v.version}`} title="Compare with editor" onClick={() => setDiffing(v)} />
                    <CopyButton text={v.body} label="" what={`Version ${v.version}`} variant="ghost" />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={RotateCcw}
                      aria-label={`Restore version ${v.version}`}
                      title="Restore as a new version"
                      disabled={v.body === latest.body}
                      onClick={() => {
                        const previousDraft = draft;
                        const next = actions.savePromptVersion(prompt.id, v.body, `Restored v${v.version}`);
                        if (!next) return;
                        toast(
                          `Restored v${v.version} as v${next}`,
                          previousDraft ? { action: { label: "Recover draft", run: () => actions.setDraft(prompt.id, previousDraft) } } : {},
                        );
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="text-xs text-muted">
        {usedIn.length ? (
          <>
            Used in:{" "}
            {usedIn.map((w) => (
              <a key={w.id} href={`#/workflows/${w.id}`} className="mr-2 inline-block rounded-md bg-raised px-2 py-0.5 hover:text-ink">
                {w.name}
              </a>
            ))}
          </>
        ) : (
          "Not used by any workflow yet."
        )}
      </div>

      {diffing && (
        <Modal wide title={`v${diffing.version} → ${dirty ? "unsaved draft" : `v${latest.version}`}`} onClose={() => setDiffing(null)}>
          {diffing.body === body ? (
            <p className="text-sm text-muted">These are identical. Pick an older version to see what changed.</p>
          ) : (
            <pre className="editor-layer max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-bg">
              {diffText(diffing.body, body).map((part, i) => (
                <span
                  key={i}
                  className={cn(
                    part.type === "add" && "rounded bg-ok/20 text-ok",
                    part.type === "del" && "rounded bg-danger/15 text-danger line-through",
                  )}
                >
                  {part.value}
                </span>
              ))}
            </pre>
          )}
        </Modal>
      )}
    </div>
  );
}
