// Run: node --test test/model.test.mjs   (from app)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const M = require("../launcher/model.js");

const srv = (id, extra = {}) => ({ id, label: id, origin: `https://${id}.example.com`, path: "/", addedAt: 1, lastUsedAt: null, ...extra });

test("storage: data written before the optional fields loads unchanged", () => {
  const old = { v: 1, servers: [srv("a", { lastUsedAt: 5 }), srv("b")], lastId: "a", autoOpen: false };
  const s = M.parseStored(JSON.stringify(old));
  assert.deepEqual(s, old);
});

test("storage: optional pinned and lastCheck survive, bad values are dropped without losing the server", () => {
  const raw = { v: 1, servers: [srv("a", { pinned: true, lastCheck: { at: 9, ok: true } }), srv("b", { pinned: "yes", lastCheck: { at: "x", ok: 1 } })], lastId: null, autoOpen: true };
  const s = M.parseStored(JSON.stringify(raw));
  assert.equal(s.servers.length, 2);
  assert.equal(s.servers[0].pinned, true);
  assert.deepEqual(s.servers[0].lastCheck, { at: 9, ok: true });
  assert.equal("pinned" in s.servers[1], false);
  assert.equal("lastCheck" in s.servers[1], false);
});

test("storage: invalid entries, http hosts, wrong schema and broken JSON", () => {
  const raw = { v: 1, servers: [srv("a"), { id: "x", origin: "http://evil.example.com" }, { id: "y", origin: "http://localhost:6790" }, null, { origin: "https://n.example.com" }], lastId: "x" };
  const s = M.parseStored(JSON.stringify(raw));
  assert.deepEqual(s.servers.map((x) => x.id), ["a", "y"]);
  assert.equal(s.lastId, null);
  assert.equal(s.autoOpen, true);
  assert.deepEqual(M.parseStored(JSON.stringify({ v: 2, servers: [] })), M.emptyState());
  assert.deepEqual(M.parseStored("{not json"), M.emptyState());
  assert.deepEqual(M.parseStored(null), M.emptyState());
});

test("storage: at most 50 servers are kept", () => {
  const many = Array.from({ length: 60 }, (_, i) => srv("h" + i));
  assert.equal(M.parseStored(JSON.stringify({ v: 1, servers: many, lastId: null, autoOpen: true })).servers.length, M.MAX_SERVERS);
});

test("sort: pinned first, then last opened newest first, never opened last in insertion order", () => {
  const list = [srv("never1"), srv("old", { lastUsedAt: 10 }), srv("pinOld", { pinned: true, lastUsedAt: 1 }), srv("new", { lastUsedAt: 50 }), srv("never2"), srv("pinNew", { pinned: true, lastUsedAt: 40 })];
  assert.deepEqual(M.sortServers(list).map((s) => s.id), ["pinNew", "pinOld", "new", "old", "never1", "never2"]);
  const g = M.groupServers(list);
  assert.deepEqual(g.pinned.map((s) => s.id), ["pinNew", "pinOld"]);
  assert.deepEqual(g.recent.map((s) => s.id), ["new", "old", "never1", "never2"]);
  assert.deepEqual(list.map((s) => s.id)[0], "never1", "sortServers does not change its input");
});

test("search: name and address, case-insensitive, blank shows all", () => {
  const list = [srv("studio", { label: "Studio" }), srv("lab", { label: "Lab", origin: "https://lab.example.net" }), srv("team", { label: "Team", path: "/team" })];
  assert.deepEqual(M.filterServers(list, "STU").map((s) => s.id), ["studio"]);
  assert.deepEqual(M.filterServers(list, "example.net").map((s) => s.id), ["lab"]);
  assert.deepEqual(M.filterServers(list, "/team").map((s) => s.id), ["team"]);
  assert.equal(M.filterServers(list, "  ").length, 3);
  assert.equal(M.SEARCH_THRESHOLD, 8);
});

