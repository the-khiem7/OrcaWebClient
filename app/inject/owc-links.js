// Orca Web Client: link routing for a launcher build.
// Remote pages have no Tauri IPC, so Pake's own "open in the default browser" call is denied by the ACL and
// every link it classifies as external does nothing. This script decides first (window capture phase runs before
// Pake's document handlers) and sends external links to the bridge. Rule: owc-rule.js.
//  - plain click on an in-app link on another origin (Access login, IdP, approved host): followed in place;
//  - other http(s) links, Ctrl+click and middle click, mailto: and tel:: default browser;
//  - window.open: external http(s) -> browser; blank window.open() (xterm terminal links) -> stand-in whose
//    location.href goes through the same rule; blob: -> a sized in-app popup (PDF "open").
(function () {
  "use strict";
  var R = window.__owcRule, B = window.__owcBridge;
  if (!R || !B || window.__owcLinks) return;
  window.__owcLinks = true;
  var ruleRe = new RegExp(R.buildRuleSource(location.host, location.protocol, window.name));
  if (window.pakeConfig) {
    // Read per call by frame_links.js and the mailto/tel handler.
    window.pakeConfig.internal_url_regex = ruleRe.source;
    window.pakeConfig.force_internal_navigation = false;
  }
  var isInternal = function (href) { return ruleRe.test(href); };
  // One user action can reach both this click handler and the page's own window.open (the rich Markdown editor opens
  // links from its mouseup handler), so the same URL within one second is opened once.
  var lastUrl = "", lastAt = 0;
  var openExternal = function (url) {
    var now = Date.now();
    if (url === lastUrl && now - lastAt < 1000) return;
    lastUrl = url; lastAt = now;
    B.call("open-external", { url: url }).catch(function () {});
  };

  function linkOf(e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.hasAttribute("download")) return null;
    try { var u = new URL(a.href); return /^(https?:|mailto:|tel:)$/.test(u.protocol) ? u : null; } catch (x) { return null; }
  }
  function onLink(e) {
    var u = linkOf(e);
    if (!u) return;
    var web = u.protocol === "http:" || u.protocol === "https:";
    var wantsBrowser = e.type === "auxclick" ? e.button === 1 : !web || e.ctrlKey || !isInternal(u.href);
    if (wantsBrowser) { e.preventDefault(); e.stopImmediatePropagation(); openExternal(u.href); return; }
    if (e.type === "click" && u.origin !== location.origin) { e.preventDefault(); e.stopImmediatePropagation(); location.assign(u.href); }
  }
  window.addEventListener("click", onLink, true);
  window.addEventListener("auxclick", onLink, true);

  function route(raw) {
    var u; try { u = new URL(String(raw), location.href); } catch (x) { return; }
    if (u.protocol === "http:" || u.protocol === "https:") { if (isInternal(u.href)) location.assign(u.href); else openExternal(u.href); }
    else if (u.protocol === "mailto:" || u.protocol === "tel:") openExternal(u.href);
  }
  function standIn() {
    var closed = false, loc = {};
    Object.defineProperty(loc, "href", { get: function () { return "about:blank"; }, set: route });
    loc.assign = route; loc.replace = route;
    return { opener: null, location: loc, document: { write: function () {}, close: function () {} }, focus: function () {}, blur: function () {},
      close: function () { closed = true; }, get closed() { return closed; } };
  }
  var nativeOpen = null;
  function getNativeOpen() {
    if (nativeOpen) return nativeOpen;
    var f = document.createElement("iframe"); f.style.display = "none"; document.documentElement.appendChild(f);
    nativeOpen = f.contentWindow.open; return nativeOpen;
  }
  var pakeOpen = window.open;
  window.open = function (url, name, specs) {
    var s = url == null ? "" : String(url).trim();
    if ((s === "" || /^about:blank$/i.test(s)) && !specs) return standIn();
    if (s.indexOf("blob:") === 0) return getNativeOpen().call(window, s, name || "_blank", "popup,width=1100,height=850");
    try {
      var u = new URL(s, location.href);
      var web = u.protocol === "http:" || u.protocol === "https:";
      if ((web && !isInternal(u.href)) || u.protocol === "mailto:" || u.protocol === "tel:") { openExternal(u.href); return null; }
    } catch (e) { /* fall through */ }
    return pakeOpen.apply(window, arguments);
  };
})();

