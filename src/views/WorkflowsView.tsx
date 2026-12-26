import { Play, Plus, Workflow as WorkflowIcon } from "lucide-react";
import { allTags, applyFilters, FilterBar, useFilters } from "@/components/FilterBar";
import { Button, CrewChain, EmptyState, PageHeader, StarButton, TagList } from "@/components/ui";
import { timeAgo } from "@/lib/format";
import { navigate } from "@/lib/router";
import { actions, useStore } from "@/store/store";

export function WorkflowsView() {
  const workflows = useStore((s) => s.data.workflows);
  const runs = useStore((s) => s.data.runs);
  const [filters, setFilters] = useFilters("workflows");
  const visible = applyFilters(workflows, filters, (w) => ({
    name: w.name,
    body: `${w.description} ${w.steps.map((s) => s.name).join(" ")}`,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Workflows" subtitle="Reusable agent crews. Build one once, run it for every new idea.">
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => {
            const id = actions.createWorkflow({
              name: "Untitled workflow",
              variables: [{ name: "topic", label: "Story idea", multiline: true }],
            });
            navigate(`/workflows/${id}`);
          }}
        >
          New workflow
        </Button>
      </PageHeader>

      <div className="mb-5">
        <FilterBar filters={filters} onChange={setFilters} tags={allTags(workflows)} placeholder="Search workflows…" />
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={WorkflowIcon} title={workflows.length ? "No workflows match" : "No workflows yet"}>
          {workflows.length ? "Try clearing a filter." : "Create one, or build a crew from the Launchpad."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((w) => {
            const count = runs.filter((r) => r.workflowId === w.id).length;
            return (
              <li key={w.id} className="card relative flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg">
                <div className="flex items-start justify-between gap-2">
                  <CrewChain roles={w.steps.map((s) => s.role)} />
                  <StarButton active={w.favorite} label={w.name} onToggle={() => actions.updateWorkflow(w.id, { favorite: !w.favorite })} />
                </div>
                <h2 className="font-display mt-3 text-lg">
                  <a href={`#/workflows/${w.id}`} className="after:absolute after:inset-0 after:rounded-2xl">
                    {w.name || "Untitled workflow"}
                  </a>
                </h2>
                <p className="mt-1 mb-3 line-clamp-2 flex-1 text-sm text-muted">{w.description || "No description yet."}</p>
                <TagList tags={w.tags} />
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="text-xs text-faint">
                    {w.steps.length} agents · {count} run{count === 1 ? "" : "s"} · {timeAgo(w.updatedAt)}
                  </span>
                  <Button size="sm" icon={Play} className="relative z-10" disabled={!w.steps.length} onClick={() => navigate(`/launch/${w.id}`)}>
                    Run
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
