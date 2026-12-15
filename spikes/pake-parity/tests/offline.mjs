// Network drop: DevTools offline emulation for 20 s, then back online.
// Records WebSocket close/open events seen by CDP and whether the terminal works afterwards.
// Run: node cdp.mjs run tests/offline.mjs
export default async ({ send, ev, sleep, events, typeText }) => {
  await send("Network.enable");
  const t0 = Date.now();
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await sleep(20000);
  const duringText = await ev("document.body.innerText.match(/(Reconnecting[^\\n]*|Disconnected[^\\n]*|Connection lost[^\\n]*|Offline[^\\n]*)/i)?.[1] || 'no banner text'");
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await sleep(15000);
  const ws = events
    .filter((e) => /webSocket(Created|Closed|HandshakeResponseReceived|FrameError)/.test(e.method))
    .map((e) => `${Math.round((Date.now() - t0) / 1000)}s ${e.method.replace("Network.", "")}`);
  await ev("(()=>{const t=document.querySelector('.xterm-helper-textarea'); t&&t.focus(); return 1})()");
  await typeText("echo after-offline-ok");
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await send("Input.dispatchKeyEvent", { type: "char", text: "\r" });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  await sleep(2500);
  const rows = await ev("[...document.querySelectorAll('.xterm-accessibility-tree, .xterm-rows')].map(e=>e.innerText).join('\\n')").catch(() => "");
  return { duringText, wsEvents: ws.slice(0, 12), echoVisibleInDom: /after-offline-ok\s*\n\s*after-offline-ok|^after-offline-ok$/m.test(rows) };
};
