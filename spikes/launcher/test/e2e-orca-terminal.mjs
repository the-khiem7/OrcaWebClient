// Real Orca Web through the launcher: type a harmless echo into the newest visible terminal and read it back.
// Evidence: the screenshot must show the typed line and the output "owc-launcher-42".
// Open a new terminal tab first (tab strip "+", then the PowerShell entry).
import { Cdp, waitForPage, sleep } from "./cdp.mjs";
const t = await waitForPage(9333);
const c = await new Cdp(t.webSocketDebuggerUrl).open();
await c.send("Runtime.enable");
const pick = `[...document.querySelectorAll('.xterm')].filter(x=>x.offsetParent).pop()`;
await c.eval(`${pick}.querySelector('.xterm-helper-textarea').focus(), true`);
await sleep(1500);
await c.send("Input.insertText", { text: "echo owc-launcher-$((6*7))" });
await c.send("Input.dispatchKeyEvent", { type: "rawKeyDown", code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 });
await c.send("Input.dispatchKeyEvent", { type: "char", text: "\r", key: "Enter", windowsVirtualKeyCode: 13 });
await c.send("Input.dispatchKeyEvent", { type: "keyUp", code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 });
await sleep(3000);
console.log("screenshot written: %TEMP%/owc-spike/launcher-orca-term.png");
await c.screenshot(process.env.TEMP + "/owc-spike/launcher-orca-term.png");
c.close();



