// Orca Web Client: give terminal and editor keys back to the page.
//
// Pake's event.js registers a capture-phase clipboard handler on document for
// Ctrl+C/X/V/A whenever the focused element is editable. xterm's hidden
// <textarea> counts as editable, so in an Orca terminal:
//   - Ctrl+A and Ctrl+X are swallowed (preventDefault) and never reach the shell;
//   - Ctrl+V pastes twice (Orca pastes on keydown, Pake pastes again on keyup).
// WebView2 already handles Ctrl+C/X/V/A natively in inputs and contenteditable,
// so the Pake handler is not needed on Windows. event.js is a classic init
// script, so its handlers are globals and can be removed by reference.
// Pake wraps --inject files in a DOMContentLoaded listener that runs after
// event.js registered its own, so the listeners exist when this runs.
(() => {
  const removals = [
    ["keydown", "handleClipboardShortcut"],
    ["keyup", "handleClipboardPasteFallback"],
  ];
  for (const [type, name] of removals) {
    const fn = window[name];
    if (typeof fn === "function") document.removeEventListener(type, fn, true);
  }
  window.__owcClipboardFix = true;
})();
