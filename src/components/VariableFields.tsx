import { humanize } from "@/lib/format";
import type { CrewVariable } from "@/lib/template";
import type { VariableDef } from "@/types";
import { cn } from "@/utils/cn";

const LONG_NAMES = new Set(["topic", "idea", "research", "script", "storyboard", "edit", "hooks", "notes", "previous_output"]);

interface Props {
  variables: CrewVariable[];
  defs?: VariableDef[];
  values: Record<string, string>;
  onChange: (values: Record<string, string>) => void;
  idPrefix: string;
}

/** Form for filling template variables; optional ones are tucked away. */
export function VariableFields({ variables, defs = [], values, onChange, idPrefix }: Props) {
  const primary = variables.filter((v) => !v.optional || defs.some((d) => d.name === v.name));
  const extra = variables.filter((v) => !primary.includes(v));

  const field = (v: CrewVariable) => {
    const def = defs.find((d) => d.name === v.name);
    const id = `${idPrefix}-${v.name}`;
    const value = values[v.name] ?? "";
    const long = def?.multiline || LONG_NAMES.has(v.name);
    const placeholder = def?.defaultValue || v.fallback || `Add ${humanize(v.name).toLowerCase()}…`;
    const set = (next: string) => onChange({ ...values, [v.name]: next });

    return (
      <div key={v.name}>
        <label htmlFor={id} className="mb-1 flex items-baseline justify-between gap-2 text-xs font-medium">
          <span>{def?.label || humanize(v.name)}</span>
          <code className="truncate font-mono text-[10px] text-faint">{`{{${v.name}}}`}</code>
        </label>
        {long ? (
          <textarea id={id} rows={3} className="field max-h-48 min-h-[4.75rem] resize-y [field-sizing:content]" value={value} placeholder={placeholder} onChange={(e) => set(e.target.value)} />
        ) : (
          <input id={id} className="field" value={value} placeholder={placeholder} onChange={(e) => set(e.target.value)} />
        )}
        {def?.options && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {def.options.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={value === option}
                onClick={() => set(value === option ? "" : option)}
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[11px] transition",
                  value === option
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line text-muted hover:border-line-strong hover:text-ink",
                )}
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (!variables.length) return <p className="text-sm text-muted">This template has no variables.</p>;

  return (
    <div className="space-y-3.5">
      {primary.map(field)}
      {extra.length > 0 && (
        <details className="group" open={primary.length === 0}>
          <summary className="text-xs font-medium text-muted hover:text-ink">
            Optional context ({extra.length}) · fallbacks apply if empty
          </summary>
          <div className="mt-3 space-y-3.5">{extra.map(field)}</div>
        </details>
      )}
    </div>
  );
}
