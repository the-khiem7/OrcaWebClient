// Compare what Ctrl+K / Ctrl+P do on one page, with lower-case key values as a real keyboard sends.
//   node test/palette-keys.mjs --port <debug port> [--match web-index]
// Prints, per focus target and key: whether the page saw the keydown, whether it was prevented, and which
// overlays appeared (role=dialog, cmdk, listbox, visible text inputs).
import { Cdp, listTargets, sleep } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const port = Number(opt("port", "9333"));
const match = opt("match", "web-index");
const t = (await listTargets(port)).find((x) => x.type === "page" && x.url.includes(match));
if (!t) throw new Error("no page matching " + match);
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
await cdp.send("Runtime.enable");
const probe = `JSON.stringify({seen: window.__pk.slice(-1)[0] || null, overlays: document.querySelectorAll('[role=dialog],[cmdk-root],[role=listbox]').length,
  inputs: [...document.querySelectorAll('input')].filter(i => i.offsetParent).map(i => i.placeholder || i.type).slice(0, 3),
  ae: document.activeElement.tagName})`;
await cdp.eval(`window.__pk=[]; window.addEventListener('keydown', e => { if (e.ctrlKey) setTimeout(() => window.__pk.push({key: e.key, prevented: e.defaultPrevented})); }, true); 1`);
const press = async (code, key, mods, vk) => {
  for (const type of ["rawKeyDown", "keyUp"]) await cdp.send("Input.dispatchKeyEvent", { type, modifiers: mods, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
};
const spots = { sidebar: [200, 500], body: [700, 700] };
const out = [];
for (const [name, [x, y]] of Object.entries(spots)) {
  for (const [label, code, key, mods, vk] of [["Ctrl+K", "KeyK", "k", 2, 75], ["Ctrl+P", "KeyP", "p", 2, 80]]) {
    await cdp.click(x, y); await sleep(300);
    await press(code, key, mods, vk); await sleep(900);
    out.push({ at: name, key: label, ...JSON.parse(await cdp.eval(probe)) });
    await press("Escape", "Escape", 0, 27); await sleep(400);
  }
}
console.log(JSON.stringify(out, null, 1));
cdp.close();

