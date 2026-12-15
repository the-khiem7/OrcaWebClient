// Orca Web Client: native Windows notifications for "agent finished" and terminal bells.
//
// Orca Web already decides when to notify: its store calls
// window.api.notifications.dispatch(payload) with payload.source
// "agent-task-complete" or "terminal-bell" (plus repoLabel, worktreeLabel,
// terminalTitle), after its own settings, focus and dedupe checks. The web
// shim stubs dispatch to {delivered:false, reason:"not-supported"}.
// This file replaces the stub with Pake's Notification bridge (event.js maps
// `new Notification()` to the native send_notification command; remote IPC is
// allowed for the packaged origin) and reports support to the settings UI.
// Orca's in-app indicators (unread dots, activity inbox) are untouched.
(() => {
  const MAX_WAIT_MS = 30000;
  const started = Date.now();

  const titleFor = (p) => {
    if (p.source === "agent-task-complete") return "Agent finished";
    if (p.source === "terminal-bell") return "Terminal needs attention";
    return "Orca";
  };
  const bodyFor = (p) =>
    [p.repoLabel, p.worktreeLabel, p.terminalTitle].filter(Boolean).join(" \u00b7 ");

  // window.api.notifications is a Proxy that answers every property (unknown
  // keys return {}), and returns a fresh wrapper on each read. Assigning onto it
  // does nothing, so the property itself is replaced by a Proxy that serves
  // these methods and forwards the rest to the original.
  function patch(api) {
    const original = api.notifications;
    if (!original || window.__owcNotify) return true;
    const overrides = {
      dispatch(payload = {}) {
        try {
          const note = new window.Notification(titleFor(payload), {
            body: bodyFor(payload),
            tag: payload.notificationId || payload.paneKey || undefined,
          });
          note.onclick = () => window.focus();
          window.__owcLastNotification = { at: Date.now(), source: payload.source };
          return Promise.resolve({ delivered: true });
        } catch (error) {
          return Promise.resolve({ delivered: false, reason: String(error) });
        }
      },
      getPermissionStatus: () =>
        Promise.resolve({ supported: true, platform: "win32", requested: true, granted: true }),
      probeDelivery: () => Promise.resolve({ state: "delivered", authoritative: false }),
    };
    const wrapped = new Proxy(original, {
      get: (target, key, receiver) =>
        Object.prototype.hasOwnProperty.call(overrides, key)
          ? overrides[key]
          : Reflect.get(target, key, receiver),
    });
    try {
      Object.defineProperty(api, "notifications", {
        configurable: true,
        enumerable: true,
        writable: true,
        value: wrapped,
      });
    } catch (_) {
      return false;
    }
    window.__owcNotify = true;
    return true;
  }

  (function wait() {
    if (window.api && patch(window.api)) return;
    if (Date.now() - started < MAX_WAIT_MS) setTimeout(wait, 50);
  })();
})();

