/* Hidden frame served from the launcher origin (http://tauri.localhost/bridge.html).
 * A remote Orca page has no Tauri IPC in this build (Pake grants it only to local pages), so the
 * injected scripts post requests here and this frame makes the native call.
 * Accepted only from the embedding top page. Operations (nothing else is exposed):
 *   open-external {url}          http, https, mailto, tel -> default handler
 *   notify {title, body, tag}    native Windows toast (Pake send_notification)
 *   fullscreen-toggle            native window fullscreen on/off
 *   set-zoom {percent}           native WebView zoom, 30..200
 * Replies {type:"orca-web-client:result", id, ok, error?} carry no data from the host.
 */
(function () {
  "use strict";
  var LIMITS = { "open-external": [5, 2000], notify: [10, 10000], "fullscreen-toggle": [4, 1000], "set-zoom": [20, 1000] };
  var recent = {};

  function allowed(op) {
    var lim = LIMITS[op];
    if (!lim) return false;
    var now = Date.now();
    var list = (recent[op] || []).filter(function (t) { return now - t < lim[1]; });
    if (list.length >= lim[0]) { recent[op] = list; return false; }
    list.push(now); recent[op] = list;
    return true;
  }

  function invoke(cmd, args) {
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== "function") return Promise.reject(new Error("no IPC"));
    return internals.invoke(cmd, args);
  }

  function windowCommand(name, value) {
    var md = window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.metadata;
    var args = { label: md && md.currentWindow ? md.currentWindow.label : undefined };
    if (value !== undefined) args.value = value;
    return invoke("plugin:window|" + name, args);
  }

  function str(v, max) { return String(v == null ? "" : v).slice(0, max); }

  function run(op, a) {
    if (op === "open-external") {
      var u = new URL(str(a.url, 8192));
      if (["https:", "http:", "mailto:", "tel:"].indexOf(u.protocol) === -1) return Promise.reject(new Error("scheme"));
      return invoke("plugin:opener|open_url", { url: u.href });
    }
    if (op === "notify") {
      var id = "owc-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
      return invoke("send_notification", { params: { id: id, title: str(a.title, 120) || "Orca", body: str(a.body, 300), icon: "", silent: false } });
    }
    if (op === "fullscreen-toggle") {
      return windowCommand("is_fullscreen").then(function (full) { return windowCommand("set_fullscreen", !full); });
    }
    if (op === "set-zoom") {
      var p = Number(a.percent);
      if (!isFinite(p)) return Promise.reject(new Error("percent"));
      return invoke("set_zoom", { percent: Math.max(30, Math.min(200, p)) });
    }
    return Promise.reject(new Error("op"));
  }

  window.addEventListener("message", function (e) {
    if (e.source !== window.parent) return;
    var d = e.data;
    if (!d || d.type !== "orca-web-client:call" || typeof d.op !== "string") return;
    var id = d.id;
    function reply(ok, error) { window.parent.postMessage({ type: "orca-web-client:result", id: id, ok: ok, error: error }, "*"); }
    if (!allowed(d.op)) { reply(false, "rejected"); return; }
    var p;
    try { p = run(d.op, d.args || {}); } catch (x) { reply(false, "invalid"); return; }
    p.then(function () { reply(true); }, function (err) { reply(false, String(err && err.message ? err.message : err).slice(0, 120)); });
  });
})();
