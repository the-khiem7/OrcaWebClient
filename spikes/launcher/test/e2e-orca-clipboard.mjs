import { Cdp, waitForPage } from "./cdp.mjs";
const t = await waitForPage(9333);
const c = await new Cdp(t.webSocketDebuggerUrl).open();
await c.send("Emulation.setFocusEmulationEnabled", { enabled: true });
console.log(JSON.stringify(await c.eval(`(async()=>{const f=document.hasFocus(); let w,r; try{await navigator.clipboard.writeText('owc-launcher-clip'); w='ok'}catch(e){w=e.name+': '+e.message} try{r=(await navigator.clipboard.readText())==='owc-launcher-clip'?'ok (round trip)':'other'}catch(e){r=e.name+': '+e.message} return {focus:f,w,r}})()`)));
c.close();
