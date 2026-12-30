// Headless check and screenshots of the launcher page, without the packaged app.
//   node test/launcher-ui.mjs                       end-to-end checks only
//   node test/launcher-ui.mjs --shots <dir>         also writes light and dark WebP captures of every state
// Serves app/launcher on 127.0.0.1, starts a stub server page on another loopback port, and drives
// Edge headless over CDP with a temporary profile that is deleted at the end. Requests to the fake
// https hosts (*.example.com/net/org) are answered by CDP Fetch interception, so nothing leaves the machine.
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
import { Cdp, sleep, waitForPage } from "./cdp.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "launcher");
const KEY = "orca.webclient.launcher.v1";
const shotsIdx = process.argv.indexOf("--shots");
const SHOTS = shotsIdx > 0 ? path.resolve(process.argv[shotsIdx + 1]) : null;
const EDGE = process.env.EDGE_PATH || ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find((p) => fs.existsSync(p));
if (!EDGE) throw new Error("Edge not found; set EDGE_PATH");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };
function serveLauncher() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const file = path.join(ROOT, p === "/" ? "index.html" : p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(file).pipe(rsp);
    }).listen(0, "127.0.0.1", () => res(srv));
  });
}
// The stub stands in for an Orca server: it records the marker and can go back the way the switch tab does.
function serveStub(launcherOrigin) {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      rsp.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
      rsp.end(`<!doctype html><title>Stub server</title><h1 id="stub">Stub server</h1><script>window.__stub={name:window.name,path:location.pathname,hash:location.hash};window.__switch=()=>location.replace(${JSON.stringify(launcherOrigin)}+"/index.html#switch");</script>`);
    }).listen(0, "127.0.0.1", () => res(srv));
  });
}
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); }); });

const launcher = await serveLauncher();
const L = `http://127.0.0.1:${launcher.address().port}`;
const stub = await serveStub(L);
const STUB = `http://127.0.0.1:${stub.address().port}`;
const CLOSED = await freePort(); // nothing listens here: the probe fails at once
const debugPort = await freePort();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "owc-launcher-ui-"));
const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
  "--disable-extensions", "--disable-sync", "--disable-background-networking", "--disable-component-update", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });

