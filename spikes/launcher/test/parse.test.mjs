// Run: node --test test/parse.test.mjs   (from spikes/launcher)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../launcher-dist/parse.js");

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const code = (endpoint) => b64url({ v: 2, endpoint, deviceToken: "t", publicKeyB64: "k", scope: "runtime" });
const orca = (endpoint) => "orca://pair?code=" + code(endpoint);

test("bare https URL", () => {
  const r = P.parseInput("https://my-orca.example.com");
  assert.equal(r.ok, true);
  assert.equal(r.origin, "https://my-orca.example.com");
  assert.equal(r.path, "/");
  assert.equal(r.oneShotHash, "");
});

test("bare host without scheme assumes https; trailing slash and case are normalized", () => {
  const r = P.parseInput("  My-Orca.Example.com/  ");
  assert.equal(r.ok, true);
  assert.equal(r.origin, "https://my-orca.example.com");
});

test("URL with path keeps the path", () => {
  const r = P.parseInput("https://my-orca.example.com/web-index.html");
  assert.equal(r.ok, true);
  assert.equal(r.path, "/web-index.html");
  assert.equal(r.kind, "url-with-path");
});

test("full web pairing link: origin saved, code kept only as one-shot hash", () => {
  const link = "https://my-orca.example.com/web-index.html#pairing=" + encodeURIComponent(orca("wss://my-orca.example.com"));
  const r = P.parseInput(link);
  assert.equal(r.ok, true);
  assert.equal(r.origin, "https://my-orca.example.com");
  assert.ok(r.oneShotHash.startsWith("#pairing="));
  assert.equal(P.pairingHostMismatch(r), null);
  assert.equal(r.kind, "web-pairing-link");
});

test("web pairing link whose code points at another host is flagged", () => {
  const link = "https://a.example.com/web-index.html#pairing=" + encodeURIComponent(orca("wss://b.example.com"));
  const r = P.parseInput(link);
  assert.match(P.pairingHostMismatch(r), /b\.example\.com/);
});

test("raw orca:// link maps wss endpoint to https origin", () => {
  const r = P.parseInput(orca("wss://my-orca.example.com"));
  assert.equal(r.ok, true);
  assert.equal(r.origin, "https://my-orca.example.com");
  assert.equal(r.path, "/web-index.html");
  assert.equal(r.oneShotHash, "#pairing=" + encodeURIComponent(orca("wss://my-orca.example.com")));
});

test("raw orca:// link with a port keeps it", () => {
  const r = P.parseInput(orca("wss://my-orca.example.com:8443"));
  assert.equal(r.origin, "https://my-orca.example.com:8443");
});

test("ws:// endpoint is only accepted for loopback", () => {
  assert.equal(P.parseInput(orca("ws://127.0.0.1:6790")).origin, "http://127.0.0.1:6790");
  assert.equal(P.parseInput(orca("ws://my-orca.example.com")).ok, false);
});

test("localhost over http is accepted, other http is rejected", () => {
  assert.equal(P.parseInput("http://localhost:6790").origin, "http://localhost:6790");
  assert.equal(P.parseInput("http://127.0.0.1:6790/").origin, "http://127.0.0.1:6790");
  assert.equal(P.parseInput("localhost:6790").origin, "http://localhost:6790");
  assert.equal(P.parseInput("http://my-orca.example.com").ok, false);
});

test("rejects dangerous or malformed input", () => {
  for (const bad of [
    "", "   ", "javascript:alert(1)", "file:///C:/x", "data:text/html,hi", "ftp://x.example.com",
    "https://user:pw@my-orca.example.com", "https://intranet", "orca://pair", "orca://pair?code=!!!",
    "orca://pair?code=" + b64url({ v: 2 }), "orca://pair?code=" + code("https://x.example.com"),
    "two words", "https://", "http://[::1", "x".repeat(140000),
  ]) {
    const r = P.parseInput(bad);
    assert.equal(r.ok, false, JSON.stringify(bad.slice(0, 40)));
    assert.ok(r.error);
  }
});

test("dedupe key is the normalized origin", () => {
  const a = P.parseInput("HTTPS://My-Orca.example.com:443/");
  const b = P.parseInput("https://my-orca.example.com/web-index.html");
  assert.equal(P.serverKey(a.origin), P.serverKey(b.origin));
});

test("label is the host name (first label when the host is long)", () => {
  assert.equal(P.parseInput("https://my-orca.example.com").label, "my-orca.example.com");
  assert.equal(P.parseInput("https://a-very-long-subdomain-name-for-a-tunnel.example.com").label, "a-very-long-subdomain-name-for-a-tunnel");
  assert.equal(P.parseInput("http://localhost:6790").label, "localhost:6790");
});
