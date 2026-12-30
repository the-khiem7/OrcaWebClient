// Simulated Cloudflare Access redirect chain: app -> team login -> IdP -> callback -> app (sets CF_Authorization).
import { exePath, launch, killApp, wipeProfile, sleep, waitFor } from "./harness.mjs";
import { startSim, PORT } from "./sim-server.mjs";
const sim = await startSim({ access: true });
killApp("Orca Web Client.exe"); wipeProfile();
const { child, cdp } = await launch(exePath());
const hops = [];
cdp.on((d) => { if (d.method === "Page.frameNavigated" && !d.params.frame.parentId) hops.push(d.params.frame.url.replace(/\?.*/, "?...")); });
const external = [];
await waitFor(cdp, "!!document.getElementById('input')");
await cdp.eval(`document.getElementById('input').value='https://orca-sim.example.test:${PORT}'; document.getElementById('add-connect').click(); true`);
await waitFor(cdp, `location.host.startsWith('myteam.cloudflareaccess.com') && !!document.getElementById('idp') && document.documentElement.dataset.orcaWebClient==='1'`);
const onLogin = await cdp.eval(`({href:location.href.replace(/\\?.*/,'?...'), tab: !!document.getElementById('orca-web-client-switch'), inject: document.documentElement.dataset.orcaWebClient||null})`);
// DOM clicks: CDP mouse clicks are lost while the window is minimised.
await cdp.eval(`document.getElementById("idp").click(); true`);
await waitFor(cdp, `location.host.startsWith('accounts.google.com') && !!document.getElementById('cont') && document.documentElement.dataset.orcaWebClient==='1'`);
await cdp.eval(`document.getElementById("cont").click(); true`); 
await waitFor(cdp, `location.host==='orca-sim.example.test:${PORT}' && !!window.__t`, 25000);
await sleep(800);
const cookies = (await cdp.send("Network.getAllCookies")).cookies.filter((c) => c.name === "CF_Authorization").map((c) => ({ domain: c.domain, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite }));
const ws = await cdp.eval(`__t.ws()`);
const log = sim.log;
// Reload to prove the cookie persists in the profile session.
await cdp.eval(`location.reload()`).catch(() => {});
await sleep(2000);
console.log(JSON.stringify({ chain: log.requests.filter(r => !r.path.startsWith("/favicon")).map(r => r.host + r.path + (r.cookie ? " [cookie]" : "")), hops, onLogin, cookies, ws, wsServerSawCookie: log.ws.map(w => w.cookie), finalHost: await cdp.eval(`location.host`), requestsToDocs: log.requests.filter(r => r.host === "docs.example.org").length }, null, 1));
cdp.close(); child.kill(); sim.close();






