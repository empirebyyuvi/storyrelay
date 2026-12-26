import { useSyncExternalStore } from "react";

/**
 * A tiny hash router. Hash URLs work from any static host, from `file://`
 * and inside a single-file build, with working back/forward buttons.
 */
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const [section = "", id] = hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  return { section, id };
}

export function navigate(path: string) {
  window.location.hash = path;
}
