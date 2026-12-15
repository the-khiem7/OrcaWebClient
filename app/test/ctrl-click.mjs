// Hover, then Ctrl+click at a CSS-pixel point of the page (xterm link activation).
//   node test/ctrl-click.mjs <x> <y> [--port 9333] [--match web-index]
import { Cdp, listTargets, sleep } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const [x, y] = process.argv.slice(2, 4).map(Number);
const t = (await listTargets(Number(opt("port", "9333")))).find((p) => p.type === "page" && p.url.includes(opt("match", "web-index")));
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
for (let i = 0; i < 4; i++) { await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x + i, y, modifiers: 2 }); await sleep(120); }
await cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", x: x + 3, y, button: "left", clickCount: 1, buttons: 1, modifiers: 2 });
await cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x + 3, y, button: "left", clickCount: 1, buttons: 0, modifiers: 2 });
await sleep(1500);
console.log("clicked");
cdp.close();
