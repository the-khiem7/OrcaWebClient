// Orca Web Client: "Switch server". Ctrl+Alt+Shift+S, or a small tab at the bottom centre, returns to the launcher.
// Ctrl+Alt+Shift+H hides or shows the tab (kept per server in localStorage "orca.webclient.switchTab.hidden").
(function () {
  "use strict";
  var R = window.__owcRule;
  if (!R || window.top !== window || !R.isRemotePage(location.protocol, location.hostname, location.origin) || window.__owcSwitch) return;
  window.__owcSwitch = true;
  document.documentElement.setAttribute("data-orca-web-client", "1");
  var HIDE_KEY = "orca.webclient.switchTab.hidden", tab = null;
  function go() { location.replace(R.LAUNCHER_ORIGIN + "/index.html#switch"); }
  function hidden() { try { return localStorage.getItem(HIDE_KEY) === "1"; } catch (e) { return false; } }
  function setHidden(v) {
    try { if (v) localStorage.setItem(HIDE_KEY, "1"); else localStorage.removeItem(HIDE_KEY); } catch (e) { /* ignore */ }
    if (tab) tab.style.display = v ? "none" : "";
  }
  function mount() {
    if (tab || !document.body) return;
    tab = document.createElement("button");
    tab.type = "button"; tab.id = "orca-web-client-switch"; tab.textContent = "Switch server";
    tab.title = "Switch server (Ctrl+Alt+Shift+S). Hide: Ctrl+Alt+Shift+H";
    // Bottom centre: Orca Web's status bar has no controls there (the top centre covered the tab strip's "+" button).
    tab.style.cssText = ["position:fixed", "bottom:0", "left:50%", "transform:translate(-50%,70%)", "z-index:2147483647",
      "padding:2px 10px 0", "height:22px", "font:11px/20px 'Segoe UI',system-ui,sans-serif", "border:1px solid rgba(128,128,128,.5)",
      "border-bottom:0", "border-radius:6px 6px 0 0", "background:rgba(30,30,30,.85)", "color:#fff", "cursor:pointer", "opacity:.55",
      "transition:transform .12s ease,opacity .12s ease"].join(";");
    tab.addEventListener("mouseenter", function () { tab.style.transform = "translate(-50%,0)"; tab.style.opacity = "1"; });
    tab.addEventListener("mouseleave", function () { tab.style.transform = "translate(-50%,70%)"; tab.style.opacity = ".55"; });
    tab.addEventListener("click", go);
    if (hidden()) tab.style.display = "none";
    document.body.appendChild(tab);
  }
  window.addEventListener("keydown", function (e) {
    if (!(e.ctrlKey && e.altKey && e.shiftKey) || e.metaKey) return;
    if (e.getModifierState && e.getModifierState("AltGraph")) return; // AltGr arrives as Ctrl+Alt
    if (e.code === "KeyS") { e.preventDefault(); e.stopImmediatePropagation(); go(); }
    else if (e.code === "KeyH") { e.preventDefault(); e.stopImmediatePropagation(); setHidden(!hidden()); }
  }, true);
  mount();
  new MutationObserver(function () { if (tab && !tab.isConnected && document.body) document.body.appendChild(tab); })
    .observe(document.documentElement, { childList: true });
})();

