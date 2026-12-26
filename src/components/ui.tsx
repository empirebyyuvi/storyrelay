import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Check, Copy, Search, Star, X, type LucideIcon } from "lucide-react";
import { toast } from "@/components/toast";
import { ROLES } from "@/data/roles";
import { copyText } from "@/lib/clipboard";
import type { RoleId } from "@/types";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-accent-ink font-semibold hover:bg-accent-strong shadow-sm",
  secondary: "border border-line bg-surface text-ink hover:border-line-strong hover:bg-raised",
  ghost: "text-muted hover:bg-raised hover:text-ink",
  danger: "text-danger hover:bg-danger/10",
};

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg whitespace-nowrap transition disabled:pointer-events-none disabled:opacity-40",
        size === "sm" && "h-8 px-2.5 text-xs",
        size === "md" && "h-9 px-3.5 text-sm",
        size === "lg" && "h-11 px-5 text-sm",
        !children && (size === "sm" ? "w-8 px-0" : "w-9 px-0"),
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={size === "sm" ? "size-3.5" : "size-4"} aria-hidden />}
      {children}
    </button>
  );
}

export function CopyButton({
  text,
  label = "Copy",
  what = "Text",
  ...props
}: {
  text: string | (() => string);
  label?: string;
  what?: string;
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <Button
      size="sm"
      {...props}
      icon={copied ? Check : Copy}
      aria-label={label || `Copy ${what}`}
      title={label ? undefined : `Copy ${what.toLowerCase()}`}
      onClick={async (e) => {
        e.stopPropagation();
        const ok = await copyText(typeof text === "function" ? text() : text);
        if (ok) {
          setCopied(true);
          toast(`${what} copied`);
        } else toast("Copy was blocked by the browser. Select the text and copy manually.", { tone: "error" });
      }}
    >
      {label ? (copied ? "Copied" : label) : null}
    </Button>
  );
}

export function StarButton({ active, onToggle, label }: { active: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${active ? "Remove from" : "Add to"} favourites: ${label}`}
      title={active ? "Remove from favourites" : "Add to favourites"}
      className={cn(
        "relative z-10 shrink-0 rounded-md p-1.5 transition hover:bg-raised",
        active ? "text-warn" : "text-faint hover:text-ink",
      )}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
    >
      <Star className="size-4" fill={active ? "currentColor" : "none"} />
    </button>
  );
}

export function AgentAvatar({ role, size = "md", className }: { role: RoleId; size?: "sm" | "md" | "lg"; className?: string }) {
  const { icon: Icon, color, label } = ROLES[role];
  return (
    <span
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        size === "sm" && "size-7 rounded-lg",
        size === "md" && "size-9 rounded-xl",
        size === "lg" && "size-11 rounded-2xl",
        className,
      )}
      style={{ color, background: `color-mix(in srgb, ${color} 15%, var(--surface))`, boxShadow: `inset 0 0 0 1px ${color}40` }}
    >
      <Icon className={size === "sm" ? "size-3.5" : size === "md" ? "size-4" : "size-5"} aria-hidden />
    </span>
  );
}

export function CrewChain({ roles }: { roles: RoleId[] }) {
  return (
    <div className="flex items-center">
      {roles.slice(0, 7).map((role, i) => (
        <AgentAvatar key={i} role={role} size="sm" className={i ? "-ml-1.5" : ""} />
      ))}
      {roles.length > 7 && <span className="ml-1.5 text-xs text-faint">+{roles.length - 7}</span>}
    </div>
  );
}

export function TagList({ tags }: { tags: string[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span key={tag} className="rounded-md bg-raised px-1.5 py-0.5 text-[11px] text-muted">
          #{tag}
        </span>
      ))}
    </div>
  );
}

export function TagInput({
  tags,
  onChange,
  suggestions = [],
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  suggestions?: string[];
}) {
  const [text, setText] = useState("");
  const listId = useRef(`tags-${Math.random().toString(36).slice(2)}`).current;

  const add = (raw: string) => {
    const tag = raw.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-");
    if (tag && !tags.includes(tag)) onChange([...tags, tag]);
    setText("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(text);
    } else if (e.key === "Backspace" && !text && tags.length) onChange(tags.slice(0, -1));
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md bg-raised py-1 pr-1 pl-2 text-xs text-muted">
          #{tag}
          <button
            type="button"
            aria-label={`Remove tag ${tag}`}
            className="rounded p-0.5 hover:bg-line hover:text-ink"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        value={text}
        list={listId}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value.slice(0, -1)) : setText(e.target.value))}
        onKeyDown={onKeyDown}
        onBlur={() => add(text)}
        placeholder="+ add tag"
        aria-label="Add tag"
        className="w-24 rounded-md border border-dashed border-line bg-transparent px-2 py-1 text-xs outline-none placeholder:text-faint focus:border-accent"
      />
      <datalist id={listId}>
        {suggestions.filter((s) => !tags.includes(s)).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" aria-hidden />
      <input
        type="search"
        className="field !pl-9"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <Icon className="mb-3 size-8 text-faint" aria-hidden />
      <h3 className="font-display text-lg">{title}</h3>
      {children && <div className="mt-2 max-w-sm text-sm text-muted">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function ProgressBar({ value, total }: { value: number; total: number }) {
  const percent = total ? Math.round((value / total) * 100) : 0;
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-raised"
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={total}
    >
      <div
        className={cn("h-full rounded-full transition-all", percent === 100 ? "bg-ok" : "bg-accent")}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !panel.current) return;
      // Keep focus inside the dialog.
      const items = panel.current.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input, select, textarea, a[href]",
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn("card animate-rise w-full p-5 shadow-2xl outline-none", wide ? "max-w-3xl" : "max-w-md")}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl">{title}</h2>
          <Button variant="ghost" size="sm" icon={X} aria-label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}
