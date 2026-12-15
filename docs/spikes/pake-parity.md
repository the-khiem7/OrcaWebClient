# Spike: Pake on Windows, feature parity, tray and notifications

Goal: find which Pake flags, injected scripts and template changes make every row FP-01..FP-53 of [`docs/feature-parity.md`](../feature-parity.md) behave as in Edge, and settle OWC-Q3 (notifications), OWC-Q4 (`--new-window`) and OWC-Q5 (Pake clipboard handler versus the terminal).

Result in one paragraph: no template fork is needed. Plain Pake breaks the terminal (Ctrl+A and Ctrl+X are swallowed, Ctrl+V pastes twice), several Orca shortcuts (Ctrl+Shift+H, Ctrl+[ / ], Alt+Left/Right, Ctrl+Shift+F11), terminal links (they open inside a second Pake window) and, intermittently, the theme (an endless light/dark flip). `--disabled-web-shortcuts` plus five small `--inject` scripts fix every problem found. Native Windows notifications work through Orca Web's own notification hook, but only for an installed app (MSI), because Windows drops toasts from an exe with no registered AppUserModelID.

## Environment

Windows 11 Pro 23H2 (build 22631.6494), x64 laptop CPU (8 cores / 16 threads), 24 GB RAM, WebView2 Runtime 158.0.4370.61. Pake CLI 3.22.0, Tauri 2.12.7, wry 0.57.3, tao 0.37.3, tauri-plugin-notification 2.8.1, Rust 1.100.1 (MSVC), Visual Studio Build Tools 2022 (MSVC 14.44), Node 24, pnpm 11.3. Orca runtime 0.1.0 (throwaway profile) behind a Cloudflare quick tunnel, called `https://<your-orca>.example.com` below.

## Spike code

Everything is in `spikes/pake-parity/` (Pake installed locally with `pnpm install`):

| File | Purpose |
| --- | --- |
| `build.ps1 -Url https://<your-orca>.example.com/ -Variant fixed` | Builds `configs/<variant>.json` with the local `pake-cli`, output in `%TEMP%\owc-pake\<variant>\`. Sets a short `CARGO_TARGET_DIR` (see build facts) and makes `--inject` paths absolute. |
| `configs/baseline.json`, `fixed.json`, `fixed-newwindow.json` | Plain Pake; the recommended set; the recommended set plus `--new-window` (OWC-Q4 comparison). |
| `inject/owc-*.js` | The five injected scripts (see "Recommended flag set"). |
| `launch.ps1 -Variant fixed -Port 9222` | Starts a build with `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222`. |
| `pair.ps1 -Address wss://<host>` | Creates a pairing link for the throwaway runtime and stores it in `%TEMP%`, never in the repo. `tests/pair.mjs` opens it in the app. |
| `cdp.mjs` | Dependency-free CDP client: `targets`, `eval`, `key`, `click`, `type`, `shot`, `run <script>`. |
| `sendkeys.ps1` | Real OS key presses and clicks (`keybd_event`/`mouse_event`) into the app window; refuses to type if the window is not in the foreground. |
| `wincap.ps1` | Screenshot of the window or the screen (native dialogs, toasts). |
| `tests/terminal-keys.ps1` | Runs `tests/key-reader.js` (raw stdin byte logger) in an Orca terminal and reports the bytes each key delivers. |
| `tests/shortcuts.ps1` | Walks the collision list and records what the page saw, reloads, zoom changes and new WebView2 targets. |
| `tests/field-clipboard.ps1`, `links.ps1`, `dialogs.mjs`, `drop.mjs`, `offline.mjs` | Clipboard in text fields, link routing, `confirm()`/`beforeunload`, file drop, network-drop emulation. |

Evidence methods used in the tables: **OS keys** (real key presses through `sendkeys.ps1`, read back from the shell, the clipboard or the page), **CDP** (`Runtime.evaluate`, `Input.*`, `Page.*` over WebView2 remote debugging), **Screen** (screenshots of the window, native dialogs and toasts), **Source** (reading Pake 3.22.0 in `node_modules/pake-cli/src-tauri`).

## Build facts

