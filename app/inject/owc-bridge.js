// Orca Web Client: call into the launcher-origin bridge frame (app/launcher/bridge.html).
// A remote page has no Tauri IPC in this build, so native calls (open the default browser, toast,
// fullscreen, zoom) go through a hidden iframe on http://tauri.localhost that has it.
// Exposes window.__owcBridge.call(op, args) -> Promise. Does nothing on the launcher page itself.
(function () {
  "use strict";
  var R = window.__owcRule;
  if (!R || window.top !== window || !R.isRemotePage(location.protocol, location.hostname, location.origin)) return;
  if (window.__owcBridge) return;
  var frame = null, ready = false, queue = [], seq = 0, waiting = {};

  function ensure() {
    if (frame) return;
    frame = document.createElement("iframe");
    frame.src = R.LAUNCHER_ORIGIN + "/bridge.html";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;opacity:0;pointer-events:none;left:-10px;top:-10px";
    frame.addEventListener("load", function () { ready = true; queue.splice(0).forEach(send); });
    (document.body || document.documentElement).appendChild(frame);
  }
  function send(m) { frame.contentWindow.postMessage({ type: "orca-web-client:call", id: m.id, op: m.op, args: m.args }, R.LAUNCHER_ORIGIN); }

  window.addEventListener("message", function (e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== R.LAUNCHER_ORIGIN) return;
    var d = e.data, w = d && d.type === "orca-web-client:result" ? waiting[d.id] : null;
    if (!w) return;
    delete waiting[d.id]; clearTimeout(w.timer);
    if (d.ok) w.res(true); else w.rej(new Error(d.error || "failed"));
  });

  window.__owcBridge = {
    call: function (op, args) {
      ensure();
      return new Promise(function (res, rej) {
        var id = ++seq, m = { id: id, op: op, args: args || {} };
        waiting[id] = { res: res, rej: rej, timer: setTimeout(function () { delete waiting[id]; rej(new Error("timeout")); }, 8000) };
        if (ready) send(m); else queue.push(m);
      });
    }
  };
  // Mount early so the first call does not wait for the frame to load.
  ensure();
})();
