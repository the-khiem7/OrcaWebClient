---
baseline_schema: "3.1.0"
pack: "orca-desktop"
document: "hallucination"
status: "active"
updated: "2026-12-15"
code_ref: "3f4e090"
---

# Orca Desktop: open questions and decisions

## Entry index

| ID | About | Status | Related |
|---|---|---|---|
| OD-D1 | Windows x64 is the only target | closed | OD-D2 |
| OD-D2 | Portable `.exe` from `--keep-binary`, no installer | closed | OD-D1 |
| OD-D3 | App name, bundle identifier, executable name | closed | |
| OD-D4 | Pake web shortcuts disabled | closed | OD-D14 |
| OD-D5 | External links open in the default browser, Orca server pages stay in the app | closed | OD-D11, OD-D13 |
| OD-D6 | Native extras: tray with hide-on-close, notifications; exclusions | closed | OD-D12 |
| OD-D7 | Repo docs and launcher UI in English | closed | |
| OD-D8 | Spikes run on a throwaway runtime and quick tunnel, real tunnel only in Phase 8 | closed | |
| OD-D9 | Cloudflare Access support is designed from documentation and marked not verified | closed | OD-D11 |
| OD-D10 | One build for any tunnel URL: approach B, local launcher plus inject | closed | OD-Q1, OD-D2, OD-D11 |
| OD-D11 | Link rule decided at runtime by the inject; external links through the launcher-origin bridge | closed | OD-Q2, OD-D5, OD-D9 |
| OD-D12 | Notifications through Orca Web's dispatch hook, the bridge and a per-user toast identity | closed | OD-Q3, OD-D2, OD-D6 |
| OD-D13 | Default popup handling plus the link inject, no `--new-window` | closed | OD-Q4, OD-D5 |
| OD-D14 | Pake's clipboard handler removed by an inject | closed | OD-Q5, OD-D4 |
| OD-D15 | App icon is an original drawing | closed | |
| OD-D16 | Pinned versions and the final flag set | closed | OD-D12 |
| OD-D17 | Lesson: one click opened the browser twice from the rich Markdown editor | closed | OD-D11 |
| OD-D18 | Lesson: unclaimed Ctrl+Shift+P opened the Windows print dialog | closed | |
| OD-D19 | Lesson: Alt+Left went back to the launcher | closed | OD-D10 |
| OD-D20 | Lesson: Ctrl+K and Ctrl+P open no palette in this web build, in Edge too | closed | |
| OD-D21 | Lesson: the app window ignores a minimized start | closed | |
| OD-D22 | Lesson: the real runtime offers a browser tab, so FP-34 was testable there | closed | |
| OD-D23 | Lesson: `orca pair` adds the device when the link is created | closed | OD-D9 |

## Open questions

None.

## Closed decisions

All entries below were set in the product brief for this pack, dated 2026-12-15. Why-lines marked `[user]` are the reasons the brief gave. A line marked `[agent]` was written while building the pack and is not confirmed.

### OD-D1: Windows x64 is the only target

- Decision: build and support Windows x64 only. Decided: product brief, 2026-12-15.
- Why: it is the only target platform required [user].
- What breaks if ignored: macOS and Linux builds and tests add toolchain work with no consumer.

### OD-D2: the deliverable is a portable `.exe`

- Decision: ship Pake's `--keep-binary` output as a portable runnable `.exe`. No MSI and no NSIS installer. Decided: product brief, 2026-12-15.
- Why: a portable executable needs no install step and the user wants nothing more [user].

### OD-D3: names

- Decision: app name `Orca Desktop`, bundle identifier `vn.id.duykhiem.orcadesktop`, executable `Orca Desktop.exe`. Decided: product brief, 2026-12-15.
- Why: product naming choice [user].

### OD-D4: Pake web shortcuts are disabled

- Decision: pass `--disabled-web-shortcuts` so Orca Web keybindings win. Decided: product brief, 2026-12-15.
- Why: Pake's Ctrl+W, R, L, Q, F11 and zoom handlers collide with Orca Web bindings listed in inventory section 3 [user].
- What breaks if ignored: Orca Web shortcuts such as close-tab or terminal keys are swallowed by the shell.
- Note: the flag does not disable the clipboard handler, handled by OD-D14 [agent].

### OD-D5: link routing

