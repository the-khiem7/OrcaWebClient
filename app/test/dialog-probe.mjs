// Run an expression in the page and report any JavaScript dialog (confirm, beforeunload) it opens; the dialog is
// dismissed (cancel) so nothing is lost.   node test/dialog-probe.mjs "<expression>" [--port 9333]
import { Cdp, listTargets, sleep } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const t = (await listTargets(Number(opt("port", "9333")))).find((p) => p.type === "page" && p.url.includes(opt("match", "web-index")));
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
await cdp.send("Page.enable");
const seen = [];
cdp.on((d) => {
  if (d.method === "Page.javascriptDialogOpening") {
    seen.push({ type: d.params.type, message: d.params.message });
    cdp.send("Page.handleJavaScriptDialog", { accept: false }).catch(() => {});
  }
});
await cdp.send("Runtime.evaluate", { expression: process.argv[2], userGesture: true }).catch((e) => seen.push({ error: String(e.message) }));
await sleep(2500);
console.log(JSON.stringify(seen));
cdp.close();
