/* Orca Web Client inject script (Pake --inject). Pake wraps it in a window DOMContentLoaded listener and adds it
 * as a main-frame initialization script, so it runs once per document load in the main frame.
 * - Local launcher page: does nothing.
 * - Remote page (an Orca server or an Access/IdP login page):
 *     1. sets the link rule (Pake's internal_url_regex) at runtime,
 *     2. routes "open in default browser" to the launcher-origin bridge frame (remote pages have no IPC),
 *     3. adds "Switch server": Ctrl+Alt+Shift+S and a small hideable tab (Ctrl+Alt+Shift+H toggles it).
 * No data is read from the page and nothing is sent anywhere except external URLs to the system browser.
 */
(function () {
  "use strict";
  if (window.top !== window) return;                       // main frame only
  var LAUNCHER_ORIGIN = "http://tauri.localhost";          // Tauri's Windows origin for packaged assets
  var LAUNCHER_URL = LAUNCHER_ORIGIN + "/index.html#switch";
  var BRIDGE_URL = LAUNCHER_ORIGIN + "/bridge.html";
  var NAME_PREFIX = "orca-web-client:";
  var HIDE_KEY = "orca.webclient.switchTab.hidden";

  if (location.origin === LAUNCHER_ORIGIN || location.protocol === "tauri:" || location.protocol === "about:") return;
  if (location.protocol !== "https:" && !(location.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))) return;

  try { document.documentElement.setAttribute("data-orca-web-client", "1"); } catch (e) { /* ignore */ }

  // ---- link rule -------------------------------------------------------
  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  // Hosts that stay in the app besides the current host and the host the launcher approved.
  var FIXED_HOSTS = [
    "[a-z0-9-]+\\.cloudflareaccess\\.com",        // Access team domain (login, callback)
    "accounts\\.google\\.com",
    "login\\.microsoftonline\\.com",
    "login\\.live\\.com",
    "[a-z0-9-]+\\.okta\\.com",
    "[a-z0-9-]+\\.oktapreview\\.com",
    "[a-z0-9-]+\\.okta-emea\\.com"
  ];
  // GitHub only for its sign-in paths, never for repositories.
  var GITHUB_LOGIN = "github\\.com(?=/(?:login|session|sessions)(?:[/?#]|$))";

  function approvedHost() {
    try {
      if (typeof window.name === "string" && window.name.indexOf(NAME_PREFIX) === 0) {
        return new URL(window.name.slice(NAME_PREFIX.length)).host;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function buildRegex() {
    var hosts = [esc(location.host)];
    var approved = approvedHost();
    if (approved && approved !== location.host) hosts.push(esc(approved));
    hosts = hosts.concat(FIXED_HOSTS);
    hosts.push(GITHUB_LOGIN);
    var scheme = location.protocol === "http:" ? "https?" : "https";
    return "^" + scheme + ":\\/\\/(?:" + hosts.join("|") + ")(?::\\d+)?(?:[/?#]|$)";
  }

  var ruleSource = buildRegex();
  if (window.pakeConfig) {
    // Pake reads this per click in frame_links.js and for mailto/tel; its main click matcher was built at
    // document DOMContentLoaded, before this script (wrapped in a window DOMContentLoaded listener) ran.
    window.pakeConfig.internal_url_regex = ruleSource;
    window.pakeConfig.force_internal_navigation = false;
  }
  var ruleRe = new RegExp(ruleSource);

  // ---- external links: redirect Pake's opener call to the bridge frame --
  var bridgeFrame = null, bridgeReady = false, queue = [];
  function ensureBridge() {
    if (bridgeFrame) return;
    bridgeFrame = document.createElement("iframe");
    bridgeFrame.src = BRIDGE_URL;
    bridgeFrame.setAttribute("aria-hidden", "true");
    bridgeFrame.tabIndex = -1;
    bridgeFrame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-10px;top:-10px";
    bridgeFrame.addEventListener("load", function () {
      bridgeReady = true;
      queue.splice(0).forEach(post);
    });
    (document.body || document.documentElement).appendChild(bridgeFrame);
  }
  function post(url) { bridgeFrame.contentWindow.postMessage({ type: "orca-web-client:open-external", url: url }, LAUNCHER_ORIGIN); }
  function openExternal(url) {
    ensureBridge();
    if (bridgeReady) post(url); else queue.push(url);
  }

  // A remote page has no Tauri IPC (the ACL denies it) and __TAURI_INTERNALS__.invoke cannot be wrapped
  // (non-writable, non-configurable), so Pake's own "open in browser" call fails here. The injected script
  // therefore handles external http(s) links itself, ahead of Pake's handlers (window capture runs first).
  function isInternal(href) { return ruleRe.test(href); }

  function linkOf(e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.hasAttribute("download")) return null;
    var u;
    try { u = new URL(a.href); } catch (x) { return null; }
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  }

  function onLink(e) {
    var u = linkOf(e);
    if (!u) return;
    // Ctrl+click and middle click open in the browser (same convention as Pake); plain clicks follow the rule.
    var wantsBrowser = e.type === "auxclick" ? e.button === 1 : e.ctrlKey || !isInternal(u.href);
    if (wantsBrowser) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openExternal(u.href);
      return;
    }
    // Internal but on another origin (Access team domain, IdP, the approved server from a login page):
    // Pake built its matcher before this script could set the rule, so it would treat the link as
    // external. Navigate in place, as Pake does for sign-in links. Same-origin links stay with the page
    // (SPA routing) and with Pake.
    if (e.type === "click" && u.origin !== location.origin) {
      e.preventDefault();
      e.stopImmediatePropagation();
      location.assign(u.href);
    }
  }
  window.addEventListener("click", onLink, true);
  window.addEventListener("auxclick", onLink, true);

  // window.open to an external http(s) address goes to the browser. Pake's wrapper is installed at
  // DOMContentLoaded, so wrap it after that. Blank popups (about:blank) and internal addresses keep Pake's behaviour.
  function wrapOpen() {
    var pakeOpen = window.open;
    window.open = function (url, name, specs) {
      try {
        if (typeof url === "string" && url.trim() && !/^about:blank/i.test(url)) {
          var u = new URL(url, location.href);
          if ((u.protocol === "http:" || u.protocol === "https:") && !isInternal(u.href)) {
            openExternal(u.href);
            return null;
          }
        }
      } catch (e) { /* fall through */ }
      return pakeOpen.apply(window, arguments);
    };
  }
  // ---- Switch server ---------------------------------------------------
  function switchServer() { location.assign(LAUNCHER_URL); }

  var tab = null;
  function hidden() { try { return localStorage.getItem(HIDE_KEY) === "1"; } catch (e) { return false; } }
  function setHidden(v) { try { if (v) localStorage.setItem(HIDE_KEY, "1"); else localStorage.removeItem(HIDE_KEY); } catch (e) { /* ignore */ } if (tab) tab.style.display = v ? "none" : ""; }

  function mountTab() {
    if (tab || !document.body) return;
    tab = document.createElement("button");
    tab.type = "button";
    tab.id = "orca-web-client-switch";
    // Bottom centre: Orca Web's status bar has no controls there. At the top centre the tab covered the
    // top edge of Orca's tab-strip "+" button.
    tab.textContent = "Switch server";
    tab.title = "Switch server (Ctrl+Alt+Shift+S). Hide: Ctrl+Alt+Shift+H";
    tab.style.cssText = [
      "position:fixed", "bottom:0", "left:50%", "transform:translate(-50%,70%)", "z-index:2147483647",
      "padding:2px 10px 0", "height:22px", "font:11px/20px 'Segoe UI',system-ui,sans-serif",
      "border:1px solid rgba(128,128,128,.5)", "border-bottom:0", "border-radius:6px 6px 0 0",
      "background:rgba(30,30,30,.85)", "color:#fff", "cursor:pointer", "opacity:.55",
      "transition:transform .12s ease,opacity .12s ease"
    ].join(";");
    tab.addEventListener("mouseenter", function () { tab.style.transform = "translate(-50%,0)"; tab.style.opacity = "1"; });
    tab.addEventListener("mouseleave", function () { tab.style.transform = "translate(-50%,70%)"; tab.style.opacity = ".55"; });
    tab.addEventListener("click", switchServer);
    if (hidden()) tab.style.display = "none";
    document.body.appendChild(tab);
  }

  window.addEventListener("keydown", function (e) {
    if (!(e.ctrlKey && e.altKey && e.shiftKey) || e.metaKey) return;
    // AltGr arrives as Ctrl+Alt on Windows; AltGr+Shift+S types a character on some layouts (Polish: Ś).
    if (e.getModifierState && e.getModifierState("AltGraph")) return;
    if (e.code === "KeyS") { e.preventDefault(); e.stopImmediatePropagation(); switchServer(); }
    else if (e.code === "KeyH") { e.preventDefault(); e.stopImmediatePropagation(); setHidden(!hidden()); }
  }, true);

  function ready() { mountTab(); wrapOpen(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
  // Frameworks may replace <body>; keep the tab alive.
  new MutationObserver(function () { if (tab && !tab.isConnected && document.body) document.body.appendChild(tab); })
    .observe(document.documentElement, { childList: true });
})();
