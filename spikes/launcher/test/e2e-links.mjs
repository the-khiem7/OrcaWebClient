// Link rule end-to-end against the local simulation. Prints one JSON result.
import { launch, killApp, wipeProfile, sleep, waitFor } from "./harness.mjs";
import { startSim, PORT } from "./sim-server.mjs";
const sim = await startSim({ access: false });
killApp("OrcaLauncherSpike.exe"); wipeProfile();
let { child, cdp } = await launch("out/OrcaLauncherSpike.exe");
await waitFor(cdp, "!!document.getElementById('input')");
await cdp.eval(`document.getElementById('input').value='https://orca-sim.example.test:${PORT}'; document.getElementById('add-connect').click(); true`);
await waitFor(cdp, `location.host==='orca-sim.example.test:${PORT}' && !!window.__t`);
await sleep(600);
await cdp.eval(`window.__msgs=[]; window.addEventListener('message',e=>{ if(e.data&&e.data.type==='orca-web-client:open-result') window.__msgs.push({ok:e.data.ok,url:e.data.url,err:e.data.error}) }); true`);
const results = {};
async function clickAnchor(id) {
  await cdp.eval(`window.__msgs.length=0; true`);
  const before = await cdp.eval(`location.href`);
  await cdp.clickSelector("#" + id);
  await sleep(1800);
  const after = await cdp.eval(`location.href`).catch(() => "(navigated)");
  const msgs = await cdp.eval(`window.__msgs.slice()`).catch(() => []);
  results[id] = { navigatedInApp: after !== before, to: after !== before ? after : undefined, openedInBrowser: msgs.length ? msgs[0] : false };
  if (after !== before) { await cdp.eval(`history.back()`); await sleep(1500); await waitFor(cdp, `!!window.__t`); await cdp.eval(`window.__msgs=[]; window.addEventListener('message',e=>{ if(e.data&&e.data.type==='orca-web-client:open-result') window.__msgs.push({ok:e.data.ok,url:e.data.url,err:e.data.error}) }); true`); }
}
for (const id of ["internal", "internal-blank", "external", "external-blank", "github", "team"]) await clickAnchor(id);
// window.open
await cdp.eval(`window.__msgs.length=0; true`);
await cdp.eval(`window.open('https://docs.example.org:${PORT}/via-open','_blank'); true`);
await sleep(1500);
results.windowOpenExternal = { openedInBrowser: await cdp.eval(`window.__msgs.slice()`), stillOn: await cdp.eval(`location.host`) };
// Ctrl+click on an internal link
await cdp.eval(`window.__msgs.length=0; true`);
await cdp.eval(`(()=>{const a=document.getElementById('internal'); a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true})); return true})()`);
await sleep(1500);
results.ctrlClickInternal = { openedInBrowser: await cdp.eval(`window.__msgs.slice()`), stillOn: await cdp.eval(`location.pathname`) };
// iframe link
results.frameLinkClick = "skipped (inject runs in the main frame only)";
console.log(JSON.stringify(results, null, 1));
cdp.close(); child.kill(); sim.close();