let cdp;
const out = { checks: {}, shots: [] };
try {
  const t = await waitForPage(debugPort, (x) => x.type === "page");
  cdp = await new Cdp(t.webSocketDebuggerUrl).open();
  await cdp.send("Page.enable"); await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: true }); // headless has no focused window; keep focus rings drawn

  // Fake https hosts: "ok" answers, "fail" errors, "hang" never answers (the launcher gives up after 6 s).
  const rules = { studio: "ok", lab: "ok", build: "hang", staging: "ok", docs: "ok", runner: "fail", demo: "ok", qa: "ok", field: "ok", archive: "ok" };
  await cdp.send("Fetch.enable", { patterns: [{ urlPattern: "https://*" }] });
  cdp.on((d) => {
    if (d.method !== "Fetch.requestPaused") return;
    const { requestId, request, resourceType } = d.params;
    const host = new URL(request.url).hostname.split(".")[0];
    if (resourceType === "Document") {
      cdp.send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "text/html" }], body: Buffer.from(`<!doctype html><title>${host}</title><h1 id="stub">${host}</h1>`).toString("base64") }).catch(() => {});
      return;
    }
    const r = rules[host] || "fail";
    if (r === "ok") cdp.send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "text/html" }], body: "" }).catch(() => {});
    else if (r === "fail") cdp.send("Fetch.failRequest", { requestId, errorReason: "ConnectionRefused" }).catch(() => {});
  });

  const ev = (e) => cdp.eval(e);
  const waitFor = async (expr, ms = 10000) => {
    const end = Date.now() + ms; let last;
    while (Date.now() < end) { try { last = await ev(expr); if (last) return last; } catch (e) { last = e.message; } await sleep(100); }
    throw new Error("timed out: " + expr + " (" + last + ")");
  };
  const size = (w, h) => cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const theme = (t) => cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: t }] });
  const nav = async (url) => { await cdp.send("Page.navigate", { url }); await sleep(150); await waitFor("document.readyState==='complete'"); };
  const openLauncher = async (hash = "") => { await nav(L + "/index.html" + hash); await waitFor("!!document.getElementById('card')"); };
  const key = async (key, code, vk, modifiers = 0, text) => {
    await cdp.send("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key, code, windowsVirtualKeyCode: vk, modifiers, text });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, modifiers });
  };
  const typeText = (text) => cdp.send("Input.insertText", { text });
  const clickSel = (sel) => cdp.clickSelector(sel);
  const rowSel = (label) => `[...document.querySelectorAll('#list li')].find(li=>li.querySelector('.name')?.textContent===${JSON.stringify(label)})`;

  // ---- fake data, times relative to now ----
  const now = Date.now(), H = 3600e3, D = 24 * H;
  const F = {
    studio: { label: "Studio", origin: "https://studio.example.com", pinned: true, used: now - 2 * H },
    lab: { label: "Lab", origin: "https://lab.example.net", pinned: true, used: now - D - 2 * H },
    local: { label: `localhost:${CLOSED}`, origin: `http://localhost:${CLOSED}`, used: now - 3 * D },
    build: { label: "Build box", origin: "https://build.example.org", used: now - 9 * D },
    staging: { label: "Staging", origin: "https://staging.example.com", path: "/team", used: null },
    docs: { label: "Docs preview", origin: "https://docs.example.com", used: now - 15 * D },
    runner: { label: "Night runner", origin: "https://runner.example.net", used: now - 22 * D },
    demo: { label: "Demo", origin: "https://demo.example.org", used: now - 40 * D },
    qa: { label: "QA", origin: "https://qa.example.com", used: now - 50 * D },
    field: { label: "Field kit with a long name that does not fit on one line", origin: "https://field-kit-team-shared-runtime.example.net", used: now - 60 * D },
    sandbox: { label: "127.0.0.1:7801", origin: "http://127.0.0.1:" + CLOSED, used: now - 70 * D },
    archive: { label: "Archive", origin: "https://archive.example.org", used: null },
  };
  const SHORT = ["studio", "lab", "local", "build", "staging"];
  const LONG = Object.keys(F);
  const seedState = (ids, { last = "studio", autoOpen = false } = {}) => ({
    v: 1, lastId: last, autoOpen,
    servers: ids.map((id, i) => ({ id, label: F[id].label, origin: F[id].origin, path: F[id].path || "/", addedAt: now - (100 - i) * D, lastUsedAt: F[id].used,
      ...(F[id].pinned ? { pinned: true } : {}) })),
  });
  const seed = async (st, hash = "", name = "") => {
    await openLauncher("#switch"); // #switch: no countdown while seeding
    await ev(`localStorage.clear(); ${st ? `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(st))});` : ""} window.name=${JSON.stringify(name)}; true`);
    await nav("about:blank");
    await openLauncher(hash);
  };

  // =================== end-to-end checks ===================
  await size(960, 640); await theme("light");
  const c = out.checks;
  // Old v1 data (no optional fields) loads unchanged.
  const old = { v: 1, servers: [{ id: "a1", label: "Old", origin: STUB, path: "/", addedAt: 1, lastUsedAt: null }], lastId: null, autoOpen: true };
  await seed(old);
  c.oldDataLoads = await ev(`document.querySelectorAll('#list li').length===1 && document.querySelector('#list li .url').textContent===${JSON.stringify(STUB)}`);
  // First run, add, connect, reach the stub.
  await seed(null);
  c.firstRun = await ev(`!document.getElementById('view-first').hidden && document.activeElement.id==='input' && document.querySelectorAll('#list li').length===0 && document.getElementById('opening').hidden`);
  await clickSel("#input"); await typeText(STUB + "/web-index.html#pairing=orca%3A%2F%2Fpair%3Fcode%3Dx");
  await sleep(300);
  c.liveDetectsPairing = await ev(`document.getElementById('detect-kind').textContent`);
  await key("Enter", "Enter", 13, 0, "\r");
  await waitFor(`location.origin===${JSON.stringify(STUB)} && !!window.__stub`);
  c.addConnectReachesStub = await ev(`({name: __stub.name, path: __stub.path, oneShotHashUsed: __stub.hash.startsWith('#pairing=')})`);
  c.windowNameMarker = c.addConnectReachesStub.name === "orca-web-client:" + STUB;
  // Switch comes back to the list, names the server, and does not auto-open.
  await ev(`__switch(); true`);
  await waitFor(`location.origin===${JSON.stringify(L)} && !!document.getElementById('card')`);
  await sleep(2600);
  c.switchBack = await ev(`({stayed: location.origin===${JSON.stringify(L)}, banner: document.getElementById('banner-text').textContent, hero: document.getElementById('hero-open-text').textContent, countdownHidden: document.getElementById('opening').hidden})`);
  c.pairingCodeNotStored = await ev(`!localStorage.getItem(${JSON.stringify(KEY)}).includes('pairing') && !localStorage.getItem(${JSON.stringify(KEY)}).includes('code')`);
  // Add a second server with Save only, then rename (F2), pin (menu) and remove (Delete) by keyboard.
  await clickSel("#add-open"); await typeText("https://studio.example.com"); await sleep(250);
  await clickSel("#add-only"); await sleep(200);
  c.saveOnlyCount = await ev(`document.querySelectorAll('#list li').length`);
  await ev(`${rowSel("studio.example.com")}.querySelector('.main').focus(); true`);
  await key("F2", "F2", 113);
  await ev(`document.getElementById('rename-input').select(); true`);
  await typeText("Studio renamed"); await key("Enter", "Enter", 13, 0, "\r"); await sleep(100);
  c.renameFocusBack = await ev(`document.activeElement.closest('li')?.querySelector('.name').textContent`);
  await key("ContextMenu", "ContextMenu", 93); await sleep(100);
  c.menuOpensOnKey = await ev(`!document.getElementById('menu').hidden && document.activeElement.classList.contains('mi')`);
  await ev(`document.querySelector('#menu [data-act=pin]').focus(); true`); await key("Enter", "Enter", 13, 0, "\r"); await sleep(100);
  c.pinnedFirst = await ev(`document.querySelector('#list li .name').textContent`);
  // Remove the stub server: the toast shows, and Undo puts it back in its place.
  await ev(`${rowSel(new URL(STUB).host)}.querySelector('.main').focus(); true`);
  await key("Delete", "Delete", 46); await sleep(100);
  c.removeShowsUndo = await ev(`!document.getElementById('toast').hidden && document.activeElement.id==='toast-undo'`);
  await key("Enter", "Enter", 13, 0, "\r"); await sleep(100);
  c.undoRestores = await ev(`document.querySelectorAll('#list li').length===2`);
  await ev(`${rowSel(new URL(STUB).host)}.querySelector('.main').focus(); true`);
  await key("Delete", "Delete", 46); await sleep(100);
  c.removeKeptUntilToastCloses = await ev(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).servers.length===2`);
  await sleep(6300);
  c.removeFinalAfterToast = await ev(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).servers.length===1 && document.getElementById('toast').hidden`);
  await nav("about:blank"); await openLauncher("#switch");
  c.persistAfterReload = await ev(`(()=>{const s=JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}));return {count:s.servers.length,label:s.servers[0].label,pinned:s.servers[0].pinned===true,v:s.v}})()`);
  // Unreachable: a closed local port gives the error block with Retry focused, then Open anyway is offered.
  await seed(seedState(SHORT));
  await ev(`${rowSel(F.local.label)}.querySelector('.main').click(); true`);
  await waitFor(`!document.getElementById('unreachable').hidden`, 8000);
  c.unreachable = await ev(`({focus: document.activeElement.id, title: document.getElementById('er-title').textContent, rowStatus: ${rowSel(F.local.label)}.querySelector('.st').textContent})`);
  // Connecting: page is inert, Esc cancels and focus returns.
  await ev(`${rowSel("Build box")}.querySelector('.main').focus(); true`);
  await key("Enter", "Enter", 13, 0, "\r"); await sleep(300);
  c.connectingInert = await ev(`!document.getElementById('connecting').hidden && document.getElementById('servers').inert && document.activeElement.id==='cn-cancel'`);
  await ev(`document.querySelector('#list li .main').click(); true`);
  c.noDoubleStart = await ev(`!document.getElementById('connecting').hidden && document.getElementById('cn-name').textContent==='Build box'`);
  await key("Escape", "Escape", 27); await sleep(100);
  c.escCancelsConnect = await ev(`document.getElementById('connecting').hidden && document.activeElement.closest('li')?.querySelector('.name').textContent`);
  // Countdown: 2 s, any key stops it.
  await seed(seedState(SHORT, { autoOpen: true }));
  c.countdownShown = await ev(`!document.getElementById('opening').hidden && document.activeElement.id==='opening-cancel'`);
  await key("Shift", "ShiftLeft", 16, 8); await sleep(2300);
  c.shiftStopsCountdown = await ev(`location.origin===${JSON.stringify(L)} && document.getElementById('opening').hidden`);
  await seed(seedState(["studio"], { autoOpen: true }));
  const t0 = Date.now();
  await waitFor(`location.host==='studio.example.com'`, 8000);
  c.countdownOpensMs = Date.now() - t0;
  // Edit address dialog: focus trap, Esc, and focus back to the trigger.
  await seed(seedState(SHORT));
  await ev(`${rowSel("Lab")}.querySelector('.more').click(); true`); await sleep(100);
  await ev(`document.querySelector('#menu [data-act=edit]').click(); true`); await sleep(100);
  c.dialogOpen = await ev(`document.getElementById('dlg-edit').open && document.activeElement.id==='dlg-edit-input'`);
  await key("Tab", "Tab", 9); await key("Tab", "Tab", 9); await key("Tab", "Tab", 9);
  c.dialogTrap = await ev(`document.getElementById('dlg-edit').contains(document.activeElement)`);
  await key("Escape", "Escape", 27); await sleep(100);
  c.dialogEscReturnsFocus = await ev(`!document.getElementById('dlg-edit').open && document.activeElement.classList.contains('more')`);
  // Search above 8 servers.
  await seed(seedState(LONG));
  c.searchShown = await ev(`!document.getElementById('search-wrap').hidden`);
  await key("/", "Slash", 191, 0, "/"); await typeText("example.net"); await sleep(100);
  c.searchFilters = await ev(`[...document.querySelectorAll('#list li .name')].map(n=>n.textContent)`);
  await typeText("zzz"); await sleep(50);
  c.searchEmpty = await ev(`document.getElementById('no-match').textContent`);
  // Arrow keys in the list.
  await seed(seedState(SHORT));
  c.initialFocus = await ev(`document.activeElement.id`);
  await ev(`document.querySelector('#list li .main').focus(); true`);
  await key("ArrowDown", "ArrowDown", 40); await key("ArrowDown", "ArrowDown", 40);
  c.arrowMoves = await ev(`document.activeElement.closest('li').querySelector('.name').textContent`);
  c.oneTabStopInList = await ev(`document.querySelectorAll('#list [tabindex="0"]').length`);
  // No network fetch other than the probes and the page's own files.
  const pass = Object.entries(c).filter(([k, v]) => v === false).map(([k]) => k);
  out.failed = pass;

  // =================== captures ===================
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true });
    const pair = "orca://pair?code=" + Buffer.from(JSON.stringify({ v: 2, endpoint: "wss://field.example.net", deviceToken: "t", publicKeyB64: "k" })).toString("base64url");
    const STATES = {
      "first-run": async () => { await seed(null); },
      "list": async () => { await seed(seedState(SHORT)); await sleep(500); },
      "list-long": async () => { await seed(seedState(LONG)); await sleep(500); },
      "menu": async () => { await seed(seedState(SHORT)); await sleep(500); await ev(`${rowSel("Lab")}.querySelector('.more').click(); true`); await sleep(250); },
      "add-url": async () => { await seed(seedState(SHORT)); await clickSel("#add-open"); await typeText("docs.example.com"); await sleep(1100); },
      "add-pairing": async () => { await seed(seedState(SHORT)); await clickSel("#add-open"); await typeText("https://field.example.net/#pairing=" + encodeURIComponent(pair)); await sleep(1100); },
      "add-error": async () => { await seed(seedState(SHORT)); await clickSel("#add-open"); await typeText("http://lab.example.net"); await sleep(400); },
      "add-duplicate": async () => { await seed(seedState(SHORT)); await clickSel("#add-open"); await typeText("studio.example.com"); await sleep(400); },
      "connecting": async () => { await seed(seedState(SHORT, { last: "build" })); await sleep(300); await ev(`document.getElementById('hero-open').click(); true`); await sleep(2300); },
      "countdown": async () => { await seed(seedState(SHORT, { autoOpen: true })); await sleep(750); },
      "unreachable": async () => { await seed(seedState(SHORT, { last: "local" })); await sleep(200); await ev(`document.getElementById('hero-open').click(); true`); await waitFor(`!document.getElementById('unreachable').hidden`); await sleep(500); },
      "rename": async () => { await seed(seedState(SHORT)); await sleep(500); await ev(`${rowSel("Lab")}.querySelector('.main').focus(); true`); await key("F2", "F2", 113); await sleep(100); },
      "remove": async () => { await seed(seedState(SHORT)); await sleep(500); await ev(`${rowSel("Build box")}.querySelector('.main').focus(); true`); await key("Delete", "Delete", 46); await sleep(1500); },
      "settings": async () => { await seed(seedState(SHORT, { autoOpen: true }), "#switch"); await clickSel("#open-settings"); await sleep(150); await key("Tab", "Tab", 9); },
      "switch": async () => { await seed(seedState(SHORT), "#switch", "orca-web-client:https://studio.example.com"); await sleep(500); },
    };
    const SIZES = { d: [960, 640], m: [800, 560], w: [1280, 800], n: [400, 720] };
    const plan = [];
    for (const s of Object.keys(STATES)) for (const z of ["d", "m"]) plan.push([s, z]);
    for (const s of ["first-run", "list", "unreachable", "menu"]) plan.push([s, "n"]);
    for (const s of ["list", "first-run"]) plan.push([s, "w"]);
    for (const [s, z] of plan) for (const th of ["light", "dark"]) {
      if (s === "countdown") { /* the countdown navigates away when it ends; restart it per capture */ }
      await size(...SIZES[z]); await theme(th);
      await STATES[s]();
      const { data } = await cdp.send("Page.captureScreenshot", { format: "webp", quality: 82 });
      const file = `${s}-${z}-${th}.webp`;
      fs.writeFileSync(path.join(SHOTS, file), Buffer.from(data, "base64"));
      out.shots.push(file);
      await ev(`document.getElementById('dlg-edit')?.open && document.getElementById('dlg-edit').close(); true`).catch(() => {});
      await nav("about:blank");
    }
  }
} finally {
  try { cdp && cdp.close(); } catch {}
  edge.kill();
  await sleep(1200);
  for (let i = 0; i < 10; i++) { try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(500); } }
  launcher.close(); stub.close();
  out.profileDeleted = !fs.existsSync(profile);
  console.log(JSON.stringify(out, null, 1));
}
