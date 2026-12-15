import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const R = createRequire(import.meta.url)("../inject/owc-rule.js");

const rule = (host, name = "", proto = "https:") => new RegExp(R.buildRuleSource(host, proto, name));
const HOST = "orca.example.com";

test("approvedHost reads the launcher marker", () => {
  assert.equal(R.approvedHost("orca-web-client:https://a.example.com:7443"), "a.example.com:7443");
  assert.equal(R.approvedHost("something else"), null);
  assert.equal(R.approvedHost("orca-web-client:not a url"), null);
  assert.equal(R.approvedHost(undefined), null);
});

test("isRemotePage: https and loopback http only, never the launcher", () => {
  assert.equal(R.isRemotePage("https:", HOST, "https://" + HOST), true);
  assert.equal(R.isRemotePage("http:", "127.0.0.1", "http://127.0.0.1:6790"), true);
  assert.equal(R.isRemotePage("http:", HOST, "http://" + HOST), false);
  assert.equal(R.isRemotePage("http:", "tauri.localhost", "http://tauri.localhost"), false);
  assert.equal(R.isRemotePage("about:", "", "null"), false);
});

test("current host and approved host stay in the app", () => {
  const re = rule(HOST, "orca-web-client:https://orca.example.com");
  assert.ok(re.test("https://orca.example.com/web-index.html"));
  assert.ok(re.test("https://orca.example.com:8443/x"));
  const re2 = rule("team.cloudflareaccess.com", "orca-web-client:https://orca.example.com");
  assert.ok(re2.test("https://orca.example.com/cdn-cgi/access/authorized"));
});

test("Access team domains and identity providers stay in the app", () => {
  const re = rule(HOST);
  for (const u of [
    "https://myteam.cloudflareaccess.com/cdn-cgi/access/login/orca.example.com?kid=1",
    "https://accounts.google.com/o/oauth2/v2/auth?client_id=x",
    "https://login.microsoftonline.com/t/oauth2/authorize",
    "https://login.live.com/oauth20_authorize.srf",
    "https://dev-1.okta.com/app/x/sso/saml",
    "https://github.com/login/oauth/authorize?client_id=x",
    "https://github.com/session",
  ]) assert.ok(re.test(u), u);
});

test("everything else goes to the browser", () => {
  const re = rule(HOST);
  for (const u of [
    "https://github.com/stablyai/orca",
    "https://github.com/loginx",
    "https://docs.example.org/",
    "https://orca.example.com.evil.test/",
    "https://evilcloudflareaccess.com/",
    "https://other.trycloudflare.com/",
    "http://orca.example.com/",
    "mailto:a@example.com",
    "javascript:alert(1)",
  ]) assert.ok(!re.test(u), u);
});

test("a loopback http page also accepts http for itself", () => {
  const re = rule("127.0.0.1:6790", "", "http:");
  assert.ok(re.test("http://127.0.0.1:6790/x"));
  assert.ok(!re.test("http://example.org/"));
});

test("host names with regex characters are escaped", () => {
  const re = rule("a.b.example.com");
  assert.ok(!re.test("https://axb.example.com/"));
});
