import { useMemo, useRef } from "react";
import { PREVIOUS_OUTPUT, tokenize } from "@/lib/template";
import { cn } from "@/utils/cn";

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Variable names that are filled by other agents (highlighted differently). */
  handoffKeys: string[];
  /** Variable names offered as quick-insert chips. */
  suggestions?: string[];
  label: string;
}

/**
 * A textarea with live `{{variable}}` highlighting. A mirrored layer draws the
 * colours and sets the height; the transparent textarea sits exactly on top.
 */
export function HighlightedEditor({ value, onChange, handoffKeys, suggestions = [], label }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const parts = useMemo(() => tokenize(value), [value]);
  const isHandoff = (name: string) => name === PREVIOUS_OUTPUT || handoffKeys.includes(name);

  const insert = (name: string) => {
    const area = ref.current;
    if (!area) return;
    const token = `{{${name}}}`;
    const { selectionStart, selectionEnd } = area;
    area.focus();
    // execCommand keeps the native undo stack; fall back where unsupported.
    if (!document.execCommand?.("insertText", false, token)) {
      onChange(value.slice(0, selectionStart) + token + value.slice(selectionEnd));
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-bg focus-within:border-accent">
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-surface px-3 py-2">
          <span className="eyebrow mr-1">Insert</span>
          {suggestions.map((name) => (
            <button
              key={name}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(name)}
              className={cn("tok px-1.5 py-0.5 font-mono text-[11px]", isHandoff(name) ? "tok-handoff" : "tok-filled")}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <div className="max-h-[60vh] overflow-y-auto">
        <div className="relative">
          <pre aria-hidden className="editor-layer pointer-events-none min-h-72 text-ink">
            {parts.map((part, i) =>
              part.type === "text" ? (
                <span key={i}>{part.value}</span>
              ) : (
                <span key={i} className={cn("tok", isHandoff(part.name) ? "tok-handoff" : "tok-filled")}>
                  {part.raw}
                </span>
              ),
            )}
            {/* Keeps a trailing newline measurable. */}
            {"\u200b"}
          </pre>
          <textarea
            ref={ref}
            value={value}
            aria-label={label}
            spellCheck={false}
            onChange={(e) => onChange(e.target.value)}
            className="editor-layer absolute inset-0 h-full w-full resize-none overflow-hidden bg-transparent text-transparent caret-ink outline-none"
          />
        </div>
      </div>
    </div>
  );
}