test("relative time", () => {
  const now = new Date(2026, 5, 15, 15, 0, 0).getTime(), MIN = 60e3, H = 60 * MIN, D = 24 * H;
  assert.equal(M.relativeTime(null, now), null);
  assert.equal(M.relativeTime(now - 20e3, now), "Just now");
  assert.equal(M.relativeTime(now - 5 * MIN, now), "5 min ago");
  assert.equal(M.relativeTime(now - 2 * H, now), "2 h ago");
  assert.equal(M.relativeTime(now - 14 * H, now), "14 h ago");
  assert.equal(M.relativeTime(now - 20 * H, now), "Yesterday");
  assert.equal(M.relativeTime(now - 3 * D, now), "3 days ago");
  assert.equal(M.relativeTime(now - 9 * D, now), "Last week");
  assert.equal(M.relativeTime(now - 22 * D, now), "3 weeks ago");
  assert.equal(M.relativeTime(new Date(2026, 2, 12, 9).getTime(), now), "12 March");
  assert.equal(M.relativeTime(new Date(2025, 10, 2).getTime(), now), "2 November 2025");
  assert.equal(M.lastOpened({ lastUsedAt: null }, now), "Never opened");
  assert.equal(M.checkedText(null, now), "Not checked yet");
  assert.equal(M.checkedText({ at: now - 10e3, ok: true }, now), "Checked just now");
  assert.equal(M.checkedText({ at: now - 7 * MIN, ok: true }, now), "Checked 7 min ago");
});

test("status words never say online or connected", () => {
  assert.equal(M.statusOf(srv("a"), false), "unk");
  assert.equal(M.statusOf(srv("a", { lastCheck: { at: 1, ok: true } }), false), "ok");
  assert.equal(M.statusOf(srv("a", { lastCheck: { at: 1, ok: false } }), false), "bad");
  assert.equal(M.statusOf(srv("a", { lastCheck: { at: 1, ok: true } }), true), "chk");
  assert.deepEqual(Object.values(M.STATUS_WORDS), ["Reachable", "Not reachable", "Checking", "Not checked"]);
  for (const w of Object.values(M.STATUS_WORDS)) assert.doesNotMatch(w, /online|connected/i);
});

test("monogram: stable hue 0..5 and first letter or digit", () => {
  assert.equal(M.hueFor("https://studio.example.com"), M.hueFor("https://studio.example.com"));
  const hues = new Set(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].map((x) => M.hueFor(`https://${x}.example.com`)));
  for (const h of hues) assert.ok(h >= 0 && h <= 5);
  assert.ok(hues.size > 1);
  assert.equal(M.initialFor("studio"), "S");
  assert.equal(M.initialFor("  9lives"), "9");
  assert.equal(M.initialFor("[::1]:7"), "1");
  assert.equal(M.initialFor("—"), "?");
});

test("labels: trimmed, inner spaces folded, 60 characters, empty is rejected", () => {
  assert.equal(M.cleanLabel("  Build   box "), "Build box");
  assert.equal(M.cleanLabel("x".repeat(80)).length, 60);
  assert.equal(M.cleanLabel("   "), null);
  assert.equal(M.cleanLabel(null), null);
});

test("one-click fix: http on a public host becomes https, nothing else is offered", () => {
  assert.equal(M.suggestFix("http://lab.example.net"), "https://lab.example.net");
  assert.equal(M.suggestFix("HTTP://lab.example.net/team"), "https://lab.example.net/team");
  assert.equal(M.suggestFix("http://localhost:6790"), null, "loopback http is valid as it is");
  assert.equal(M.suggestFix("https://lab.example.net"), null);
  assert.equal(M.suggestFix("http://user:pw@lab.example.net"), null, "credentials stay rejected");
  assert.equal(M.suggestFix("ftp://lab.example.net"), null);
});

test("runLimited keeps at most N jobs in flight and settles after failures", async () => {
  let active = 0, peak = 0, done = 0;
  const job = (fail) => () => new Promise((res, rej) => { active++; peak = Math.max(peak, active); setTimeout(() => { active--; done++; fail ? rej(new Error("x")) : res(); }, 5); });
  await M.runLimited([job(), job(true), job(), job(), job(true), job(), job(), job(), job()], 4);
  assert.equal(done, 9);
  assert.equal(peak, 4);
  await M.runLimited([], 4);
});
