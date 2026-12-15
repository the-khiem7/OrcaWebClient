// Orca Web Client: stop the light/dark flip loop between Pake and Orca's "system" theme.
//
// Pake's theme_refresh.js watches <html class> for "dark"/"light" and pins the
// native window theme to it (update_theme_mode). Orca Web on the "system"
// theme swaps those classes when prefers-color-scheme changes, which the pinned
// window theme changes again. Measured in this spike: class and media query
// flipped every 60-100 ms, without end, with Windows set to dark.
// theme_refresh.js re-reads pakeConfig.dark_mode on every update and returns
// early when it is true, and no other injected script reads it, so setting it
// here turns theme_refresh off. The window is then handed back to the system
// theme once, which WebView2 follows on its own.
(() => {
  if (!window.pakeConfig || window.pakeConfig.dark_mode) return;
  window.pakeConfig.dark_mode = true;
  window.__PAKE_NATIVE__?.core
    ?.invoke("update_theme_mode", { mode: "system" })
    .catch(() => {});
  window.__owcTheme = true;
})();
