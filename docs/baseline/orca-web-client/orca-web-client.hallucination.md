---
baseline_schema: "3.1.0"
pack: "orca-web-client"
document: "hallucination"
status: "active"
updated: "2026-12-31"
code_ref: "6f9716e"
---

# Orca Web Client: open questions and decisions

## Entry index

| ID | About | Status | Related |
|---|---|---|---|
| OWC-D1 | Windows x64 is the only target | closed | OWC-D2 |
| OWC-D2 | Portable `.exe` from `--keep-binary`, no installer | closed | OWC-D1 |
| OWC-D3 | App name, bundle identifier, executable name | closed | |
| OWC-D4 | Pake web shortcuts disabled | closed | OWC-D14 |
| OWC-D5 | External links open in the default browser, Orca server pages stay in the app | closed | OWC-D11, OWC-D13 |
| OWC-D6 | Native extras: tray with hide-on-close, notifications; exclusions | closed | OWC-D12 |
| OWC-D7 | Repo docs and launcher UI in English | closed | |
| OWC-D8 | Spikes run on a throwaway runtime and quick tunnel, real tunnel only in Phase 8 | closed | |
| OWC-D9 | Cloudflare Access support is designed from documentation and marked not verified | closed | OWC-D11 |
| OWC-D10 | One build for any tunnel URL: approach B, local launcher plus inject | closed | OWC-Q1, OWC-D2, OWC-D11 |
| OWC-D11 | Link rule decided at runtime by the inject; external links through the launcher-origin bridge | closed | OWC-Q2, OWC-D5, OWC-D9 |
| OWC-D12 | Notifications through Orca Web's dispatch hook, the bridge and a per-user toast identity | closed | OWC-Q3, OWC-D2, OWC-D6 |
| OWC-D13 | Default popup handling plus the link inject, no `--new-window` | closed | OWC-Q4, OWC-D5 |
| OWC-D14 | Pake's clipboard handler removed by an inject | closed | OWC-Q5, OWC-D4 |
| OWC-D15 | App icon is an original drawing | closed | |
| OWC-D16 | Pinned versions and the final flag set | closed | OWC-D12 |
| OWC-D17 | Lesson: one click opened the browser twice from the rich Markdown editor | closed | OWC-D11 |
| OWC-D18 | Lesson: unclaimed Ctrl+Shift+P opened the Windows print dialog | closed | |
| OWC-D19 | Lesson: Alt+Left went back to the launcher | closed | OWC-D10 |
| OWC-D20 | Lesson: Ctrl+K and Ctrl+P open no palette in this web build, in Edge too | closed | |
| OWC-D21 | Lesson: the app window ignores a minimized start | closed | |
| OWC-D22 | Lesson: the real runtime offers a browser tab, so FP-34 was testable there | closed | |
| OWC-D23 | Lesson: `orca pair` adds the device when the link is created | closed | OWC-D9 |
| OWC-D24 | Product name Orca Web Client | closed | OWC-D3 |
| OWC-D25 | App icon mark "wave into fin" | closed | OWC-D15 |
| OWC-D26 | Lesson: the exe carried build-machine paths | closed | OWC-D16 |
| OWC-D27 | Lesson: notifications kept the earlier icon | closed | OWC-D25 |
| OWC-D28 | Launcher redesign: centred card, with the https fix, the add preview and bulleted causes borrowed | closed | OWC-D10, OWC-D29 |
| OWC-D29 | Launcher: in-page dialog, inline rename and remove with undo instead of `prompt()` and `confirm()` | closed | OWC-D28 |
| OWC-D30 | Launcher: reachability dot words, never "Online" or "Connected" | closed | OWC-D28 |
| OWC-D31 | Launcher: pinned servers first, search only above 8 servers | closed | OWC-D28 |
| OWC-D32 | Launcher: auto-open countdown of 2 s | closed | OWC-D10 |

## Open questions

None.

## Closed decisions

All entries below were set in the product brief for this pack, dated 2026-12-15. Why-lines marked `[user]` are the reasons the brief gave. A line marked `[agent]` was written while building the pack and is not confirmed.

### OWC-D1: Windows x64 is the only target

- Decision: build and support Windows x64 only. Decided: product brief, 2026-12-15.
- Why: it is the only target platform required [user].
- What breaks if ignored: macOS and Linux builds and tests add toolchain work with no consumer.

### OWC-D2: the deliverable is a portable `.exe`

