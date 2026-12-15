// Drop real files onto a point of the page the way an Explorer drag arrives (CDP Input.dispatchDragEvent).
//   node test/os-drop.mjs <x> <y> <file> [<file>...] [--port 9333]
import { Cdp, listTargets, sleep } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !(all[i - 1] || "").startsWith("--"));
const [x, y, ...files] = args;
const t = (await listTargets(Number(opt("port", "9333")))).find((p) => p.type === "page" && p.url.includes("web-index"));
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
await cdp.eval(`window.__drop=null; document.addEventListener('drop', e => { window.__drop = [...e.dataTransfer.files].map(f => f.name + ':' + f.size + ':' + f.type); }, { capture: true, once: true }); 1`);
const data = { items: [], files, dragOperationsMask: 1 };
for (const type of ["dragEnter", "dragOver", "drop"]) { await cdp.send("Input.dispatchDragEvent", { type, x: Number(x), y: Number(y), data }); await sleep(150); }
await sleep(800);
console.log(JSON.stringify(await cdp.eval("window.__drop")));
cdp.close();
