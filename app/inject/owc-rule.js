/* Orca Web Client: the link rule, as a pure function so it can be unit tested.
 * In the app it is exposed as window.__owcRule; in Node it is module.exports.
 * A URL stays in the app when it is https (or http on a loopback page) and its host is one of:
 * the current host, the host the launcher approved, *.cloudflareaccess.com, a few identity providers,
 * or github.com under its sign-in paths. Everything else goes to the default browser.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__owcRule = api;
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";
  var LAUNCHER_ORIGIN = "http://tauri.localhost";
  var NAME_PREFIX = "orca-web-client:";
  var FIXED_HOSTS = [
    "[a-z0-9-]+\\.cloudflareaccess\\.com",
    "accounts\\.google\\.com",
    "login\\.microsoftonline\\.com",
    "login\\.live\\.com",
    "[a-z0-9-]+\\.okta\\.com",
    "[a-z0-9-]+\\.oktapreview\\.com",
    "[a-z0-9-]+\\.okta-emea\\.com"
  ];
  var GITHUB_LOGIN = "github\\.com(?=/(?:login|session|sessions)(?:[/?#]|$))";
  var LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/;

  function esc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  // window.name written by the launcher right before it navigates: "orca-web-client:<origin>".
  function approvedHost(windowName) {
    try {
      if (typeof windowName === "string" && windowName.indexOf(NAME_PREFIX) === 0) {
        return new URL(windowName.slice(NAME_PREFIX.length)).host;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  // Pages the inject runs on: https, or http on loopback. Never the launcher or tauri: pages.
  function isRemotePage(protocol, hostname, origin) {
    if (origin === LAUNCHER_ORIGIN) return false;
    if (protocol === "https:") return true;
    return protocol === "http:" && LOOPBACK.test(hostname);
  }

  function buildRuleSource(pageHost, pageProtocol, windowName) {
    var hosts = [esc(pageHost)];
    var approved = approvedHost(windowName);
    if (approved && approved !== pageHost) hosts.push(esc(approved));
    hosts = hosts.concat(FIXED_HOSTS);
    hosts.push(GITHUB_LOGIN);
    var scheme = pageProtocol === "http:" ? "https?" : "https";
    return "^" + scheme + ":\\/\\/(?:" + hosts.join("|") + ")(?::\\d+)?(?:[/?#]|$)";
  }

  return {
    LAUNCHER_ORIGIN: LAUNCHER_ORIGIN, NAME_PREFIX: NAME_PREFIX,
    approvedHost: approvedHost, isRemotePage: isRemotePage, buildRuleSource: buildRuleSource
  };
});
