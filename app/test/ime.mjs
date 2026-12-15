// IME composition through CDP (Input.imeSetComposition, then Input.insertText), the path an IME takes:
// composition updates, then the committed text. Runs on the focused element of the page.
//   node test/ime.mjs [--port 9333] [--match web-index] [--text "tiếng Việt"]
// Prints the composition and input events the focused element saw and its value (for inputs).
import { Cdp, listTargets, sleep } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const text = opt("text", "tiếng Việt");
const t = (await listTargets(Number(opt("port", "9333")))).find((p) => p.type === "page" && p.url.includes(opt("match", "web-index")));
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
await cdp.eval(`window.__ime=[]; { const el=document.activeElement; ['compositionstart','compositionupdate','compositionend','beforeinput','input'].forEach(t=>el.addEventListener(t,e=>window.__ime.push(t+(e.data!=null?':'+e.data:'')),true)); } 1`);
// Compose the last word in steps, as Telex does (e.g. "Vie" -> "Việ" -> "Việt").
const steps = [text.slice(0, -2), text.slice(0, -1), text];
for (const s of steps) { await cdp.send("Input.imeSetComposition", { text: s, selectionStart: s.length, selectionEnd: s.length }); await sleep(120); }
await cdp.send("Input.insertText", { text });
await sleep(800);
console.log(JSON.stringify({ events: await cdp.eval("window.__ime"), value: await cdp.eval("'value' in document.activeElement ? document.activeElement.value : null") }));
cdp.close();

