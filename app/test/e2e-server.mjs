// Smoke test against a real Orca server through the launcher. The server URL is a parameter:
//   OD_ALLOW_WIPE=1 node test/e2e-server.mjs --url https://<your-orca>.example.com [--exe <path>] [--keep]
// Optional: PAIRING_LINK_FILE=<file outside the repo holding a web pairing link> pairs a fresh profile.
// Starts the app with a fresh profile (see wipeProfile), adds the server in the launcher, and checks that the
// injected scripts and the bridge work on the remote page. --keep leaves the app running on debug port 9333.
import fs from "node:fs";
import { exePath, serverUrl, launch, killApp, wipeProfile, sleep, waitFor, EXE_NAME } from "./harness.mjs";

const url = serverUrl();
const link = process.env.PAIRING_LINK_FILE ? fs.readFileSync(process.env.PAIRING_LINK_FILE, "utf8").trim() : url;
const keep = process.argv.includes("--keep");
killApp(EXE_NAME); wipeProfile();
const { child, cdp } = await launch(exePath(), { sim: false, keepRunning: keep });
const out = {};
await waitFor(cdp, "!!document.getElementById('input')");
out.firstRunShowsEmptyList = await cdp.eval("document.getElementById('list').children.length === 0 && document.getElementById('opening').hidden");
await cdp.eval(`document.getElementById('input').value=${JSON.stringify(link)}; document.getElementById('add-connect').click(); true`);
await waitFor(cdp, `location.origin===${JSON.stringify(new URL(url).origin)} && !!document.documentElement.dataset.orcaDesktop`, 40000);
await sleep(1500);
out.flags = await cdp.eval("({links:!!window.__odLinks, sw:!!window.__odSwitch, keys:!!window.__odKeys, theme:!!window.__odTheme, clip:!!window.__odClipboardFix, notify:!!window.__odNotify, bridge:!!window.__odBridge, tab:!!document.getElementById('orca-desktop-switch')})");
out.secure = await cdp.eval("isSecureContext && !!crypto.subtle");
out.bridge = await cdp.eval(`(async()=>{const r={};for (const [k,op,a] of [['zoom','set-zoom',{percent:110}],['zoomBack','set-zoom',{percent:100}],['notify','notify',{title:'Orca Desktop test',body:'toast from the portable exe'}],['fs1','fullscreen-toggle',{}],['fs2','fullscreen-toggle',{}]]) { try { r[k]=await __odBridge.call(op,a); } catch(e) { r[k]=String(e.message); } await new Promise(x=>setTimeout(x,700)); } return r; })()`);
console.log(JSON.stringify(out, null, 1));
cdp.close();
if (!keep) killApp(EXE_NAME);
