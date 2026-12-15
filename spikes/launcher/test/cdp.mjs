// Minimal Chrome DevTools Protocol client over WebView2 remote debugging (Node 24 global WebSocket, no deps).
// Start the app with:  $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9333"
import { setTimeout as sleep } from "node:timers/promises";

export async function listTargets(port) {
  const r = await fetch(`http://127.0.0.1:${port}/json`);
  return r.json();
}

// WebView2 shows its own permission prompt as an extra "page" target (edge://permission-request-dialog); skip it.
export const isAppPage = (t) => t.type === "page" && !/^(edge|devtools|chrome):/.test(t.url);
export async function waitForPage(port, pred = isAppPage, timeoutMs = 60000) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    try {
      const t = (await listTargets(port)).find(pred);
      if (t) return t;
    } catch { /* not up yet */ }
    if (Date.now() > end) throw new Error("page target not found");
    await sleep(300);
  }
}

export class Cdp {
  constructor(wsUrl) { this.url = wsUrl; this.id = 0; this.pending = new Map(); this.events = []; this.listeners = []; }
  async open() {
    this.ws = new WebSocket(this.url);
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { const { res, rej } = this.pending.get(d.id); this.pending.delete(d.id); d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result); }
      else if (d.method) { this.events.push(d); this.listeners.forEach((l) => l(d)); }
    };
    return this;
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((res, rej) => this.pending.set(id, { res, rej }));
  }
  on(fn) { this.listeners.push(fn); }
  async eval(expression, { awaitPromise = true } = {}) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error("eval failed: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }
  async key(code, key, modifiers = 0) {
    const base = { modifiers, code, key, windowsVirtualKeyCode: key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0 };
    await this.send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...base });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  }
  async click(x, y) {
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
      await this.send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1, buttons: type === "mousePressed" ? 1 : 0 });
    }
  }
  async clickSelector(sel) {
    const p = await this.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    if (!p) throw new Error("no element " + sel);
    await this.click(p.x, p.y);
  }
  async screenshot(file) {
    const { data } = await this.send("Page.captureScreenshot", { format: "png" });
    (await import("node:fs")).writeFileSync(file, Buffer.from(data, "base64"));
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

export { sleep };