- Decision: external links (GitHub, docs, anything off the Orca server and its Access login) open in the default browser. Orca server pages stay in the app. Decided: product brief, 2026-12-15.
- Why: keeps the shell a single-purpose window and sends unrelated sites to the user's browser, with the target list in inventory section 4 [user].

### OD-D6: native extras and exclusions

- Decision: add a system tray icon with hide-on-close, and native Windows notifications when an agent finishes or needs attention. Out of scope: global activation shortcut, multiple windows, `orca://` protocol handler, installer. Decided: product brief, 2026-12-15.
- Why: these are the native features worth adding beyond browser parity [user]. The notification mechanism is OD-D12.

### OD-D7: English

- Decision: repo docs and launcher UI are in English. Decided: product brief, 2026-12-15.
- Why: product language choice [user].

### OD-D8: spikes use throwaway infrastructure

- Decision: spikes run against a separate Orca runtime started with `orca serve` under its own profile (`ORCA_USER_DATA_PATH` set to a throwaway folder), exposed through a temporary Cloudflare quick tunnel (`cloudflared tunnel --url`, `*.trycloudflare.com`). A real tunnel and runtime are used only in Phase 8. Decided: product brief, 2026-12-15.
- Why: pairing a new device to a real runtime is a sensitive action [user].
- What breaks if ignored: an experimental build gets paired to a real runtime and holds a live device token.

### OD-D9: Access support without a live Access application

- Decision: design Cloudflare Access support from documentation: `*.cloudflareaccess.com` and identity-provider pages stay inside the app and the `CF_Authorization` cookie persists. Mark it as not verified against a live Access application. Decided: product brief, 2026-12-15.
- Why: no Access-protected test tunnel is available [user].
- What breaks if ignored: a claim of verified Access support without a test would hide a login loop or lost cookie from users.

## Decisions from the spikes and the build

Entries OD-D10 to OD-D14 close the open questions with the choices of the product brief, after the launcher spike (`docs/spikes/launcher.md`) and the parity spike (`docs/spikes/pake-parity.md`). OD-D15 and OD-D16 were made while building the app (`app/`); their Why lines are `[agent]`. OD-D17 to OD-D20 are lessons from the parity run (`docs/parity-checklist.md`).

### OD-D10: one build for any tunnel URL is approach B

