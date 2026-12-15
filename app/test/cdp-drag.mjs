// HTML5 drag inside the page with CDP mouse events (press, move in steps, release), CSS pixels.
//   node test/cdp-drag.mjs <fromX> <fromY> <toX> <toY> [--port 9333] [--match web-index]
// Prints the drag events the document saw (types carried by the DataTransfer).
import { Cdp, listTargets, sleep } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const [fx, fy, tx, ty] = process.argv.slice(2, 6).map(Number);
const t = (await listTargets(Number(opt("port", "9333")))).find((p) => p.type === "page" && p.url.includes(opt("match", "web-index")));
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
await cdp.eval(`window.__dnd=[]; if(!window.__dndW){['dragstart','drop','dragend'].forEach(t=>document.addEventListener(t,e=>window.__dnd.push(t+':'+(e.dataTransfer?[...e.dataTransfer.types].join(','):'')),true)); window.__dndW=1}; 1`);
const m = (type, x, y, buttons) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 });
await m("mouseMoved", fx, fy, 0); await sleep(100);
await m("mousePressed", fx, fy, 1); await sleep(150);
for (let i = 1; i <= 30; i++) { await m("mouseMoved", fx + ((tx - fx) * i) / 30, fy + ((ty - fy) * i) / 30, 1); await sleep(30); }
await sleep(300);
await m("mouseReleased", tx, ty, 0); await sleep(1500);
console.log(await cdp.eval("JSON.stringify(window.__dnd)"));
cdp.close();
