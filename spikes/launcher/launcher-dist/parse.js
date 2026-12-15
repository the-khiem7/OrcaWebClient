/* Input parsing for the launcher. Pure functions, no DOM, so Node tests can load it.
 * Accepts: bare host, https URL (with or without path), the web pairing link
 * https://<host>/web-index.html#pairing=<urlencoded orca://pair?code=...>,
 * and a raw orca://pair?code=... link. Anything else is rejected with a reason.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OrcaLauncherParse = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var MAX_INPUT = 132096 + 512; // pairing code limit in Orca Web plus the link wrapper
  var LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

  function isLocalHost(hostname) {
    return LOCAL_HOSTS.indexOf(hostname) !== -1;
  }

  function b64urlToText(value) {
    var b64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  // Allowed origins: https anywhere, http only for loopback.
  function checkOrigin(url) {
    if (url.username || url.password) return "Credentials in the address are not accepted.";
    if (url.protocol === "https:") return null;
    if (url.protocol === "http:" && isLocalHost(url.hostname)) return null;
    return "Only https:// addresses are accepted (http:// is allowed for localhost and 127.0.0.1).";
  }

  // wss://host[:port] -> https://host[:port]; ws:// only for loopback.
  function endpointToOrigin(endpoint) {
    var u;
    try {
      u = new URL(String(endpoint));
    } catch (e) {
      return { error: "The pairing code has an invalid endpoint." };
    }
    var scheme;
    if (u.protocol === "wss:") scheme = "https:";
    else if (u.protocol === "ws:" && isLocalHost(u.hostname)) scheme = "http:";
    else return { error: "The pairing endpoint must be wss:// (ws:// only for localhost)." };
    var origin = scheme + "//" + u.host;
    return { origin: origin };
  }

  // Decode an orca://pair?code=... link. Returns { endpoint, origin } or { error }.
  function decodePairingLink(link) {
    var u;
    try {
      u = new URL(link);
    } catch (e) {
      return { error: "Not a valid orca:// link." };
    }
    if (u.protocol !== "orca:") return { error: "Not an orca:// link." };
    var code = u.searchParams.get("code");
    if (!code) {
      // orca://pair#code=... is not a known shape, but be explicit about it.
      return { error: "The orca:// link has no code parameter." };
    }
    var doc;
    try {
      doc = JSON.parse(b64urlToText(code));
    } catch (e) {
      return { error: "The pairing code could not be decoded." };
    }
    if (!doc || typeof doc !== "object" || typeof doc.endpoint !== "string") {
      return { error: "The pairing code has no endpoint." };
    }
    var mapped = endpointToOrigin(doc.endpoint);
    if (mapped.error) return mapped;
    return { endpoint: doc.endpoint, origin: mapped.origin };
  }

  function normalizePath(pathname) {
    if (!pathname || pathname === "/") return "/";
    return pathname.replace(/\/{2,}/g, "/");
  }

  /* parseInput(text) ->
   *   { ok:true, origin, path, label, oneShotHash }   oneShotHash: "#pairing=..." or "" (never stored)
   *   { ok:false, error }
   */
  function parseInput(text) {
    var raw = String(text == null ? "" : text).trim();
    if (!raw) return { ok: false, error: "Enter a server address or a pairing link." };
    if (raw.length > MAX_INPUT) return { ok: false, error: "The input is too long." };
    if (/\s/.test(raw)) return { ok: false, error: "The input must not contain spaces or line breaks." };

    // Raw orca:// pairing link.
    if (/^orca:/i.test(raw)) {
      var d = decodePairingLink(raw);
      if (d.error) return { ok: false, error: d.error };
      var ou = new URL(d.origin);
      return {
        ok: true,
        origin: ou.origin,
        path: "/web-index.html",
        label: defaultLabel(ou),
        oneShotHash: "#pairing=" + encodeURIComponent(raw),
        kind: "orca-link",
      };
    }

    // Bare host (no scheme): assume https.
    var candidate = raw;
    if (!/^[a-z][a-z0-9+.-]*:(?!\d+(?:[/?#]|$))/i.test(candidate)) {
      // "localhost:6790" and "127.0.0.1:6790" parse as scheme:path in some engines; handle them first.
      var hostOnly = candidate.split(/[/?#]/)[0].replace(/:\d+$/, "").toLowerCase();
      candidate = (isLocalHost(hostOnly) ? "http://" : "https://") + candidate;
    }
    var u;
    try {
      u = new URL(candidate);
    } catch (e) {
      return { ok: false, error: "That is not a valid address." };
    }
    if (/^orca:/i.test(u.protocol)) return { ok: false, error: "Not a valid orca:// link." };
    var problem = checkOrigin(u);
    if (problem) return { ok: false, error: problem };
    if (!u.hostname || (u.hostname.indexOf(".") === -1 && !isLocalHost(u.hostname))) {
      return { ok: false, error: "The host name must be a full domain name." };
    }

    // Pairing carried in the fragment or query of a web link: keep it for one navigation only.
    var oneShotHash = "";
    var hash = u.hash || "";
    var m = /^#(?:pairing|pair|code|token)=/i.exec(hash);
    if (m) oneShotHash = hash;
    else if (/^#orca:\/\/pair/i.test(hash)) oneShotHash = hash;
    else if (u.searchParams.has("pairing") || u.searchParams.has("pair") || u.searchParams.has("code") || u.searchParams.has("token")) {
      // Query-string pairing: move it to a fragment-free one-shot query.
      oneShotHash = "?" + u.search.replace(/^\?/, "");
    }

    // A pairing link must not smuggle a different endpoint: the page host is the origin we save.
    return {
      ok: true,
      origin: u.origin,
      path: normalizePath(u.pathname),
      label: defaultLabel(u),
      oneShotHash: oneShotHash,
      kind: oneShotHash ? "web-pairing-link" : u.pathname && u.pathname !== "/" ? "url-with-path" : "bare-url",
    };
  }

  function defaultLabel(u) {
    var host = u.hostname;
    var first = host.split(".")[0];
    var label = isLocalHost(host) ? host + (u.port ? ":" + u.port : "") : host.length <= 28 ? host : first;
    return label;
  }

  // Dedupe key: the origin, lower-cased by the URL parser.
  function serverKey(origin) {
    return new URL(origin).origin;
  }

  // Cross-check: when a web pairing link carries a code, its endpoint host should equal the page host.
  function pairingHostMismatch(parsed) {
    if (!parsed.ok || !parsed.oneShotHash) return null;
    var m = /^#pairing=(.*)$/.exec(parsed.oneShotHash);
    if (!m) return null;
    var link;
    try {
      link = decodeURIComponent(m[1]);
    } catch (e) {
      return null;
    }
    if (!/^orca:/i.test(link)) return null;
    var d = decodePairingLink(link);
    if (d.error) return null;
    return d.origin === parsed.origin ? null : "The pairing code points to " + d.origin + ", not to " + parsed.origin + ".";
  }

  return {
    parseInput: parseInput,
    decodePairingLink: decodePairingLink,
    endpointToOrigin: endpointToOrigin,
    serverKey: serverKey,
    pairingHostMismatch: pairingHostMismatch,
    isLocalHost: isLocalHost,
  };
});
