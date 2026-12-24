import { defaults, variables } from "./defaults.ts";
export type Snippet = {
  trigger: string;
  body: string;
  auto: boolean;
  description?: string;
  example?: string;
};
const existing: [string, string, string, number, string][] = [
  [
    "/",
    "\\frac{$0}{$1}$2",
    "mA",
    0,
    "Turn the preceding expression or selection into a fraction",
  ],
  ["m-inline", "$$0$", "any", 0, "Start inline math"],
  ["m-display", "$$\n$0\n$$", "any", 0, "Start display math"],
  ["m-frac", "\\frac{${0:a}}{${1:b}}$2", "any", 0, "Fraction"],
  ["m-sqrt", "\\sqrt{${0:x}}$1", "any", 0, "Square root"],
  [
    "m-sum",
    "\\sum_{${0:i=1}}^{${1:n}} ${2:a_i}$3",
    "any",
    0,
    "Sum with limits",
  ],
];
export const builtins = [...defaults, ...existing].map(
  ([trigger, body, flags, priority, description, example]) => ({
    description,
    example,
    trigger,
    body,
    flags,
    priority,
    auto: flags.includes("A"),
    pattern: flags.includes("r")
      ? new RegExp(
          "(?:" +
            trigger.replace(/\$\{(\w+)\}/g, (_, k) => variables[k]!) +
            ")$",
        )
      : undefined,
  }),
);
export function load(key: string): Snippet[] {
  try {
    const items = JSON.parse(localStorage.getItem(key) ?? "[]");
    return items.filter(
      (a: Snippet) =>
        typeof a?.trigger === "string" &&
        a.trigger &&
        typeof a.body === "string" &&
        typeof a.auto === "boolean",
    );
  } catch {
    return [];
  }
}
function context(prefix: string) {
  let mode = "t",
    start = 0;
  for (const m of prefix.matchAll(
    /```[\s\S]*?(?:```|$)|`[^`\n]*(?:`|$)|\\[\s\S]|\$\$|\$|\n/g,
  )) {
    const token = m[0];
    if (token.startsWith("`") && m.index + token.length === prefix.length)
      return { mode: "code", start };
    if (token === "\n" && mode === "n") mode = "t";
    if (token !== "$$" && token !== "$") continue;
    const delim = token === "$$" ? "M" : "n";
    if (mode !== "t" && mode !== delim) continue;
    mode = mode === "t" ? delim : "t";
    start = m.index + token.length;
  }
  return { mode, start };
}
export function lookup(prefix: string, auto: boolean, custom: Snippet[]) {
  const { mode, start } = context(prefix);
  if (mode === "code") return;
  const part = prefix.slice(start).slice(-512);
  if (mode !== "t" && /\\(?:text|operatorname)\{[^{}]*$/.test(part)) return;
  if (auto && /(?:^|\W)m-[a-z]*$/.test(part)) return;
  let best: { length: number; body: string; priority: number } | undefined;
  const consider = (length: number, body: string, priority: number) => {
    if (
      !best ||
      priority > best.priority ||
      (priority === best.priority && length > best.length)
    )
      best = { length, body, priority };
  };
  if (mode !== "t")
    for (const item of custom) {
      if (part.endsWith(item.trigger) && (!auto || item.auto))
        consider(item.trigger.length, item.body, 100);
    }
  // Include the opening delimiter for patterns that need a preceding non-backslash.
  const scope = mode === "t" ? part : "$" + part;
  for (const item of builtins) {
    const { flags, trigger, body, pattern, priority } = item;
    if (
      auto !== item.auto ||
      !(
        flags === "any" ||
        flags.includes(mode) ||
        (mode !== "t" && flags.includes("m"))
      )
    )
      continue;
    if (mode !== "t" && custom.some((x) => x.trigger === trigger)) continue;
    if (pattern) {
      const m = pattern.exec(scope);
      if (!m) continue;
      let replacement = body.replace(
        /\[\[(\d+)\]\]/g,
        (_, i) => m[Number(i) + 1] ?? "",
      );
      let length = m[0].length;
      if (length > part.length) {
        if (!replacement.startsWith("$")) continue;
        replacement = replacement.slice(1);
        length--;
      }
      if (mode === "t" && /\w/.test(part.at(-3) ?? "")) continue;
      consider(length, replacement, priority);
      continue;
    }
    if (!part.endsWith(trigger)) continue;
    const prev = part.slice(0, -trigger.length);
    if (
      (mode === "t" || flags === "any" || flags.includes("w")) &&
      /\w$/.test(prev)
    )
      continue;
    if (auto && /^[a-z]+$/i.test(trigger) && /\\[A-Za-z]*$/.test(prev))
      continue;
    consider(trigger.length, body, priority);
  }
  return best;
}
export function expand(body: string) {
  let text = "",
    last = 0;
  const slots = new Map<number, [number, number]>();
  for (const m of body.matchAll(/\$(?:(\d+)|\{(\d+):([^}]*)\})/g)) {
    text += body.slice(last, m.index);
    const val = m[3] ?? "",
      i = Number(m[1] ?? m[2]);
    if (!slots.has(i)) slots.set(i, [text.length, val.length]);
    text += val;
    last = m.index + m[0].length;
  }
  text += body.slice(last);
  return { text, places: [...slots.values()].sort((a, b) => a[0] - b[0]) };
}

// Only take the last term at the caret's nesting level. Never consume a
// delimiter, unmatched group, or another line of the user's draft.
export function fraction(prefix: string, selected: string) {
  const { mode, start } = context(prefix);
  if ((mode !== "M" && mode !== "n") || /[\n$]/.test(selected)) return;
  const part = prefix.slice(start);
  if (part.endsWith("\\")) return;
  const stack: { close: string; boundary: number; excluded: boolean }[] = [];
  let boundary = 0,
    excluded = false;
  for (let i = 0; i < part.length; i++) {
    const c = part[i]!;
    if (c === "\\") {
      i++;
      continue;
    }
    const index = "([{".indexOf(c);
    if (index >= 0) {
      stack.push({ close: ")]}"[index]!, boundary, excluded });
      if (
        c === "{" &&
        /(?:\^|\\(?:text|operatorname|pu|ce))\s*$/.test(part.slice(0, i))
      )
        excluded = true;
      boundary = i + 1;
    } else if (")]}".includes(c)) {
      const prior = stack.pop();
      if (!prior || prior.close !== c) return;
      boundary = prior.boundary;
      excluded = prior.excluded;
    } else if ("+-=\t\n,;<>".includes(c)) boundary = i + 1;
  }
  if (excluded) return;
  const numerator = selected || part.slice(boundary).trimStart();
  const text = `\\frac{${numerator}}{}`;
  // Write literal source, not a snippet template: a selected dollar or
  // placeholder-like sequence must never be interpreted as an instruction.
  const places: [number, number][] = [
    [text.length - 1, 0],
    [text.length, 0],
  ];
  if (!numerator) places.unshift([6, 0]);
  return { text, places, length: numerator.length };
}
