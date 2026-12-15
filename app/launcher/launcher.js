/* Orca Web Client launcher: server list, last-used auto-open, add/rename/remove.
 * Storage: localStorage key "orca.webclient.launcher.v1" in the launcher's own origin.
 * It never stores a pairing code: a code in the input is used for one navigation only.
 */
(function () {
  "use strict";
  if (window.top !== window) { document.documentElement.textContent = ''; return; } // never run framed
  var P = window.OrcaLauncherParse;
  var KEY = "orca.webclient.launcher.v1";
  var AUTO_OPEN_DELAY_MS = 1200;
  var PREFLIGHT_TIMEOUT_MS = 6000;
  var MAX_SERVERS = 50;

  var state = load();
  var autoTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  var input = $("input"), msg = $("msg"), list = $("list"), empty = $("empty");

  // ---- storage ---------------------------------------------------------
  function emptyState() { return { v: 1, servers: [], lastId: null, autoOpen: true }; }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return emptyState();
      var s = JSON.parse(raw);
      if (!s || s.v !== 1 || !Array.isArray(s.servers)) return emptyState();
      s.servers = s.servers.filter(valid).slice(0, MAX_SERVERS);
      if (typeof s.autoOpen !== "boolean") s.autoOpen = true;
      if (!s.servers.some(function (x) { return x.id === s.lastId; })) s.lastId = null;
      return s;
    } catch (e) {
      return emptyState();
    }
  }

  function valid(x) {
    if (!x || typeof x.id !== "string" || typeof x.origin !== "string") return false;
    try {
      var u = new URL(x.origin);
      return (u.protocol === "https:" || (u.protocol === "http:" && P.isLocalHost(u.hostname))) && u.origin === x.origin;
    } catch (e) { return false; }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { setMsg("Could not save the server list: " + e.message, true); }
  }

  // ---- helpers ---------------------------------------------------------
  function setMsg(text, isError) {
    msg.textContent = text || "";
    msg.className = "msg" + (isError ? " error" : "");
  }

  function newId() {
    var a = new Uint8Array(8);
    crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }

  function findByOrigin(origin) {
    for (var i = 0; i < state.servers.length; i++) if (state.servers[i].origin === origin) return state.servers[i];
    return null;
  }

  // ---- add -------------------------------------------------------------
  // Returns { server, oneShot } or null (message already shown).
  function addFromInput() {
    var parsed = P.parseInput(input.value);
    if (!parsed.ok) { setMsg(parsed.error, true); return null; }
    var mismatch = P.pairingHostMismatch(parsed);
    if (mismatch) { setMsg(mismatch, true); return null; }
    var server = findByOrigin(parsed.origin);
    var note;
    if (server) {
      note = "Already in the list as " + server.label + ".";
    } else {
      if (state.servers.length >= MAX_SERVERS) { setMsg("The list is full (" + MAX_SERVERS + " servers). Remove one first.", true); return null; }
      server = { id: newId(), label: parsed.label, origin: parsed.origin, path: parsed.path, addedAt: Date.now(), lastUsedAt: null };
      state.servers.push(server);
      note = "Added " + server.label + ".";
    }
    if (parsed.path !== "/" && server.path !== parsed.path) server.path = parsed.path;
    save();
    input.value = ""; // the pairing code is not kept anywhere in the launcher
    render();
    setMsg(note, false);
    return { server: server, oneShot: parsed.oneShotHash || "" };
  }

  // ---- connect ---------------------------------------------------------
  function entryUrl(server, oneShot) {
    var path = server.path && server.path !== "/" ? server.path : "/";
    return server.origin + path + (oneShot || "");
  }

  function connect(server, oneShot) {
    cancelAuto();
    setMsg("Connecting to " + server.label + "...", false);
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, PREFLIGHT_TIMEOUT_MS);
    fetch(server.origin + "/", { mode: "no-cors", cache: "no-store", signal: ctrl.signal })
      .then(function () { go(); }, function () {
        clearTimeout(timer);
        setMsg("Could not reach " + server.origin + ". Check the address and your network, then try again.", true);
        showRetry(server, oneShot);
      })
      .then(function () { clearTimeout(timer); });

    function go() {
      clearTimeout(timer);
      server.lastUsedAt = Date.now();
      state.lastId = server.id;
      save();
      // window.name survives cross-origin navigation in the same tab; the inject script reads it.
      window.name = "orca-web-client:" + server.origin;
      window.location.replace(entryUrl(server, oneShot)); // replace: the launcher stays out of the history, so Alt+Left never lands on it
    }
  }

  function showRetry(server, oneShot) {
    var p = msg;
    var b = document.createElement("button");
    b.type = "button"; b.textContent = "Open anyway";
    b.style.marginLeft = "8px";
    b.addEventListener("click", function () {
      server.lastUsedAt = Date.now(); state.lastId = server.id; save();
      window.name = "orca-web-client:" + server.origin;
      window.location.replace(entryUrl(server, oneShot)); // replace: the launcher stays out of the history, so Alt+Left never lands on it
    });
    p.appendChild(b);
  }

  // ---- auto open -------------------------------------------------------
  function cancelAuto() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    $("opening").hidden = true;
  }

  function maybeAutoOpen() {
    var h = location.hash || "";
    if (/^#switch/.test(h)) return;                 // "Switch server" asks for the list
    if (!state.autoOpen || !state.lastId) return;
    var s = state.servers.filter(function (x) { return x.id === state.lastId; })[0];
    if (!s) return;
    $("opening").hidden = false;
    $("opening-text").textContent = "Opening " + s.label + " (" + s.origin + ")...";
    autoTimer = setTimeout(function () { autoTimer = null; $("opening").hidden = true; connect(s, ""); }, AUTO_OPEN_DELAY_MS);
  }

  document.addEventListener("keydown", function (e) {
    if (autoTimer && (e.key === "Escape" || e.key === "Shift" || e.key === "Control" || e.key === "Alt")) cancelAuto();
  });
  $("opening-cancel").addEventListener("click", cancelAuto);

  // ---- render ----------------------------------------------------------
  function render() {
    list.textContent = "";
    empty.hidden = state.servers.length > 0;
    var sorted = state.servers.slice().sort(function (a, b) { return (b.lastUsedAt || 0) - (a.lastUsedAt || 0); });
    sorted.forEach(function (s) {
      var li = document.createElement("li");
      var info = document.createElement("div"); info.className = "info";
      var name = document.createElement("div"); name.className = "name"; name.textContent = s.label;
      var url = document.createElement("div"); url.className = "url"; url.textContent = s.origin;
      info.appendChild(name); info.appendChild(url);
      li.appendChild(info);
      if (s.id === state.lastId) { var bd = document.createElement("span"); bd.className = "badge"; bd.textContent = "last used"; li.appendChild(bd); }
      li.appendChild(button("Open", function () { connect(s, ""); }, "primary"));
      li.appendChild(button("Rename", function () {
        var v = window.prompt("Name for this server", s.label);
        if (v && v.trim()) { s.label = v.trim().slice(0, 60); save(); render(); }
      }));
      li.appendChild(button("Remove", function () {
        if (!window.confirm("Remove " + s.label + " from the list? Its pairing stays in the app profile.")) return;
        state.servers = state.servers.filter(function (x) { return x.id !== s.id; });
        if (state.lastId === s.id) state.lastId = null;
        save(); render();
      }));
      list.appendChild(li);
    });
    $("auto-open").checked = !!state.autoOpen;
  }

  function button(text, fn, cls) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = text; if (cls) b.className = cls;
    b.addEventListener("click", fn);
    return b;
  }

  // ---- events ----------------------------------------------------------
  $("add-connect").addEventListener("click", function () {
    var r = addFromInput();
    if (r) connect(r.server, r.oneShot);
  });
  $("add-only").addEventListener("click", function () { addFromInput(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); $("add-connect").click(); }
  });
  input.addEventListener("input", function () { cancelAuto(); });
  $("auto-open").addEventListener("change", function (e) { state.autoOpen = e.target.checked; save(); });

  // Zoom is a native window setting kept across pages; the launcher always shows at 100 %.
  try { window.__TAURI_INTERNALS__.invoke('set_zoom', { percent: 100 }).catch(function () {}); } catch (e) { /* no IPC */ }
  render();
  maybeAutoOpen();
  if (!autoTimer) input.focus();
})();


