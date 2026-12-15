import { Cdp, waitForPage, sleep } from "./cdp.mjs";
const t = await waitForPage(9333);
const c = await new Cdp(t.webSocketDebuggerUrl).open();
await c.send("Runtime.enable");
const js = process.argv[2];
console.log(JSON.stringify(await c.eval(js), null, 1));
if (process.argv[3]) await c.screenshot(process.argv[3]);
c.close();
