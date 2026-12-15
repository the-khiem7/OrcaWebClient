// Real runtime: Switch server round trip and restart keep the pairing (no new pairing code is used).
import { execFileSync } from "node:child_process";
import { Cdp, waitForPage, sleep } from "./cdp.mjs";
import { launch, killApp, waitFor } from "./harness.mjs";
const paired = `(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('orca.web.runtimeEnvironment.v1')); return !!k && !!document.querySelector('button[aria-label="Add project"]') && !/Pairing URL or code/.test(document.body.innerText)})()`;
let t = await waitForPage(9333);
let c = await new Cdp(t.webSocketDebuggerUrl).open();
await c.send("Runtime.enable");
const out = { pairedBefore: await c.eval(paired) };
const origin = await c.eval(`location.origin`);
await c.send("Input.dispatchKeyEvent", { type: "rawKeyDown", modifiers: 11, code: "KeyS", key: "S", windowsVirtualKeyCode: 83 });
await c.send("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 11, code: "KeyS", key: "S", windowsVirtualKeyCode: 83 });
await waitFor(c, `location.origin==='http://tauri.localhost' && document.querySelectorAll('#list li').length===1`);
out.launcherStoredNoCode = await c.eval(`!/pairing|code=/i.test(localStorage.getItem('orca.webclient.launcher.v1'))`);
await c.eval(`document.querySelector('#list li button.primary').click(), true`);
await waitFor(c, `location.origin===${JSON.stringify(origin)} && document.readyState==='complete'`, 30000);
await sleep(8000);
out.pairedAfterSwitch = await c.eval(paired);
c.close();
// Graceful close and restart: the launcher reopens the last server.
try { execFileSync("taskkill", ["/IM", "OrcaLauncherSpike.exe"], { stdio: "ignore" }); } catch {}
await sleep(3000); killApp("OrcaLauncherSpike.exe");
const r = await launch("out/OrcaLauncherSpike.exe", { sim: false, keepRunning: true });
c = r.cdp;
await waitFor(c, `location.origin===${JSON.stringify(origin)} && document.readyState==='complete'`, 30000);
await sleep(8000);
out.pairedAfterRestart = await c.eval(paired);
console.log(JSON.stringify(out, null, 1));
c.close();
