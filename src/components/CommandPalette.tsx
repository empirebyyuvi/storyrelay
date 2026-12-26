import { useEffect, useRef, useState } from "react";
import {
  Database,
  Download,
  FileText,
  History,
  Play,
  Plus,
  Rocket,
  SunMoon,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { Modal } from "@/components/ui";
import { navigate } from "@/lib/router";
import { actions, useStore } from "@/store/store";
import { cn } from "@/utils/cn";
import { newPrompt } from "@/views/PromptsView";
import { exportBackup } from "@/views/SettingsView";

interface Command {
  id: string;
  label: string;
  group: string;
  icon: LucideIcon;
  run: () => void;
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data);
  const theme = useStore((s) => s.theme);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const go = (path: string) => () => navigate(path);
  const commands: Command[] = [
    { id: "new-run", group: "Action", label: "Start a new relay", icon: Rocket, run: go("/") },
    { id: "new-prompt", group: "Action", label: "New prompt", icon: Plus, run: newPrompt },
    {
      id: "new-workflow",
      group: "Action",
      label: "New workflow",
      icon: Plus,
      run: () => {
        const id = actions.createWorkflow({ name: "Untitled workflow", variables: [{ name: "topic", label: "Story idea", multiline: true }] });
        navigate(`/workflows/${id}`);
      },
    },
    { id: "theme", group: "Action", label: "Toggle light / dark theme", icon: SunMoon, run: () => actions.setTheme(theme === "dark" ? "light" : "dark") },
    { id: "export", group: "Action", label: "Download JSON backup", icon: Download, run: exportBackup },
    { id: "go-workflows", group: "Go to", label: "Workflows", icon: Workflow, run: go("/workflows") },
    { id: "go-prompts", group: "Go to", label: "Prompt library", icon: FileText, run: go("/prompts") },
    { id: "go-runs", group: "Go to", label: "Run history", icon: History, run: go("/runs") },
    { id: "go-data", group: "Go to", label: "Data & settings", icon: Database, run: go("/settings") },
    ...data.workflows.flatMap((w) => [
      { id: w.id, group: "Workflow", label: w.name, icon: Workflow, run: go(`/workflows/${w.id}`) },
      { id: `run-${w.id}`, group: "Run", label: `Run ${w.name}`, icon: Play, run: go(`/launch/${w.id}`) },
    ]),
    ...data.prompts.map((p) => ({ id: p.id, group: "Prompt", label: p.title, icon: FileText, run: go(`/prompts/${p.id}`) })),
    ...data.runs.map((r) => ({ id: r.id, group: "History", label: r.title, icon: History, run: go(`/runs/${r.id}`) })),
  ];

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = commands
    .filter((c) => terms.every((t) => `${c.group} ${c.label}`.toLowerCase().includes(t)))
    .slice(0, 40);

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (command: Command) => {
    onClose();
    command.run();
  };

  return (
    <Modal title="Command palette" onClose={onClose}>
      <input
        autoFocus
        className="field"
        placeholder="Search workflows, prompts, runs, actions…"
        aria-label="Search commands"
        role="combobox"
        aria-expanded
        aria-controls="palette-list"
        aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            choose(results[active]);
          }
        }}
      />
      <ul ref={listRef} id="palette-list" role="listbox" className="mt-2 max-h-80 overflow-y-auto">
        {results.map((c, i) => (
          <li
            key={c.id}
            id={`cmd-${c.id}`}
            role="option"
            aria-selected={i === active}
            onMouseMove={() => setActive(i)}
            onClick={() => choose(c)}
            className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm", i === active && "bg-raised")}
          >
            <c.icon className="size-4 shrink-0 text-muted" />
            <span className="flex-1 truncate">{c.label}</span>
            <span className="eyebrow">{c.group}</span>
          </li>
        ))}
        {!results.length && <li className="px-3 py-6 text-center text-sm text-muted">Nothing matches “{query}”.</li>}
      </ul>
    </Modal>
  );
}