- Decision: ship Pake's `--keep-binary` output as a portable runnable `.exe`. No MSI and no NSIS installer. Decided: product brief, 2026-12-15.
- Why: a portable executable needs no install step and the user wants nothing more [user].

### OWC-D3: names

- Decision: app name `Orca Web Client`, bundle identifier `vn.id.duykhiem.orca.webclient`, executable `Orca Web Client.exe`. Decided: product brief, 2026-12-15.
- Why: product naming choice [user].

### OWC-D4: Pake web shortcuts are disabled

- Decision: pass `--disabled-web-shortcuts` so Orca Web keybindings win. Decided: product brief, 2026-12-15.
- Why: Pake's Ctrl+W, R, L, Q, F11 and zoom handlers collide with Orca Web bindings listed in inventory section 3 [user].
- What breaks if ignored: Orca Web shortcuts such as close-tab or terminal keys are swallowed by the shell.
- Note: the flag does not disable the clipboard handler, handled by OWC-D14 [agent].

### OWC-D5: link routing

- Decision: external links (GitHub, docs, anything off the Orca server and its Access login) open in the default browser. Orca server pages stay in the app. Decided: product brief, 2026-12-15.
- Why: keeps the shell a single-purpose window and sends unrelated sites to the user's browser, with the target list in inventory section 4 [user].

### OWC-D6: native extras and exclusions

- Decision: add a system tray icon with hide-on-close, and native Windows notifications when an agent finishes or needs attention. Out of scope: global activation shortcut, multiple windows, `orca://` protocol handler, installer. Decided: product brief, 2026-12-15.
- Why: these are the native features worth adding beyond browser parity [user]. The notification mechanism is OWC-D12.

### OWC-D7: English

- Decision: repo docs and launcher UI are in English. Decided: product brief, 2026-12-15.
- Why: product language choice [user].

### OWC-D8: spikes use throwaway infrastructure

- Decision: spikes run against a separate Orca runtime started with `orca serve` under its own profile (`ORCA_USER_DATA_PATH` set to a throwaway folder), exposed through a temporary Cloudflare quick tunnel (`cloudflared tunnel --url`, `*.trycloudflare.com`). A real tunnel and runtime are used only in Phase 8. Decided: product brief, 2026-12-15.
- Why: pairing a new device to a real runtime is a sensitive action [user].
- What breaks if ignored: an experimental build gets paired to a real runtime and holds a live device token.

### OWC-D9: Access support without a live Access application

- Decision: design Cloudflare Access support from documentation: `*.cloudflareaccess.com` and identity-provider pages stay inside the app and the `CF_Authorization` cookie persists. Mark it as not verified against a live Access application. Decided: product brief, 2026-12-15.
- Why: no Access-protected test tunnel is available [user].
- What breaks if ignored: a claim of verified Access support without a test would hide a login loop or lost cookie from users.

## Decisions from the spikes and the build

Entries OWC-D10 to OWC-D14 close the open questions with the choices of the product brief, after the launcher spike (`docs/spikes/launcher.md`) and the parity spike (`docs/spikes/pake-parity.md`). OWC-D15 and OWC-D16 were made while building the app (`app/`); their Why lines are `[agent]`. OWC-D17 to OWC-D20 are lessons from the parity run (`docs/parity-checklist.md`).

### OWC-D10: one build for any tunnel URL is approach B

