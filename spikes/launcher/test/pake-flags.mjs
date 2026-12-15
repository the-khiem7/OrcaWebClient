// Evaluates Pake's own link_policy.js and auth.js (from the installed pake-cli) against a URL list,
// for each flag combination, with the current page being (a) the launcher or (b) a remote Orca page.
// Run: node test/pake-flags.mjs   (from spikes/launcher)  Prints a Markdown table.
import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, "..", "node_modules", "pake-cli", "src-tauri", "src", "inject");
const policy = fs.readFileSync(path.join(src, "link_policy.js"), "utf8");
const auth = fs.readFileSync(path.join(src, "auth.js"), "utf8");

function makeDecider(pakeConfig, currentHref) {
  const win = { pakeConfig, location: new URL(currentHref), navigator: { platform: "Win32" } };
  win.window = win;
  const quiet = { log() {}, error() {}, warn() {} };
  const ctx = vm.createContext({ window: win, URL, console: quiet, navigator: win.navigator, RegExp });
  vm.runInContext(policy, ctx);
  vm.runInContext(auth, ctx);
  const isAuthLink = ctx.isAuthLink || win.isAuthLink;
  const createMatcher = ctx.createInternalUrlMatcher;
  const matcher = createMatcher(pakeConfig.internal_url_regex);
  // Same order as event.js detectAnchorElementClick: auth link -> in app; else matcher; else (force) in app.
  return (url) => {
    if (typeof isAuthLink === "function" && isAuthLink(url)) return "in-app (auth)";
    if (matcher(url, currentHref)) return "in-app";
    if (pakeConfig.force_internal_navigation) return "in-app (forced)";
    return "browser";
  };
}

// Mirrors cli.js safeDomainsToRegex
function safeDomainsToRegex(domains) {
  const escaped = domains.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean).map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return escaped.length ? `^https?:\\/\\/(?:[^/?#@]+\\.)*(?:${escaped.join("|")})(?::\\d+)?(?:[/?#]|$)` : "";
}

const LAUNCHER = "http://tauri.localhost/index.html";
const ORCA = "https://my-orca.example.com/web-index.html";
const URLS = [
  ["saved Orca host", "https://my-orca.example.com/web-index.html"],
  ["other site, same registrable domain", "https://other.example.com/x"],
  ["another tunnel on the same shared domain", "https://other-tunnel.trycloudflare.com/"],
  ["Access team login", "https://myteam.cloudflareaccess.com/cdn-cgi/access/login/my-orca.example.com?kid=1"],
  ["Access callback", "https://my-orca.example.com/cdn-cgi/access/callback?code=abc"],
  ["Google sign-in", "https://accounts.google.com/o/oauth2/v2/auth?client_id=1&redirect_uri=https%3A%2F%2Fmyteam.cloudflareaccess.com%2Fcdn-cgi%2Faccess%2Fcallback"],
  ["Microsoft sign-in", "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?client_id=1"],
  ["GitHub sign-in", "https://github.com/login/oauth/authorize?client_id=1"],
  ["GitHub login page", "https://github.com/login?return_to=%2Flogin%2Foauth%2Fauthorize"],
  ["Okta tenant", "https://acme.okta.com/app/x/sso/saml"],
  ["GitHub repository (must be external)", "https://github.com/openai/codex"],
  ["docs site (must be external)", "https://docs.example.org/page"],
];

const combos = [
  ["no flags (default)", {}],
  ["--force-internal-navigation", { force_internal_navigation: true }],
  ["--safe-domain <Orca host>,cloudflareaccess.com,...", { internal_url_regex: safeDomainsToRegex("my-orca.example.com,my-orca.trycloudflare.com,cloudflareaccess.com,accounts.google.com,login.microsoftonline.com,okta.com") }],
];

for (const [pageName, pageHref] of [["launcher page", LAUNCHER], ["remote Orca page", ORCA], ["remote Orca page on a shared tunnel domain", "https://my-orca.trycloudflare.com/"]]) {
  console.log(`\n### Current page: ${pageName} (${pageHref})\n`);
  console.log("| Link | " + combos.map((c) => c[0]).join(" | ") + " |");
  console.log("|---|" + combos.map(() => "---").join("|") + "|");
  const deciders = combos.map(([, extra]) => makeDecider({ url: LAUNCHER, url_type: "local", force_internal_navigation: false, internal_url_regex: "", ...extra }, pageHref));
  for (const [name, url] of URLS) console.log(`| ${name} | ${deciders.map((d) => d(url)).join(" | ")} |`);
}
