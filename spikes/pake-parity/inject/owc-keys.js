// Orca Web Client: key handling on top of --disabled-web-shortcuts.
//
// --disabled-web-shortcuts removes Pake's Ctrl+R/W/Q/L, Ctrl+Shift+H, Ctrl+[ ],
// Alt+Left/Right, zoom keys and its F11 handler, which collide with Orca's own
// bindings. This file restores plain F11 (no modifiers) as native window
// fullscreen, like Edge, without stealing Ctrl+Shift+F11 from Orca, and the
// browser zoom keys (see below).
(() => {
  const native = window.__PAKE_NATIVE__;
  if (!native) return;
  const win = native.window.getCurrentWindow();
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.isTrusted || event.repeat || event.key !== "F11") return;
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      win
        .isFullscreen()
        .then((full) => win.setFullscreen(!full))
        .catch(() => {});
    },
    true,
  );
  // Zoom like Edge's Ctrl+= / Ctrl+- / Ctrl+0 (and numpad +/-). Tauri leaves
  // WebView2's own zoom keys off, and --disabled-web-shortcuts removes Pake's,
  // so without this nothing zooms. Runs last (window, bubble) and only when the
  // page did not take the key. Reuses event.js globals, which persist the level
  // in localStorage "htmlZoom" and restore it on the next start.
  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted || event.defaultPrevented || !event.ctrlKey) return;
    if (event.altKey || event.metaKey) return;
    const k = event.key;
    const c = event.code;
    let action = null;
    if (k === "=" || k === "+" || c === "NumpadAdd") action = window.zoomIn;
    else if ((k === "-" || c === "NumpadSubtract") && !event.shiftKey) action = window.zoomOut;
    else if ((k === "0" || c === "Numpad0") && !event.shiftKey) action = () => window.setZoom("100%");
    if (typeof action !== "function") return;
    event.preventDefault();
    action();
  });
  // Ctrl+P is Orca's "Go to File", but when Orca does not take the key (no
  // worktree open, editor focus) WebView2 opens its print preview. Printing the
  // Orca shell is never wanted, so an unclaimed Ctrl+P is cancelled.
  window.addEventListener("keydown", (event) => {
    if (!event.isTrusted || event.defaultPrevented) return;
    if (event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey && event.key?.toLowerCase() === "p") {
      event.preventDefault();
    }
  });
  window.__owcKeys = true;
})();