- Decision: ship one build whose first page is a packaged launcher at `http://tauri.localhost` (server list, last-server auto-open with a 1.2 s countdown that Escape cancels, Switch server by Ctrl+Alt+Shift+S and a bottom-centre tab), and inject the app's scripts into every remote page. Decided: product brief, 2026-12-15.
- Closes OWC-Q1.
- Why: it is the only option that serves any tunnel URL without a rebuild or a template fork; the spike showed the inject runs on the remote origin, and pairing, WebSocket, terminal, downloads, microphone, clipboard and per-origin storage work there [user].
- What breaks if ignored: a per-URL build needs Rust, MSVC and an 8 to 9 minute build on the user's machine for every new tunnel host.
- Rejected: A (one build per URL) - a rebuild per URL; kept only as a fallback [user].
- Rejected: C (fixed origin, pairing code only) - client and runtime version skew, and a quick-tunnel host changes [user].
- Rejected: D (fork Pake's Rust template) - a Rust fork to rebase on every Pake release; not needed because the bridge covers IPC [user].
- Superseded in part: the countdown is 2 s since the launcher redesign (OWC-D32).
- Consequence: remote pages get no Tauri IPC in a local build, so every native call goes through a hidden `bridge.html` frame on the launcher origin (open in the default browser, toast, fullscreen, zoom), which accepts messages only from its parent and rate-limits each operation [agent].

### OWC-D11: link rule decided at runtime by the inject

- Decision: build with no `--safe-domain`, `--internal-url-regex` or `--force-internal-navigation`. The inject keeps in the app the current host, the host the launcher approved (`window.name` marker), `*.cloudflareaccess.com`, `accounts.google.com`, `login.microsoftonline.com`, `login.live.com`, `*.okta.com`, `*.oktapreview.com`, `*.okta-emea.com` and `github.com` under `/login`, `/session`, `/sessions`; every other http(s) link, Ctrl+click, middle click, `mailto:` and `tel:` go to the default browser through the bridge. Decided: product brief, 2026-12-15.
- Closes OWC-Q2.
- Why: Pake's flags are fixed at build time and none gives "saved host and Access in the app, everything else outside" for user-entered hosts; Pake's own click matcher is built before an inject runs, so the inject must decide first in the window capture phase [user].
- What breaks if ignored: with no flags, Access team-domain links go nowhere and every other quick tunnel opens in the app; with `--force-internal-navigation` GitHub and docs open inside the app (against OWC-D5).
- Rule code: `app/inject/owc-rule.js`, unit tests `app/test/rule.test.mjs` (7 tests).

### OWC-D12: notifications through Orca's hook, the bridge and a per-user toast identity

- Decision: the inject replaces Orca Web's `window.api.notifications.dispatch` and sends each notification through the bridge to Pake's `send_notification`. At every start the app registers its own AppUserModelID for the current user: `HKCU\Software\Classes\AppUserModelId\vn.id.duykhiem.orca.webclient` with `DisplayName` and `IconUri`, and the icon file `%LOCALAPPDATA%\vn.id.duykhiem.orca.webclient\toast-icon.png`. This is a small patch to Pake's template (`app/patches/owc_toast.rs` plus one call in `run_app()`), applied by `app/build.ps1` against pinned pake-cli 3.22.0. Decided: product brief (preference order: the app registers itself, else a build-time template patch, else a launcher button), 2026-12-15.
- Closes OWC-Q3.
- Why: Windows drops toasts from an exe whose AppUserModelID is not registered, and the deliverable has no installer (OWC-D2); the launcher page and remote pages have no IPC command that writes the registry, so the registration has to run in the app's own Rust code at start [agent].
- What breaks if ignored: the portable exe shows no toast at all, silently.
- Rejected: shipping only the MSI-installed app (the parity spike's recommendation) - conflicts with OWC-D2 [user].
- Rejected: a one-click "Enable notifications" action in the launcher - the brief puts it last, and the start-up registration needs no user step [user].
- Evidence: a terminal bell with the window minimized raised the toast "Orca Web Client / Terminal needs attention / parity-repo · main · parity-repo" from the portable exe (`docs/parity-checklist.md`, FP-50).
- Removal for a user: delete that registry key and folder (`README.md`, Notifications).

### OWC-D13: default popup handling plus the link inject

- Decision: no `--new-window`. The inject turns a blank `window.open()` (xterm terminal links) into a stand-in whose `location.href` follows the link rule, opens `blob:` URLs as a sized in-app popup, and sends external `window.open` targets to the default browser. Decided: product brief, 2026-12-15.
- Closes OWC-Q4.
- Why: `--new-window` fixes neither broken case (terminal links, `blob:` PDF open) and would turn every internal popup into an extra window, against OWC-D6 [user].

### OWC-D14: Pake's clipboard handler removed by an inject

- Decision: `app/inject/owc-clipboard.js` removes Pake's `handleClipboardShortcut` (keydown) and `handleClipboardPasteFallback` (keyup) listeners. Decided: product brief, 2026-12-15.
- Closes OWC-Q5.
- Why: Pake swallowed terminal Ctrl+A and Ctrl+X and pasted twice on Ctrl+V; WebView2's native editing already handles the keys in inputs [user].
- What breaks if ignored: the shell receives no Ctrl+A/Ctrl+X and every Ctrl+V pastes twice.
- Fallback if a later Pake hides those globals: patch `event.js` in the template, in the same way as OWC-D12 [agent].

### OWC-D15: the app icon is an original drawing

- Decision: the app icon is an original drawing made for this project; the mark itself is set by OWC-D25. Decided: during the build, 2026-12-15.
- Why: no licence file for Orca's artwork was found next to the Orca assets, so reusing the Orca logo could not be confirmed as allowed [agent].

### OWC-D16: pinned versions and the final flag set

- Decision: `app/package.json` pins `pake-cli` to exactly `3.22.0` (Tauri 2.12.7, tauri-plugin-notification 2.8.1 from its template); `app/build.ps1` stops on any other installed version and on missing patch anchors. Flags (`app/pake.config.json`): name `Orca Web Client`, identifier `vn.id.duykhiem.orca.webclient`, `disabledWebShortcuts`, `showSystemTray` with `app/icons/tray.ico`, `hideOnClose`, `minWidth` 800, `minHeight` 560, `keepBinary`, `targets` x64, 1280x800, injects `owc-rule`, `owc-bridge`, `owc-links`, `owc-switch`, `owc-keys`, `owc-clipboard`, `owc-notify`, `owc-theme` in that order. Off: `--new-window`, `--enable-find`, `--incognito`, `--multi-window`, `--multi-instance`, `--debug`. Build toolchain seen: Node 24.13.1, pnpm 11.3.0, Rust 1.100.1 MSVC, Visual Studio Build Tools 2022. Decided: during the build, 2026-12-15.
- Why: the toast patch is written against one template version, so an unpinned upgrade could build without it and lose toasts silently [agent].
- Build facts: `CARGO_TARGET_DIR=%LOCALAPPDATA%\owc-target` (the pnpm path overflows MAX_PATH, LNK1104); `.npmrc` `package-import-method=copy` so patching the installed template does not edit a shared store file; Pake also writes an MSI, which `build.ps1` deletes. A rebuild after an inject change took about 8 minutes.

### OWC-D17: lesson, one click opened the browser twice

- What was believed: stopping the click in the window capture phase is enough to own a link.
- What disproved it: in Orca's rich Markdown editor one click on a link produced two bridge calls, because the editor opens links from its own handler (`window.open`) as well as through the click; Edge on the same click navigated the Orca tab itself to the link.
- Fix: `owc-links.js` opens the same URL at most once within one second. Verified: one bridge call per click (FP-21) [agent].

### OWC-D18: lesson, unclaimed Ctrl+Shift+P opened the Windows print dialog

- What was believed: cancelling an unclaimed Ctrl+P covers WebView2's print accelerators.
- What disproved it: Ctrl+Shift+P on the page body opened the system "Print" dialog, which blocked the page until dismissed.
- Fix: `owc-keys.js` cancels unclaimed Ctrl+P and Ctrl+Shift+P. Verified: no dialog on the rebuilt app (FP-41) [agent].

### OWC-D19: lesson, Alt+Left went back to the launcher

- What was believed: with `--disabled-web-shortcuts`, Alt+Left reaches only Orca.
- What disproved it: on the page body WebView2's own Back accelerator still ran and went to the launcher page, because the launcher was in the window's history.
- Fix: the launcher and Switch server navigate with `location.replace`, so the history holds only the current page (`history.length` 1); Alt+Left now stays on the server (FP-42) [agent].

### OWC-D20: lesson, Ctrl+K and Ctrl+P open no palette in this web build

- What was believed (parity spike open item): the palette not opening on Ctrl+K or Ctrl+P was a defect of the shell.
- What disproved it: the same tunnel in Edge with a separate profile behaves the same: the keydown reaches the page, is not prevented, and no overlay opens, with real key presses and with CDP keys, from the sidebar, the body and the file tree. The palette opens from the sidebar Search button in both.
- Consequence: not a shell defect; rechecked on the Orca Web build of the real tunnel in OWC-P8 (OWC-P8 section of `docs/parity-checklist.md`): Ctrl+K from the page body opened no palette there either [agent].

### OWC-D21: lesson, the app window ignores a minimized start

- What was believed: `Start-Process -WindowStyle Minimized` starts the app minimized, so a test run never shows a window.
- What disproved it: the Tauri window opened normal (not iconic, visible) behind other windows, although it did not take the foreground. Later in the same run it was found not minimized again and its viewport had changed (1,119 x 699 CSS px at first, 1,306 x 737 later), so coordinates measured earlier clicked the wrong controls.
- Fix: minimize the window after the start with `ShowWindow(handle, SW_SHOWMINNOACTIVE)` (7), which does not activate it, and check `IsIconic` and the viewport size before any coordinate click; read `innerWidth` and the screenshot size again after every window state change [agent].

### OWC-D22: lesson, the real runtime offers a browser tab

- What was believed: this web client build shows no runtime browser tab (OWC-P7, FP-34 untestable, in Edge too).
- What disproved it: on the real runtime the new-tab menu has a browser item and a tab for `https://example.com` got its page title. The pane is a remote browser stream rendered by the runtime; the first load showed "Browser stream timed out" and one click on Reconnect rendered the page. The throwaway runtime probably lacked the browser backend.
- Consequence: FP-34 is a pass on the real tunnel (`docs/parity-checklist.md`, OWC-P8). Whether the stream timeout recurs on a first load was not measured [agent].

### OWC-D23: lesson, `orca pair` adds the device when the link is created

- What was believed: a device exists only after the app uses the link.
- What disproved it: `orca pair devices` listed a new device (3 to 4) right after `orca pair --json`, before the link was pasted anywhere, and its id is inside the link's code (`pairedDeviceId`). An unused link therefore leaves a device behind.
- Consequence: record the count before creating a link and revoke that device with `orca pair revoke <id>` at the end, even when the link was never used. The README's `orca pair` step has the same effect [agent].

### OWC-D24: product name Orca Web Client

- Decision: the product name is `Orca Web Client` (executable `Orca Web Client.exe`, identifier `vn.id.duykhiem.orca.webclient`, pack `orca-web-client`, pack code `OWC`, file prefix `owc-`). It replaces the earlier working name in the app, the docs and the spikes. Decided: product brief, 2026-12-15.
- Why: the earlier working name could be confused with the official Orca desktop app [user].
- Consequence: the toast identity registry key and the per-user data folder use the new identifier; the README removal steps use the new identifier.

### OWC-D25: app icon mark "wave into fin"

- Decision: the icon is the "wave into fin" mark: one tapered shape runs as a wave, rises into an orca's tall dorsal fin and arches into the rounded head, with the white eye patch as negative space, deep blue to teal on a pale rounded tile. Sources are `app/icons/icon.svg` (48 px and up) and `app/icons/icon-small.svg` (16, 24 and 32 px: thicker shape, larger eye patch, no water line). `app/icons/make-icon.ps1` renders both at 1024 px with headless Edge and writes `icon.ico`, `tray.ico`, `toast-icon.png`, `icon-512.png` and `patches/owc-toast.png`. App version 0.1.1. Decided: product review, 2026-12-18.
- Why: chosen from five drawn directions as the most graceful mark that still reads as an orca at 16 px; earlier rounds were rejected for reading as a mermaid tail, as flat clip art, as an over-rendered illustration and as a single-line sketch [user].
- Consequence: the app icon, title bar, taskbar, tray and notification icon all use the new mark after a rebuild.

### OWC-D26: lesson, the exe carried build-machine paths

- What was believed: the portable exe holds only product data.
- What disproved it: an ASCII scan of the 0.1.1 build found about 1,300 absolute paths of the build machine: Cargo registry and Rust toolchain sources under the user profile (Rust panic locations) and the absolute paths of the eight inject files (Pake embeds them in its config). The 0.1.0 build had the same content.
- Fix: `app/build.ps1` maps `app/` to a free drive letter with `subst` for the build and sets `RUSTFLAGS` with `--remap-path-prefix` for the Cargo home, the rustup home, the target folder and the app folder. Verified: the rebuilt exe has no user-profile or repository path in ASCII or UTF-16; the only drive paths left are `O:\inject\owc-*.js` [agent].

### OWC-D27: lesson, the notification icon must keep one fixed path

- What was believed (0.1.1): rebuilding with the new `patches/owc-toast.png` changes the notification icon.
- What disproved it: 0.1.1 notifications still showed the earlier icon, because the installed template still ran a toast module from before the rename, which wrote the earlier icon last. In 0.1.2 the icon file was renamed to `toast-icon-<hash>.png` and the old `toast-icon.png` deleted; notifications then showed no icon at all. Windows keeps using the `IconUri` it already resolved for an app id, so moving or deleting the file breaks the icon.
- Fix: `build.ps1` reinstalls `pake-cli` from the lockfile when `lib.rs` declares another `*_toast` module (kept from 0.1.2); `owc_toast.rs` writes the icon to the fixed `toast-icon.png` again and leaves other files alone. Verified so far: one toast module in the template, the file at the registered path is byte-identical to the new icon, and a toast for the app id was shown. Not yet verified: the rendered icon on screen [agent].

## Launcher redesign

Entries OWC-D28 to OWC-D32 come from the launcher design review of 2026-12-31, which picked one direction of the sketch board in `design/launcher/board/` and the parts borrowed from the other two. The review gave the picks without reasons; the Why lines are `[agent]`. Evidence: OWC-P9.

### OWC-D28: launcher redesign, direction A "Centred card"

- Decision: the launcher is one centred card. The last used server is a hero block with Open; the countdown, the connection steps and the not reachable help take the hero's place, on the server they concern. The list ("Pinned", then "Recent") and Add server sit below it. Borrowed: the one-click "Use https://..." fix for an `http://` address on a public host (direction C), the preview of the row that adding will create and the bulleted likely causes in the not reachable block (direction B). Decided: launcher design review, 2026-12-31.
- Why: the closest layout to the old launcher, so the e2e ids (`#input`, `#add-connect`, `#add-only`, `#list li .url`, `li button.primary`, `#opening`, `#msg`) keep a natural home; returning users see the list first instead of a form; status, progress and errors have one fixed place [agent].
- Rejected: B "Split panel" - Open moves from each row into a detail pane, one more step for the common task and for every e2e script [agent].
- Rejected: C "Command palette" - one field for search and add is hard to discover on first run and the e2e scripts would be rewritten around arrow keys [agent].
- Consequence: `app/launcher/` holds `model.js` (pure, Node-tested), `tokens.css` (a copy of `design/launcher/tokens.css`) and `mark.svg` (a copy of `app/icons/icon.svg`), because the packaged app holds only that folder.

### OWC-D29: in-page dialogs and inline edit instead of `prompt()` and `confirm()`

- Decision: rename is inline in the row (Enter saves, Esc cancels, 60 characters, empty keeps the old name). Edit address is a `<dialog>` opened with `showModal()`, with a Tab focus trap, Esc to close and focus back on the control that opened it. Remove takes effect in the list at once and shows a toast with Undo for 6 s; it becomes final when the toast closes, on Dismiss or on the next action, and Undo puts the row back in its place with its id and times. Decided: launcher design review, 2026-12-31.
- Why: in WebView2 `prompt()` and `confirm()` are unstyled system boxes titled with the page origin that ignore dark mode and block the page; a remove loses nothing that cannot be added back, since the pairing stays in the app profile, so an undo costs one click less than a confirm [agent].
- Rejected: a confirm dialog for remove (board frame `A-remove-confirm`) - an extra step on every remove [agent].
- Consequence: until the toast closes the stored list still holds the removed server, so closing the app during the 6 s keeps it.

### OWC-D30: reachability dot wording

- Decision: each saved server shows a dot plus words: "Reachable", "Not reachable", "Checking" or "Not checked", with the check time in the tooltip and the accessible name. Never "Online" or "Connected". The launcher checks every saved server when it loads, pinned first, at most 4 at a time, with the same `fetch(origin + "/", {mode: "no-cors"})` and 6 s limit as the preflight; "Check again" (list header and row menu) repeats it. The last result is stored as the optional field `lastCheck: {at, ok}`. Decided: launcher design review, 2026-12-31.
- Why: an opaque no-cors answer proves only that something answered at the address over the network, not that Orca runs there or that this device is paired [agent].
- Consequence: the probes are the only network requests the launcher makes; a server that answers with an error page still shows "Reachable".

### OWC-D31: pinned servers first, search above 8 servers

- Decision: the row menu has Pin to top / Unpin (optional field `pinned: true`). The list shows pinned servers first, then the rest by last opened, never opened last in the order added. A search field over name and address appears only when more than 8 servers are saved; `/` or Ctrl+F focuses it. Decided: launcher design review, 2026-12-31.
- Why: daily servers stay above test servers without a second list; up to 8 rows fit without scrolling at the minimum window, so a search field there would only add noise [agent].

### OWC-D32: auto-open countdown of 2 s

- Decision: the auto-open countdown is 2 s (was 1.2 s in OWC-D10), shown in the hero with the server name, a progress bar, the remaining time and Cancel focused. Any key (Esc, Shift, Ctrl, Alt or typing) or Cancel stops it and moves focus to the first row. With reduced motion the bar is hidden and the time is text only. Decided: launcher design review, 2026-12-31 (board frame `A-countdown-2s`).
- Why: 1.2 s was too short to read which server is opening and react to it [agent].
- Consequence: a start with auto-open on takes about 0.8 s longer before the server opens.