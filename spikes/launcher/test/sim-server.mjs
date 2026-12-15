// Local HTTPS simulation used by the end-to-end tests. No real hosts are contacted.
//  - orca-sim.example.test      stands in for an Orca server (page, upload, download, WebSocket, Access cookie)
//  - myteam.cloudflareaccess.com stands in for the Access team domain and its login page
//  - accounts.google.com        stands in for an identity provider
//  - docs.example.org           stands in for an unrelated site (must open in the default browser)
// The app is started with --host-resolver-rules mapping these names to 127.0.0.1 and --ignore-certificate-errors.
import https from "node:https";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

export const PORT = 7443;
export const HOSTS = ["orca-sim.example.test", "orca-sim2.example.test", "myteam.cloudflareaccess.com", "accounts.google.com", "docs.example.org"];

function cert() {
  const dir = path.join(process.env.TEMP || os.tmpdir(), "od-launcher-sim");
  fs.mkdirSync(dir, { recursive: true });
  const key = path.join(dir, "key.pem"), crt = path.join(dir, "crt.pem");
  if (!fs.existsSync(key)) {
    const san = HOSTS.map((h) => "DNS:" + h).join(",");
    const openssl = process.env.OPENSSL || "C:\\Program Files\\Git\\usr\\bin\\openssl.exe";
    execFileSync(openssl, ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", crt, "-days", "3", "-subj", "/CN=orca-sim.example.test", "-addext", "subjectAltName=" + san], { stdio: "ignore" });
  }
  return { key: fs.readFileSync(key), cert: fs.readFileSync(crt) };
}

export function startSim({ access = false } = {}) {
  const log = { ws: [], requests: [], uploads: [] };
  const base = (h) => `https://${h}:${PORT}`;
  const app = base("orca-sim.example.test"), team = base("myteam.cloudflareaccess.com"), idp = base("accounts.google.com");

  const page = (title, body) => `<!doctype html><meta charset=utf-8><title>${title}</title><body style="font:14px sans-serif">${body}`;

  const server = https.createServer(cert(), async (req, res) => {
    const host = (req.headers.host || "").split(":")[0];
    const url = new URL(req.url, "https://" + req.headers.host);
    log.requests.push({ host, path: url.pathname, cookie: !!req.headers.cookie });
    const send = (code, type, body, headers = {}) => { res.writeHead(code, { "content-type": type, ...headers }); res.end(body); };
    const redirect = (to, headers = {}) => { res.writeHead(302, { location: to, ...headers }); res.end(); };

    if (host === "myteam.cloudflareaccess.com") {
      if (url.pathname.startsWith("/cdn-cgi/access/login")) {
        return send(200, "text/html", page("Sign in", `<h1>Access login (sim)</h1>
          <a id=idp href="${idp}/o/oauth2/v2/auth?client_id=sim&redirect_uri=${encodeURIComponent(team + "/cdn-cgi/access/callback")}">Sign in with Google</a><br>
          <form method=post action="/cdn-cgi/access/otp"><input name=email value="a@b.test"><button id=otp>Send code</button></form>`));
      }
      if (url.pathname === "/cdn-cgi/access/otp") return send(200, "text/html", page("Code", `<form method=get action="/cdn-cgi/access/callback"><input name=code value=123456><button id=otpcode>Verify</button></form>`));
      if (url.pathname === "/cdn-cgi/access/callback") return redirect(`${app}/cdn-cgi/access/authorized?token=${crypto.randomBytes(8).toString("hex")}`);
      return send(404, "text/plain", "not found");
    }
    if (host === "accounts.google.com") {
      return send(200, "text/html", page("IdP", `<h1>IdP (sim)</h1><a id=cont href="${team}/cdn-cgi/access/callback?code=sim">Continue</a>`));
    }
    if (host === "docs.example.org") return send(200, "text/html", page("Docs", "<h1>external docs (sim)</h1>"));

    // orca-sim.example.test
    if (url.pathname === "/cdn-cgi/access/authorized") {
      return redirect("/", { "set-cookie": `CF_Authorization=sim-${url.searchParams.get("token")}; Path=/; Secure; HttpOnly; SameSite=Lax` });
    }
    if (access && !/CF_Authorization=/.test(req.headers.cookie || "")) {
      return redirect(`${team}/cdn-cgi/access/login/orca-sim.example.test?kid=sim&redirect_url=%2F`);
    }
    if (url.pathname === "/api/log") return send(200, "application/json", JSON.stringify(log));
    if (url.pathname === "/download") return send(200, "text/plain", "hello from the sim\n", { "content-disposition": 'attachment; filename="sim-download.txt"' });
    if (url.pathname === "/upload" && req.method === "POST") {
      let n = 0; for await (const c of req) n += c.length;
      log.uploads.push(n);
      return send(200, "text/plain", String(n));
    }
    if (url.pathname === "/frame") return send(200, "text/html", page("frame", `<a id=fx href="https://docs.example.org:${PORT}/">external from frame</a><script>document.documentElement.dataset.frameInject=document.documentElement.dataset.orcaDesktop||'none'</script>`));
    return send(200, "text/html", page("Orca (sim)", `<h1>Orca server (sim)</h1>
      <a id=internal href="/page2">internal link</a>
      <a id=internal-blank target=_blank href="/page2">internal _blank</a>
      <a id=external href="${base("docs.example.org")}/">docs (external)</a>
      <a id=external-blank target=_blank href="${base("docs.example.org")}/">docs _blank (external)</a>
      <a id=github href="https://github.com/openai/codex">GitHub repo (external)</a>
      <a id=team href="${team}/cdn-cgi/access/login/x">team domain link</a>
      <a id=download href="/download" download>download</a>
      <input type=file id=file>
      <iframe id=fr src="/frame" width=300 height=60></iframe>
      <script>
        window.__t = {
          store() { localStorage.setItem('orca.web.test', location.origin); return new Promise(r => { const q = indexedDB.open('orca-web-device-keys', 1); q.onupgradeneeded = () => q.result.createObjectStore('keys'); q.onsuccess = () => { const tx = q.result.transaction('keys', 'readwrite'); tx.objectStore('keys').put(location.origin, 'k'); tx.oncomplete = () => r(true); }; }); },
          readStore() { return new Promise(r => { const ls = localStorage.getItem('orca.web.test'); const q = indexedDB.open('orca-web-device-keys', 1); q.onupgradeneeded = () => q.result.createObjectStore('keys'); q.onsuccess = () => { const g = q.result.transaction('keys').objectStore('keys').get('k'); g.onsuccess = () => r({ ls, idb: g.result }); }; }); },
          ws() { return new Promise(r => { const w = new WebSocket('wss://' + location.host + '/ws'); w.onmessage = e => { r(e.data); w.close(); }; w.onerror = () => r('error'); setTimeout(() => r('timeout'), 4000); }); },
          async clip() { const o = {}; try { await navigator.clipboard.writeText('sim-clip'); o.write = 'ok'; } catch (e) { o.write = String(e.name); } try { o.read = await navigator.clipboard.readText(); } catch (e) { o.read = String(e.name); } return o; },
          async mic() { try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop()); return 'granted'; } catch (e) { return String(e.name); } },
          async upload() { const f = new File([new Uint8Array(1024 * 100)], 'x.bin'); const r = await fetch('/upload', { method: 'POST', body: f }); return await r.text(); },
          popup() { const w = window.open('', '_blank'); return !!w; },
          secure() { return { isSecureContext, ed25519: typeof crypto.subtle !== 'undefined', cookie: document.cookie }; }
        };
      </script>`));
  });

  server.on("upgrade", (req, socket) => {
    const key = req.headers["sec-websocket-key"];
    log.ws.push({ host: req.headers.host, cookie: /CF_Authorization=/.test(req.headers.cookie || "") });
    const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const msg = Buffer.from("cookie:" + (/CF_Authorization=/.test(req.headers.cookie || "") ? "present" : "absent"));
    socket.write(Buffer.concat([Buffer.from([0x81, msg.length]), msg]));
    socket.on("error", () => {});
  });

  return new Promise((resolve) => server.listen(PORT, "127.0.0.1", () => resolve({ server, log, app, team, idp, close: () => server.close() })));
}

if (process.argv[1] && process.argv[1].endsWith("sim-server.mjs")) {
  const s = await startSim({ access: process.argv.includes("--access") });
  console.log("sim listening", s.app);
}
