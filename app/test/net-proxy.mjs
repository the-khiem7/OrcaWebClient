// A small CONNECT proxy whose connections can be cut on demand, to test a real network drop and resume.
//   node test/net-proxy.mjs [--port 8899] [--control 8898]
//   start the app with WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--proxy-server=127.0.0.1:8899
//   GET /cut on the control port destroys every open tunnel and refuses new ones; /resume accepts them again.
import http from "node:http";
import net from "node:net";

const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? Number(process.argv[i + 1]) : d; };
let cut = false, accepted = 0, refused = 0;
const open = new Set();

const proxy = http.createServer((req, res) => { res.writeHead(501); res.end("CONNECT only"); });
proxy.on("connect", (req, client, head) => {
  if (cut) { refused++; client.end("HTTP/1.1 503 Service Unavailable\r\n\r\n"); return; }
  const [host, port] = req.url.split(":");
  const upstream = net.connect(Number(port) || 443, host, () => {
    accepted++;
    client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
    if (head && head.length) upstream.write(head);
    upstream.pipe(client); client.pipe(upstream);
  });
  open.add(client); open.add(upstream);
  const drop = () => { open.delete(client); open.delete(upstream); client.destroy(); upstream.destroy(); };
  client.on("error", drop); upstream.on("error", drop); client.on("close", drop); upstream.on("close", drop);
});
proxy.listen(arg("port", 8899), "127.0.0.1");

http.createServer((req, res) => {
  if (req.url === "/cut") { cut = true; for (const s of open) s.destroy(); open.clear(); }
  else if (req.url === "/resume") cut = false;
  res.end(JSON.stringify({ cut, accepted, refused, open: open.size }));
}).listen(arg("control", 8898), "127.0.0.1");
console.log("proxy ready");
