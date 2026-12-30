/* Orca Web Client launcher: saved servers, auto-open of the last used one, add, rename, pin, edit, remove with undo.
 * Storage: localStorage key "orca.webclient.launcher.v1" in the launcher's own origin (schema in model.js).
 * It never stores a pairing code: a code in the field is used for one navigation only and the field is cleared.
 * Every node that shows a server name, address or pasted text is built with textContent.
 */
(function () {
  "use strict";
  if (window.top !== window) { document.documentElement.textContent = ""; return; } // never run framed
  var P = window.OrcaLauncherParse, M = window.OrcaLauncherModel;
  var AUTO_OPEN_DELAY_MS = 2000;
  var PREFLIGHT_TIMEOUT_MS = 6000;
  var CHECK_CONCURRENCY = 4;
  var UNDO_MS = 6000;
  var NAME_PREFIX = "orca-web-client:";

  var $ = function (id) { return document.getElementById(id); };
  var input = $("input"), list = $("list");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = load();
  var ui = {
    view: "list",          // "list" or "settings" (first run is the list view with no servers)
    addOpen: false,
    hero: "idle",          // idle, countdown, connecting, error
    switchFrom: null,      // server the window came back from (#switch)
    query: "",
    focusId: null,         // roving tabindex in the list
    renaming: null,        // server id
    checking: {},          // id -> true while a reachability check runs
    menuFor: null,         // server id of the open menu
  };
  var pending = null;      // { server, index, wasLast, timer } while the undo toast shows
  var conn = null;         // { server, oneShot, ctrl, timer, tick, trigger } while connecting
  var failed = null;       // { server, oneShot } after an unreachable answer
  var auto = null;         // { timer, tick, server, end } during the countdown
  var live = { seq: 0, ctrl: null, timer: null, probeTimer: null, parsed: null };
  var toastTimer = null, menuTrigger = null;

  // ---- storage ---------------------------------------------------------
  function load() {
    try { return M.parseStored(localStorage.getItem(M.KEY)); } catch (e) { return M.emptyState(); }
  }

  // Writes the list; a server waiting in the undo toast is still written, so closing the app keeps it.
  function save() {
    var copy = { v: 1, servers: state.servers.slice(), lastId: state.lastId, autoOpen: state.autoOpen };
    if (pending) {
      copy.servers.splice(Math.min(pending.index, copy.servers.length), 0, pending.server);
      if (pending.wasLast) copy.lastId = pending.server.id;
    }
    for (var k in state) if (!(k in copy)) copy[k] = state[k];
    try {
      localStorage.setItem(M.KEY, JSON.stringify(copy));
      $("save-err").hidden = true;
      return true;
    } catch (e) {
      $("save-err-text").textContent = "Could not save the server list: " + e.message;
      $("save-err").hidden = false;
      return false;
    }
  }

  // ---- small helpers ---------------------------------------------------
  function newId() {
    var a = new Uint8Array(8);
    crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function byId(id) { for (var i = 0; i < state.servers.length; i++) if (state.servers[i].id === id) return state.servers[i]; return null; }
  function byOrigin(origin) { for (var i = 0; i < state.servers.length; i++) if (state.servers[i].origin === origin) return state.servers[i]; return null; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var SVGNS = "http://www.w3.org/2000/svg";
  function icon(name, cls) {
    var s = document.createElementNS(SVGNS, "svg");
    s.setAttribute("class", "ic " + (cls || ""));
    s.setAttribute("aria-hidden", "true");
    var u = document.createElementNS(SVGNS, "use");
    u.setAttribute("href", "#i-" + name);
    s.appendChild(u);
    return s;
  }
  function setMono(node, server) {
    node.textContent = M.initialFor(server.label);
    node.className = "mono h" + M.hueFor(server.origin);
  }
  function addressText(server) { return server.origin + (server.path && server.path !== "/" ? server.path : ""); }
  function statusKey(server) { return M.statusOf(server, !!ui.checking[server.id]); }
  function setStatus(node, key, title) {
    node.className = "st st-" + key;
    node.title = title || M.STATUS_WORDS[key];
    node.lastChild.textContent = M.STATUS_WORDS[key];
  }
  function statusTitle(server) {
    var k = statusKey(server);
    if (k === "chk") return "Checking";
    return M.STATUS_WORDS[k] + (server.lastCheck ? ". " + M.checkedText(server.lastCheck, Date.now()) + "." : "");
  }
  function heroServer() {
    if (ui.switchFrom && byId(ui.switchFrom.id)) return ui.switchFrom;
    return state.lastId ? byId(state.lastId) : null;
  }
  function busy() { return !!conn; }
  // "Yesterday" -> "yesterday" inside a sentence; "2 h ago" and "12 March" stay as they are.
  function inSentence(rel) { return /^(Just now|Yesterday|Last week)$/.test(rel) ? rel.toLowerCase() : rel; }

  // ---- reachability ----------------------------------------------------
  // Resolves true when something answered at the origin, false on error or timeout,
  // and rejects with "cancel" when the caller aborts. A no-cors answer proves only that something answered.
  function probe(origin, outer) {
    var ctrl = new AbortController(), timedOut = false;
    var timer = setTimeout(function () { timedOut = true; ctrl.abort(); }, PREFLIGHT_TIMEOUT_MS);
    var onOuter = function () { ctrl.abort(); };
    if (outer) outer.addEventListener("abort", onOuter);
    return fetch(origin + "/", { mode: "no-cors", cache: "no-store", credentials: "omit", signal: ctrl.signal })
      .then(function () { return true; }, function () {
        if (outer && outer.aborted && !timedOut) throw "cancel";
        return false;
      })
      .finally(function () { clearTimeout(timer); if (outer) outer.removeEventListener("abort", onOuter); });
  }

  function checkServers(servers) {
    var jobs = servers.filter(function (s) { return !ui.checking[s.id]; }).map(function (s) {
      ui.checking[s.id] = true;
      return function () {
        return probe(s.origin).then(function (ok) {
          s.lastCheck = { at: Date.now(), ok: ok };
        }).finally(function () {
          delete ui.checking[s.id];
          if (byId(s.id) || (pending && pending.server === s)) save();
          updateStatus(s);
        });
      };
    });
    servers.forEach(updateStatus);
    return M.runLimited(jobs, CHECK_CONCURRENCY);
  }

  function updateStatus(server) {
    var row = list.querySelector('li[data-id="' + server.id + '"]');
    if (row) {
      var st = row.querySelector(".st");
      if (st) setStatus(st, statusKey(server), statusTitle(server));
      var main = row.querySelector(".main");
      if (main) main.setAttribute("aria-label", rowName(server));
    }
    var h = heroServer();
    if (h && h.id === server.id) renderHero();
  }

  // ---- add form --------------------------------------------------------
  function placeAdd() {
    var add = $("add"), first = state.servers.length === 0;
    add.classList.toggle("first", first);
    var slot = first ? $("slot-first") : $("slot-list");
    if (add.parentNode !== slot) slot.appendChild(add);
    add.hidden = !first && !ui.addOpen;
    $("add-only").classList.toggle("btn-lg", first);
    updateAddLabels();
  }

  function updateAddLabels() {
    var first = state.servers.length === 0;
    var p = live.parsed;
    var pairing = p && p.ok && !!p.oneShotHash;
    $("add-connect-text").textContent = pairing ? "Pair and open" : first ? "Connect" : "Add and open";
    $("add-only").textContent = first ? "Save without opening" : "Save only";
    $("add-connect").classList.toggle("btn-lg", first);
  }

  function openAdd() {
    if (busy()) return;
    commitRemoval();
    ui.addOpen = true;
    if (ui.hero === "error") { ui.hero = "idle"; failed = null; }
    placeAdd(); renderHero();
    input.focus();
    validateLive();
  }

  function closeAdd(focusBack) {
    if (state.servers.length === 0) return;
    ui.addOpen = false;
    input.value = "";
    resetLive();
    placeAdd(); renderHero();
    if (focusBack) $("add-open").focus();
  }

  function resetLive() {
    live.seq++;
    if (live.ctrl) live.ctrl.abort();
    clearTimeout(live.timer); clearTimeout(live.probeTimer);
    live.parsed = null;
    $("detect").hidden = true; $("preview").hidden = true;
    showFieldError(null); $("fix").hidden = true;
    setMsg("", null);
    setAddDisabled(false);
    $("field-icon").setAttribute("href", "#i-link");
    updateAddLabels();
  }

  function setAddDisabled(v) {
    ["add-connect", "add-only"].forEach(function (id) {
      if (v) $(id).setAttribute("aria-disabled", "true"); else $(id).removeAttribute("aria-disabled");
    });
  }

  function showFieldError(text) {
    $("input-err").hidden = !text;
    $("input-err-text").textContent = text || "";
    $("field").classList.toggle("invalid", !!text);
    if (text) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
  }

  // kind: null (hidden), "info", "ok", "error"
  function setMsg(text, kind, dupServer) {
    $("msg").textContent = text || "";
    $("msg-row").hidden = !text;
    $("msg-icon").setAttribute("href", kind === "error" ? "#i-alert" : kind === "ok" ? "#i-check-circle" : "#i-info");
    $("msg-row").classList.toggle("ferr", kind === "error");
    $("dup-open").hidden = !dupServer;
    if (dupServer) { $("dup-open-text").textContent = "Open " + dupServer.label; $("dup-open").dataset.id = dupServer.id; }
  }

  function kindInfo(p) {
    if (p.kind === "orca-link") return { icon: "pair", tag: "orca:// link · used once, not saved", pairing: true };
    if (p.oneShotHash) return { icon: "pair", tag: "Pairing link · used once, not saved", pairing: true };
    return { icon: "server", tag: "Server address", pairing: false };
  }

  // Runs on every input change: shows the detected kind, the origin that will be saved, the preview row,
  // a reachability check, or the parser error with a one-click fix. Nothing here is stored.
  function validateLive(immediate) {
    clearTimeout(live.timer);
    var run = function () { liveNow(); };
    if (immediate) run(); else live.timer = setTimeout(run, 150);
  }

  function liveNow() {
    var seq = ++live.seq;
    if (live.ctrl) { live.ctrl.abort(); live.ctrl = null; }
    clearTimeout(live.probeTimer);
    var text = input.value;
    $("detect").hidden = true; $("preview").hidden = true; $("fix").hidden = true;
    setMsg("", null); showFieldError(null);
    live.parsed = null;
    if (state.servers.length >= M.MAX_SERVERS) {
      setMsg("The list is full (" + M.MAX_SERVERS + " servers). Remove one first.", "error");
      setAddDisabled(true); updateAddLabels();
      return;
    }
    if (!text.trim()) { setAddDisabled(false); $("field-icon").setAttribute("href", "#i-link"); updateAddLabels(); return; }
    var p = P.parseInput(text);
    var err = p.ok ? P.pairingHostMismatch(p) : p.error;
    if (err) {
      showFieldError(err);
      $("field-icon").setAttribute("href", "#i-alert");
      var fix = M.suggestFix(text);
      if (fix) { $("fix").hidden = false; $("fix-text").textContent = fix; $("fix-btn").dataset.value = fix; }
      setAddDisabled(true); updateAddLabels();
      return;
    }
    live.parsed = p;
    var info = kindInfo(p);
    $("field-icon").setAttribute("href", "#i-" + info.icon);
    updateAddLabels();
    var dup = byOrigin(p.origin);
    if (dup) {
      setMsg("Already saved as " + dup.label + ".", "info", dup);
      setAddDisabled(true);
      return;
    }
    setAddDisabled(false);
    $("detect").hidden = false;
    $("detect-tag").className = "tag" + (info.pairing ? "" : " neutral");
    $("detect-icon").setAttribute("href", "#i-" + info.icon);
    $("detect-kind").textContent = info.tag;
    var t = $("detect-text"); t.textContent = "";
    var host = new URL(p.origin).host;
    if (info.pairing) { t.append("Pairs with ", el("b", "", host), ", then saves ", el("span", "code", p.origin)); }
    else { t.append("Saves ", el("span", "code", p.origin + (p.path !== "/" ? p.path : "")), " as ", el("b", "", p.label)); }
    $("preview").hidden = false;
    var fake = { label: p.label, origin: p.origin };
    setMono($("pv-mono"), fake); $("pv-mono").style.setProperty("--s", "32px");
    $("pv-name").textContent = p.label;
    $("pv-url").textContent = p.origin + (p.path !== "/" && !info.pairing ? p.path : "");
    setStatus($("pv-st"), "unk", "Not checked");
    live.probeTimer = setTimeout(function () {
      if (seq !== live.seq) return;
      setStatus($("pv-st"), "chk");
      live.ctrl = new AbortController();
      probe(p.origin, live.ctrl.signal).then(function (ok) {
        if (seq !== live.seq) return;
        setStatus($("pv-st"), ok ? "ok" : "bad");
      }, function () { /* cancelled */ });
    }, 600);
  }

  // Returns { server, oneShot } or null (the reason is already shown).
  function addFromInput() {
    var parsed = P.parseInput(input.value);
    if (!parsed.ok) { showFieldError(parsed.error); return null; }
    var mismatch = P.pairingHostMismatch(parsed);
    if (mismatch) { showFieldError(mismatch); return null; }
    var server = byOrigin(parsed.origin), note;
    if (server) {
      note = "Already saved as " + server.label + ".";
    } else {
      if (state.servers.length >= M.MAX_SERVERS) { setMsg("The list is full (" + M.MAX_SERVERS + " servers). Remove one first.", "error"); return null; }
      server = { id: newId(), label: parsed.label, origin: parsed.origin, path: parsed.path, addedAt: Date.now(), lastUsedAt: null };
      state.servers.push(server);
      note = "Added " + server.label + ".";
    }
    if (parsed.path !== "/" && server.path !== parsed.path) server.path = parsed.path;
    save();
    input.value = ""; // the pairing code is not kept anywhere in the launcher
    return { server: server, oneShot: parsed.oneShotHash || "", note: note, isNew: note.indexOf("Added") === 0 };
  }

  function submitAdd(andOpen) {
    if (busy()) return;
    commitRemoval();
    clearTimeout(live.timer);
    var r = addFromInput();
    if (!r) return;
    resetLive();
    setMsg(r.note, r.isNew ? "ok" : "info");
    ui.focusId = r.server.id;
    if (andOpen) {
      ui.addOpen = false;
      render();
      $("msg").textContent = r.note;
      connect(r.server, r.oneShot, $("add-open"));
      return;
    }
    ui.addOpen = false;
    render();
    $("msg").textContent = r.note;
    focusRow(r.server.id);
    showToast(r.note, false);
    if (r.isNew) checkServers([r.server]);
  }

  // ---- connect ---------------------------------------------------------
  function entryUrl(server, oneShot) {
    var path = server.path && server.path !== "/" ? server.path : "/";
    return server.origin + path + (oneShot || "");
  }

  function go(server, oneShot) {
    commitRemoval();
    server.lastUsedAt = Date.now();
    state.lastId = server.id;
    save();
    // window.name survives cross-origin navigation in the same tab; the inject script reads it.
    window.name = NAME_PREFIX + server.origin;
    window.location.replace(entryUrl(server, oneShot)); // replace: the launcher stays out of the history, so Alt+Left never lands on it
  }

  function connect(server, oneShot, trigger) {
    if (conn) return; // no double start
    commitRemoval();
    cancelAuto(false);
    closeMenu(false);
    if (ui.renaming) finishRename(false);
    failed = null;
    ui.addOpen = false;
    var ctrl = new AbortController();
    conn = { server: server, oneShot: oneShot || "", ctrl: ctrl, start: Date.now(), trigger: trigger || document.activeElement };
    ui.hero = "connecting";
    placeAdd(); renderHero(); setBusy(true);
    $("cn-cancel").focus();
    conn.tick = setInterval(renderConnecting, 250);
    probe(server.origin, ctrl.signal).then(function (ok) {
      if (!conn || conn.ctrl !== ctrl) return;
      server.lastCheck = { at: Date.now(), ok: ok };
      if (ok) {
        $("cn-wait").className = "stp done";
        $("cn-wait").replaceChildren(icon("check-circle"), " Answered");
        $("cn-open").className = "stp now";
        $("cn-open").replaceChildren(el("i", "spin"), " Opening");
        clearInterval(conn.tick);
        go(server, conn.oneShot);
        return;
      }
      var c = conn; endConnect();
      failed = { server: server, oneShot: c.oneShot };
      ui.hero = "error";
      save(); render();
      $("er-retry").focus();
    }, function () { /* cancelled; endConnect already ran */ });
  }

  function endConnect() {
    if (!conn) return;
    clearInterval(conn.tick);
    conn = null;
    setBusy(false);
  }

  function cancelConnect() {
    if (!conn) return;
    var c = conn;
    c.ctrl.abort();
    endConnect();
    ui.hero = "idle";
    render();
    var t = c.trigger;
    if (t && t.isConnected && !t.closest("[hidden]") && typeof t.focus === "function") t.focus();
    else if (!focusRow(c.server.id)) focusDefault();
  }

  function setBusy(v) {
    document.body.classList.toggle("busy", v);
    ["head", "banner", "save-err", "servers", "foot", "slot-list"].forEach(function (id) {
      var n = $(id); if (!n) return;
      if (v) n.setAttribute("inert", ""); else n.removeAttribute("inert");
    });
    var add = $("add"); if (v) add.setAttribute("inert", ""); else add.removeAttribute("inert");
  }

  function renderConnecting() {
    if (!conn) return;
    var s = Math.floor((Date.now() - conn.start) / 1000);
    $("cn-wait-text").textContent = "Waiting for an answer" + (s >= 1 ? " · " + s + " s" : "");
  }

  // ---- auto open -------------------------------------------------------
  function cancelAuto(moveFocus) {
    if (!auto) return;
    clearTimeout(auto.timer); clearInterval(auto.tick);
    auto = null;
    $("opening").hidden = true;
    ui.hero = "idle";
    renderHero();
    if (moveFocus) focusFirstRow();
  }

  function maybeAutoOpen() {
    if (ui.switchFrom) return;                      // "Switch server" asks for the list
    if (!state.autoOpen || !state.lastId) return;
    var s = byId(state.lastId);
    if (!s) return;
    auto = { server: s, end: Date.now() + AUTO_OPEN_DELAY_MS };
    ui.hero = "countdown";
    renderHero();
    var bar = $("cd-bar");
    bar.style.setProperty("--cd", AUTO_OPEN_DELAY_MS + "ms");
    bar.classList.remove("run"); void bar.offsetWidth; bar.classList.add("run");
    $("opening-cancel").focus();
    var tick = function () {
      if (!auto) return;
      var left = Math.max(0, auto.end - Date.now()) / 1000;
      $("opening-text").textContent = (reduceMotion ? "Opening " + s.label + " in " : "Opening in ") + left.toFixed(1) + " s";
    };
    tick();
    auto.tick = setInterval(tick, 100);
    auto.timer = setTimeout(function () {
      clearInterval(auto.tick); auto = null;
      $("opening").hidden = true;
      connect(s, "", $("hero-open"));
    }, AUTO_OPEN_DELAY_MS);
  }

  // ---- hero block ------------------------------------------------------
  function renderHero() {
    var first = state.servers.length === 0;
    var h = heroServer();
    var mode = ui.hero;
    $("hero").hidden = !(mode === "idle" && h && !ui.addOpen && !first);
    $("opening").hidden = mode !== "countdown";
    $("connecting").hidden = mode !== "connecting";
    $("unreachable").hidden = mode !== "error";
    if (mode === "countdown" && auto) {
      setMono($("cd-mono"), auto.server); $("cd-name").textContent = auto.server.label; $("cd-url").textContent = addressText(auto.server);
    }
    if (mode === "connecting" && conn) {
      var c = conn.server;
      setMono($("cn-mono"), c); $("cn-name").textContent = c.label; $("cn-url").textContent = addressText(c);
      $("cn-wait").className = "stp now";
      $("cn-wait").replaceChildren(el("i", "spin"), " ", el("span", "", "Waiting for an answer"));
      $("cn-wait").lastChild.id = "cn-wait-text";
      $("cn-open").className = "stp";
      var num = el("i", "num", "3");
      $("cn-open").replaceChildren(num, " Open");
    }
    if (mode === "error" && failed) {
      var f = failed.server;
      setMono($("er-mono"), f); $("er-title").textContent = f.label + " did not answer";
      $("er-url").textContent = addressText(f); $("er-origin").textContent = f.origin;
    }
    if (h) {
      setMono($("hero-mono"), h);
      var sw = ui.switchFrom && ui.switchFrom.id === h.id;
      $("hero-cap").textContent = sw ? "You came from" : "Last used";
      $("hero").setAttribute("aria-label", sw ? "You came from" : "Last used");
      $("hero-name").textContent = h.label;
      $("hero-url").textContent = addressText(h);
      setStatus($("hero-st"), statusKey(h), statusTitle(h));
      $("hero-time").textContent = h.lastUsedAt ? "Opened " + inSentence(M.lastOpened(h, Date.now())) : "Never opened";
      $("hero-open-text").textContent = sw ? "Back to " + h.label : "Open";
      $("hero-open-ic").firstChild.setAttribute("href", sw ? "#i-undo" : "#i-open");
      $("hero-open-kbd").hidden = sw;
    }
  }

  // ---- list ------------------------------------------------------------
  function rowName(s) {
    var k = statusKey(s);
    return s.label + ", " + addressText(s) + ", " + M.STATUS_WORDS[k].toLowerCase() + ", " +
      (s.lastUsedAt ? "last opened " + inSentence(M.lastOpened(s, Date.now())) : "never opened") + (s.pinned ? ", pinned" : "");
  }

  function buildRow(s) {
    var now = Date.now();
    var li = el("li", "a-row");
    li.dataset.id = s.id;
    if (ui.renaming === s.id) return buildRenameRow(li, s);
    var main = el("button", "main primary");
    main.type = "button";
    main.setAttribute("aria-label", rowName(s));
    main.tabIndex = -1;
    var mono = el("span"); setMono(mono, s); mono.setAttribute("aria-hidden", "true");
    var txt = el("span", "txt");
    var name = el("span", "name");
    name.append(el("span", "trunc", s.label));
    if (s.pinned) { var pm = icon("pin-fill", "pinmark"); pm.setAttribute("aria-hidden", "true"); name.append(pm); }
    var addr = el("span", "addr");
    var url = el("span", "url", s.origin); url.title = addressText(s);
    addr.append(url);
    if (s.path && s.path !== "/") { var up = el("span", "url url-path", s.path); up.title = addressText(s); addr.append(up); }
    txt.append(name, addr);
    var meta = el("span", "meta");
    var st = el("span", "st"); st.append(el("i", "dot"), el("span"));
    setStatus(st, statusKey(s), statusTitle(s));
    var time = el("span", "time", M.lastOpened(s, now));
    if (s.lastUsedAt) time.title = new Date(s.lastUsedAt).toLocaleString();
    var goEl = el("span", "go"); goEl.append("Open ", icon("arrow-right", "ic-14"));
    meta.append(st, time, goEl);
    main.append(mono, txt, meta);
    if (s.id === state.lastId) main.append(el("span", "badge sr", "last used"));
    var more = el("button", "btn-icon more");
    more.type = "button"; more.tabIndex = -1;
    more.setAttribute("aria-label", "More actions for " + s.label);
    more.setAttribute("aria-haspopup", "menu");
    more.setAttribute("aria-expanded", ui.menuFor === s.id ? "true" : "false");
    more.title = "More actions";
    more.append(icon("more"));
    li.append(main, more);
    if (ui.menuFor === s.id) li.classList.add("menu-open");
    return li;
  }

  function buildRenameRow(li, s) {
    li.className = "a-row rename-row";
    var line = el("div", "rn-line");
    var mono = el("span"); setMono(mono, s); mono.setAttribute("aria-hidden", "true");
    var field = el("div", "field");
    var inp = el("input"); inp.type = "text"; inp.id = "rename-input"; inp.value = s.label; inp.maxLength = M.LABEL_MAX;
    inp.setAttribute("aria-label", "Name for " + s.origin);
    inp.setAttribute("aria-describedby", "rename-hint");
    inp.autocomplete = "off"; inp.spellcheck = false;
    field.append(inp);
    line.append(mono, field);
    var hint = el("p", "hint rn-hint", "Enter saves, Esc cancels. Changes the name on this device only.");
    hint.id = "rename-hint";
    li.append(line, hint);
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); finishRename(true); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finishRename(false); }
    });
    inp.addEventListener("blur", function () { if (ui.renaming === s.id) finishRename(true, true); });
    return li;
  }

  function startRename(s) {
    if (busy()) return;
    commitRemoval();
    closeMenu(false);
    ui.renaming = s.id;
    renderList();
    var inp = $("rename-input");
    if (inp) { inp.focus(); inp.select(); }
  }

  function finishRename(keep, fromBlur) {
    var s = byId(ui.renaming);
    ui.renaming = null;
    if (s && keep) {
      var v = M.cleanLabel($("rename-input") ? $("rename-input").value : "");
      if (v && v !== s.label) { s.label = v; save(); }
    }
    render();
    if (s && !fromBlur) focusRow(s.id);
  }

  function renderList() {
    var all = state.servers;
    var showSearch = all.length > M.SEARCH_THRESHOLD;
    $("search-wrap").hidden = !showSearch;
    if (!showSearch && ui.query) { ui.query = ""; $("search").value = ""; }
    $("search").placeholder = "Search " + all.length + " servers";
    $("count").textContent = String(all.length);
    $("count").setAttribute("aria-label", all.length + (all.length === 1 ? " server" : " servers"));
    var shown = M.filterServers(all, ui.query);
    var g = M.groupServers(shown);
    list.textContent = "";
    var addGroup = function (title, ico, servers, id) {
      if (!servers.length) return;
      var h = el("h3", "grp"); h.id = id; h.append(icon(ico), title);
      var ul = el("ul"); ul.setAttribute("aria-labelledby", id);
      servers.forEach(function (s) { ul.append(buildRow(s)); });
      list.append(h, ul);
    };
    addGroup("Pinned", "pin", g.pinned, "grp-pinned");
    addGroup("Recent", "clock", g.recent, "grp-recent");
    var none = ui.query && !shown.length;
    $("no-match").hidden = !none;
    if (none) $("no-match").textContent = "No server matches \u201c" + ui.query.trim() + "\u201d.";
    $("check-again").hidden = all.length === 0;
    applyRoving();
    requestAnimationFrame(updateFade);
  }

  // A soft fade at the bottom of the list while more rows sit below the fold.
  function updateFade() {
    var sc = $("scroll");
    sc.classList.toggle("has-more", sc.scrollHeight - sc.scrollTop - sc.clientHeight > 4);
  }

  function rowMains() { return Array.prototype.slice.call(list.querySelectorAll("li .main")); }
  function applyRoving() {
    var mains = rowMains();
    if (!mains.length) return;
    var cur = mains.filter(function (m) { return m.parentNode.dataset.id === ui.focusId; })[0] || mains[0];
    mains.forEach(function (m) { m.tabIndex = m === cur ? 0 : -1; });
  }
  function focusRow(id) {
    var li = id && list.querySelector('li[data-id="' + id + '"] .main');
    if (!li) return false;
    ui.focusId = id; applyRoving(); li.focus();
    return true;
  }
  function focusFirstRow() {
    var m = rowMains()[0];
    if (m) focusRow(m.parentNode.dataset.id); else focusDefault();
  }
  function focusDefault() {
    if (state.servers.length === 0) { input.focus(); return; }
    if (!$("hero").hidden) { $("hero-open").focus(); return; }
    focusFirstRow();
  }

  // ---- menu ------------------------------------------------------------
  function openMenu(s, trigger) {
    if (busy()) return;
    commitRemoval();
    closeMenu(false);
    ui.menuFor = s.id;
    menuTrigger = trigger;
    var menu = $("menu");
    menu.setAttribute("aria-label", "Actions for " + s.label);
    menu.querySelector("[data-pin-text]").textContent = s.pinned ? "Unpin" : "Pin to top";
    menu.querySelector('[data-act="pin"] use').setAttribute("href", s.pinned ? "#i-pin-fill" : "#i-pin");
    var narrow = document.body.clientWidth <= 640;
    menu.classList.toggle("sheet", narrow);
    $("menu-scrim").hidden = !narrow;
    menu.hidden = false;
    var card = $("card").getBoundingClientRect(), r = trigger.getBoundingClientRect();
    if (!narrow) {
      var mh = menu.offsetHeight, mw = menu.offsetWidth;
      var top = r.bottom - card.top + 4;
      if (top + mh > card.height - 8) top = Math.max(8, r.top - card.top - mh - 4);
      menu.style.top = top + "px";
      menu.style.left = Math.max(8, r.right - card.left - mw) + "px";
    } else { menu.style.top = ""; menu.style.left = ""; }
    trigger.setAttribute("aria-expanded", "true");
    var row = trigger.closest("li"); if (row) row.classList.add("menu-open");
    menu.querySelector(".mi").focus();
  }

  function closeMenu(focusBack) {
    if (!ui.menuFor) return;
    ui.menuFor = null;
    $("menu").hidden = true; $("menu-scrim").hidden = true;
    var t = menuTrigger; menuTrigger = null;
    list.querySelectorAll(".menu-open").forEach(function (n) { n.classList.remove("menu-open"); });
    list.querySelectorAll('[aria-expanded="true"]').forEach(function (n) { n.setAttribute("aria-expanded", "false"); });
    if (focusBack && t && t.isConnected) t.focus();
  }

  function menuAction(act) {
    var s = byId(ui.menuFor), trig = menuTrigger;
    closeMenu(act === "copy" || act === "check");
    if (!s) return;
    if (act === "open") connect(s, "", trig);
    else if (act === "rename") startRename(s);
    else if (act === "pin") togglePin(s);
    else if (act === "copy") copyAddress(s);
    else if (act === "edit") openEdit(s, trig);
    else if (act === "check") checkServers([s]);
    else if (act === "remove") removeServer(s);
  }

  function togglePin(s) {
    commitRemoval();
    if (s.pinned) delete s.pinned; else s.pinned = true;
    save(); render(); focusRow(s.id);
    showToast((s.pinned ? "Pinned " : "Unpinned ") + s.label + ".", false);
  }

  function copyAddress(s) {
    var text = addressText(s);
    var done = function () { showToast("Copied " + text + ".", false); };
    var fallback = function () {
      var t = el("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0";
      document.body.append(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) { showToast("Could not copy the address.", false); }
      t.remove();
      focusRow(s.id);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  // ---- remove with undo -----------------------------------------------
  function removeServer(s) {
    if (busy()) return;
    commitRemoval();
    var sorted = M.sortServers(state.servers), pos = sorted.indexOf(s);
    var index = state.servers.indexOf(s);
    if (index < 0) return;
    state.servers.splice(index, 1);
    var wasLast = state.lastId === s.id;
    if (wasLast) state.lastId = null;
    if (ui.switchFrom && ui.switchFrom.id === s.id) ui.switchFrom = null;
    if (failed && failed.server === s) { failed = null; ui.hero = "idle"; }
    pending = { server: s, index: index, wasLast: wasLast, sortedPos: pos };
    render();
    var toast = $("toast-text"); toast.textContent = "";
    toast.append("Removed ", el("b", "", s.label), ". Its pairing stays in the app profile.");
    showToast(null, true);
    $("toast-undo").focus();
  }

  function undoRemoval() {
    if (!pending) return;
    var p = pending; clearTimeout(p.timer); pending = null;
    state.servers.splice(Math.min(p.index, state.servers.length), 0, p.server);
    if (p.wasLast) state.lastId = p.server.id;
    hideToast();
    save(); render();
    focusRow(p.server.id);
  }

  // The removal becomes final when the toast closes: after 6 s, on Dismiss, or on the next action.
  function commitRemoval() {
    if (!pending) return;
    pending = null;
    hideToast();
    save();
  }

  function showToast(text, undo) {
    clearTimeout(toastTimer);
    if (!undo) {
      if (pending) commitRemoval();
      $("toast-text").textContent = text;
    }
    $("toast-undo").hidden = !undo;
    var t = $("toast"); t.hidden = false;
    var bar = $("toast-bar");
    var ms = undo ? UNDO_MS : 3000;
    bar.hidden = !undo;
    bar.style.setProperty("--tt", ms + "ms");
    bar.classList.remove("run"); void bar.offsetWidth; bar.classList.add("run");
    toastTimer = setTimeout(function () { if (undo) commitRemoval(); else hideToast(); }, ms);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    var had = document.activeElement && $("toast").contains(document.activeElement);
    $("toast").hidden = true;
    if (had) focusDefault();
  }

  // ---- edit address dialog --------------------------------------------
  var editFor = null, editTrigger = null;
  function openEdit(s, trigger) {
    if (busy()) return;
    commitRemoval();
    editFor = s; editTrigger = trigger || document.activeElement;
    $("dlg-edit-name").textContent = s.label;
    $("dlg-edit-input").value = addressText(s);
    editError(null);
    $("dlg-edit").showModal();
    $("dlg-edit-input").focus(); $("dlg-edit-input").select();
  }
  function editError(text) {
    $("dlg-edit-err").hidden = !text;
    $("dlg-edit-err-text").textContent = text || "";
    $("dlg-edit-field").classList.toggle("invalid", !!text);
    if (text) $("dlg-edit-input").setAttribute("aria-invalid", "true"); else $("dlg-edit-input").removeAttribute("aria-invalid");
  }
  function saveEdit() {
    var s = editFor; if (!s) return false;
    var p = P.parseInput($("dlg-edit-input").value);
    if (!p.ok) { editError(p.error); return false; }
    if (p.oneShotHash) { editError("A pairing link is used once. Paste it in Add server instead."); return false; }
    var other = byOrigin(p.origin);
    if (other && other !== s) { editError("Already saved as " + other.label + "."); return false; }
    var oldDefault = P.parseInput(s.origin).label;
    if (s.origin !== p.origin) { delete s.lastCheck; if (s.label === oldDefault) s.label = p.label; }
    s.origin = p.origin; s.path = p.path;
    if (failed && failed.server === s) { failed = null; ui.hero = "idle"; }
    save();
    return true;
  }
  $("dlg-edit-form").addEventListener("submit", function (e) {
    e.preventDefault();
    if (saveEdit()) { var s = editFor; $("dlg-edit").close("save"); render(); checkServers([s]); focusRow(s.id); }
  });
  $("dlg-edit-cancel").addEventListener("click", function () { $("dlg-edit").close(); });
  $("dlg-edit-input").addEventListener("input", function () { editError(null); });
  $("dlg-edit").addEventListener("close", function () {
    var t = editTrigger, saved = $("dlg-edit").returnValue === "save", s = editFor;
    editFor = null; editTrigger = null; $("dlg-edit").returnValue = "";
    if (!saved) {
      if (t && t.isConnected && !t.closest("[hidden]")) t.focus();
      else if (s) focusRow(s.id);
    }
  });
  // Focus trap: Tab and Shift+Tab stay inside the open dialog.
  $("dlg-edit").addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var f = Array.prototype.filter.call(this.querySelectorAll("button, input"), function (n) { return !n.disabled && n.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---- views -----------------------------------------------------------
  function render() {
    var first = state.servers.length === 0;
    $("view-first").hidden = !(first && ui.view === "list");
    $("view-list").hidden = first || ui.view !== "list";
    $("view-settings").hidden = ui.view !== "settings";
    $("card").classList.toggle("fit", first && ui.view === "list");
    var sw = ui.switchFrom;
    $("banner").hidden = !(sw && byId(sw.id));
    if (sw) $("banner-text").textContent = "You came back from " + sw.label + ". Pick a server, or go back.";
    $("auto-open").setAttribute("aria-checked", state.autoOpen ? "true" : "false");
    placeAdd();
    renderHero();
    renderList();
  }

  function openSettings(focusShortcuts) {
    if (busy()) return;
    commitRemoval();
    cancelAuto(false);
    ui.view = "settings"; render();
    if (focusShortcuts) { $("shortcuts").scrollIntoView({ block: "start" }); }
    $("settings-back").focus();
  }
  function closeSettings() {
    ui.view = "list"; render();
    if (state.servers.length) $("open-settings").focus(); else input.focus();
  }

  // ---- events ----------------------------------------------------------
  $("add-connect").addEventListener("click", function () { submitAdd(true); });
  $("add-only").addEventListener("click", function () { submitAdd(false); });
  $("add-open").addEventListener("click", openAdd);
  $("add-close").addEventListener("click", function () { closeAdd(true); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); submitAdd(!(e.ctrlKey || e.metaKey)); }
    else if (e.key === "Escape" && state.servers.length) { e.preventDefault(); e.stopPropagation(); closeAdd(true); }
  });
  input.addEventListener("input", function () { cancelAuto(false); validateLive(); });
  input.addEventListener("paste", function () { setTimeout(function () { validateLive(true); }, 0); });
  $("fix-btn").addEventListener("click", function () { input.value = this.dataset.value || input.value; input.focus(); validateLive(true); });
  $("dup-open").addEventListener("click", function () {
    var s = byId(this.dataset.id); if (!s) return;
    input.value = ""; resetLive();
    connect(s, "", $("add-open"));
  });

  $("hero-open").addEventListener("click", function () { var h = heroServer(); if (h) connect(h, "", this); });
  $("opening-cancel").addEventListener("click", function () { cancelAuto(true); });
  $("cn-cancel").addEventListener("click", cancelConnect);
  $("er-retry").addEventListener("click", function () { if (failed) connect(failed.server, failed.oneShot, $("hero-open")); });
  $("er-anyway").addEventListener("click", function () { if (failed) go(failed.server, failed.oneShot); });
  $("er-edit").addEventListener("click", function () { if (failed) openEdit(failed.server, this); });
  $("check-again").addEventListener("click", function () { commitRemoval(); checkServers(state.servers.slice()); });

  $("open-settings").addEventListener("click", function () { openSettings(false); });
  $("open-shortcuts").addEventListener("click", function () { openSettings(true); });
  $("settings-back").addEventListener("click", closeSettings);
  $("auto-open").addEventListener("click", function () {
    state.autoOpen = !state.autoOpen; save();
    this.setAttribute("aria-checked", state.autoOpen ? "true" : "false");
  });

  $("search").addEventListener("input", function () { ui.query = this.value; renderList(); });
  $("search").addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); focusFirstRow(); }
    else if (e.key === "Enter") { e.preventDefault(); var m = rowMains()[0]; if (m) m.click(); }
    else if (e.key === "Escape" && this.value) { e.preventDefault(); e.stopPropagation(); this.value = ""; ui.query = ""; renderList(); }
  });

  $("scroll").addEventListener("scroll", updateFade, { passive: true });
  window.addEventListener("resize", updateFade);
  $("toast-undo").addEventListener("click", undoRemoval);
  $("toast-close").addEventListener("click", function () { if (pending) commitRemoval(); else hideToast(); focusDefault(); });

  // List: one click handler for every row; arrow keys move, Enter opens, F2 renames, Delete removes.
  list.addEventListener("click", function (e) {
    var li = e.target.closest("li[data-id]"); if (!li) return;
    var s = byId(li.dataset.id); if (!s) return;
    if (e.target.closest("button.more")) { e.stopPropagation(); if (ui.menuFor === s.id) closeMenu(true); else openMenu(s, e.target.closest("button.more")); return; }
    if (e.target.closest(".main")) { ui.focusId = s.id; connect(s, "", e.target.closest(".main")); }
  });
  list.addEventListener("focusin", function (e) {
    var li = e.target.closest("li[data-id]");
    if (li && e.target.classList.contains("main")) { ui.focusId = li.dataset.id; applyRoving(); }
  });
  list.addEventListener("keydown", function (e) {
    var li = e.target.closest("li[data-id]"); if (!li || e.target.id === "rename-input") return;
    var s = byId(li.dataset.id); if (!s) return;
    var mains = rowMains(), i = mains.indexOf(li.querySelector(".main"));
    var onMore = e.target.classList.contains("more");
    var move = function (j) { if (mains[j]) { e.preventDefault(); focusRow(mains[j].parentNode.dataset.id); } };
    switch (e.key) {
      case "ArrowDown": move(Math.min(mains.length - 1, i + 1)); break;
      case "ArrowUp": if (i === 0 && !$("search-wrap").hidden) { e.preventDefault(); $("search").focus(); } else move(Math.max(0, i - 1)); break;
      case "Home": move(0); break;
      case "End": move(mains.length - 1); break;
      case "ArrowRight": if (!onMore) { e.preventDefault(); li.querySelector(".more").focus(); } break;
      case "ArrowLeft": if (onMore) { e.preventDefault(); focusRow(s.id); } break;
      case "F2": e.preventDefault(); startRename(s); break;
      case "Delete": e.preventDefault(); removeServer(s); break;
      case "ContextMenu": e.preventDefault(); openMenu(s, li.querySelector(".more")); break;
      case "F10": if (e.shiftKey) { e.preventDefault(); openMenu(s, li.querySelector(".more")); } break;
    }
  });
  list.addEventListener("contextmenu", function (e) {
    var li = e.target.closest("li[data-id]"); if (!li || e.target.id === "rename-input") return;
    var s = byId(li.dataset.id); if (!s) return;
    e.preventDefault(); openMenu(s, li.querySelector(".more"));
  });

  $("menu").addEventListener("click", function (e) { var b = e.target.closest("[data-act]"); if (b) menuAction(b.dataset.act); });
  $("menu").addEventListener("keydown", function (e) {
    var items = Array.prototype.slice.call(this.querySelectorAll(".mi")), i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
    else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
    else if (e.key === "Tab") { e.preventDefault(); closeMenu(true); }
  });
  $("menu-scrim").addEventListener("click", function () { closeMenu(true); });
  document.addEventListener("mousedown", function (e) {
    if (ui.menuFor && !$("menu").contains(e.target) && !e.target.closest("button.more")) closeMenu(false);
  });

  document.addEventListener("keydown", function (e) {
    // The countdown stops on any key: Esc, Shift, Ctrl, Alt, or typing.
    if (auto) { e.preventDefault(); cancelAuto(true); return; }
    if ($("dlg-edit").open) return;
    if (e.key === "Escape") {
      if (conn) { e.preventDefault(); cancelConnect(); return; }
      if (ui.menuFor) { e.preventDefault(); closeMenu(true); return; }
      if (ui.view === "settings") { e.preventDefault(); closeSettings(); return; }
      if (ui.hero === "error") { e.preventDefault(); ui.hero = "idle"; failed = null; render(); focusDefault(); return; }
      if (pending) { commitRemoval(); return; }
      if (ui.addOpen) { e.preventDefault(); closeAdd(true); return; }
      return;
    }
    var typing = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA");
    var searchOn = !$("search-wrap").hidden && ui.view === "list" && !busy();
    if (searchOn && ((e.key === "/" && !typing) || (e.key.toLowerCase() === "f" && e.ctrlKey && !e.altKey && !e.shiftKey))) {
      e.preventDefault(); $("search").focus(); $("search").select();
    }
  }, true);

  window.addEventListener("pagehide", function () { if (pending) { pending = null; save(); } });

  // ---- start -----------------------------------------------------------
  if (/^#switch/.test(location.hash || "")) {
    var from = null, nm = String(window.name || "");
    if (nm.indexOf(NAME_PREFIX) === 0) from = byOrigin(nm.slice(NAME_PREFIX.length));
    if (!from && state.lastId) from = byId(state.lastId);
    ui.switchFrom = from;
    ui.switchMode = true;
  }

  // Zoom is a native window setting kept across pages; the launcher always shows at 100 %.
  try { window.__TAURI_INTERNALS__.invoke("set_zoom", { percent: 100 }).catch(function () {}); } catch (e) { /* no IPC */ }
  resetLive();
  render();
  if (!ui.switchMode) maybeAutoOpen();
  if (!auto) focusDefault();
  if (state.servers.length) checkServers(M.sortServers(state.servers));
})();
