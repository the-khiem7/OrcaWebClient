import { Cdp, waitForPage, sleep } from "./cdp.mjs";
const t = await waitForPage(9333);
const c = await new Cdp(t.webSocketDebuggerUrl).open();
const [x, y] = process.argv.slice(2).map(Number);
await c.click(x, y);
await sleep(1500);
await c.screenshot(process.argv[4]);
c.close();
