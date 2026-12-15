// Minimal CDP client for a WebView2 started with --remote-debugging-port.
// Usage:
//   node cdp.mjs targets [--port 9222]
//   node cdp.mjs eval "<js expression>" [--port 9222] [--target <substring>]
//   node cdp.mjs key "<spec>" [--port 9222]      e.g. "Ctrl+Shift+H", "Alt+ArrowLeft", "F11"
//   node cdp.mjs run <script.mjs> [--port 9222]  script default-exports async ({ev, key, sleep, target}) => result
// Node 24 provides global fetch and WebSocket; no dependencies.

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const port = opt("port", process.env.CDP_PORT || "9222");
const targetFilter = opt("target", "");

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function targets(p = port) {
  const res = await fetch(`http://127.0.0.1:${p}/json`);
  return (await res.json()).filter((t) => t.type === "page");
}

export async function connect(p = port, filter = targetFilter) {
  const list = await targets(p);
  const t = list.find((x) => (!filter || x.url.includes(filter)) && (filter || /^https?:/.test(x.url))) ;
  if (!t) throw new Error("no page target");
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      const { res, rej } = pending.get(d.id);
      pending.delete(d.id);
      d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result);
    } else if (d.method) events.push(d);
  };
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const n = ++id;
      pending.set(n, { res, rej });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const ev = async (expression, awaitPromise = true) => {
    const r = await send("Runtime.evaluate", {
      expression,
      awaitPromise,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails)
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const KEYS = {
    Enter: [13, "Enter"], Tab: [9, "Tab"], Escape: [27, "Escape"], Backspace: [8, "Backspace"],
    ArrowLeft: [37, "ArrowLeft"], ArrowUp: [38, "ArrowUp"], ArrowRight: [39, "ArrowRight"], ArrowDown: [40, "ArrowDown"],
    F7: [118, "F7"], F11: [122, "F11"], F5: [116, "F5"], Delete: [46, "Delete"], Insert: [45, "Insert"],
    PageDown: [34, "PageDown"], PageUp: [33, "PageUp"],
  };
  // Dispatch a trusted key press (isTrusted true, reaches page handlers; does NOT trigger browser accelerators).
  const key = async (spec) => {
    const parts = spec.split("+");
    const k = parts.pop() || "+";
    const mods = parts.map((s) => s.toLowerCase());
    const modifiers = (mods.includes("alt") ? 1 : 0) | (mods.includes("ctrl") ? 2 : 0) | (mods.includes("shift") ? 8 : 0);
    const named = KEYS[k];
    const keyName = named ? named[1] : mods.includes("shift") && /^[a-z]$/i.test(k) ? k.toUpperCase() : k;
    const vk = named ? named[0] : k.length === 1 ? k.toUpperCase().charCodeAt(0) : 0;
    const code = named ? named[1] : /^[a-z]$/i.test(k) ? "Key" + k.toUpperCase() : /^[0-9]$/.test(k) ? "Digit" + k : "";
    const base = { modifiers, key: keyName, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk };
    // Ctrl/Alt combos carry no text, so no keypress/char event is generated.
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...base });
    await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  };
  const click = async (x, y, button = "left") => {
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
      await send("Input.dispatchMouseEvent", { type, x, y, button, buttons: type === "mousePressed" ? (button === "right" ? 2 : 1) : 0, clickCount: 1 });
  };
  const typeText = (text) => send("Input.insertText", { text });
  return { send, click, typeText, ev, key, sleep, events, target: t, close: () => ws.close() };
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}`) {
  const [cmd, a1] = args;
  if (cmd === "targets") {
    console.log(JSON.stringify((await targets()).map((t) => ({ title: t.title, url: t.url.replace(/https:\/\/(?!example\.)[^/]+/, "https://<orca>") })), null, 1));
  } else {
    const c = await connect();
    try {
      if (cmd === "eval") console.log(JSON.stringify(await c.ev(a1), null, 1));
      else if (cmd === "key") await c.key(a1);
      else if (cmd === "click") await c.click(Number(a1), Number(args[2]), args[3] || "left");
      else if (cmd === "type") await c.typeText(a1);
      else if (cmd === "shot") { const r = await c.send("Page.captureScreenshot", { format: "png" }); (await import("node:fs")).writeFileSync(a1, Buffer.from(r.data, "base64")); }
      else if (cmd === "run") {
        const mod = await import(new URL(a1, `file:///${process.cwd().replace(/\\/g, "/")}/`).href);
        console.log(JSON.stringify(await mod.default(c), null, 1));
      }
    } finally {
      c.close();
    }
  }
}






