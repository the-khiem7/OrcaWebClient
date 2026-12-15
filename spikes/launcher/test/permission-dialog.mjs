// Reads the WebView2 permission prompt target, if one is open, and can answer it. Usage: node test/permission-dialog.mjs [allow|block]
import { Cdp, listTargets } from "./cdp.mjs";
const d = (await listTargets(9333)).find((t) => t.url.startsWith("edge://permission-request-dialog"));
if (!d) { console.log("no permission dialog"); process.exit(0); }
const c = await new Cdp(d.webSocketDebuggerUrl).open();
await c.send("Page.enable");
console.log(JSON.stringify(await c.eval(`({text: document.body.innerText.replace(/^[^\\n]*wants to/,'<origin> wants to').slice(0,300), buttons:[...document.querySelectorAll('*')].filter(e=>e.childElementCount===0&&/^(Allow|Block)$/.test(e.innerText||'')).map(b=>b.innerText.trim()).filter(Boolean)})`)));
await c.screenshot(process.env.TEMP + "/owc-spike/launcher-permission-dialog.png");
const act = process.argv[2];
if (act) console.log(await c.eval(`(()=>{const b=[...document.querySelectorAll('*')].filter(e=>e.childElementCount===0&&/^(Allow|Block)$/.test(e.innerText||'')).find(b=>new RegExp('^${act}','i').test(b.innerText.trim())); if(!b) return 'no button'; b.click(); return 'clicked '+b.innerText.trim()})()`));
c.close();

