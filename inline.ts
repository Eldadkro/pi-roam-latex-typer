import katex from "katex";

// The native editor owns every node in the prompt. A highlight hides only the
// source glyphs; MathML is drawn on a sibling, never serialized into a draft.
import { expand, lookup, load, fraction } from "./snippets.ts";
let nextId = 0;
export function attach(
  field: HTMLElement,
  input: HTMLElement,
  storageKey = "eldad.snippets",
  enabled = { render: true, snippets: true },
) {
  const id = "eldadmath" + ++nextId;
  const style = document.createElement("style");
  style.textContent = `::highlight(${id}){color:transparent;-webkit-text-fill-color:transparent;text-shadow:none}`;
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:absolute;pointer-events:none;inset:0;overflow:hidden;z-index:1";
  const relative = getComputedStyle(field).position === "static";
  const previous = field.style.position;
  if (relative) field.style.position = "relative";
  field.append(style, layer);
  const cache = new Map<string, string>();
  let frame = 0,
    composing = false;
  function schedule() {
    if (enabled.render && !frame) frame = requestAnimationFrame(paint);
  }
  function paint() {
    frame = 0;
    layer.replaceChildren();
    if (!CSS.highlights || typeof Highlight === "undefined") return;
    CSS.highlights.delete(id);
    if (composing || !input.isConnected) return;
    const sel = getSelection();
    if (sel && !sel.isCollapsed && sel.containsNode(input, true)) return;
    const base = layer.getBoundingClientRect(),
      box = input.getBoundingClientRect();
    layer.style.clipPath = `inset(${box.top - base.top}px ${base.right - box.right}px ${base.bottom - box.bottom}px ${box.left - base.left}px)`;
    // Some WebKit builds expose Highlights but still paint editable text.
    // Cover only source rectangles, not the spaces beside them or the caret.
    const backgrounds: string[] = [];
    for (
      let parent: HTMLElement | null = input;
      parent;
      parent = parent.parentElement
    ) {
      const bg = getComputedStyle(parent).backgroundColor;
      if (bg === "rgba(0, 0, 0, 0)") continue;
      backgrounds.push(`linear-gradient(${bg}, ${bg})`);
      if (/^rgb\(/.test(bg)) break;
    }
    const surface = [...backgrounds, "Canvas"].join(",");
    const hidden = new Highlight();
    for (const node of Array.from(input.childNodes)) {
      if (!(node instanceof Text)) continue;
      const re =
        /```[\s\S]*?(?:```|$)|`[^`\n]*`|\\\$|\$\$((?:\\[\s\S]|(?!\$\$)[^\\])+?)\$\$|\$(?!\$)((?:\\[^\n]|[^$\\\n])+?)\$(?!\d)/g;
      for (const m of node.data.matchAll(re)) {
        const tex = m[1] ?? m[2];
        if (!tex?.trim() || tex.length > 2500 || hidden.size >= 50) continue;
        const start = m.index,
          end = start + m[0].length;
        if (
          document.activeElement === input &&
          sel?.anchorNode === node &&
          sel.anchorOffset > start &&
          sel.anchorOffset < end
        )
          continue;
        const range = new Range();
        range.setStart(node, start);
        range.setEnd(node, end);
        const rects = Array.from(range.getClientRects()).filter(
          (r) => r.width > 0,
        );
        if (!rects.length) continue;
        const block = m[1] !== undefined;
        if (!block && rects.length > 1) continue;
        const full =
          block &&
          !node.data.slice(0, start).split("\n").pop()?.trim() &&
          !node.data.slice(end).split("\n")[0]?.trim();
        if (!full && rects.length > 1) continue;
        const r = range.getBoundingClientRect();
        if (r.bottom < box.top || r.top > box.bottom) continue;
        let html = cache.get(m[0]);
        if (!html) {
          try {
            html = katex.renderToString(tex, {
              output: "mathml",
              displayMode: block,
              trust: false,
              maxExpand: 300,
              maxSize: 10,
              throwOnError: true,
            });
          } catch {
            continue;
          }
          if (cache.size > 100) cache.clear();
          cache.set(m[0], html);
        }
        const el = document.createElement("span");
        const w = full ? box.width : r.width;
        el.style.cssText = `position:absolute;white-space:nowrap;pointer-events:auto;cursor:text;left:${(full ? box.left : r.left) - base.left + w / 2}px;top:${r.top - base.top + r.height / 2}px;font-size:${getComputedStyle(input).fontSize};line-height:1;transform:translate(-50%,-50%)`;
        el.innerHTML = html;
        layer.append(el);
        const size = el.getBoundingClientRect();
        const scale = Math.min(1, w / size.width, (r.height + 3) / size.height);
        if (scale < 0.52 || !size.width) {
          el.remove();
          continue;
        }
        el.style.transform += ` scale(${scale})`;
        el.onpointerdown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          input.focus();
          if (node.parentNode === input)
            getSelection()?.collapse(node, end - (block ? 2 : 1));
          schedule();
        };
        for (const rect of rects) {
          const mask = document.createElement("span");
          mask.style.cssText = `position:absolute;left:${rect.left - base.left}px;top:${rect.top - base.top}px;width:${rect.width}px;height:${rect.height}px;background:${surface};pointer-events:none`;
          layer.insertBefore(mask, el);
        }
        hidden.add(range);
      }
    }
    CSS.highlights.set(id, hidden);
  }
  type Stop = { tail: string; start: number; places: [number, number][] };
  let stops: Stop[] = [];
  let custom = load(storageKey);
  function insert(auto: boolean, typed = "") {
    const s = getSelection(),
      node = s?.anchorNode;
    if (
      !s ||
      !(node instanceof Text) ||
      node.parentNode !== input ||
      s.focusNode !== node
    )
      return false;
    const left = Math.min(s.anchorOffset, s.focusOffset),
      pos = Math.max(s.anchorOffset, s.focusOffset);
    const prefix = node.data.slice(0, left);
    const slash =
      typed === "/" &&
      !custom.some(
        (x) =>
          x.trigger === "/" ||
          (x.auto && x.trigger !== "//" && (prefix + "/").endsWith(x.trigger)),
      );
    if (!s.isCollapsed && !slash) return false;
    let result;
    if (slash) {
      // A second slash at the fresh numerator is the existing // shortcut.
      if (
        s.isCollapsed &&
        prefix.endsWith("\\frac{") &&
        node.data.startsWith("}{}", pos) &&
        stops.at(-1)?.start === pos - 6
      )
        return true;
      result = fraction(prefix, node.data.slice(left, pos));
      if (!result) return false;
    } else {
      const match = lookup(prefix + typed, auto, custom);
      if (!match) return false;
      result = { ...expand(match.body), length: match.length - typed.length };
    }
    const { text, places, length } = result;
    const start = pos - length,
      tail = node.data.slice(pos),
      before = node.data.slice(0, start);
    if (text === node.data.slice(start, pos)) return false;
    s.setBaseAndExtent(node, start, node, pos);
    input.dispatchEvent(
      new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "insertReplacementText",
        data: text,
      }),
    );
    const n = s.anchorNode;
    if (!(n instanceof Text) || n.data !== before + text + tail) {
      if (node.parentNode === input && node.length >= pos)
        s.collapse(node, pos);
      return false;
    }
    const first = places.shift();
    if (first) {
      if (!places.length && first[0] + first[1] < text.length)
        places.push([text.length, 0]);
      if (places.length)
        stops.push({
          start,
          tail,
          places: places.map(([a, b]) => [text.length - a, b]),
        });
      s.setBaseAndExtent(n, start + first[0], n, start + first[0] + first[1]);
    }
    schedule();
    return true;
  }
  function advance() {
    const s = getSelection(),
      node = s?.anchorNode;
    if (!s || !(node instanceof Text) || node.parentNode !== input)
      return false;
    while (stops.length) {
      const t = stops.at(-1)!,
        end = node.length - t.tail.length;
      const [back, len] = t.places.shift()!;
      if (!t.places.length) stops.pop();
      if (
        !node.data.endsWith(t.tail) ||
        s.anchorOffset < t.start ||
        s.anchorOffset > end ||
        end - back < t.start ||
        end - back + len > end
      )
        continue;
      s.setBaseAndExtent(node, end - back, node, end - back + len);
      schedule();
      return true;
    }
    return false;
  }
  function keydown(e: KeyboardEvent) {
    if (e.key === "Escape" || e.key.startsWith("Arrow")) stops = [];
    if (
      e.key !== "Tab" ||
      e.isComposing ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.shiftKey ||
      input.hasAttribute("data-popup-open")
    )
      return;
    if (insert(false) || advance()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
  const abort = new AbortController(),
    opts = { signal: abort.signal, capture: true };
  window.addEventListener(
    storageKey,
    () => {
      custom = load(storageKey);
    },
    opts,
  );
  window.addEventListener(
    "storage",
    () => {
      custom = load(storageKey);
    },
    opts,
  );
  input.addEventListener(
    "beforeinput",
    (event) => {
      if (
        !enabled.snippets ||
        composing ||
        event.isComposing ||
        !event.cancelable ||
        event.inputType !== "insertText" ||
        event.data?.length !== 1
      )
        return;
      if (insert(true, event.data)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    opts,
  );
  if (enabled.snippets) input.addEventListener("keydown", keydown, opts);
  input.addEventListener(
    "compositionstart",
    () => {
      composing = true;
      schedule();
    },
    opts,
  );
  input.addEventListener(
    "compositionend",
    () => {
      composing = false;
      schedule();
    },
    opts,
  );
  input.addEventListener(
    "pointerdown",
    () => {
      stops = [];
    },
    opts,
  );
  for (const name of ["focus", "blur", "input", "scroll"])
    input.addEventListener(name, schedule, opts);
  document.addEventListener("selectionchange", schedule, opts);
  const changes = new MutationObserver(schedule);
  changes.observe(input, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  const size = new ResizeObserver(schedule);
  size.observe(input);
  size.observe(field);
  schedule();
  return () => {
    abort.abort();
    changes.disconnect();
    size.disconnect();
    cancelAnimationFrame(frame);
    CSS.highlights?.delete(id);
    style.remove();
    layer.remove();
    if (relative) field.style.position = previous;
  };
}
