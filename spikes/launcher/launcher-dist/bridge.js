/* Hidden frame served from the launcher origin. A remote Orca page has no Tauri IPC
 * (Pake grants it only to local pages), so the injected script posts external links
 * here and this frame asks the opener plugin to open them in the default browser.
 * Only http(s) URLs are accepted and only from the embedding top page.
 */
(function () {
  "use strict";
  var recent = [];
  window.addEventListener("message", function (e) {
    if (e.source !== window.parent) return;
    var d = e.data;
    if (!d || d.type !== "orca-web-client:open-external" || typeof d.url !== "string") return;
    var u;
    try { u = new URL(d.url); } catch (x) { return; }
    if (u.protocol !== "https:" && u.protocol !== "http:") return;
    var now = Date.now();
    recent = recent.filter(function (t) { return now - t < 2000; });
    if (recent.length >= 5) return; // at most 5 opens per 2 s
    recent.push(now);
    var internals = window.__TAURI_INTERNALS__;
    if (!internals || typeof internals.invoke !== "function") {
      window.parent.postMessage({ type: "orca-web-client:open-result", ok: false, error: "no IPC" }, "*");
      return;
    }
    internals.invoke("plugin:opener|open_url", { url: u.href }).then(
      function () { window.parent.postMessage({ type: "orca-web-client:open-result", ok: true, url: u.href }, "*"); },
      function (err) { window.parent.postMessage({ type: "orca-web-client:open-result", ok: false, error: String(err) }, "*"); }
    );
  });
})();
