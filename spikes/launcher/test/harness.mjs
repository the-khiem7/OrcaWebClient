// Shared helpers for the end-to-end scripts: launch the built app with WebView2 remote debugging,
// map the simulated host names to loopback, and give back a CDP session on the main page.
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Cdp, waitForPage, sleep, listTargets } from "./cdp.mjs";
import { HOSTS } from "./sim-server.mjs";

export const IDENTIFIER = "dev.orcawebclient.launcherspike";
export const DEBUG_PORT = 9333;

// The WebView2 profile lives in %APPDATA%\<app name>\EBWebView; Pake's own files in %APPDATA% and %LOCALAPPDATA%\<identifier>.
export const APP_NAME = "OrcaLauncherSpike";
export function wipeProfile() {
  if (process.env.APPDATA) fs.rmSync(path.join(process.env.APPDATA, APP_NAME), { recursive: true, force: true });
  for (const base of [process.env.APPDATA, process.env.LOCALAPPDATA]) {
    if (!base) continue;
    const p = path.join(base, IDENTIFIER);
    fs.rmSync(p, { recursive: true, force: true });
  }
}

export function killApp(exeName) {
  try { execFileSync("taskkill", ["/F", "/IM", exeName, "/T"], { stdio: "ignore" }); } catch { /* not running */ }
}

export async function launch(exe, { sim = true, extraBrowserArgs = "", keepRunning = false } = {}) {
  const rules = HOSTS.map((h) => `MAP ${h} 127.0.0.1`).join(", ");
  const args = [`--remote-debugging-port=${DEBUG_PORT}`];
  if (sim) args.push(`--host-resolver-rules="${rules}"`, "--ignore-certificate-errors");
  if (extraBrowserArgs) args.push(extraBrowserArgs);
  const child = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: args.join(" ") }, stdio: "ignore", detached: keepRunning });
  if (keepRunning) child.unref();
  const target = await waitForPage(DEBUG_PORT);
  const cdp = await new Cdp(target.webSocketDebuggerUrl).open();
  await cdp.send("Runtime.enable");
  await cdp.send("Page.enable");
  await cdp.send("Network.enable");
  return { child, cdp };
}

// Reconnect to the (single) main page target after a cross-origin navigation changed the target list.
export async function reattach(cdp) {
  cdp.close();
  const target = await waitForPage(DEBUG_PORT);
  const next = await new Cdp(target.webSocketDebuggerUrl).open();
  await next.send("Runtime.enable"); await next.send("Page.enable"); await next.send("Network.enable");
  return next;
}

export async function waitFor(cdp, expr, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) {
    try { last = await cdp.eval(expr); if (last) return last; } catch (e) { last = String(e.message).slice(0, 80); }
    await sleep(250);
  }
  throw new Error(`waitFor timed out: ${expr} (last: ${JSON.stringify(last)})`);
}

export { sleep, listTargets, Cdp };



