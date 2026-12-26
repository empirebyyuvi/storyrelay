import type { Segment, TokenState } from "@/lib/template";
import { wordCount } from "@/lib/format";
import { cn } from "@/utils/cn";

const LEGEND: [TokenState, string][] = [
  ["filled", "Your input"],
  ["handoff", "From an agent"],
  ["default", "Fallback"],
  ["pending", "Waiting"],
  ["missing", "Missing"],
];

export function TokenLegend({ segments }: { segments: Segment[] }) {
  const present = new Set(segments.map((s) => (s.type === "var" ? s.state : null)));
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {LEGEND.filter(([state]) => present.has(state)).map(([state, label]) => (
        <span key={state} className={cn("flex items-center gap-1.5 text-[11px]", `tok-${state}`)}>
          <span className="size-2 rounded-sm bg-current" />
          {label}
        </span>
      ))}
    </div>
  );
}

/** A read-only view of a compiled prompt with every substitution highlighted. */
export function CompiledPrompt({ segments, collapse = false }: { segments: Segment[]; collapse?: boolean }) {
  return (
    <pre className="editor-layer text-ink">
      {segments.map((s, i) => {
        if (s.type === "text") return <span key={i}>{s.value}</span>;
        const long = collapse && s.state === "handoff" && s.value.length > 160;
        return (
          <span key={i} className={cn("tok", `tok-${s.state}`)} title={`{{${s.name}}}${s.from ? ` from ${s.from}` : ""}`}>
            {long ? `↳ ${s.name} from ${s.from} · ${wordCount(s.value)} words` : s.value}
          </span>
        );
      })}
    </pre>
  );
}
