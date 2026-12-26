import { History, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "@/components/toast";
import { AgentAvatar, Button, EmptyState, PageHeader, ProgressBar, SearchInput, StarButton } from "@/components/ui";
import { useState } from "react";
import { formatDateTime, timeAgo, truncate } from "@/lib/format";
import { navigate } from "@/lib/router";
import { actions, useStore } from "@/store/store";
import { cn } from "@/utils/cn";

type Status = "all" | "open" | "complete";

export function RunsView() {
  const runs = useStore((s) => s.data.runs);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<Status>("all");
  const [workflow, setWorkflow] = useState("");
  const [favorites, setFavorites] = useState(false);

  const names = [...new Set(runs.map((r) => r.workflowName))].sort();
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = [...runs]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .filter((run) => {
      const complete = run.steps.length > 0 && run.steps.every((s) => s.done);
      if (status === "open" && complete) return false;
      if (status === "complete" && !complete) return false;
      if (workflow && run.workflowName !== workflow) return false;
      if (favorites && !run.favorite) return false;
      const haystack = [run.title, run.workflowName, ...Object.values(run.values), ...run.steps.map((s) => s.output)]
        .join(" ")
        .toLowerCase();
      return terms.every((t) => haystack.includes(t));
    });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Run history" subtitle="Every relay, with the exact prompt versions used and every output.">
        <Button variant="primary" icon={Plus} onClick={() => navigate("/")}>
          New run
        </Button>
      </PageHeader>

      <div className="mb-5 flex flex-col gap-2 lg:flex-row">
        <div className="flex-1">
          <SearchInput value={query} onChange={setQuery} placeholder="Search titles, briefs and outputs…" />
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex rounded-lg border border-line p-0.5" role="group" aria-label="Status">
            {(["all", "open", "complete"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
                className={cn("rounded-md px-2.5 py-1 text-xs capitalize", status === s ? "bg-raised text-ink" : "text-muted")}
              >
                {s === "open" ? "In progress" : s}
              </button>
            ))}
          </div>
          <Button icon={Star} aria-pressed={favorites} className={cn(favorites && "!border-warn/60 !text-warn")} onClick={() => setFavorites(!favorites)}>
            Favourites
          </Button>
          <select aria-label="Filter by workflow" className="field !w-auto max-w-56" value={workflow} onChange={(e) => setWorkflow(e.target.value)}>
            <option value="">All workflows</option>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={History} title={runs.length ? "No runs match" : "No runs yet"}>
          {runs.length ? "Try a different search or filter." : "Start a relay from the Launchpad and it shows up here."}
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {visible.map((run) => {
            const done = run.steps.filter((s) => s.done).length;
            return (
              <li key={run.id} className="card group relative flex flex-wrap items-center gap-3 p-3 transition hover:border-line-strong sm:flex-nowrap sm:p-4">
                <StarButton active={run.favorite} label={run.title} onToggle={() => actions.updateRun(run.id, { favorite: !run.favorite })} />
                <div className="min-w-0 flex-1 basis-48">
                  <a href={`#/runs/${run.id}`} className="block truncate text-sm font-semibold after:absolute after:inset-0">
                    {run.title}
                  </a>
                  <div className="truncate text-xs text-muted">
                    {run.workflowName} · {truncate(run.values.topic ?? "", 80)}
                  </div>
                </div>
                <div className="hidden gap-1 md:flex">
                  {run.steps.map((s) => (
                    <AgentAvatar key={s.id} role={s.role} size="sm" className={s.done ? "" : "opacity-30 grayscale"} />
                  ))}
                </div>
                <div className="w-28 shrink-0 text-right">
                  <ProgressBar value={done} total={run.steps.length} />
                  <div className="mt-1 text-[11px] text-faint" title={formatDateTime(run.updatedAt)}>
                    {done}/{run.steps.length} · {timeAgo(run.updatedAt)}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  className="relative z-10"
                  aria-label={`Delete ${run.title}`}
                  onClick={() => {
                    const undo = actions.deleteRun(run.id);
                    toast("Run deleted", { action: { label: "Undo", run: undo } });
                  }}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
