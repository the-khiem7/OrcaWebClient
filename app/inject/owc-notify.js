// Orca Web Client: native Windows toasts for "agent finished" and terminal bells.
// Orca Web already decides when to notify (settings, focus, dedupe) and calls window.api.notifications.dispatch(payload)
// with payload.source "agent-task-complete" or "terminal-bell"; its web shim answers {delivered:false}. This replaces
// that answer with a toast sent through the bridge to Pake's native send_notification. window.api.notifications is a
// Proxy returning a fresh wrapper per read, so the property is replaced, not assigned into.
(function () {
  "use strict";
  var B = window.__owcBridge;
  if (!B || window.__owcNotify) return;
  var started = Date.now();
  var title = function (p) { return p.source === "agent-task-complete" ? "Agent finished" : p.source === "terminal-bell" ? "Terminal needs attention" : "Orca"; };
  var body = function (p) { return [p.repoLabel, p.worktreeLabel, p.terminalTitle].filter(Boolean).join(" \u00b7 "); };
  function patch(api) {
    var original = api.notifications;
    if (!original) return false;
    var overrides = {
      dispatch: function (p) {
        p = p || {};
        return B.call("notify", { title: title(p), body: body(p), tag: p.notificationId || p.paneKey })
          .then(function () { window.__owcLastNotification = { at: Date.now(), source: p.source }; return { delivered: true }; },
                function (err) { return { delivered: false, reason: String(err && err.message || err) }; });
      },
      getPermissionStatus: function () { return Promise.resolve({ supported: true, platform: "win32", requested: true, granted: true }); },
      probeDelivery: function () { return Promise.resolve({ state: "delivered", authoritative: false }); }
    };
    var wrapped = new Proxy(original, { get: function (t, k, r) { return Object.prototype.hasOwnProperty.call(overrides, k) ? overrides[k] : Reflect.get(t, k, r); } });
    try { Object.defineProperty(api, "notifications", { configurable: true, enumerable: true, writable: true, value: wrapped }); } catch (e) { return false; }
    window.__owcNotify = true;
    return true;
  }
  (function wait() {
    if (window.api && patch(window.api)) return;
    if (Date.now() - started < 30000) setTimeout(wait, 50);
  })();
})();
