// confirm() (xterm's "Do you want to navigate to ...") and beforeunload in the WebView2 window.
// Run: node cdp.mjs run tests/dialogs.mjs
// Uses Page.javascriptDialogOpening to see whether WebView2 shows a native dialog,
// then answers it through CDP.
export default async ({ send, ev, sleep, events }) => {
  await send("Page.enable");
  const out = {};
  // confirm()
  ev("window.__confirmResult = confirm('Do you want to navigate to https://example.com?'); 1").catch(() => {});
  await sleep(1000);
  const c = events.find((e) => e.method === "Page.javascriptDialogOpening");
  out.confirmDialogShown = c ? c.params.type : "none";
  if (c) await send("Page.handleJavaScriptDialog", { accept: true });
  await sleep(300);
  out.confirmResult = await ev("String(window.__confirmResult)");
  // beforeunload with a dirty state, then reload
  events.length = 0;
  await ev("window.addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; }); 1");
  // a user gesture is needed for beforeunload dialogs: click the body first
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: 600, y: 300, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 600, y: 300, button: "left", clickCount: 1 });
  send("Page.reload").catch(() => {});
  await sleep(1500);
  const b = events.find((e) => e.method === "Page.javascriptDialogOpening");
  out.beforeunloadDialogOnReload = b ? b.params.type : "none";
  if (b) await send("Page.handleJavaScriptDialog", { accept: false });
  await sleep(500);
  out.pageStillLoaded = await ev("document.readyState + ' ' + (typeof window.__confirmResult)").catch((e) => "reloaded/" + e.message);
  return out;
};
