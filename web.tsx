import { defineFacet } from "@earendil-works/pi-roam/v1";
import { useWorkspace } from "@earendil-works/pi-roam/v1/web";
import {
  composerPart,
  type ComposerButtonProps,
} from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef, useState } from "react";
import { latex } from "./plugin.ts";
import { bindControls, modes, toggle, snippetKey } from "./controls.ts";

import { manage } from "./manager.ts";
const info = ["info"] as const;
function Toggle({ where }: ComposerButtonProps) {
  const workspace = useWorkspace(where.session, info);
  const parent =
    workspace.kind === "ready" ? workspace.held.data.info?.parent : null;
  // A project's switches hold for all its sessions. A session made outside a
  // project (at Global, or in any other place) keeps them at the place it was
  // made in, the same place the start composer there writes.
  const place = where.session ? parent : where.workspace;
  const held = useWorkspace(place, info);
  if (!place || held.kind !== "ready") return null;
  return <Switch key={place} place={place} />;
}
function Switch({ place }: { place: string }) {
  const key = "eldad.latex:" + place;
  const ref = useRef<HTMLButtonElement>(null);
  const [{ render, snippets }, set] = useState(() => modes(key));
  const active = render || snippets;
  useEffect(() => {
    const field = ref.current?.closest<HTMLElement>("[data-composer-field]");
    const input = field?.querySelector<HTMLElement>("[data-message]");
    if (field && input) return bindControls(field, input, key, set);
  }, [key]);
  return (
    <>
      <button
        type="button"
        ref={ref}
        aria-pressed={render === snippets ? active : "mixed"}
        aria-keyshortcuts="Control+Shift+L"
        aria-label="Inline LaTeX"
        title={`Toggle both here (Ctrl+Shift+L) · Rendering ${render ? "on" : "off"} (Ctrl+Shift+M) · Snippets ${snippets ? "on" : "off"} (Ctrl+Shift+S)`}
        style={{
          font: "18px serif",
          color: "inherit",
          background: render
            ? "color-mix(in srgb,currentColor 13%,transparent)"
            : "transparent",
          border: 0,
          borderRadius: 8,
          width: 30,
          height: 30,
          cursor: "pointer",
          opacity: render ? 1 : 0.55,
        }}
        onClick={() => toggle(key, "both")}
      >
        ∑
      </button>
      <button
        type="button"
        title={`Manage snippets (Ctrl+Shift+.) · Expansion ${snippets ? "on" : "off"} (Ctrl+Shift+S)`}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+Shift+."
        aria-label="Manage math snippets"
        style={{
          border: 0,
          background: "transparent",
          color: "inherit",
          fontSize: 13,
          fontWeight: 550,
          minHeight: 34,
          borderRadius: 8,
          padding: "5px 8px",
          cursor: "pointer",
        }}
        onClick={() => manage(snippetKey)}
      >
        Snippets{!snippets ? " · off" : ""}
      </button>
    </>
  );
}
export default defineFacet((_host, self) => {
  composerPart(self, {
    slot: "controls",
    part: latex.id("math"),
    component: Toggle,
  });
});
