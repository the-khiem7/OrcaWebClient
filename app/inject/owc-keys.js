// Orca Web Client: key handling on top of --disabled-web-shortcuts. Native calls go through the bridge (no IPC on remote pages).
//  - plain F11: native window fullscreen (Ctrl+Shift+F11 stays with Orca);
//  - Ctrl+= / Ctrl+- / Ctrl+0 (and numpad): native WebView zoom when the page did not take the key; the level is kept
//    per server in localStorage "htmlZoom" and applied again on every page load;
//  - Ctrl+P and Ctrl+Shift+P that Orca did not claim are cancelled (WebView2 opens its print preview and the system
//    print dialog for them; Edge opens print preview and an InPrivate window).
(function () {
  "use strict";
  var B = window.__owcBridge;
  if (!B || window.__owcKeys) return;
  window.__owcKeys = true;
  document.addEventListener("keydown", function (e) {
    if (!e.isTrusted || e.repeat || e.key !== "F11" || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    B.call("fullscreen-toggle").catch(function () {});
  }, true);

  var zoom = 100;
  try { var s = parseFloat(localStorage.getItem("htmlZoom")); if (isFinite(s)) zoom = s; } catch (e) { /* ignore */ }
  function setZoom(p) {
    zoom = Math.max(30, Math.min(200, Math.round(p)));
    try { localStorage.setItem("htmlZoom", zoom + "%"); } catch (e) { /* ignore */ }
    B.call("set-zoom", { percent: zoom }).catch(function () {});
  }
  B.call("set-zoom", { percent: zoom }).catch(function () {});
  window.addEventListener("keydown", function (e) {
    if (!e.isTrusted || e.defaultPrevented || !e.ctrlKey || e.altKey || e.metaKey) return;
    var k = e.key, c = e.code;
    if (k === "=" || k === "+" || c === "NumpadAdd") setZoom(zoom + 10);
    else if ((k === "-" || c === "NumpadSubtract") && !e.shiftKey) setZoom(zoom - 10);
    else if ((k === "0" || c === "Numpad0") && !e.shiftKey) setZoom(100);
    else return;
    e.preventDefault();
  });
  window.addEventListener("keydown", function (e) {
    if (!e.isTrusted || e.defaultPrevented) return;
    if (e.ctrlKey && !e.altKey && !e.metaKey && e.key && e.key.toLowerCase() === "p") e.preventDefault();
  });
})();

