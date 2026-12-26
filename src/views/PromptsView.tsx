import { useState } from "react";
import { FileText, Plus } from "lucide-react";
import { allTags, applyFilters, FilterBar, useFilters } from "@/components/FilterBar";
import { AgentAvatar, Button, EmptyState, PageHeader, StarButton, TagList } from "@/components/ui";
import { ROLES, ROLE_IDS } from "@/data/roles";
import { latestVersion } from "@/lib/lint";
import { navigate } from "@/lib/router";
import { actions, useStore } from "@/store/store";
import type { RoleId } from "@/types";
import { cn } from "@/utils/cn";
import { PromptEditor } from "@/views/PromptEditor";

let rememberedRole: RoleId | "" = "";

export function newPrompt() {
  const id = actions.createPrompt({
    title: "Untitled prompt",
    role: "custom",
    body: "You are a helpful member of a story team.\n\nStory idea: {{topic}}\nTone: {{tone|warm and curious}}\n\nDeliver:\n1. ",
  });
  navigate(`/prompts/${id}`);
}

export function PromptsView({ id }: { id?: string }) {
  const prompts = useStore((s) => s.data.prompts);
  const drafts = useStore((s) => s.drafts);
  const [filters, setFilters] = useFilters("prompts");
  const [role, setRole] = useState(rememberedRole);

  const visible = applyFilters(
    prompts.filter((p) => !role || p.role === role),
    filters,
    (p) => ({ name: p.title, body: `${p.description} ${ROLES[p.role].label} ${latestVersion(p).body}` }),
  );

  // On wide screens something is always open; remember it so it doesn't jump around.
  const [fallbackId, setFallbackId] = useState(visible[0]?.id);
  const fallbackExists = prompts.some((p) => p.id === fallbackId);
  if (!fallbackExists && prompts[0] && fallbackId !== (visible[0]?.id ?? prompts[0].id)) {
    setFallbackId(visible[0]?.id ?? prompts[0].id);
  }
  const selected = prompts.find((p) => p.id === (id ?? fallbackId));

  return (
    <div className="mx-auto max-w-[90rem]">
      <div className={cn(id && "hidden lg:block")}>
        <PageHeader title="Prompt library" subtitle="Versioned templates your workflows are built from.">
          <Button variant="primary" icon={Plus} onClick={newPrompt}>
            New prompt
          </Button>
        </PageHeader>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className={cn("min-w-0 space-y-3", id && "hidden lg:block")}>
          <FilterBar stacked filters={filters} onChange={setFilters} tags={allTags(prompts)} placeholder="Search prompts…">
            <select
              aria-label="Filter by agent type"
              className="field !w-auto min-w-0 flex-1 !py-1.5 !text-xs"
              value={role}
              onChange={(e) => {
                rememberedRole = e.target.value as RoleId | "";
                setRole(rememberedRole);
              }}
            >
              <option value="">All agents</option>
              {ROLE_IDS.map((r) => (
                <option key={r} value={r}>
                  {ROLES[r].label}
                </option>
              ))}
            </select>
          </FilterBar>

          {visible.length === 0 && <p className="py-6 text-center text-sm text-muted">No prompts match.</p>}
          <ul className="space-y-1.5">
            {visible.map((p) => (
              <li
                key={p.id}
                className={cn(
                  "relative flex gap-2.5 rounded-xl border p-2.5 transition",
                  p.id === selected?.id
                    ? "border-line bg-surface lg:border-accent lg:bg-accent-soft"
                    : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <AgentAvatar role={p.role} size="sm" />
                <div className="min-w-0 flex-1">
                  <a href={`#/prompts/${p.id}`} className="block truncate text-sm font-medium after:absolute after:inset-0">
                    {p.title || "Untitled prompt"}
                  </a>
                  <div className="mb-1 truncate text-xs text-muted">{p.description || ROLES[p.role].label}</div>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="rounded-md bg-raised px-1.5 py-0.5 font-mono text-[11px] text-muted">v{latestVersion(p).version}</span>
                    {drafts[p.id] !== undefined && <span className="rounded-md bg-warn/15 px-1.5 py-0.5 text-[11px] text-warn">draft</span>}
                    <TagList tags={p.tags.slice(0, 2)} />
                  </div>
                </div>
                <StarButton active={p.favorite} label={p.title} onToggle={() => actions.updatePrompt(p.id, { favorite: !p.favorite })} />
              </li>
            ))}
          </ul>
        </div>

        <div className={cn("min-w-0", !id && "hidden lg:block")}>
          {selected ? (
            <PromptEditor key={selected.id} prompt={selected} allTags={allTags(prompts)} />
          ) : (
            <EmptyState icon={FileText} title={id ? "Prompt not found" : "No prompts yet"}>
              <Button className="mt-2" icon={Plus} onClick={newPrompt}>
                New prompt
              </Button>
            </EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}
