/* Launcher model: storage upgrade, sorting, grouping, search, relative time, monograms.
 * Pure functions, no DOM, so Node tests can load it the way they load parse.js.
 * Storage schema v1 (key "orca.webclient.launcher.v1"):
 *   { v: 1, servers: [{ id, label, origin, path, addedAt, lastUsedAt, pinned?, lastCheck? }], lastId, autoOpen }
 * pinned (true) and lastCheck ({ at, ok }) are optional; data written before them loads unchanged.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./parse.js"));
  else root.OrcaLauncherModel = factory(root.OrcaLauncherParse);
})(typeof self !== "undefined" ? self : this, function (P) {
  "use strict";

  var KEY = "orca.webclient.launcher.v1";
  var MAX_SERVERS = 50;
  var SEARCH_THRESHOLD = 8; // the search field shows only above this many servers
  var LABEL_MAX = 60;

  function emptyState() { return { v: 1, servers: [], lastId: null, autoOpen: true }; }

  function validServer(x) {
    if (!x || typeof x.id !== "string" || typeof x.origin !== "string") return false;
    try {
      var u = new URL(x.origin);
      return (u.protocol === "https:" || (u.protocol === "http:" && P.isLocalHost(u.hostname))) && u.origin === x.origin;
    } catch (e) { return false; }
  }

  // Keeps every known field, fixes the optional ones, never rejects a server for an optional field.
  function normalizeServer(x) {
    if (typeof x.label !== "string" || !x.label.trim()) x.label = x.origin;
    if (typeof x.path !== "string" || x.path.charAt(0) !== "/") x.path = "/";
    if (x.pinned !== true) delete x.pinned;
    if (!x.lastCheck || typeof x.lastCheck.at !== "number" || typeof x.lastCheck.ok !== "boolean") delete x.lastCheck;
    else x.lastCheck = { at: x.lastCheck.at, ok: x.lastCheck.ok };
    return x;
  }

  function normalizeState(s) {
    if (!s || s.v !== 1 || !Array.isArray(s.servers)) return emptyState();
    s.servers = s.servers.filter(validServer).slice(0, MAX_SERVERS).map(normalizeServer);
    if (typeof s.autoOpen !== "boolean") s.autoOpen = true;
    if (!s.servers.some(function (x) { return x.id === s.lastId; })) s.lastId = null;
    return s;
  }

  function parseStored(raw) {
    if (!raw) return emptyState();
    try { return normalizeState(JSON.parse(raw)); } catch (e) { return emptyState(); }
  }

  // Pinned first, then by last opened (newest first); never opened last, in the order they were added.
  function sortServers(servers) {
    return servers.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) {
      var pa = a.s.pinned ? 1 : 0, pb = b.s.pinned ? 1 : 0;
      if (pa !== pb) return pb - pa;
      var la = a.s.lastUsedAt || 0, lb = b.s.lastUsedAt || 0;
      if (la !== lb) return lb - la;
      return a.i - b.i;
    }).map(function (x) { return x.s; });
  }

  function groupServers(servers) {
    var sorted = sortServers(servers);
    return {
      pinned: sorted.filter(function (s) { return s.pinned; }),
      recent: sorted.filter(function (s) { return !s.pinned; }),
    };
  }

  function filterServers(servers, query) {
    var q = String(query || "").trim().toLowerCase();
    if (!q) return servers.slice();
    return servers.filter(function (s) {
      return s.label.toLowerCase().indexOf(q) !== -1 || (s.origin + (s.path && s.path !== "/" ? s.path : "")).toLowerCase().indexOf(q) !== -1;
    });
  }

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

  function startOfDay(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }

  // "Just now", "5 min ago", "2 h ago", "Yesterday", "3 days ago", "Last week", "2 weeks ago", "12 March", "12 March 2025".
  function relativeTime(ts, now) {
    if (typeof ts !== "number" || !isFinite(ts) || ts <= 0) return null;
    var diff = now - ts;
    if (diff < MIN) return "Just now";
    if (diff < HOUR) return Math.floor(diff / MIN) + " min ago";
    var days = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
    if (diff < 12 * HOUR || days === 0) return Math.floor(diff / HOUR) + " h ago";
    if (days === 1) return "Yesterday";
    if (days < 7) return days + " days ago";
    if (days < 14) return "Last week";
    if (days < 35) return Math.floor(days / 7) + " weeks ago";
    var d = new Date(ts), n = new Date(now);
    return d.getDate() + " " + MONTHS[d.getMonth()] + (d.getFullYear() === n.getFullYear() ? "" : " " + d.getFullYear());
  }

  function lastOpened(server, now) { return relativeTime(server.lastUsedAt, now) || "Never opened"; }

  // Lower-case form for use inside a sentence: "checked 5 min ago", "checked yesterday".
  function checkedText(lastCheck, now) {
    if (!lastCheck) return "Not checked yet";
    var r = relativeTime(lastCheck.at, now) || "Just now";
    if (r === "Just now" || r === "Yesterday" || r === "Last week") r = r.toLowerCase();
    return "Checked " + r;
  }

  // "ok" Reachable, "bad" Not reachable, "chk" Checking, "unk" Not checked.
  function statusOf(server, checking) {
    if (checking) return "chk";
    if (!server.lastCheck) return "unk";
    return server.lastCheck.ok ? "ok" : "bad";
  }
  var STATUS_WORDS = { ok: "Reachable", bad: "Not reachable", chk: "Checking", unk: "Not checked" };

  // Stable hue 0..5 from the origin (FNV-1a), so a host keeps its colour.
  function hueFor(origin) {
    var h = 0x811c9dc5, s = String(origin);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h % 6;
  }

  function initialFor(label) {
    var m = /[A-Za-z0-9]/.exec(String(label || ""));
    return m ? m[0].toUpperCase() : "?";
  }

  function cleanLabel(text) {
    var v = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
    return v ? v.slice(0, LABEL_MAX) : null;
  }

  // One-click fix for an input the parser rejects: http:// on a non-loopback host becomes https://.
  // Returns the corrected text, or null when there is no safe fix.
  function suggestFix(text) {
    var raw = String(text == null ? "" : text).trim();
    if (!/^http:\/\//i.test(raw)) return null;
    if (P.parseInput(raw).ok) return null;
    var fixed = "https://" + raw.slice(7);
    return P.parseInput(fixed).ok ? fixed : null;
  }

  // Runs async jobs with at most `limit` in flight. jobs: array of () => Promise. Resolves when all settle.
  function runLimited(jobs, limit) {
    var next = 0, active = 0, done = 0;
    return new Promise(function (resolve) {
      if (!jobs.length) { resolve(); return; }
      function pump() {
        while (active < limit && next < jobs.length) {
          var job = jobs[next++];
          active++;
          Promise.resolve().then(job).catch(function () {}).then(function () {
            active--; done++;
            if (done === jobs.length) resolve(); else pump();
          });
        }
      }
      pump();
    });
  }

  return {
    KEY: KEY,
    MAX_SERVERS: MAX_SERVERS,
    SEARCH_THRESHOLD: SEARCH_THRESHOLD,
    LABEL_MAX: LABEL_MAX,
    STATUS_WORDS: STATUS_WORDS,
    emptyState: emptyState,
    validServer: validServer,
    normalizeState: normalizeState,
    parseStored: parseStored,
    sortServers: sortServers,
    groupServers: groupServers,
    filterServers: filterServers,
    relativeTime: relativeTime,
    lastOpened: lastOpened,
    checkedText: checkedText,
    statusOf: statusOf,
    hueFor: hueFor,
    initialFor: initialFor,
    cleanLabel: cleanLabel,
    suggestFix: suggestFix,
    runLimited: runLimited,
  };
});