- Decision: ship one build whose first page is a packaged launcher at `http://tauri.localhost` (server list, last-server auto-open with a 1.2 s countdown that Escape cancels, Switch server by Ctrl+Alt+Shift+S and a bottom-centre tab), and inject the app's scripts into every remote page. Decided: product brief, 2026-12-15.
- Closes OD-Q1.
- Why: it is the only option that serves any tunnel URL without a rebuild or a template fork; the spike showed the inject runs on the remote origin, and pairing, WebSocket, terminal, downloads, microphone, clipboard and per-origin storage work there [user].
- What breaks if ignored: a per-URL build needs Rust, MSVC and an 8 to 9 minute build on the user's machine for every new tunnel host.
- Rejected: A (one build per URL) - a rebuild per URL; kept only as a fallback [user].
- Rejected: C (fixed origin, pairing code only) - client and runtime version skew, and a quick-tunnel host changes [user].
- Rejected: D (fork Pake's Rust template) - a Rust fork to rebase on every Pake release; not needed because the bridge covers IPC [user].
- Consequence: remote pages get no Tauri IPC in a local build, so every native call goes through a hidden `bridge.html` frame on the launcher origin (open in the default browser, toast, fullscreen, zoom), which accepts messages only from its parent and rate-limits each operation [agent].

### OD-D11: link rule decided at runtime by the inject

- Decision: build with no `--safe-domain`, `--internal-url-regex` or `--force-internal-navigation`. The inject keeps in the app the current host, the host the launcher approved (`window.name` marker), `*.cloudflareaccess.com`, `accounts.google.com`, `login.microsoftonline.com`, `login.live.com`, `*.okta.com`, `*.oktapreview.com`, `*.okta-emea.com` and `github.com` under `/login`, `/session`, `/sessions`; every other http(s) link, Ctrl+click, middle click, `mailto:` and `tel:` go to the default browser through the bridge. Decided: product brief, 2026-12-15.
- Closes OD-Q2.
- Why: Pake's flags are fixed at build time and none gives "saved host and Access in the app, everything else outside" for user-entered hosts; Pake's own click matcher is built before an inject runs, so the inject must decide first in the window capture phase [user].
- What breaks if ignored: with no flags, Access team-domain links go nowhere and every other quick tunnel opens in the app; with `--force-internal-navigation` GitHub and docs open inside the app (against OD-D5).
- Rule code: `app/inject/od-rule.js`, unit tests `app/test/rule.test.mjs` (7 tests).

### OD-D12: notifications through Orca's hook, the bridge and a per-user toast identity

- Decision: the inject replaces Orca Web's `window.api.notifications.dispatch` and sends each notification through the bridge to Pake's `send_notification`. At every start the app registers its own AppUserModelID for the current user: `HKCU\Software\Classes\AppUserModelId\vn.id.duykhiem.orcadesktop` with `DisplayName` and `IconUri`, and the icon file `%LOCALAPPDATA%\vn.id.duykhiem.orcadesktop\toast-icon.png`. This is a small patch to Pake's template (`app/patches/od_toast.rs` plus one call in `run_app()`), applied by `app/build.ps1` against pinned pake-cli 3.22.0. Decided: product brief (preference order: the app registers itself, else a build-time template patch, else a launcher button), 2026-12-15.
- Closes OD-Q3.
- Why: Windows drops toasts from an exe whose AppUserModelID is not registered, and the deliverable has no installer (OD-D2); the launcher page and remote pages have no IPC command that writes the registry, so the registration has to run in the app's own Rust code at start [agent].
- What breaks if ignored: the portable exe shows no toast at all, silently.
- Rejected: shipping only the MSI-installed app (the parity spike's recommendation) - conflicts with OD-D2 [user].
- Rejected: a one-click "Enable notifications" action in the launcher - the brief puts it last, and the start-up registration needs no user step [user].
- Evidence: a terminal bell with the window minimized raised the toast "Orca Desktop / Terminal needs attention / parity-repo · main · parity-repo" from the portable exe (`docs/parity-checklist.md`, FP-50).
- Removal for a user: delete that registry key and folder (`README.md`, Notifications).

### OD-D13: default popup handling plus the link inject

- Decision: no `--new-window`. The inject turns a blank `window.open()` (xterm terminal links) into a stand-in whose `location.href` follows the link rule, opens `blob:` URLs as a sized in-app popup, and sends external `window.open` targets to the default browser. Decided: product brief, 2026-12-15.
- Closes OD-Q4.
- Why: `--new-window` fixes neither broken case (terminal links, `blob:` PDF open) and would turn every internal popup into an extra window, against OD-D6 [user].

### OD-D14: Pake's clipboard handler removed by an inject

- Decision: `app/inject/od-clipboard.js` removes Pake's `handleClipboardShortcut` (keydown) and `handleClipboardPasteFallback` (keyup) listeners. Decided: product brief, 2026-12-15.
- Closes OD-Q5.
- Why: Pake swallowed terminal Ctrl+A and Ctrl+X and pasted twice on Ctrl+V; WebView2's native editing already handles the keys in inputs [user].
- What breaks if ignored: the shell receives no Ctrl+A/Ctrl+X and every Ctrl+V pastes twice.
- Fallback if a later Pake hides those globals: patch `event.js` in the template, in the same way as OD-D12 [agent].

### OD-D15: the app icon is an original drawing

- Decision: `app/icons/make-icon.ps1` draws the icon (a white fin over two wave lines on a blue rounded square) and writes `icon.ico`, `tray.ico` and `toast-icon.png`. Decided: during the build, 2026-12-15.
- Why: no licence file for Orca's artwork was found next to the Orca assets, so reusing the Orca logo could not be confirmed as allowed [agent].

### OD-D16: pinned versions and the final flag set

- Decision: `app/package.json` pins `pake-cli` to exactly `3.22.0` (Tauri 2.12.7, tauri-plugin-notification 2.8.1 from its template); `app/build.ps1` stops on any other installed version and on missing patch anchors. Flags (`app/pake.config.json`): name `Orca Desktop`, identifier `vn.id.duykhiem.orcadesktop`, `disabledWebShortcuts`, `showSystemTray` with `app/icons/tray.ico`, `hideOnClose`, `minWidth` 800, `minHeight` 560, `keepBinary`, `targets` x64, 1280x800, injects `od-rule`, `od-bridge`, `od-links`, `od-switch`, `od-keys`, `od-clipboard`, `od-notify`, `od-theme` in that order. Off: `--new-window`, `--enable-find`, `--incognito`, `--multi-window`, `--multi-instance`, `--debug`. Build toolchain seen: Node 24.13.1, pnpm 11.3.0, Rust 1.100.1 MSVC, Visual Studio Build Tools 2022. Decided: during the build, 2026-12-15.
- Why: the toast patch is written against one template version, so an unpinned upgrade could build without it and lose toasts silently [agent].
- Build facts: `CARGO_TARGET_DIR=%LOCALAPPDATA%\od-target` (the pnpm path overflows MAX_PATH, LNK1104); `.npmrc` `package-import-method=copy` so patching the installed template does not edit a shared store file; Pake also writes an MSI, which `build.ps1` deletes. A rebuild after an inject change took about 8 minutes.

### OD-D17: lesson, one click opened the browser twice

- What was believed: stopping the click in the window capture phase is enough to own a link.
- What disproved it: in Orca's rich Markdown editor one click on a link produced two bridge calls, because the editor opens links from its own handler (`window.open`) as well as through the click; Edge on the same click navigated the Orca tab itself to the link.
- Fix: `od-links.js` opens the same URL at most once within one second. Verified: one bridge call per click (FP-21) [agent].

### OD-D18: lesson, unclaimed Ctrl+Shift+P opened the Windows print dialog

- What was believed: cancelling an unclaimed Ctrl+P covers WebView2's print accelerators.
- What disproved it: Ctrl+Shift+P on the page body opened the system "Print" dialog, which blocked the page until dismissed.
- Fix: `od-keys.js` cancels unclaimed Ctrl+P and Ctrl+Shift+P. Verified: no dialog on the rebuilt app (FP-41) [agent].

### OD-D19: lesson, Alt+Left went back to the launcher

- What was believed: with `--disabled-web-shortcuts`, Alt+Left reaches only Orca.
- What disproved it: on the page body WebView2's own Back accelerator still ran and went to the launcher page, because the launcher was in the window's history.
- Fix: the launcher and Switch server navigate with `location.replace`, so the history holds only the current page (`history.length` 1); Alt+Left now stays on the server (FP-42) [agent].

### OD-D20: lesson, Ctrl+K and Ctrl+P open no palette in this web build

- What was believed (parity spike open item): the palette not opening on Ctrl+K or Ctrl+P was a defect of the shell.
- What disproved it: the same tunnel in Edge with a separate profile behaves the same: the keydown reaches the page, is not prevented, and no overlay opens, with real key presses and with CDP keys, from the sidebar, the body and the file tree. The palette opens from the sidebar Search button in both.
- Consequence: not a shell defect; rechecked on the Orca Web build of the real tunnel in OD-P8 (OD-P8 section of `docs/parity-checklist.md`): Ctrl+K from the page body opened no palette there either [agent].

### OD-D21: lesson, the app window ignores a minimized start

- What was believed: `Start-Process -WindowStyle Minimized` starts the app minimized, so a test run never shows a window.
- What disproved it: the Tauri window opened normal (not iconic, visible) behind other windows, although it did not take the foreground. Later in the same run it was found not minimized again and its viewport had changed (1,119 x 699 CSS px at first, 1,306 x 737 later), so coordinates measured earlier clicked the wrong controls.
- Fix: minimize the window after the start with `ShowWindow(handle, SW_SHOWMINNOACTIVE)` (7), which does not activate it, and check `IsIconic` and the viewport size before any coordinate click; read `innerWidth` and the screenshot size again after every window state change [agent].

### OD-D22: lesson, the real runtime offers a browser tab

- What was believed: this web client build shows no runtime browser tab (OD-P7, FP-34 untestable, in Edge too).
- What disproved it: on the real runtime the new-tab menu has a browser item and a tab for `https://example.com` got its page title. The pane is a remote browser stream rendered by the runtime; the first load showed "Browser stream timed out" and one click on Reconnect rendered the page. The throwaway runtime probably lacked the browser backend.
- Consequence: FP-34 is a pass on the real tunnel (`docs/parity-checklist.md`, OD-P8). Whether the stream timeout recurs on a first load was not measured [agent].

### OD-D23: lesson, `orca pair` adds the device when the link is created

- What was believed: a device exists only after the app uses the link.
- What disproved it: `orca pair devices` listed a new device (3 to 4) right after `orca pair --json`, before the link was pasted anywhere, and its id is inside the link's code (`pairedDeviceId`). An unused link therefore leaves a device behind.
- Consequence: record the count before creating a link and revoke that device with `orca pair revoke <id>` at the end, even when the link was never used. The README's `orca pair` step has the same effect [agent].
