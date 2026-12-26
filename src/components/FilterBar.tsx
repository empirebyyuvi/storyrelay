import { useState } from "react";
import { Star } from "lucide-react";
import { SearchInput } from "@/components/ui";
import { cn } from "@/utils/cn";

export interface Filters {
  query: string;
  tags: string[];
  favorites: boolean;
  sort: "updated" | "name" | "created";
}

export const emptyFilters: Filters = { query: "", tags: [], favorites: false, sort: "updated" };

/** Filters are remembered per list while the tab is open. */
const memory = new Map<string, Filters>();

export function useFilters(key: string) {
  const [filters, set] = useState<Filters>(() => memory.get(key) ?? emptyFilters);
  return [
    filters,
    (patch: Partial<Filters>) => {
      const next = { ...filters, ...patch };
      memory.set(key, next);
      set(next);
    },
  ] as const;
}

export interface Filterable {
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export function applyFilters<T extends Filterable>(
  items: T[],
  filters: Filters,
  text: (item: T) => { name: string; body: string },
): T[] {
  const terms = filters.query.toLowerCase().split(/\s+/).filter(Boolean);
  return items
    .filter((item) => {
      if (filters.favorites && !item.favorite) return false;
      if (!filters.tags.every((t) => item.tags.includes(t))) return false;
      if (!terms.length) return true;
      const { name, body } = text(item);
      const haystack = `${name} ${body} ${item.tags.map((t) => `#${t}`).join(" ")}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => {
      if (filters.sort === "name") return text(a).name.localeCompare(text(b).name);
      return filters.sort === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt;
    });
}

export function FilterBar({
  filters,
  onChange,
  tags,
  placeholder,
  children,
  stacked,
}: {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  tags: string[];
  placeholder: string;
  /** Extra controls placed next to the sort menu. */
  children?: React.ReactNode;
  stacked?: boolean;
}) {
  const [showAll, setShowAll] = useState(false);
  // Narrow columns start collapsed; anything selected always stays visible.
  const limit = stacked ? 6 : 14;
  const shown = showAll ? tags : tags.filter((t, i) => i < limit || filters.tags.includes(t));

  return (
    <div className="space-y-2">
      <div className={cn("flex gap-2", stacked ? "flex-col" : "flex-col sm:flex-row")}>
        <div className="flex-1">
          <SearchInput value={filters.query} onChange={(query) => onChange({ query })} placeholder={placeholder} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-label="Favourites"
            title="Show favourites only"
            aria-pressed={filters.favorites}
            onClick={() => onChange({ favorites: !filters.favorites })}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs transition",
              filters.favorites ? "border-warn/60 bg-warn/10 text-warn" : "border-line text-muted hover:text-ink",
            )}
          >
            <Star className="size-3.5" fill={filters.favorites ? "currentColor" : "none"} />
            {!stacked && "Favourites"}
          </button>
          {children}
          <select
            aria-label="Sort by"
            className="field !w-auto min-w-0 flex-1 !py-1.5 !text-xs"
            value={filters.sort}
            onChange={(e) => onChange({ sort: e.target.value as Filters["sort"] })}
          >
            <option value="updated">Recent</option>
            <option value="created">Newest</option>
            <option value="name">A → Z</option>
          </select>
        </div>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {shown.map((tag) => {
            const on = filters.tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ tags: on ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag] })}
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] transition",
                  on ? "bg-accent text-accent-ink" : "bg-raised text-muted hover:text-ink",
                )}
              >
                #{tag}
              </button>
            );
          })}
          {tags.length > limit && (
            <button type="button" className="px-1 text-[11px] text-muted hover:text-ink" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show less" : `+${tags.length - shown.length} more`}
            </button>
          )}
          {filters.tags.length > 0 && (
            <button type="button" className="px-1 text-[11px] text-faint underline" onClick={() => onChange({ tags: [] })}>
              clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export const allTags = (items: { tags: string[] }[]) => [...new Set(items.flatMap((i) => i.tags))].sort();