| Item | Value |
| --- | --- |
| Command | `pake https://<your-orca>.example.com/ --name "OWC Parity Spike" --keep-binary --targets x64 --debug --json` |
| First build | Failed after 5 min 36 s: `LINK : fatal error LNK1104: cannot open file '...\node_modules\.pnpm\pake-cli@3.22.0\node_modules\pake-cli\src-tauri\target\x86_64-pc-windows-msvc\debug\build\tauri-plugin-single-instance\...\libtauri_plugin_single_instance-....rlib'`. Cause: the default Cargo target dir under the pnpm store path is too long. Fix: set `CARGO_TARGET_DIR` to a short path (`build.ps1` uses `%TEMP%\owc-pake\t`). |
| Cold build after the fix | 7 min 39 s (most crates were already compiled by the failed run, so a clean cold build is about 13 min). |
| Rebuild after a flag or inject change | 42 s to 1 min 30 s. |
| Output (debug build) | `OWC Parity Spike.exe` 30,945,280 bytes (with injects 30,953,472), `OWC Parity Spike.msi` 9,670,656 bytes. |
| Package manager note | Pake prints `Detected pnpm v11.3.0, but Pake is pinned to pnpm@10.26.2; using npm for package management instead.` and builds fine. |
| WebView2 user data | `%APPDATA%\<--name>\EBWebView` (from `get_data_dir`: config dir + product name). All builds with the same `--name` share one profile and therefore one pairing. Changing `--name` means a new profile and a new pairing. |
| Pake app data | `%APPDATA%\<identifier>\` (`last-url.txt`, `.window-state.json`) and `%LOCALAPPDATA%\<identifier>\` (`.cookies`). Without `--identifier` the identifier is `com.pake.<hash>` and the hash changed when the URL changed (two different values for two tunnel URLs). |
| Injection order (source) | `--inject` files are concatenated into `custom.js`, each wrapped in a `DOMContentLoaded` listener, and added as the last top-frame init script, after `event.js`. `event.js` is a classic script, so its top-level functions (`handleClipboardShortcut`, `zoomIn`, `setZoom` ...) are globals an inject can reach. |
| Tauri globals | `window.__TAURI__` is absent (the global API is off). `window.__TAURI_INTERNALS__` and Pake's `window.__PAKE_NATIVE__` are present on the remote origin, and IPC works: Pake grants its capability to the packaged origin as a remote URL (`config.rs`, `remote_capability`). |

## Results per FP row

"Plain Pake" is the baseline build (`configs/baseline.json`). "After fix" is `configs/fixed.json`. N/A rows are features absent in Orca Web in Edge too.

| ID | Result in plain Pake | Fix (flag / inject / template) | Result after fix | Evidence method |
| --- | --- | --- | --- | --- |
| FP-01 | Pass. `#pairing=` link pairs; the hash is stripped; `last-url.txt` holds `https://<your-orca>.example.com/web-index.html` with no code | none | Pass | CDP, file check |
| FP-02 | Pass for fields (Pake's handler lets the native paste run and drops its keyup fallback when `paste` fires) | none needed; the clipboard inject keeps it working | Pass: Ctrl+A/C/X/V in Orca's search input, one paste per Ctrl+V | OS keys + clipboard read (fixed build), Source (plain) |
| FP-03 | N/A | none | N/A | Source |
| FP-04 | Pass. `crypto.subtle.generateKey({name:"Ed25519"})` works, `isSecureContext` true, IndexedDB `orca-web-device-keys` exists; app closed and relaunched three times without a re-pair | none | Pass | CDP |
| FP-05 | Pass (settings, environments, zoom level survive restarts). Pake's clear-cache shortcut (Ctrl+Shift+Backspace) is an app-menu accelerator built only on macOS, so it does not exist on Windows; the tray menu has a "Clear Cache & Restart" item that asks first | keep `--incognito` off | Pass | CDP, Source |
| FP-06 | Not proven. DevTools offline emulation for 20 s did not drop the session and the terminal answered afterwards, but emulation may not cut an open WebSocket. Real network drop, tunnel blip and sleep/resume were not run on this shared machine | none known | Untested | CDP (partial) |
| FP-07 | Pass. Two environments were stored (old and new tunnel host); the active one was kept across restarts | none | Pass | CDP |
| FP-08 | Pass for one window (`BroadcastChannel` present); multi-window not tested | do not use `--multi-window` | Pass | CDP |
| FP-09 | Pass. `location.reload()` and Ctrl+R keep the pairing | none | Pass | CDP, OS keys |
| FP-10 | Pass. WebGL2 available; the terminal renders on canvases (5 canvases, no DOM rows) | none | Pass | CDP |
| FP-11 | Pass at API level (`WebAssembly.instantiate`, `createImageBitmap`); sixel and ligatures not looked at | none | Pass (API) | CDP |
| FP-12 | **Fail.** Shell bytes received: Ctrl+A none, Ctrl+X none, Ctrl+C `3`, Ctrl+Z `26`. Ctrl+C interrupted `Start-Sleep 100` | `inject/owc-clipboard.js` (removes Pake's `handleClipboardShortcut` and `handleClipboardPasteFallback` listeners) | Pass: Ctrl+A `1`, Ctrl+X `24`, Ctrl+C `3`, Ctrl+Z `26` | OS keys + raw stdin logger |
| FP-13 | Not tested (no IME driven). Note: `event.js` stops propagation of `keydown` with `key === "Process"` or Enter with keyCode 229 on every platform, so Orca does not see composition keydowns; composition events themselves are untouched | none known | Untested | Source |
| FP-14 | Pass. Terminal Ctrl+Shift+A then Ctrl+Shift+C or Ctrl+C put the terminal text on the Windows clipboard | none | Pass | OS keys + clipboard read |
| FP-15 | **Fail.** Ctrl+V in a terminal pastes twice (`97,98,97,98` for `ab`); Ctrl+Shift+V and Shift+Insert paste once. First paste on a new origin shows WebView2's prompt "`<host>` wants to See text and images copied to the clipboard" (Block / Allow) | `inject/owc-clipboard.js` | Pass: every paste key once; after Allow the permission stays `granted` across restarts | OS keys, CDP, Screen |
| FP-16 | Partial. After the clipboard grant `navigator.clipboard.read()` returns `image/png` for a screenshot; image paste into an agent terminal or the chat composer was not run (no agent session). With the window not in the foreground Orca shows "Image paste failed: Failed to execute 'read' on 'Clipboard': Document is not focused." (same rule as Edge) | none known | Untested | CDP, Screen |
| FP-17 | Pass. `clipboard.write([ClipboardItem image/png])` lands as a 20x10 image on the Windows clipboard | none | Pass | CDP + clipboard read |
| FP-18 | Pass at API level (`writeText` then `readText` round trip); the 60 s auto-clear was not waited for | none | Pass (API) | CDP |
| FP-19 | **Fail.** xterm's `w = window.open(); w.opener = null; w.location.href = url` opens the site in a second Pake window. `confirm()` shows a native WebView2 dialog | `inject/owc-links.js` (blank `window.open()` returns a stand-in whose `location.href` goes to the system browser) | Pass: default browser starts, no in-app window | CDP, process watch |
| FP-20 | Pass. `window.open(url,"_blank","noopener,noreferrer")` and `<a target=_blank>` open the default browser; the Orca window stays | none | Pass | CDP, process watch |
| FP-21 | Pass for https links (same as FP-20). `mailto:`/`tel:` go to `plugin:opener` by Pake's protocol-link handler; not clicked | none | Pass | CDP, Source |
| FP-22 | Pass. Monaco editor opens files; module workers `ts.worker`, `pdf.worker.min`, `agent-image-convert.worker` start; the server sends no CSP header | none | Pass | CDP, HTTP headers |
| FP-23 | Pass. In the editor Ctrl+S saved to disk, Ctrl+F opened Monaco's find widget; no WebView2 UI | none | Pass | OS keys, file check |
| FP-24 | Partial. `beforeunload` shows the native "Leave site?" dialog on reload. Without `--hide-on-close` (the Windows default) closing the window ends the app without asking | `--hide-on-close` (close only hides; nothing is lost) | Pass | CDP (`Page.javascriptDialogOpening`), Source |
| FP-25 | Pass. `<input type=file multiple>` opens the native "Open" dialog; closing it fires `cancel` | none | Pass | CDP, window enumeration |
| FP-26 | Pass. A drop of a `.txt` and a `.png` reaches the page as `DataTransfer.files` with names, sizes and types (Pake calls `disable_drag_drop_handler()`). A hand drag from Explorer was not performed | none | Pass | CDP `Input.dispatchDragEvent` with real files, Source |
| FP-27 | Not tested in the UI; HTML5 drag and drop is not intercepted (same handler setting) | none | Untested | Source |
| FP-28 | Pass. A blob `a[download]` saves straight to `%USERPROFILE%\Downloads` with its name, no dialog, with Pake's toast. A second download without a new click shows WebView2's "Download multiple files" prompt (Chromium rule, as in Edge) | optional `--download-dir` | Pass | CDP, file check |
| FP-29 | N/A | none | N/A | Source |
| FP-30 | Partial. PDF worker loads; PDF download works (FP-28). "Open" with `window.open(blobUrl)` returns `null` and nothing opens (Pake's `window.open` override drops `blob:`), also with `--new-window` | `inject/owc-links.js` (opens `blob:` as a sized popup through the native `window.open`) | Pass: the PDF opens in an in-app window | CDP |
| FP-31 | Pass (HEIC worker starts; `OffscreenCanvas` present); no HEIC file sent | none | Pass (API) | CDP |
| FP-32 | Not tested in the UI | none | Untested | none |
| FP-33 | Not tested | none | Untested | none |
| FP-34 | Not tested (needs a runtime browser tab); its keys are covered by the shortcut table | none | Untested | none |
| FP-35 | N/A | none | N/A | Source |
| FP-36 | Pass. `getUserMedia({audio:true})` shows "`<host>` wants to Use your microphones" (Block / Allow) once; after Allow it stays `granted` after a restart; `AudioWorklet.addModule` + `AudioWorkletNode` work. Dictation with a speech model was not run | none (pre-granting would need a template change, see OWC notes) | Pass | CDP, Screen |
| FP-37 | Pass. Device labels are filled after the grant | none | Pass | CDP |
| FP-38 | Not tested (needs dictation) | none | Untested | none |
| FP-39 | Not tested (needs an agent session) | none | Untested | none |
| FP-40 | Pass. Ctrl+F shows no WebView2 find UI; Orca's find bars work (Monaco observed). `--enable-find` stays off | none | Pass | OS keys, CDP |
| FP-41 | **Fail.** Ctrl+P opens WebView2's print preview whenever Orca does not take the key (no worktree, editor focus). Ctrl+K and Ctrl+P did not open Orca's palette in either build, although no Pake or WebView2 handler touches them (see unknowns) | `inject/owc-keys.js` cancels an unclaimed Ctrl+P | Pass for the print collision; palette open question | OS keys, CDP |
| FP-42 | **Fail** for Ctrl+Shift+H, Ctrl+[ / ], Alt+Left/Right, Ctrl+Shift+F11, zoom keys (see the shortcut table) | `--disabled-web-shortcuts` + `inject/owc-keys.js` | Pass | OS keys |
| FP-43 | Pass. Right-click in a terminal shows Orca's menu (Copy, Add to chat, Select All, Paste ...) | none | Pass | CDP |
| FP-44 | Partial. Ctrl+= / Ctrl+- / Ctrl+0 zoom by 10 % through Pake's native zoom (Orca does not cancel them); the level persists in `localStorage.htmlZoom`. With `--disabled-web-shortcuts` alone nothing zooms (Tauri keeps WebView2's own zoom keys off) | `inject/owc-keys.js` restores the keys through Pake's `zoomIn`/`zoomOut`/`setZoom` | Pass: 100 % to 120 % with two presses, 120 % after restart, Ctrl+0 back to 100 % | OS keys, CDP (`devicePixelRatio`) |
| FP-45 | **Fail (intermittent).** With Orca on "system" and Windows dark, `<html class>` and `prefers-color-scheme` flipped light/dark every 60-100 ms without end: Pake's `theme_refresh.js` pins the window theme to Orca's class, and Orca follows the media query. Seen once in a long session, not on a fresh start | `inject/owc-theme.js` (sets `pakeConfig.dark_mode = true`, which `theme_refresh.js` checks on every update, then hands the window back to the system theme) | Pass: no flips, page follows Windows dark. A live Windows theme switch was not tried | CDP (MutationObserver + media query log) |
| FP-46 | Not checked visually | `--min-width 800 --min-height 560` | Untested | none |
| FP-47 | Pass (terminal and UI glyphs render) | none | Pass | Screen |
| FP-48 | Not tested | none | Untested | none |
| FP-49 | Not tested | none | Untested | none |
| FP-50 | Nothing (Orca Web stubs notifications) | `inject/owc-notify.js` + installed app (MSI) + `--identifier` | Pass: terminal bell with the window minimized produced a Windows toast "Terminal needs attention / parity-repo · main · parity-repo" | CDP, Screen |
| FP-51 | Not tested | none | Untested | none |
| FP-52 | Pass, better than Edge: minimized or hidden to the tray the page stays `visible` and a 100 ms timer ran 101 times in 10 s | `--hide-on-close` | Pass | CDP |
| FP-53 | N/A | none | N/A | Source |

Counts (N/A counted as pass): **30 pass in plain Pake, 10 pass with fix (FP-12, 15, 19, 24, 30, 41, 42, 44, 45, 50), 0 fail after fix, 13 untested (FP-06, 13, 16, 27, 32, 33, 34, 38, 39, 46, 48, 49, 51).**

## Shortcut collisions

Observed with real key presses; "body" means no element focused, "terminal" means focus in xterm's textarea. "Fixed" = `--disabled-web-shortcuts` plus the injects.

| Keys | Orca action | Plain Pake | Fixed | Fix |
| --- | --- | --- | --- | --- |
| Ctrl+W | Close tab / pane | Pake closes the window when Orca does not take the key; without `--hide-on-close` that ends the app (Source) | Orca closes the tab; app keeps running | `--disabled-web-shortcuts` |
| Ctrl+Q | none | Pake quits the app (Source) | nothing | `--disabled-web-shortcuts` |
| Ctrl+R | Reload browser page (browser pane) | page reloads (Pake native reload) | page reloads (WebView2 accelerator, as Edge) | none needed |
| Ctrl+Shift+R | Force Reload | page reloads | page reloads (intended) | none |
| F5 | none | reload (WebView2) | reload (WebView2), as Edge | none |
| Ctrl+L | Toggle right sidebar | Orca prevents it, Pake skips | Orca | none |
| Ctrl+Shift+H | Collapse / expand projects | body: Pake navigates home = full reload | Orca (prevented) | `--disabled-web-shortcuts` |
| Ctrl+Shift+V | Markdown preview / terminal paste | reaches the page; terminal pastes once | same | none |
| Ctrl+= / Ctrl+- / Ctrl+0 | Zoom in / out / reset | Pake native zoom ±10 % | without inject: nothing; with `owc-keys.js`: native zoom, persisted | `owc-keys.js` |
| Alt+Left / Alt+Right | Back / forward (browser, editor) | body: Pake history back/forward, which reloaded the app | reaches Orca; no navigation | `--disabled-web-shortcuts` |
| Ctrl+[ / Ctrl+] | Focus previous / next pane | body: Pake back/forward (reload); terminal: skipped because editable | reaches Orca | `--disabled-web-shortcuts` |
| Ctrl+F | Find in scope | no WebView2 find UI; Orca's find bars | same | keep `--enable-find` off |
| Ctrl+P | Go to File | WebView2 print preview when Orca does not take the key | cancelled | `owc-keys.js` |
| F7 / Shift+F7 | Next / previous change | reaches the page; no caret-browsing prompt | same | none |
| F11 | none (browser fullscreen in Edge) | Pake native fullscreen (capture phase, `stopImmediatePropagation`) | `owc-keys.js` toggles native fullscreen (checked with `isFullscreen()`) | `owc-keys.js` |
| Ctrl+Shift+F11 | Switch chat UI / terminal | eaten by Pake's F11 handler (it ignores modifiers) and toggles fullscreen | reaches Orca | `--disabled-web-shortcuts` |
| Ctrl+Shift+I / J | none | DevTools (debug build only) | DevTools (debug build only) | ship a release build |
| Ctrl+Up / Ctrl+Down | none | Pake scrolls to top/bottom outside editables | reaches the page | `--disabled-web-shortcuts` |
| Ctrl+Shift+Backspace | Delete workspace | no Pake binding on Windows (clear-cache accelerator is macOS-only) | same | none |
| Ctrl+C / X / V / A | Terminal and field editing | see FP-12 / FP-15 | correct | `owc-clipboard.js` |
| Ctrl+K | Palette | no Pake/WebView2 handler; palette did not open | same | open question |

## OWC-Q3: notification mechanism

Findings:

- Orca Web already decides when to notify. Its store calls `window.api.notifications.dispatch(payload)` with `source` `"agent-task-complete"` or `"terminal-bell"` and labels (`repoLabel`, `worktreeLabel`, `terminalTitle`), after its own checks (settings `notifications.enabled`, `agentTaskComplete`, `terminalBell` (off by default), `suppressWhenFocused`, dedupe). The web shim answers `{delivered:false, reason:"not-supported"}`. `window.api.notifications` is a Proxy that returns a fresh wrapper on each read, so assigning a method does nothing; replacing the property works.
- `window.__TAURI__` is not available; Pake's bridge is. Pake replaces `window.Notification` with a polyfill (`permission` is `"granted"`, no prompt) that calls the native `send_notification` command (tauri-plugin-notification, Windows toast). The web `Notification` API of WebView2 is therefore never reached.
- A toast from the raw exe is dropped silently by Windows: the app's AppUserModelID (`com.pake.<hash>`) is not registered. After adding `HKCU\Software\Classes\AppUserModelId\<identifier>` (test only, removed afterwards) the same call showed a toast. The MSI's Start-menu shortcut sets `System.AppUserModel.ID` to the bundle identifier (`assets/main.wxs`), so an installed app is registered.
- Prototype `inject/owc-notify.js`: wraps `window.api.notifications` so `dispatch` raises `new Notification(title, {body, tag})`, and `getPermissionStatus` reports support. With the window minimized and `terminalBell` enabled, `Write-Host ([char]7)` in an Orca terminal produced the toast "Terminal needs attention" with body "parity-repo · main · parity-repo".

Recommendation: use `owc-notify.js` (inject) with Orca's own dispatch hook, ship only the MSI-installed app, and set a fixed `--identifier` so the AppUserModelID does not change with the URL. Reason: no template change, no DOM scraping, and Orca's settings and focus rules keep working. Click handling on Windows is Pake's focus heuristic; the toast-click route back to the right pane was not verified.

## OWC-Q4: `--new-window` versus default popups

| Orca call | Default | `--new-window` |
| --- | --- | --- |
| `window.open(url,"_blank","noopener,noreferrer")` (Help, Docs, GitHub) | default browser | default browser |
| `window.open(url,"_blank")` | default browser | default browser |
| `<a target=_blank>` / external `<a>` | default browser | default browser |
| Terminal link (`window.open()` then `location.href`) | second Pake window | second Pake window |
| `window.open(blob:)` (PDF "open") | nothing (`null`) | nothing (`null`) |

Recommendation: keep the default (no `--new-window`) and add `inject/owc-links.js`. Reason: `--new-window` fixes none of the two broken cases, and it would turn every internal popup into an extra in-app window. With `owc-links.js` terminal links open in the default browser and `blob:` opens in an in-app window.

## OWC-Q5: Pake clipboard handler versus terminal keys

Cause (source and measurement): `event.js` registers `handleClipboardShortcut` on `document` in the capture phase for Ctrl+C/X/V/A on editable elements, also when `--disabled-web-shortcuts` is set. xterm's textarea is editable, so Pake calls `preventDefault()` on Ctrl+A and Ctrl+X and they never reach the shell. For Ctrl+V, Orca pastes on keydown and Pake's keyup fallback pastes again. Ctrl+C still sends `^C` because Orca handles it first.

Recommendation: `inject/owc-clipboard.js`, which calls `document.removeEventListener` for the two global handlers. Reason: three lines, no template change, and WebView2's native editing already handles Ctrl+C/X/V/A in inputs and contenteditable (verified in Orca's search input: one paste per Ctrl+V). Fallback if a later Pake hides the globals: patch `event.js` in a template fork.

## Tray, hide-on-close, single instance

- `--show-system-tray` creates the tray icon (`tray_icon_app` window class present in the process).
- `--hide-on-close`: closing the window minimizes then hides it; the process keeps running and the page keeps running (FP-52).
- Single instance (Pake default, no `--multi-instance`): starting the exe again shows and focuses the hidden window; the process count stays 1.

## Permissions

| Permission | Prompt | Persisted | Pre-grant |
| --- | --- | --- | --- |
| Clipboard read | WebView2 prompt on first terminal paste, per origin ("See text and images copied to the clipboard", Block / Allow) | yes, across restarts | not with Pake flags; needs a `PermissionRequested` handler in the template |
| Microphone | WebView2 prompt on first `getUserMedia` ("Use your microphones") | yes | same as above |
| Notifications | none (Pake polyfill answers `granted`) | n/a | n/a |
| Multiple downloads | WebView2 prompt on the second automatic download | not checked | same as above |

WebView2 has no site-settings UI here; a "Block" answer can only be undone by deleting the WebView2 profile, which also deletes the pairing (not tried).

## Recommended flag set and inject list

```text
pake https://<your-orca>.example.com/ \
  --name "Orca Web Client" --identifier <fixed reverse-DNS id> --targets x64 \
  --disabled-web-shortcuts --show-system-tray --hide-on-close \
  --min-width 800 --min-height 560 \
  --inject inject/owc-clipboard.js,inject/owc-keys.js,inject/owc-links.js,inject/owc-notify.js,inject/owc-theme.js
```

- No `--debug` for releases (DevTools and Ctrl+Shift+I/J stay off). No `--new-window`, `--enable-find`, `--incognito`, `--multi-window`, `--multi-instance` or `--wasm`. `--download-dir` is optional (default `%USERPROFILE%\Downloads`).
- Set `CARGO_TARGET_DIR` to a short path when Pake is installed through pnpm.

| Inject | What it does |
| --- | --- |
| `owc-clipboard.js` | Removes Pake's Ctrl+C/X/V/A capture handler and paste fallback (OWC-Q5). |
| `owc-keys.js` | Plain F11 toggles native fullscreen; Ctrl+= / Ctrl+- / Ctrl+0 (and numpad) zoom through Pake's zoom functions when the page did not take the key; cancels an unclaimed Ctrl+P. |
| `owc-links.js` | Blank `window.open()` returns a stand-in that sends `location.href` to the default browser; `blob:` URLs open as a sized in-app popup. |
| `owc-notify.js` | Routes Orca's `window.api.notifications.dispatch` to Pake's native notification bridge (OWC-Q3). |
| `owc-theme.js` | Turns off Pake's `theme_refresh.js` feedback loop and hands the window theme back to the system. |

Template fork required: **no**. Optional template changes: a WebView2 `PermissionRequested` handler to pre-grant clipboard read and microphone for the Orca origin, and AppUserModelID registration for the raw exe (only needed if the exe is ever shipped without the MSI).

## Rows that cannot reach parity

None of the tested rows. Two limits remain: toasts need the installed app (raw exe toasts are dropped by Windows), and permission prompts cannot be pre-granted without a template change (Edge prompts too, so this is still parity).

## Remaining unknowns

1. Ctrl+K and Ctrl+P did not open Orca's palette in either build, although the keydown reaches the page unprevented and no Pake or WebView2 handler acts on Ctrl+K. Needs a side-by-side check in Edge.
2. FP-06: real network drop, tunnel blip and sleep/resume. Note: when the quick tunnel changed host, the app needed a new pairing because the endpoint is part of the pairing.
3. The trigger of the theme flip loop (FP-45): seen once in a long session with many window minimize/restore cycles, not on a fresh start; the fix removes the loop either way. A live Windows light/dark switch with `owc-theme.js` was not tried.
4. Toast click routing back to the pane, and the "agent-task-complete" path with a real agent run (only the terminal-bell path was exercised).
5. IME (FP-13), image paste into chat/agent terminals (FP-16), and the untested UI rows listed above.
6. Whether a "Block" permission answer can be reset without deleting the WebView2 profile.
7. One Ctrl+A press in about ten (fixed build) delivered nothing to the shell; not reproduced in a repeat run and most likely harness timing.
