// Restart restore, Switch server round trip, per-origin storage isolation. Uses the local simulation.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { launch, killApp, wipeProfile, sleep, waitFor, IDENTIFIER } from "./harness.mjs";
import { startSim, PORT } from "./sim-server.mjs";
const A = `https://orca-sim.example.test:${PORT}`, B = `https://orca-sim2.example.test:${PORT}`;
const sim = await startSim({ access: false });
const EXE = "out/OrcaLauncherSpike.exe";
const out = {};
const lastUrlFile = () => {
  for (const base of [process.env.APPDATA, process.env.LOCALAPPDATA]) {
    const p = path.join(base, IDENTIFIER, "last-url.txt");
    if (fs.existsSync(p)) return { where: base === process.env.APPDATA ? "%APPDATA%" : "%LOCALAPPDATA%", host: new URL(fs.readFileSync(p, "utf8")).host };
  }
  return null;
};
async function closeGracefully(child) {
  try { execFileSync("taskkill", ["/IM", "OrcaLauncherSpike.exe"], { stdio: "ignore" }); } catch {}
  for (let i = 0; i < 40 && child.exitCode === null; i++) await sleep(250);
  if (child.exitCode === null) killApp("OrcaLauncherSpike.exe");
  await sleep(800);
}

killApp("OrcaLauncherSpike.exe"); wipeProfile();
// Run 1: add A, connect, store per-origin data.
let { child, cdp } = await launch(EXE);
await waitFor(cdp, "!!document.getElementById('input')");
out.firstStartShowsList = await cdp.eval(`document.getElementById('opening').hidden && document.getElementById('list').children.length===0`);
await cdp.eval(`document.getElementById('input').value='${A}'; document.getElementById('add-connect').click(); true`);
await waitFor(cdp, `location.origin==='${A}' && !!window.__t`);
await cdp.eval(`__t.store()`);
// Switch server via the keyboard shortcut (Ctrl+Alt+Shift+S): modifiers 1|2|8 = 11.
await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", modifiers: 11, code: "KeyS", key: "S", windowsVirtualKeyCode: 83 });
await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 11, code: "KeyS", key: "S", windowsVirtualKeyCode: 83 });
await waitFor(cdp, `location.origin==='http://tauri.localhost' && !!document.getElementById('list')`);
await sleep(1600);
out.switchShowsListWithoutAutoOpen = await cdp.eval(`location.origin==='http://tauri.localhost' && document.getElementById('opening').hidden`);
// Add B and connect, store B data.
await cdp.eval(`document.getElementById('input').value='${B}/'; document.getElementById('add-connect').click(); true`);
await waitFor(cdp, `location.origin==='${B}' && !!window.__t`);
out.B_beforeStore = await cdp.eval(`__t.readStore()`);
await cdp.eval(`__t.store()`);
// Back to the launcher with the floating tab, then open A from the list.
// The tab sits mostly below the bottom edge; a user hovers the visible strip, then clicks.
const strip = await cdp.eval(`(()=>{const r=document.getElementById("orca-web-client-switch").getBoundingClientRect();return {x:r.x+r.width/2,y:r.top+3,visiblePx:Math.round(innerHeight-r.top)}})()`);
out.tabVisibleStripPx = strip.visiblePx;
await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: strip.x, y: strip.y }); await sleep(300);
const h = await cdp.eval("innerHeight"); await cdp.click(strip.x, h - 8);
await waitFor(cdp, `location.origin==='http://tauri.localhost' && document.getElementById('list').children.length===2`);
out.launcherList = await cdp.eval(`[...document.querySelectorAll('#list li')].map(li=>li.querySelector('.url').textContent+(li.querySelector('.badge')?' (last used)':''))`);
out.dedupe = await cdp.eval(`(()=>{document.getElementById('input').value='${A.toUpperCase().replace("HTTPS","https")}/web-index.html'; document.getElementById('add-only').click(); return {count: JSON.parse(localStorage.getItem('orca.webclient.launcher.v1')).servers.length, msg: document.getElementById('msg').textContent}})()`);
out.storedSchema = await cdp.eval(`(()=>{const s=JSON.parse(localStorage.getItem('orca.webclient.launcher.v1')); return {keys:Object.keys(s), serverKeys:Object.keys(s.servers[0])}})()`);
await cdp.eval(`[...document.querySelectorAll('#list li')].find(li=>li.querySelector('.url').textContent==='${A}').querySelector('button.primary').click(); true`);
await waitFor(cdp, `location.origin==='${A}' && !!window.__t`);
out.A_afterRoundTrip = await cdp.eval(`__t.readStore()`);
cdp.close();
await closeGracefully(child);
out.lastUrlFileAfterClose = lastUrlFile();

// Run 2: restart; the launcher must auto-open A (last used).
({ child, cdp } = await launch(EXE));
const t0 = Date.now();
await waitFor(cdp, `location.origin==='${A}' && !!window.__t`, 20000);
out.restartAutoOpened = { origin: A, ms: Date.now() - t0 };
out.A_afterRestart = await cdp.eval(`__t.readStore()`);
cdp.close(); await closeGracefully(child);

// Run 3: restart and press Escape during the countdown; the launcher must stay.
({ child, cdp } = await launch(EXE));
await waitFor(cdp, `!!document.getElementById('opening') && !document.getElementById('opening').hidden`, 15000);
await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", code: "Escape", key: "Escape", windowsVirtualKeyCode: 27 });
await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", code: "Escape", key: "Escape", windowsVirtualKeyCode: 27 });
await sleep(2500);
out.escapeCancelsAutoOpen = await cdp.eval(`location.origin`);
cdp.close(); await closeGracefully(child);
console.log(JSON.stringify(out, null, 1));
sim.close();


