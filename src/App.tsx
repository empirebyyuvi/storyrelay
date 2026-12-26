import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Database,
  FileText,
  History,
  Moon,
  Rocket,
  Search,
  Star,
  Sun,
  Workflow,
  X,
} from "lucide-react";
import { CommandPalette } from "@/components/CommandPalette";
import { ConfirmHost } from "@/components/confirm";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Logo } from "@/components/Logo";
import { Toaster } from "@/components/toast";
import { useRoute } from "@/lib/router";
import { actions, useStore } from "@/store/store";
import { cn } from "@/utils/cn";
import { Launchpad } from "@/views/Launchpad";
import { PromptsView } from "@/views/PromptsView";
import { RunDetail } from "@/views/RunDetail";
import { RunsView } from "@/views/RunsView";
import { SettingsView } from "@/views/SettingsView";
import { WorkflowEditor } from "@/views/WorkflowEditor";
import { WorkflowsView } from "@/views/WorkflowsView";

const NAV = [
  { section: "", href: "#/", label: "Launchpad", short: "Launch", icon: Rocket },
  { section: "workflows", href: "#/workflows", label: "Workflows", short: "Flows", icon: Workflow },
  { section: "prompts", href: "#/prompts", label: "Prompt library", short: "Prompts", icon: FileText },
  { section: "runs", href: "#/runs", label: "Run history", short: "Runs", icon: History },
  { section: "settings", href: "#/settings", label: "Data & settings", short: "Data", icon: Database },
];

export default function App() {
  const { section, id } = useRoute();
  const theme = useStore((s) => s.theme);
  const storageError = useStore((s) => s.storageError);
  const workflows = useStore((s) => s.data.workflows);
  const prompts = useStore((s) => s.data.prompts);
  const runs = useStore((s) => s.data.runs);
  const [palette, setPalette] = useState(false);
  const current = section === "launch" ? "" : section;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    window.scrollTo(0, 0);
    const label = NAV.find((n) => n.section === current)?.label;
    document.title = label && current ? `${label} · StoryRelay` : "StoryRelay: one idea, a whole crew";
  }, [section, id, current]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const counts: Record<string, number> = { workflows: workflows.length, prompts: prompts.length, runs: runs.length };
  const favourites = [
    ...workflows.filter((w) => w.favorite).map((w) => ({ id: w.id, label: w.name, href: `#/workflows/${w.id}`, icon: Workflow })),
    ...prompts.filter((p) => p.favorite).map((p) => ({ id: p.id, label: p.title, href: `#/prompts/${p.id}`, icon: FileText })),
    ...runs.filter((r) => r.favorite).map((r) => ({ id: r.id, label: r.title, href: `#/runs/${r.id}`, icon: History })),
  ];
  const ThemeIcon = theme === "dark" ? Sun : Moon;
  const toggleTheme = () => actions.setTheme(theme === "dark" ? "light" : "dark");

  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface px-3 py-4 md:flex">
        <a href="#/" className="mb-5 flex items-center gap-2.5 px-2">
          <Logo />
          <span className="font-display text-lg font-semibold">StoryRelay</span>
        </a>
        <button
          type="button"
          onClick={() => setPalette(true)}
          className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs text-faint hover:border-line-strong hover:text-muted"
        >
          <Search className="size-3.5" />
          <span className="flex-1 text-left">Search or jump to…</span>
          <kbd className="font-mono text-[10px]">⌘K</kbd>
        </button>
        <nav className="space-y-0.5" aria-label="Main">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={current === item.section ? "page" : undefined}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition",
                current === item.section ? "bg-accent-soft font-medium text-ink" : "text-muted hover:bg-raised hover:text-ink",
              )}
            >
              <item.icon className={cn("size-4", current === item.section && "text-accent")} />
              <span className="flex-1">{item.label}</span>
              {item.section in counts && <span className="text-[11px] text-faint">{counts[item.section]}</span>}
            </a>
          ))}
        </nav>
        {favourites.length > 0 && (
          <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
            <div className="eyebrow mb-1.5 flex items-center gap-1.5 px-2.5">
              <Star className="size-3" /> Favourites
            </div>
            {favourites.map((f) => (
              <a key={f.id} href={f.href} title={f.label} className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted hover:bg-raised hover:text-ink">
                <f.icon className="size-3.5 shrink-0 text-faint" />
                <span className="truncate">{f.label}</span>
              </a>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between border-t border-line px-2 pt-3 text-[11px] text-faint">
          <span>Local-first · No accounts</span>
          <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className="rounded-md p-1.5 hover:bg-raised hover:text-ink">
            <ThemeIcon className="size-4" />
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur md:hidden">
        <a href="#/" className="flex items-center gap-2">
          <Logo className="size-7" />
          <span className="font-display font-semibold">StoryRelay</span>
        </a>
        <div className="flex gap-1">
          <button type="button" onClick={() => setPalette(true)} aria-label="Search" className="rounded-md p-2 text-muted">
            <Search className="size-4" />
          </button>
          <button type="button" onClick={toggleTheme} aria-label="Toggle theme" className="rounded-md p-2 text-muted">
            <ThemeIcon className="size-4" />
          </button>
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 py-6 pb-24 md:px-8 md:py-8 md:pb-10">
        {storageError && (
          <div role="alert" className="mx-auto mb-4 flex max-w-5xl items-center gap-3 rounded-xl border border-warn/40 bg-warn/10 px-4 py-2.5 text-sm">
            <AlertTriangle className="size-4 shrink-0 text-warn" />
            <span className="flex-1">{storageError}</span>
            <button type="button" aria-label="Dismiss" onClick={actions.dismissStorageError}>
              <X className="size-4" />
            </button>
          </div>
        )}
        <ErrorBoundary key={`${current}/${id ?? ""}`}>
          {current === "" && <Launchpad workflowId={section === "launch" ? id : undefined} />}
          {current === "workflows" && (id ? <WorkflowEditor id={id} /> : <WorkflowsView />)}
          {current === "prompts" && <PromptsView id={id} />}
          {current === "runs" && (id ? <RunDetail key={id} id={id} /> : <RunsView />)}
          {current === "settings" && <SettingsView />}
          {!NAV.some((n) => n.section === current) && (
            <p className="text-center text-muted">
              That page doesn't exist. <a className="text-accent underline" href="#/">Go to the Launchpad</a>
            </p>
          )}
        </ErrorBoundary>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 backdrop-blur md:hidden" aria-label="Main mobile">
        {NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={cn("flex flex-col items-center gap-0.5 py-2 text-[10px]", current === item.section ? "text-accent" : "text-faint")}
          >
            <item.icon className="size-5" />
            {item.short}
          </a>
        ))}
      </nav>

      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      <ConfirmHost />
      <Toaster />
    </div>
  );
}
