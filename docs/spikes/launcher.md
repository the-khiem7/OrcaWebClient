# Spike: one build for any Orca tunnel URL (approach B), link policy, Cloudflare Access

Status: done. Settles OWC-Q1 and OWC-Q2 with a recommendation (see "Recommendation"). Code: `spikes/launcher/`.

## Environment

Windows 11 Pro 23H2 (build 22631), AMD Ryzen 7 laptop CPU (8 cores), 24 GB RAM, WebView2 Runtime 158.0.4370.61. pake-cli 3.22.0 (installed locally in `spikes/launcher/`), Tauri 2.12.7 (from Pake's `Cargo.toml`), Rust 1.100.1 MSVC, Visual Studio Build Tools 2022 (MSVC 14.44), Node 24.13.1, pnpm 11.3.0.

Test servers:

- A throwaway Orca runtime (`orca serve` under its own profile) behind a temporary Cloudflare quick tunnel, written here as `https://<your-orca>.example.com`. Pairing used a pairing link from `orca pair --rotate`.
- A local HTTPS simulation (`test/sim-server.mjs`) for link routing and Cloudflare Access. The app is started with `--host-resolver-rules` mapping `orca-sim.example.test`, `orca-sim2.example.test`, `myteam.cloudflareaccess.com`, `accounts.google.com` and `docs.example.org` to 127.0.0.1, plus `--ignore-certificate-errors` for the self-signed certificate. No real Access or IdP host is contacted.

Evidence methods, named per finding below:

- **[CDP]**: WebView2 remote debugging (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`), driven by the Node scripts in `spikes/launcher/test/`.
- **[src]**: reading Pake 3.22.0 source in `node_modules/pake-cli` (`src-tauri/src/**`, `dist/cli.js`).
- **[sim]**: the local simulation.
- **[shot]**: page screenshots through CDP, or a capture of the app window alone (`test/capture-window.ps1`, PrintWindow).
- **[unit]**: `node --test` and `test/pake-flags.mjs`, which runs Pake's own `link_policy.js` and `auth.js` in a Node VM.

## Build

`spikes/launcher/build.ps1` runs `pnpm exec pake ./launcher-dist --config pake.config.json` (inject `inject/orca-web-client.js`, `disabledWebShortcuts`, `keepBinary`, `iterativeBuild`) and copies the raw binary to `spikes/launcher/out/OrcaLauncherSpike.exe` (git-ignored).

- The first build failed at the link step: `LINK : fatal error LNK1104: cannot open file '...\node_modules\.pnpm\pake-cli@3.22.0\node_modules\pake-cli\src-tauri\target\x86_64-pc-windows-msvc\release\build\tauri-plugin-single-instance\<hash>\out\libtauri_plugin_single_instance-<hash>.rlib'`. The pnpm path plus Cargo's nested folders is longer than MAX_PATH (260). Fix: `build.ps1` sets `CARGO_TARGET_DIR=%LOCALAPPDATA%\owc-launcher-target`.
- Clean build with the short target directory: about 9 minutes. A rebuild after changing only the inject script: about 8 minutes, because Pake copies the template to a new `%TEMP%\pake-build-*` folder on every run and the `pake` crate is rebuilt with `lto = "thin"`, `codegen-units = 1`.
- On one run the MSI step failed with `light.exe : error LGHT0001 : The Windows Installer service failed to start`, after the raw binary had already been written. The deliverable is the raw `.exe` (OWC-D2), so `build.ps1` accepts a failed bundle step when this run produced the raw binary.
- A build killed mid-way leaves `%LOCALAPPDATA%\owc-launcher-target\.pake-build.lock`. The next run stops with "A previous Pake process left a compilation cache lock". Delete the file and retry.
- Pake prints `Detected pnpm v11.3.0, but Pake is pinned to pnpm@10.26.2; using npm for package management instead.` The build is unaffected.

## Findings

### 1. Local launcher: origin, navigation, link flags

- **Origin.** The packaged directory is served at `http://tauri.localhost/` (index.html). `isSecureContext` is `true`, and `window.pakeConfig.url_type` is `"local"` with `url: "index.html"` [CDP]. Pake's `navigation.rs` (`resolve_home_url`) uses `http://tauri.localhost` on Windows and `tauri://localhost` elsewhere [src].
- **Navigation to any https host.** `location.assign("https://<host>/")` from the launcher loads the remote page in the main window. Pake installs `on_navigation(|_| true)` [src], and every test navigation succeeded [CDP].
- **No IPC on the remote page.** Pake grants remote IPC only to the origins of `url_type == "web"` windows (`config.rs` `remote_capability`) [src]. A local build therefore grants it to no remote origin. On a remote page, `__TAURI_INTERNALS__.invoke("plugin:opener|open_url", ...)` is rejected with `Command plugin:opener|open_url not allowed by ACL`, and `plugin:window|is_fullscreen` with `... not allowed by ACL` [CDP]. `window.__TAURI_INTERNALS__` is non-writable and non-configurable, so the call cannot be wrapped [CDP]. **Without a workaround, every link Pake classifies as external does nothing on a remote page**: Pake calls the opener, the ACL rejects it, and the error only reaches the console.
- **What Pake decides per flag combination** ([unit], `node test/pake-flags.mjs`, Pake's own matcher and auth detector; "in-app (auth)" is Pake's `isAuthLink` keeping a sign-in URL in place):

| Link, clicked on a remote Orca page | no flags | `--force-internal-navigation` | `--safe-domain <host>,cloudflareaccess.com,accounts.google.com,login.microsoftonline.com,okta.com` |
|---|---|---|---|
| the Orca host itself | in-app | in-app | in-app |
| another site with the same registrable domain | in-app | in-app | browser |
| another tunnel on `trycloudflare.com` (page on a tunnel host) | **in-app** | in-app | browser |
| `https://<team>.cloudflareaccess.com/cdn-cgi/access/login/...` | **browser** | in-app | in-app |
| `https://<orca>/cdn-cgi/access/callback` | in-app | in-app | in-app |
| `accounts.google.com/o/oauth2/v2/auth?client_id=...` | in-app (auth) | in-app (auth) | in-app (auth) |
| `login.microsoftonline.com/.../authorize?client_id=...` | in-app (auth) | in-app (auth) | in-app (auth) |
| `github.com/login/oauth/authorize?client_id=...` | in-app (auth) | in-app (auth) | in-app (auth) |
| `github.com/login?return_to=...` | browser | in-app | browser |
| `<tenant>.okta.com/app/x/sso/saml` | in-app (auth) | in-app (auth) | in-app (auth) |
| a GitHub repository, a docs site | browser | **in-app** | browser |

  On the launcher page itself, with no flags, every https link counts as external, because `tauri.localhost` shares no root domain with anything.

  None of the three settings gives "saved hosts and Access in the app, everything else outside" for user-entered hosts. The default rule fails on Access team domains and lets every other quick tunnel in. `--force-internal-navigation` breaks OWC-D5. `--safe-domain` and `--internal-url-regex` are fixed at build time.
- **A runtime regex does not reach Pake's main click handler.** Pake wraps `--inject` JS in `window.addEventListener('DOMContentLoaded', ...)` (`dist/cli.js` `combineFiles`). Pake's own handler in `event.js` builds its matcher from `pakeConfig.internal_url_regex` once, in a `document` DOMContentLoaded listener, which runs first [src]. Setting `pakeConfig.internal_url_regex` from the inject only affects the code that reads it per call (`frame_links.js`, mailto/tel). Observed: before the fix below, a link to the Access team domain on an Orca page went nowhere, neither in-app nor to the browser [CDP][sim].

**Rule that works** (all in `inject/orca-web-client.js`; verified with `test/e2e-links.mjs` and `test/e2e-access.mjs` [CDP][sim]):

1. The launcher stores the chosen origin in `window.name` (`orca-web-client:<origin>`) right before it navigates. `window.name` survives cross-origin navigation in the same window, so the inject on any later page (Access login, IdP, callback) knows which server the user approved.
2. On each remote document, the inject builds the in-app set: the current host, the approved host, `*.cloudflareaccess.com`, `accounts.google.com`, `login.microsoftonline.com`, `login.live.com`, `*.okta.com`, `*.oktapreview.com`, `*.okta-emea.com`, and `github.com` only under `/login`, `/session`, `/sessions`. The scheme is `https:` only, plus `http:` when the page itself is loopback.
3. A click listener on `window` in the capture phase runs before Pake's `document` capture listener:
   - a plain click on an in-app link on another origin is followed in place (`location.assign`);
   - a same-origin link is left to Orca Web and to Pake;
   - every other http(s) link, plus Ctrl+click and middle click on any link, goes to the default browser.
4. `window.open` to an external http(s) URL goes to the default browser and returns `null`. `about:blank` and in-app URLs keep Pake's handling.
5. **Opening the default browser from a remote page**: the inject adds a hidden iframe `http://tauri.localhost/bridge.html` and posts `{type:"orca-web-client:open-external", url}`. The frame is a local page, so it has IPC, and it calls `plugin:opener|open_url`. It accepts only messages from its parent, only http(s) URLs, and at most 5 per 2 seconds. Observed: `{"ok":true,"url":"https://docs.example.org:7443/"}`, and the default browser opened [CDP].
6. Pake's own `isAuthLink` still applies to the clicks the inject leaves alone.

Observed results on `https://orca-sim.example.test:7443/` [CDP][sim]:

| Link | Result |
|---|---|
| internal link, internal `target=_blank` | stays in app (`/page2`) |
| docs site, docs site `_blank`, GitHub repository | default browser, no navigation |
| `https://myteam.cloudflareaccess.com:7443/cdn-cgi/access/login/x` | stays in app |
| `window.open('https://docs.example.org:7443/via-open','_blank')` | default browser, page stays |
| Ctrl+click on an internal link | default browser, page stays |

Running `test/e2e-links.mjs` opens real tabs in the default browser (the docs URL and a GitHub URL).

### 2. Does `--inject` run on the remote origin?

- **After the cross-origin navigation from the launcher: yes.** `document.documentElement.dataset.orcaWebClient === "1"` was set on the Orca server, the simulated Access login page and the simulated IdP page, and the "Switch server" tab was mounted on each [CDP][sim]. Same on the real Orca Web [CDP].
- **On every page load: yes, once per document.** Pake adds the inject as an initialization script wrapped in a window DOMContentLoaded listener, so it runs after the page's own synchronous scripts, not at document start [src].
- **SPA routes:** the script does not run again on in-page route changes. Its listeners and the tab stay. In Orca Web, the tab and the shortcut kept working after opening a workspace and terminal tabs [CDP].
- **Iframes: no.** The custom inject is a main-frame initialization script (`window_builder.initialization_script(custom_js)`), and `dataOrcaWebClient` was absent inside a same-origin iframe [CDP][src]. Pake's own `link_policy.js`, `auth.js` and `frame_links.js` run in all frames [src].

### 3. Restore last URL with a local launcher

- **Pake does not restore it.** `WindowConfig::remembers_last_url()` is `restore_last_url && url_type == "web" && !incognito` [src]. After a graceful close (WM_CLOSE) of a session on a remote server, no `last-url.txt` existed in `%APPDATA%\<identifier>\` [CDP][src].
- **Replacement (implemented and tested, `test/e2e-switch.mjs` [CDP][sim]):** the launcher keeps `lastId` in its own `localStorage` and updates it on every connect. On start it shows "Opening <label> (<origin>)..." with a Cancel button, then connects after 1.2 s. The app reached the last server 1,677 ms after the start was detected. Pressing Escape, Shift, Ctrl or Alt during the countdown, or typing in the input, cancels it; the Escape case was tested and the window stayed on `http://tauri.localhost`. The URL `index.html#switch` never auto-opens. A setting turns auto-open off.
- Before connecting, the launcher sends a `no-cors` `fetch` to the server to check it is reachable, and offers "Open anyway" if the fetch fails. Against an Access-protected host the fetch follows the redirect to the team domain. That is visible in the simulation log as one extra request pair, and it does no harm.
- The server list is in the launcher origin's `localStorage`, inside the app's WebView2 profile (`%APPDATA%\<app name>\EBWebView`). The Tauri file APIs were not used, because the launcher page does not need them.

### 4. "Switch server" from inside Orca Web

- **Shortcut: Ctrl+Alt+Shift+S.** Ctrl+Alt+Shift+H hides or shows the tab; the hidden state is kept per server origin in `localStorage` key `orca.webclient.switchTab.hidden`. Neither combination is a Windows default in `docs/feature-parity.md` section 3. Orca already uses the Ctrl+Alt+Shift family for Ctrl+Alt+Shift+C (copy relative path), and users can edit their keybindings, so a user binding can still collide. The handler is a `window` capture listener that calls `preventDefault` and `stopImmediatePropagation`. It ignores the key when `AltGraph` is active, because AltGr arrives as Ctrl+Alt on Windows and AltGr+Shift+S types a character on some layouts (Polish: Ś).
- **Floating tab:** a small "Switch server" button, mostly off the bottom edge in the centre (about 7 px visible), which slides in on hover. It was first placed at the top centre, where it covered the top of Orca Web's tab-strip "+" button (`New tab` at x 588-614 CSS px, the tab reached y 6.6) [CDP]. The bottom centre of Orca Web's status bar has no controls.
- **Round trip keeps pairing:**
  - [sim] Server A stored `localStorage` and IndexedDB values. The user switched to the launcher, added and opened server B (`B_beforeStore: {"ls": null}`, so B sees nothing of A), then switched back with the tab. A read back its own values, and still did after a restart.
  - [CDP, real Orca] The checks were: `orca.web.runtimeEnvironment.v1` is present, "Add project" is shown, and no pairing prompt appears. Results: `pairedBefore: true`, `pairedAfterSwitch: true`, `pairedAfterRestart: true`.
  - Pairing is per origin in the one WebView2 profile, as in a browser.

### 5. Pairing link input

`launcher-dist/parse.js` is a pure function, tested by `node --test test/parse.test.mjs` (12 tests pass) [unit].

| Input | Result |
|---|---|
| `https://<host>` or `<host>` (no scheme) | origin `https://<host>`, path `/` |
| `https://<host>/web-index.html` | origin plus path `/web-index.html` |
| `https://<host>/web-index.html#pairing=<urlencoded orca://pair?code=...>` | origin plus path; the `#pairing=...` fragment is used for this one navigation only. If the code's `endpoint` host differs from the page host, the input is rejected ("The pairing code points to ..."). |
| `?pairing=`, `?pair=`, `?code=`, `?token=` on a web link, or `#orca://pair...` | passed once, the same way |
| `orca://pair?code=<base64url JSON>` | decodes `endpoint`; `wss://host[:port]` maps to `https://host[:port]`, `ws://` only for loopback; opens `/web-index.html#pairing=<urlencoded link>` |
| `http://localhost:<port>`, `http://127.0.0.1:<port>`, `localhost:<port>` | accepted (local testing) |
| `http://` on any other host, `javascript:`, `file:`, `data:`, `ftp:`, credentials in the URL, a single-label host, spaces, more than 132,608 characters, an undecodable code, a code without `endpoint`, an `https://` endpoint | rejected with a reason |

Normalising and dedupe: the key is the parsed `URL.origin` (lower-case host, default port removed). Adding `HTTPS://ORCA-SIM.EXAMPLE.TEST:7443/web-index.html` when that origin is saved shows "Already in the list as orca-sim.example.test." and keeps 2 entries [CDP]. Default label: the host (the first label if the host is longer than 28 characters). Rename and remove are in the list.

Real Orca, full web pairing link pasted in the launcher [CDP][shot]: Orca Web loaded at `/web-index.html`, removed the fragment itself (`hashKept: false`), and paired. The storage showed `orca.web.runtimeEnvironment.v1` and the `orca-web-device-keys` IndexedDB, and the project list was visible. The launcher's stored list contains no `pairing` or `code=` text (`launcherStoredNoCode: true`).

### 6. Does the local first page break parity?

Checked on the real Orca origin reached through the launcher [CDP], unless marked:

| Item | Result |
|---|---|
| Pairing, device key (FP-01, FP-02, FP-04) | works; `isSecureContext` true, `Ed25519` generateKey ok |
| WebSocket (FP-06) | `wss://<your-orca>/` opens; the workspace and terminals work over it |
| Terminal (FP-12) | a new terminal tab ran `echo owc-launcher-$((6*7))` and printed `owc-launcher-42` [shot] |
| File upload primitive (FP-25) | `<input type=file>` filled with CDP `DOM.setFileInputFiles`; the page read the file content back. Orca's own upload UI was not driven. |
| Download (FP-28, blob download) | blob anchor with `download` saved the file to `%USERPROFILE%\Downloads`; WebView2's `edge://downloads-hub` UI target appeared. Pake's `download_file` IPC is denied on remote pages and falls back to the native WebView2 download [src]. |
| Microphone (FP-36) | WebView2's own prompt appeared as target `edge://permission-request-dialog`: "<origin> wants to / Use your microphones / Block / Allow". After Allow: `getUserMedia` granted, `permissions.query` `granted`, still `granted` after an app restart. Under automation without an answer the call stays pending, and once returned `NotSupportedError`. |
| Clipboard (FP-14, FP-15) | `writeText` ok. `readText` shows the WebView2 prompt "See text and images copied to the clipboard"; after Allow and with the page focused, a write-then-read round trip returned the same text. Without focus (automation) it returns `NotAllowedError`. `document.execCommand('copy')` from CDP returned `false`; not investigated. |
| `window.opener` | `null` on the remote page |
| Cookies, `SameSite` [sim] | `CF_Authorization` set by the app host (`Secure; HttpOnly; SameSite=Lax`) was stored and sent on page loads and on the WebSocket upgrade (`cookie:present`) |

The permission prompts are per origin (the remote origin, not the launcher) and match what a direct build gets. The final permission UX belongs to the feature-parity spike.

Things the launcher path does break, or that need the bridge:

- **External links from remote pages (FP-19, FP-20, every "open in browser" link)**: broken in a plain local-launcher build (ACL denial, see 1). Fixed by the bridge frame.
- **External links clicked inside iframes on a remote page**: Pake's `frame_links.js` posts them to the top page, whose handler calls the opener and is denied. The inject does not run in frames. **Still broken**; untested in Orca Web, which may have no such iframes.
- **Native notifications (OWC-Q3)**: the Tauri notification commands are IPC as well, so a remote page cannot call them directly in a launcher build. The bridge frame would have to forward them. Not tested here.
- **Pake's "home" (Ctrl+Shift+H) and `navigate_home`** go to the launcher, not to the server. This does not apply with `--disabled-web-shortcuts`.

### 7. Cloudflare Access

From the Cloudflare docs ("Authorization cookie", and the identity-provider setup pages that all register `https://<team>.cloudflareaccess.com/cdn-cgi/access/callback`):

1. `GET https://<app-host>/...` without a valid application cookie returns a redirect to the team domain: `https://<team>.cloudflareaccess.com/cdn-cgi/access/login/<app-host>?kid=...&redirect_url=...`.
2. The team domain shows the login page: the IdP choice or the one-time PIN form, both on the team domain.
3. The browser goes to the IdP: for example `accounts.google.com/o/oauth2/v2/auth?client_id=...&redirect_uri=https://<team>.cloudflareaccess.com/cdn-cgi/access/callback`, `login.microsoftonline.com/.../authorize`, `github.com/login/oauth/authorize`, `<tenant>.okta.com/...`.
4. The IdP returns to `https://<team>.cloudflareaccess.com/cdn-cgi/access/callback`. Access sets its global session `CF_Authorization` on the team domain (docs: HttpOnly, SameSite None).
5. The team domain redirects back to the app host. The app host sets the application `CF_Authorization` (docs: HttpOnly and SameSite are the admin's choice, default None) and returns to the original URL. The simulation uses `/cdn-cgi/access/authorized` for this hop, an assumption taken from observed Access behaviour and not from the docs.

Every hop stays in the app under the rule above:

- Server-side redirects are not link clicks, so Pake never routes them.
- The team domain matches `*.cloudflareaccess.com`.
- IdP links match the IdP list or Pake's `isAuthLink`.
- The callback and the app host match the approved host. The approved host comes from the `window.name` marker, so a link back to the app from the team domain also stays in the app.

Simulated chain, as logged by the server [CDP][sim]: `orca-sim/` → `myteam.cloudflareaccess.com/cdn-cgi/access/login/orca-sim.example.test` → `accounts.google.com/o/oauth2/v2/auth` → `myteam.cloudflareaccess.com/cdn-cgi/access/callback` → `orca-sim/cdn-cgi/access/authorized` → `orca-sim/ [cookie]`. The first two requests are the launcher's reachability check. The cookie was stored as `domain orca-sim.example.test, secure, httpOnly, sameSite Lax`. The WebSocket upgrade carried it (`wsServerSawCookie: [true]`). Zero requests reached the docs host. The inject and the tab ran on the login and IdP pages.

WebSocket upgrades through Access: the upgrade is a same-origin request to the app host, so the browser sends the app-host `CF_Authorization` cookie with it, as the simulation shows. The Cloudflare docs do not mention WebSockets on that page.

All of section 7 is **not verified against a live Access application**: the one-time PIN flow, real IdP pages, `CF_Binding`, and Access's exact paths and parameters were simulated or taken from the docs.

### 8. Approaches A, C, D on the same questions

| Question | A: one build per URL | B: local launcher (this spike) | C: fixed origin, pairing code only | D: fork Pake's template |
|---|---|---|---|---|
| Any tunnel URL without a rebuild | no: 8-9 min Rust build per URL and a toolchain on the user's machine | yes | only if the Orca host never changes; a quick tunnel host does change | yes |
| Remote page IPC (open in browser, notifications) | yes: Pake grants the packaged origin | no; needs the bridge frame | yes for the fixed origin | yes, configurable |
| Link rule | `--safe-domain <host>,cloudflareaccess.com,...` at build | runtime rule in the inject (above) | build-time list | native rule, any source |
| Restore last URL | Pake's built-in | launcher `lastId` with auto-open | Pake's built-in | native |
| Inject on the Orca page | yes (top frame) | yes (top frame, after the cross-origin navigation) | yes | yes |
| Switch server | not possible | launcher plus shortcut and tab | inside Orca Web (environments, FP-07) | native menu |
| Version skew | none | none: each server serves its own Orca Web | client from one host, runtime on others | none |
| Maintenance | none | about 300 lines of HTML/JS in the repo | low | Rust fork to rebase on every Pake release |

## Recommendation

**OWC-Q1: approach B**, with a launcher-origin bridge frame for IPC. It is the only option that meets "any tunnel URL, one build" without a fork. Every sub-question has a working answer here:

- the inject runs on the remote origin;
- pairing, WebSocket, terminal, download, microphone and clipboard work on the remote origin;
- the last-used server reopens on start;
- the switch round trip keeps pairing.

The one structural cost is that remote pages have no IPC in a local build; the bridge frame covers it. A stays the fallback, and D is needed only if the bridge proves too weak (for example for notifications).

**OWC-Q2 link rule:** decide at runtime in the inject, not with Pake flags. Build with no `--safe-domain`, `--internal-url-regex` or `--force-internal-navigation`.

- **In the app:** a URL is kept in the app when it is `https:` (or `http:` on a loopback page) and its host is one of:
  - the current host;
  - the launcher-approved server host (`window.name` marker);
  - `*.cloudflareaccess.com`;
  - `accounts.google.com`, `login.microsoftonline.com`, `login.live.com`;
  - `*.okta.com`, `*.oktapreview.com`, `*.okta-emea.com`;
  - `github.com` under `/login`, `/session`, `/sessions`.

  Pake's own `isAuthLink` also keeps OAuth/SAML/OIDC URLs in the app.
- **Default browser:** everything else goes to the default browser through the bridge frame, and so do Ctrl+click and middle click on any link.

## Launcher UX

Screens:

- **Launcher** (`index.html`): an input ("Server address or pairing link") with "Add and connect" and "Add only"; a status line; the server list, sorted by last use, with a "last used" badge and Open, Rename and Remove; the option "Open the last used server when the app starts"; and a hint for the two shortcuts.
- **Auto-open banner**: "Opening <label> (<origin>)..." with Cancel.
- **Unreachable server**: "Could not reach <origin>. Check the address and your network, then try again." with "Open anyway".
- **Inside Orca Web**: the bottom-centre "Switch server" tab and Ctrl+Alt+Shift+S. Both open `index.html#switch`.

Storage, launcher origin `http://tauri.localhost`, `localStorage["orca.webclient.launcher.v1"]`:

```json
{ "v": 1, "autoOpen": true, "lastId": "<16 hex>",
  "servers": [ { "id": "<16 hex>", "label": "my-orca.example.com", "origin": "https://my-orca.example.com",
                 "path": "/", "addedAt": 1797000000000, "lastUsedAt": 1797000000000 } ] }
```

The list is capped at 50 servers. On load, entries whose origin is not https (or http loopback) are dropped. Removing a server does not delete its Orca Web data; that stays in the profile under the server's origin.

## Security notes

- **The inject reaches** the DOM, storage and JS of the page it runs on (Orca Web, Access and IdP pages in the main frame), like any page script. It reads nothing from the page and sends nothing anywhere. Its only outputs are URLs handed to the default browser and navigations inside the window.
- **The inject cannot reach** Tauri IPC (the ACL denies it on remote origins), other origins' storage, or iframes.
- **The bridge frame** is a local page, so it has the local capability set (opener, download, notification...). It does one thing: open a validated http(s) URL in the default browser, only for messages from its parent window, at most 5 per 2 seconds. Any page shown in the main window can therefore ask to open an http(s) URL in the default browser, which is what `window.open` can do in a browser. No other command is exposed.
- **`window.name` marker:** any page in the main window can change `window.name`. The only effect is that one host's links are followed inside the app instead of in the browser; no IPC or storage access follows from it.
- **Input validation:** https only (http for `localhost`, `127.0.0.1`, `[::1]`); no credentials in the URL; no single-label hosts; no whitespace; length is capped; a pairing code must decode to JSON whose `endpoint` is `wss:` (`ws:` for loopback), and it must match the page host of a web pairing link. List entries are rendered with `textContent` only.
- **Secrets:** the launcher stores server origins, paths, labels and timestamps. It never stores a pairing code, a device token or a cookie (`launcherStoredNoCode: true`). Pairing material lives only where Orca Web keeps it in a browser (per-origin `localStorage` and IndexedDB, with a non-extractable Ed25519 key).
- **Framing:** a remote page could frame `http://tauri.localhost/index.html`. It cannot read the launcher (cross-origin), but it could overlay a click. The app ships with `csp: null` (Pake), so there is no `frame-ancestors`. A frame-busting check in the launcher is a cheap follow-up.

## Limits

- The launcher origin `http://tauri.localhost` is hard-coded in the inject (Windows only, which is the only target, OWC-D1).
- The tab and shortcut are injected at DOMContentLoaded, so they appear only after the page's own scripts. On a server that never loads (a WebView2 error page), only the window's history or a restart gets the user back. A restart auto-opens the same server again unless the user presses a key during the countdown.
- The `trycloudflare.com` root-domain behaviour of Pake's default matcher no longer matters, because the inject decides first. It still applies to clicks the inject leaves alone (same-origin links), which is harmless.
- The launcher's reachability check adds one request before each connect.
- A click on a cross-origin in-app link made before DOMContentLoaded (before the inject has run) falls to Pake, which treats it as external and is denied by the ACL, so nothing happens. This showed up once in the simulation when the test clicked the IdP page's link as soon as it existed; the test now waits for the inject marker. A real user is unlikely to click that fast, and a second click works.

## Remaining unknowns

- A live Cloudflare Access application: the real callback path back to the app host, `CF_Binding`, one-time PIN pages, IdP popups (if any IdP opens a sized popup, Pake's popup handling applies).
- Whether "hold a key at start" (as opposed to pressing one during the countdown) is reliable; only a key press during the countdown was tested.
- External links inside iframes on remote pages (Pake's frame routing hits the ACL); whether Orca Web has such iframes.
- Notifications through the bridge (OWC-Q3) for a remote origin in a launcher build.
- `document.execCommand('copy')` returning `false` under CDP; Orca Web uses it as a fallback (FP-14).
- Microphone and clipboard prompts were answered through CDP on WebView2's own prompt page; a human click on the same prompt was not recorded.

## Reproduce

```powershell
cd spikes/launcher
pnpm install
pwsh -File build.ps1                       # out\OrcaLauncherSpike.exe
node --test test/parse.test.mjs            # input parsing
node test/pake-flags.mjs                   # Pake's own link decisions per flag set
node test/e2e-links.mjs                    # link rule (opens default-browser tabs)
node test/e2e-access.mjs                   # simulated Access chain
node test/e2e-switch.mjs                   # restart restore, switch, per-origin storage
# Real runtime: write the full web pairing link to a file outside the repo, then
$env:PAIRING_LINK_FILE = "$env:TEMP\pairing-link.txt"
node test/e2e-orca-pair.mjs                # pairs and leaves the app running
node test/e2e-orca-terminal.mjs            # after opening a new terminal tab; screenshot in %TEMP%
node test/e2e-orca-primitives.mjs
node test/permission-dialog.mjs allow      # answers a pending WebView2 prompt
node test/e2e-orca-clipboard.mjs
node test/e2e-orca-roundtrip.mjs
```

The e2e scripts delete the spike app's own profile (`%APPDATA%\OrcaLauncherSpike`, `%APPDATA%\<identifier>`, `%LOCALAPPDATA%\<identifier>`) before they start.
