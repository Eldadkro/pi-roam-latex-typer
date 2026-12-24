import { builtins, load, type Snippet } from "./snippets.ts";

export function manage(key: string) {
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Math snippets");
  dialog.style.cssText =
    "color-scheme:light dark;background:Canvas;color:CanvasText;box-sizing:border-box;margin:auto;width:min(740px,96vw);max-height:92dvh;overflow:auto;border:1px solid #8886;border-radius:16px;padding:20px;box-shadow:0 12px 60px #0005;font:16px/1.5 system-ui";
  // Only static markup; all user-supplied values are assigned as text or input values.
  dialog.innerHTML = `<style>
 dialog[data-snips]::backdrop{background:#0007}
 dialog[data-snips] [hidden]{display:none!important}
 dialog[data-snips] :is(button,input,textarea,select){font:inherit;color:inherit;background:Canvas;border:1px solid #888a;padding:8px 12px;border-radius:9px;box-sizing:border-box;min-height:42px}
 dialog[data-snips] :is(input:not([type=checkbox]),textarea){width:100%;font-family:monospace;min-width:0}
 dialog[data-snips] input[type=checkbox]{min-height:0;width:18px;height:18px;vertical-align:middle}
 dialog[data-snips] button{cursor:pointer}dialog[data-snips] button:hover{background:#8882}
 dialog[data-snips] :focus-visible{outline:3px solid #438aeb;outline-offset:1px}
 dialog[data-snips] :is(header,footer,.tools){display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}
 dialog[data-snips] .tools input{flex:1 1 200px}
 dialog[data-snips] section{max-height:52dvh;overflow:auto;overscroll-behavior:contain;scroll-padding-top:48px;border:1px solid #8886;border-radius:10px;margin:12px 0}
 dialog[data-snips] table{border-spacing:0;border-collapse:separate;width:100%;table-layout:fixed;text-align:left;color:inherit;font:inherit}
 dialog[data-snips] :is(th,td){padding:12px 18px;text-align:left;vertical-align:middle;overflow-wrap:anywhere;border-bottom:1px solid #8884}
 dialog[data-snips] :is(th,td)+:is(th,td){border-left:1px solid #8884}
 dialog[data-snips] thead th{position:sticky;top:0;z-index:1;background:color-mix(in srgb,CanvasText 9%,Canvas);font:600 14px/1.5 system-ui}
 dialog[data-snips] tbody tr{cursor:pointer}dialog[data-snips] tbody tr:nth-child(even){background:#8881}
 dialog[data-snips] tbody tr:is(:hover,:focus-within){background:#438aeb24}
 dialog[data-snips] tbody button{min-height:32px;max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;background:#8881;font:600 15px/1.4 monospace;padding:4px 8px;border-radius:6px}
 dialog[data-snips] td:last-child{font-size:14px}
 dialog[data-snips] col:first-child{width:28%}dialog[data-snips] col:last-child{width:18%}
 dialog[data-snips] small{font-size:14px}dialog[data-snips] form label{display:block;margin-top:12px}
 dialog[data-snips] header #new{background:#17684e;color:white}
 @media(max-width:520px){dialog[data-snips] :is(th,td){padding:10px 5px;font-size:14px}dialog[data-snips] col:last-child{width:23%}dialog[data-snips] tbody button{padding:3px;font-size:13px}dialog[data-snips] header strong{width:100%}}
 </style><header><strong style="font-size:20px;flex:auto">Math snippets</strong><button id="new">+ New snippet</button><button id="close" aria-label="Close">×</button></header>
 <form hidden><label>Shortcut<input id="trigger" required maxlength="64" placeholder="e.g. cov" autocomplete="off"></label>
 <label>What it does<input id="description" maxlength="160" placeholder="e.g. Covariance"></label>
 <label>LaTeX<textarea id="body" required rows="3" maxlength="4096" spellcheck="false" placeholder="\\operatorname{Cov}($0,$1)$2"></textarea></label>
 <small>Use $0, $1, $2 in order for Tab stops, or \${0:x} for selected text.</small>
 <p><label><input type="checkbox" id="auto"> Expand automatically inside math (otherwise press Tab)</label></p>
 <footer><button type="submit" style="background:#17684e;color:white">Save snippet</button><button type="button" id="cancel">Cancel</button><button type="button" id="remove">Delete</button></footer><div role="alert"></div></form>
 <div id="browse"><div class="tools"><input id="filter" type="search" placeholder="Search commands, descriptions or LaTeX" aria-label="Search snippets"><select id="scope" aria-label="Filter snippets"><option value="all">All snippets</option><option value="mine">My snippets</option><option value="auto">Automatic</option><option value="tab">Tab only</option></select></div>
 <small id="summary" role="status"></small><section><table aria-label="Matching snippets"><colgroup><col><col><col></colgroup><thead><tr><th scope="col">Command</th><th scope="col">What it does</th><th scope="col">Trigger</th></tr></thead><tbody></tbody></table></section>
 <small>↑ ↓ Browse · Enter Open · Esc Back or close · Ctrl+Shift+. Open from chat</small></div>`;
  dialog.dataset.snips = "";
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  const get = (id: string) => dialog.querySelector<HTMLInputElement>("#" + id)!;
  const form = dialog.querySelector("form")!,
    list = dialog.querySelector("tbody")!,
    trigger = get("trigger"),
    body = dialog.querySelector("textarea")!,
    auto = get("auto"),
    filter = get("filter"),
    error = dialog.querySelector("[role=alert]")!;
  const scope = dialog.querySelector("select")!;
  let original = "";
  function browse() {
    form.hidden = true;
    get("browse").hidden = false;
    get("new").hidden = false;
    filter.focus();
  }

  function edit(item?: Snippet, own = false, readOnly = false) {
    trigger.readOnly = body.readOnly = auto.disabled = readOnly;
    form.querySelector<HTMLButtonElement>("button[type=submit]")!.hidden =
      readOnly;
    get("cancel").textContent = readOnly ? "Back" : "Cancel";
    original = own && item ? item.trigger : "";
    get("description").value = item?.description ?? "";
    get("description").readOnly = readOnly;
    trigger.value = item?.trigger ?? "";
    body.value = item?.body ?? "";
    auto.checked = item?.auto ?? false;
    get("remove").hidden = !original;
    get("browse").hidden = true;
    get("new").hidden = true;
    form.hidden = false;
    error.textContent = "";
    trigger.focus();
  }
  function render() {
    list.replaceChildren();
    list.closest("section")!.scrollTop = 0;
    const q = filter.value.toLowerCase(),
      custom = load(key);
    const items = scope.value === "mine" ? custom : [...custom, ...builtins];
    for (const item of items) {
      if (
        (scope.value === "auto" && !item.auto) ||
        (scope.value === "tab" && item.auto)
      )
        continue;
      if ("flags" in item && custom.some((x) => x.trigger === item.trigger))
        continue;
      if (
        !`${item.trigger} ${item.example ?? ""} ${item.description ?? ""} ${item.body}`
          .toLowerCase()
          .includes(q)
      )
        continue;
      const row = document.createElement("button"),
        own = custom.includes(item);
      const regex = "pattern" in item && !!item.pattern;
      row.tabIndex = -1;
      row.title = item.trigger + " → " + item.body;
      const tr = list.insertRow();
      const command = document.createElement("th");
      command.scope = "row";
      tr.append(command);
      command.append(row);
      row.textContent = item.example ?? item.trigger;
      const detail = tr.insertCell();
      detail.textContent = item.description || item.body;
      const mode = tr.insertCell();
      mode.textContent = item.auto ? "Auto" : "Tab";
      row.setAttribute(
        "aria-label",
        `${row.textContent}: ${detail.textContent}, ${mode.textContent}`,
      );
      tr.onclick = (e) => {
        if (e.target !== row) row.click();
      };
      if (
        regex ||
        ("flags" in item && ["any", "tA", "tAw"].includes(String(item.flags)))
      ) {
        row.onclick = () => edit(item, false, true);
        row.title += " (read only)";
      } else row.onclick = () => edit(item, own);
    }
    const first = list.querySelector("button");
    if (first) first.tabIndex = 0;
    get("summary").textContent =
      `${list.childElementCount} shown · ${custom.length} yours · Shared across projects on this device`;
  }
  function save(items: Snippet[]) {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      error.textContent = "Could not save to local storage.";
      return;
    }
    window.dispatchEvent(new Event(key));
    browse();
    scope.value = "all";
    filter.value = "";
    render();
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    if (trigger.readOnly) return;
    const name = trigger.value.trim();
    if (!name || /\s|\$/.test(name) || !body.value.trim()) {
      error.textContent = "Use a shortcut without spaces or $ and enter LaTeX.";
      return;
    }
    if (
      builtins.some(
        (x) =>
          x.trigger === name && (x.flags === "any" || x.flags.startsWith("t")),
      )
    ) {
      error.textContent = "That shortcut is reserved for the editor.";
      return;
    }
    const items = load(key).filter((x) => x.trigger !== original);
    if (items.some((x) => x.trigger === name)) {
      error.textContent = "That shortcut already exists. Select it to edit.";
      return;
    }
    save([
      {
        trigger: name,
        description: get("description").value.trim(),
        body: body.value,
        auto: auto.checked,
      },
      ...items,
    ]);
  };
  get("remove").onclick = () =>
    save(load(key).filter((x) => x.trigger !== original));
  get("new").onclick = () => edit();
  get("close").onclick = () => dialog.close();
  get("cancel").onclick = browse;
  scope.onchange = render;
  dialog.addEventListener("cancel", (e) => {
    if (!form.hidden) {
      e.preventDefault();
      browse();
    }
  });
  dialog.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (!form.hidden || e.isComposing) return;
    if (e.target !== filter && !list.contains(e.target as Node)) return;
    const rows = Array.from(list.querySelectorAll("button"));
    if (e.target === filter && e.key === "Enter") {
      e.preventDefault();
      rows[0]?.click();
      return;
    }
    if (!["ArrowUp", "ArrowDown"].includes(e.key) || !rows.length) return;
    e.preventDefault();
    const i = rows.indexOf(document.activeElement as HTMLButtonElement);
    const target =
      e.key === "ArrowDown"
        ? rows[Math.min(i + 1, rows.length - 1)]
        : i === -1
          ? rows.at(-1)
          : rows[i - 1];
    if (!target) {
      filter.focus();
      return;
    }
    for (const row of rows) row.tabIndex = row === target ? 0 : -1;
    target.focus();
  });
  filter.oninput = render;
  render();
  dialog.showModal();
  filter.focus();
}
