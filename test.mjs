import { build } from "esbuild";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const js = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `import {manage} from './manager.ts';window.manage=()=>manage(snippetKey);import {bindControls,snippetKey,modes,toggle} from './controls.ts';import {Editor} from ${JSON.stringify(process.argv[2])};
const editor=new Editor({editable:true,toText:v=>v.join(''),onChange:v=>{window.draft=v.join('');queueMicrotask(()=>editor.show(v,'test'))},onSubmit:v=>window.sent=v.join(''),reportValidity:()=>true,submitShortcut:'enter'},[],'test');
editor.bind(promptBox);promptBox.onkeydown=e=>editor.handleKeyDown(e);localStorage.setItem('eldad.latex:first:snippets',JSON.stringify([{trigger:'legacy',body:'old',auto:false}]));
window.openProject=id=>{window.detach?.();window.detach=bindControls(field,promptBox,'eldad.latex:'+id,s=>window.mode=s)};window.openProject('second');promptBox.focus();`,
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.error(e.message));
  await p.route("https://test.invalid/", (route) =>
    route.fulfill({ contentType: "text/html", body: "<html></html>" }),
  );
  await p.goto("https://test.invalid/");
  await p.setContent(
    '<div id="field" style="width:500px"><div contenteditable id="promptBox" style="white-space:pre-wrap;line-height:24px"></div></div>',
  );
  await p.addScriptTag({ content: js.outputFiles[0].text });
  const type = (t) => p.keyboard.type(t),
    key = (k) => p.keyboard.press(k),
    tab = () => key("Tab");
  assert.equal(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("eldad.latex:snippets"))[0].trigger,
    ),
    "legacy",
  );
  await key("Control+Shift+l");
  await p.evaluate(() => window.openProject("first"));
  assert.deepEqual(await p.evaluate(() => window.mode), {
    render: true,
    snippets: true,
  });
  await type("mklegacy");
  await tab();
  assert.equal(await p.evaluate(() => window.draft), "$old$");
  await p.evaluate(() => window.openProject("second"));
  assert.deepEqual(await p.evaluate(() => window.mode), {
    render: false,
    snippets: false,
  });
  await p.evaluate(() => {
    localStorage.setItem("eldad.latex:snippets", "[]");
    window.openProject("first");
  });
  await key("ControlOrMeta+a");
  await key("Backspace");
  await type("Example m-inline");
  await tab();
  await type("m-frac");
  await tab();
  await type("x");
  await tab();
  await type("y");
  await tab();
  await key("ArrowRight");
  await type(" done");
  await p.waitForTimeout(150);
  const expected = "Example $\\frac{x}{y}$ done";
  console.log(
    await p.evaluate(() => [
      window.draft,
      document.querySelectorAll("math").length,
    ]),
  );
  assert.equal(await p.evaluate(() => window.draft), expected);
  await p.locator("math").click({ timeout: 1500 });
  await p.waitForTimeout(80);
  assert.equal(await p.locator("math").count(), 0);
  await key("Enter");
  assert.equal(await p.evaluate(() => window.sent), expected);
  await key("ControlOrMeta+a");
  await type("m-display");
  await tab();
  await type("x^2");
  await tab();
  await p.waitForTimeout(120);
  assert.equal(await p.locator("math").count(), 1);
  const check = async (shortcut, expected, manual = false) => {
    await key("ControlOrMeta+a");
    await key("Backspace");
    await type("mk" + shortcut);
    if (manual) await tab();
    assert.equal(
      await p.evaluate(() => window.draft),
      "$" + expected + "$",
      shortcut,
    );
  };
  for (const [name, expansion] of Object.entries({
    EE: "\\mathbb{E}",
    PP: "\\mathbb{P}",
    inprob: "\\xrightarrow{\\mathbb{P}}",
    indist: "\\xrightarrow{d}",
    weak: "\\rightharpoonup",
    "@a": "\\alpha",
    xsr: "x^{2}",
    sum: "\\sum",
    "\\sum": "\\sum",
  }))
    await check(name, expansion);
  for (const [name, expansion] of Object.entries({
    ae: "\\xrightarrow{\\text{a.e.}}",
    ip: "\\left\\langle ,\\right\\rangle",
    argmin: "\\operatorname*{arg\\,min}_{}",
    argmax: "\\operatorname*{arg\\,max}_{}",
    esssup: "\\operatorname*{ess\\,sup}_{}",
  }))
    await check(name, expansion, true);
  await check("/", "\\frac{}{}");
  await check("a+x/", "a+\\frac{x}{}");
  await type("y");
  await tab();
  await type("+z");
  assert.equal(await p.evaluate(() => window.draft), "$a+\\frac{x}{y}+z$");
  await check("x+y", "x+y");
  await p.evaluate(() => {
    const s = getSelection();
    s.setBaseAndExtent(s.anchorNode, 1, s.anchorNode, 4);
  });
  await type("/");
  assert.equal(await p.evaluate(() => window.draft), "$\\frac{x+y}{}$");
  await key("ControlOrMeta+a");
  await key("Backspace");
  await type("a/b");
  assert.equal(await p.evaluate(() => window.draft), "a/b");
  await check("//", "\\frac{}{}");
  await type("x");
  await tab();
  await type("y");
  await tab();
  await tab();
  await type("!");
  assert.equal(await p.evaluate(() => window.draft), "$\\frac{x}{y}$!");
  await p.evaluate(() => window.manage());
  await p.click("#new");
  await p.fill("#trigger", "mycov");
  await p.fill("#body", "\\operatorname{Cov}($0,$1)$2");
  await p.click("button[type=submit]");
  await p.click("#close");
  await p.focus("#promptBox");
  await check("mycov", "\\operatorname{Cov}(,)", true);
  await type("x");
  await tab();
  await type("y");
  await tab();
  assert.equal(
    await p.evaluate(() => window.draft),
    "$\\operatorname{Cov}(x,y)$",
  );
  await p.evaluate(() => window.manage());
  await p.fill("#filter", "mycov");
  await p.click("section button");
  await p.check("#auto");
  await p.click("button[type=submit]");
  await p.click("#close");
  await p.focus("#promptBox");
  await check("mycov", "\\operatorname{Cov}(,)");
  await p.evaluate(() => window.manage());
  await p.fill("#filter", "mycov");
  await p.click("section button");
  await p.click("#remove");
  await p.click("#close");
  await p.focus("#promptBox");
  await check("mycov", "mycov");
  await key("ControlOrMeta+a");
  await key("Backspace");
  await type("EE PP inprob homework");
  assert.equal(await p.evaluate(() => window.draft), "EE PP inprob homework");
  await key("ControlOrMeta+a");
  await key("Backspace");
  await type("dmEE");
  assert.equal(await p.evaluate(() => window.draft), "$$\n\\mathbb{E}\n$$");
  for (const source of ["$x $", "$ x $ ", "$x$ ", "$\\sum  $ ", "$$ x $$ "]) {
    await key("ControlOrMeta+a");
    await key("Backspace");
    await type(source);
    await p.waitForTimeout(80);
    assert.equal(await p.locator("math").count(), 1, source);
    assert.equal(await p.evaluate(() => window.draft), source);
  }
  await p.evaluate(() => window.manage());
  assert.equal(await p.locator("tbody tr").count(), 200);
  await p.fill("#filter", "Expected value");
  assert.deepEqual(await p.locator("tbody tr > *").allTextContents(), [
    "EE",
    "Expected value",
    "Auto",
  ]);
  await p.selectOption("#scope", "tab");
  await p.fill("#filter", "argmin");
  await key("ArrowDown");
  assert.equal(await p.locator("section button:focus").count(), 1);
  await key("Enter");
  assert.equal(await p.inputValue("#trigger"), "argmin");
  await key("Escape");
  await p.waitForSelector("#filter", { timeout: 1200 });
  await p.setViewportSize({ width: 360, height: 640 });
  assert.ok(
    await p
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await p.click("#close");
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.focus("#promptBox");
  const keys = async (letter) => key("Control+Shift+" + letter);
  await keys("m");
  assert.equal(await p.locator("math").count(), 0);
  await check("EE", "\\mathbb{E}");
  await keys("s");
  assert.deepEqual(await p.evaluate(() => window.mode), {
    render: false,
    snippets: false,
  });
  await keys("m");
  await key("ControlOrMeta+a");
  await key("Backspace");
  await type("$EE$");
  await p.waitForTimeout(80);
  assert.equal(await p.evaluate(() => window.draft), "$EE$");
  assert.equal(await p.locator("math").count(), 1);
  await keys("l");
  assert.equal(await p.locator("math").count(), 0);
  await keys("l");
  assert.deepEqual(await p.evaluate(() => window.mode), {
    render: true,
    snippets: true,
  });
  await keys("Period");
  assert.equal(await p.locator("dialog").count(), 1);
  await p.click("#close");
  await p.focus("#promptBox");
  // Simulate an editor where the highlight rule fails to hide source glyphs.
  await key("ControlOrMeta+a");
  await p.evaluate(() => {
    field.style.cssText += ";background:rgb(46,46,46);color:white";
    promptBox.style.outline = "none";
    promptBox.style.caretColor = "transparent";
    field.querySelector("style").sheet.disabled = true;
  });
  await type("$\\sum$ ");
  await p.locator("math").waitFor({ state: "visible", timeout: 1500 });
  await p.waitForTimeout(100);
  assert.equal(await p.evaluate(() => window.draft), "$\\sum$ ");
  const rendered = await p.locator("#field").screenshot();
  await p.evaluate(() => {
    promptBox.style.visibility = "hidden";
  });
  const noSource = await p.locator("#field").screenshot();
  assert.ok(rendered.equals(noSource), "source visible behind rendered sum");
  await p.evaluate(() => window.detach());
  assert.equal(await p.locator("math").count(), 0);
  console.log("passed");
} finally {
  await browser.close();
}
