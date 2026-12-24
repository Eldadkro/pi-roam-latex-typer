import { attach } from "./inline.ts";
import { manage } from "./manager.ts";

export const snippetKey = "eldad.latex:snippets";
// The previous release supported only one project. Copy its library once,
// keeping the old key as a backup. Never merge unrelated libraries silently.
function migrateLibrary() {
  if (localStorage.getItem(snippetKey) !== null) return;
  const legacy = Object.keys(localStorage).filter((k) =>
    /^eldad\.latex:[^:]+:snippets$/.test(k),
  );
  if (legacy.length === 1) {
    const data = localStorage.getItem(legacy[0]!);
    if (data !== null) localStorage.setItem(snippetKey, data);
  }
}
export function modes(key: string) {
  const render = localStorage.getItem(key) !== "off";
  // Older versions used one switch for both features.
  const snippets =
    (localStorage.getItem(key + ":expand") ?? localStorage.getItem(key)) !==
    "off";
  return { render, snippets };
}
export function toggle(key: string, which: "render" | "snippets" | "both") {
  const { render, snippets } = modes(key);
  const both = !(render || snippets);
  const nextRender =
    which === "both" ? both : which === "render" ? !render : render;
  const nextSnippets =
    which === "both" ? both : which === "snippets" ? !snippets : snippets;
  localStorage.setItem(key, nextRender ? "on" : "off");
  localStorage.setItem(key + ":expand", nextSnippets ? "on" : "off");
  window.dispatchEvent(new Event(key));
}
export function bindControls(
  field: HTMLElement,
  input: HTMLElement,
  key: string,
  report: (state: ReturnType<typeof modes>) => void,
) {
  migrateLibrary();
  let detach: (() => void) | undefined;
  const sync = () => {
    const state = modes(key);
    report(state);
    detach?.();
    detach =
      state.render || state.snippets
        ? attach(field, input, snippetKey, state)
        : undefined;
  };
  function shortcut(e: KeyboardEvent) {
    if (!e.ctrlKey || !e.shiftKey || e.altKey || e.metaKey || e.isComposing)
      return;
    const action = (
      {
        KeyM: "render",
        KeyS: "snippets",
        KeyL: "both",
        Period: "manage",
      } as const
    )[e.code as "KeyM" | "KeyS" | "KeyL" | "Period"];
    if (!action) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (action === "manage") manage(snippetKey);
    else toggle(key, action);
  }
  const storage = (e: StorageEvent) => {
    if (!e.key || e.key === key || e.key === key + ":expand") sync();
  };
  input.addEventListener("keydown", shortcut, true);
  window.addEventListener(key, sync);
  window.addEventListener("storage", storage);
  sync();
  return () => {
    input.removeEventListener("keydown", shortcut, true);
    window.removeEventListener(key, sync);
    window.removeEventListener("storage", storage);
    detach?.();
  };
}
