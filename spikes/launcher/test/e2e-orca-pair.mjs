// Real runtime: pair through the launcher with a full web pairing link read from a private file outside the repo.
// The app is left running for follow-up probes on the same debug port.
import fs from "node:fs";
import { launch, killApp, wipeProfile, sleep, waitFor } from "./harness.mjs";
const link = fs.readFileSync(process.env.PAIRING_LINK_FILE, "utf8").trim();
killApp("OrcaLauncherSpike.exe"); wipeProfile();
const { cdp } = await launch("out/OrcaLauncherSpike.exe", { sim: false, keepRunning: true });
await waitFor(cdp, "!!document.getElementById('input')");
await cdp.eval(`document.getElementById('input').value=${JSON.stringify(link)}; document.getElementById('add-connect').click(); true`);
await waitFor(cdp, `location.protocol==='https:' && document.readyState==='complete'`, 30000);
await sleep(12000);
const st = await cdp.eval(`(async()=>({path:location.pathname, hashKept: location.hash.length>0, title:document.title, inject:document.documentElement.dataset.orcaWebClient||null, lsKeys:Object.keys(localStorage).filter(k=>k.startsWith('orca.web')).map(k=>k.replace(/[0-9a-f-]{36}/g,'<id>')), dbs:(await indexedDB.databases()).map(d=>d.name), secure:isSecureContext, launcherStored: null}))()`);
console.log(JSON.stringify(st, null, 1));
await cdp.screenshot(process.env.TEMP + "/owc-spike/launcher-orca-1.png");
cdp.close();


