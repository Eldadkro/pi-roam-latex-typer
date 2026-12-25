# Pi Roam LaTeX Typer

Write LaTeX in the chat composer and preview it **before you send**. Move the cursor outside a formula to see it rendered, or click the formula to edit its source. The message you send contains the original LaTeX, not an image or HTML.

This is a **Pi Roam plugin** (`eldad.latex`), not a Pi CLI extension. It runs in every chat: inside a project its switches are kept for the whole project, and in a session made outside a project (at Global, or any other place) they are kept for the place the session was made in.

## Install

In Pi Roam, open **Plugins → Add plugin** and enter:

```text
git:github.com/Eldadkro/pi-roam-latex-typer
```

Or use the Pi Roam CLI:

```sh
pi-roam plugin install git:github.com/Eldadkro/pi-roam-latex-typer
```

Open a chat and look for **∑** and **Snippets** beside the chat input. Rendering and expansion start enabled unless you previously switched them off in that project (or, outside a project, in that place).

### Install from source

For local development, use Git, Node.js, and npm:

```sh
git clone https://github.com/Eldadkro/pi-roam-latex-typer.git
cd pi-roam-latex-typer
npm ci
```

In **Plugins → Add plugin**, enter the absolute path printed by `pwd` instead of the Git source. Keep the folder in place. Use only one installation method at a time.

## Try a fraction

1. In an empty chat draft, type `mk` to enter inline math.
2. Type `x/`. The plugin puts `x` in the numerator and moves the cursor to the denominator.
3. Type `y`, then press **Tab** to leave the fraction.
4. Press **Tab** again to leave the formula and see the preview.

The draft contains `$\frac{x}{y}$`. Click the preview to edit it again.

A single `/` acts on the preceding term, not necessarily the entire line. For example, `a+b/` puts only `b` in the numerator. To use `a+b` as the numerator, select it inside math mode and press `/`. Use `/` or `//` at the start of a formula for an empty fraction. Outside math mode, `/` remains an ordinary slash.

## Write and preview math

Type `$...$` for inline math or `$$...$$` for display math. For example:

```latex
The sample mean is $\bar{x}$, where

$$
\bar{x} = \frac{1}{n}\sum_{i=1}^{n} x_i
$$
```

The preview uses [KaTeX](https://katex.org/) and browser MathML. It affects the draft only; rendering in sent messages depends on Pi Roam's transcript viewer.

## Keyboard shortcuts

Focus the chat input first. On macOS use **Control (⌃)**, not Command.

| Shortcut | Action |
| --- | --- |
| `Ctrl+Shift+M` | Toggle the math preview without changing expansion |
| `Ctrl+Shift+S` | Toggle automatic and Tab-triggered snippets without changing the preview |
| `Ctrl+Shift+L` | Turn both features off if either is on, or turn both on if both are off |
| `Ctrl+Shift+.` | Open the snippet manager, even when expansion is off |
| `Tab` | Expand a manual shortcut or move to the next placeholder |
| `Esc` | Stop navigating placeholders |

The **∑** button also toggles both features. Hover over it to check their current state.

## Snippet reference

Click **Snippets** to search the 200 built-in definitions by command, description, or LaTeX. Filter by **My snippets**, **Automatic**, or **Tab only**. Use ↑ and ↓ to browse, **Enter** to open a row, and **Esc** to go back or close the window.

**Auto** means the command expands as you type. **Tab** means type the command and press Tab. Commands are case-sensitive. Start in ordinary text for `mk` and `dm`; try the remaining examples inside a formula.

| Command | What it does | Trigger |
| --- | --- | --- |
| `mk` | Start inline math | Auto |
| `dm` | Start display math | Auto |
| `@a` | Greek letter α | Auto |
| `xsr` | Square x | Auto |
| `sq` | Square root | Auto |
| `//` | Empty fraction | Auto |
| `sum` | Summation symbol | Auto |
| `\sum` | Add summation limits | Tab |
| `RR` | Real numbers | Auto |
| `EE` / `PP` | Expectation / probability | Auto |
| `inprob` / `indist` | Convergence in probability / distribution | Auto |
| `weak` | Weak convergence | Auto |
| `ae` | Almost everywhere convergence | Tab |
| `ip` | Inner product | Tab |
| `argmin` / `argmax` | Argument of the minimum / maximum | Tab |
| `esssup` | Essential supremum | Tab |

## Create a snippet

Open **Snippets → + New snippet**. For a covariance shortcut, enter:

| Field | Value |
| --- | --- |
| Shortcut | `cov` |
| What it does | Covariance of two variables |
| LaTeX | `\operatorname{Cov}($0,$1)$2` |
| Expand automatically | Checked |

Choose **Save snippet**. Inside math, type `cov`, then `X`, **Tab**, `Y`, **Tab**. The result is `\operatorname{Cov}(X,Y)`.

Use `$0`, `$1`, `$2` in order for cursor stops, or `${0:x}` to preselect a default value. Enter a single backslash for LaTeX commands. Leave automatic expansion unchecked for shortcuts you prefer to trigger with Tab.

Open a saved row to edit or delete it. Customizing an editable built-in creates an override; deleting the override restores the default. Pattern rules and reserved editor shortcuts are read-only.

## Settings and storage

- **Per project:** rendering and snippet expansion switches. Changing one project does not change another.
- **Shared across projects on this device:** custom snippets and overrides. These are stored in browser local storage, not in the repository. Clearing site data can remove them.
- **Built in:** snippet definitions are bundled with the plugin. No VS Code installation is required, and later edits to VS Code settings are not synced.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No ∑ or Snippets button | Open a coding project and check that **Inline LaTeX** is loaded in Plugins. |
| A formula stays as source | Move the cursor outside both delimiters, clear any selection, and check the rendering switch. Incomplete, unsupported, wrapped, or oversized formulas may stay as source. |
| A shortcut stays as text | Check that expansion is on, you are in math mode, and the shortcut's case and trigger match the table. |
| You want raw LaTeX while typing | Turn off rendering with `Ctrl+Shift+M`. Snippets can stay on. |

## Development and tests

The plugin loads from TypeScript source. After editing, use **Apply** on the Plugins page to reload it.

The browser tests use Playwright, installed Google Chrome, and the Elanor editor used by Pi Roam. From the repository root, run the following, replacing the example path with the editor file in your Pi Roam runtime:

```sh
node test.mjs "/path/to/pi-roam/node_modules/@earendil-works/elanor-react/dist/composer/editor/editor.js"
```

The tests exercise the editor in Chrome, not a full Pi Roam session. Check project detection and button placement in Pi Roam itself.

## Credits

The bundled snippets include definitions adapted from **LaTeX Suite for VS Code 1.1.1** by qmvis, based on the work of artisticat1. See [the upstream MIT license](LICENSE-latex-suite.txt). This plugin implements its own expansion logic and does not run the VS Code extension or its JavaScript replacement functions.
