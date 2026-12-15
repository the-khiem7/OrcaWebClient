# Orca Desktop: parity checklist (OD-P7)

Built app `dist/Orca Desktop.exe` (portable, pake-cli 3.22.0, see `app/`), opened through its launcher on a throwaway Orca runtime (0.1.0) published through a temporary Cloudflare quick tunnel, written here as `https://<your-orca>.example.com`. The reference is the same tunnel in Microsoft Edge with a separate browser profile. Rows follow `docs/feature-parity.md` FP-01 to FP-53.

## Environment

Windows 11 Pro 23H2 (build 22631), x64 laptop CPU (8 cores / 16 threads), 24 GB RAM, WebView2 Runtime 158.0.4370.61. Display scaling 115 % (`devicePixelRatio` 1.146 at 100 % zoom).

Two throwaway environments were used, both with a fresh throwaway profile:

- **Env A**: the first quick tunnel. Its runtime and tunnel stopped during the run (the runtime exited and the tunnel answered HTTP 530, Cloudflare error 1033).
- **Env B**: a second runtime on its own port and quick tunnel, started for the rest of the run.

The app was first started on a fresh WebView2 profile (`%APPDATA%\Orca Desktop` deleted) and paired through the launcher with a full web pairing link.

## Methods

| Tag | Meaning |
|---|---|
| OS | Real key presses and mouse input (`keybd_event`, `mouse_event`) into the app window, `app/test/tools/sendkeys.ps1`, `drag.ps1` |
| CDP | WebView2 remote debugging driven by the scripts in `app/test/` (`Input.*`, `Runtime.evaluate`, `DOM.setFileInputFiles`, `Input.dispatchDragEvent`, `Input.imeSetComposition`) |
| Screen | Screenshot of the page, the window or the screen |
| Runtime | Reading the runtime side: `orca terminal read`, files on disk |
| Edge | The same check in Edge on the same tunnel |

Result values: **pass**, **pass-with-fix** (passes because of a flag or inject of this app, or a fix made during this run), **fail**, **untestable** (cannot be run on this throwaway runtime, reason given), **N/A** (absent in Orca Web in Edge too).

## Results

Date of every row: 2026-12-15.

| ID | Result | Method | Env | Notes |
|---|---|---|---|---|
| FP-01 | pass | CDP | A, B | Pairing link pasted in the launcher: Orca Web paired and removed the `#pairing=` fragment (`hash` and `search` empty). The launcher's stored list holds no code. |
| FP-02 | pass | OS | A | Ctrl+A/C/X/V in Orca's search input behave as in Edge (one paste per Ctrl+V); the pairing field is the same kind of input. |
| FP-03 | N/A | - | - | No protocol handler in Orca Web. |
| FP-04 | pass | CDP | B | `isSecureContext` true, `Ed25519` generateKey works, IndexedDB `orca-web-device-keys` present. After closing and restarting the app (twice) the server opened paired, no pairing prompt. |
| FP-05 | pass | CDP | B | Settings (Experimental > Pet on), zoom level and the server list survived restarts. |
| FP-06 | pass | CDP, Runtime | B | Real network drop: the app ran through a local CONNECT proxy (`app/test/net-proxy.mjs`) that destroyed every open connection and refused new ones for 20 s (14 refused reconnects). Orca Web reconnected by itself after the proxy accepted again; no re-pair; a terminal command printed `after-resume-42`. A real tunnel interruption also happened during the run (cloudflared `failed to accept QUIC stream: timeout`): the app stayed paired and the terminal answered `after-blip-42`. PC sleep and resume was not run. |
| FP-07 | pass | CDP | sim, A, B | The launcher keeps several servers (two in the simulation run, two real tunnels over the run); switching and returning keeps each server's pairing, per origin (`app/test/e2e-switch.mjs`). |
| FP-08 | pass | CDP | B | `BroadcastChannel` present; one window only (no `--multi-window`). |
| FP-09 | pass | CDP | B | `location.reload()` returned to Orca Web paired; open editor tabs close on reload, as in Edge. |
| FP-10 | pass | CDP | B | WebGL2 available; terminal renders. |
| FP-11 | pass (API) | CDP | B | `WebAssembly.instantiate`, `createImageBitmap`, `OffscreenCanvas` present. Sixel and ligatures not looked at. |
| FP-12 | pass-with-fix | OS, Runtime | A | Shell received Ctrl+A `1`, Ctrl+X `24`, Ctrl+C `3`, Ctrl+Z `26` (`od-clipboard.js`). |
| FP-13 | pass | CDP, Edge | B | IME composition through CDP (`app/test/ime.mjs`): Vietnamese "tiếng Việt" in a terminal and Chinese "中文输入" in a text field gave the same event sequence and value in the app and in Edge; the terminal received the text once per client. A real Windows IME was not driven. |
| FP-14 | pass | OS | A | Terminal Ctrl+Shift+A then Ctrl+Shift+C put the terminal text on the Windows clipboard. |
| FP-15 | pass-with-fix | OS, Screen | A | Ctrl+V, Ctrl+Shift+V and Shift+Insert each pasted `ab` once (`97,98`) after the WebView2 clipboard prompt was allowed. |
| FP-16 | pass | OS, Runtime | B | A 512x512 PNG on the Windows clipboard, Ctrl+V in a terminal: Orca uploaded it to the runtime and pasted the path of a 24,087-byte 512x512 PNG. The first try showed WebView2's clipboard prompt; while the prompt had focus Orca reported "Image paste failed: ... Document is not focused." (same rule as Edge). Paste into the chat composer needs an agent (see FP-39). |
| FP-17 | pass | CDP | A | `clipboard.write(ClipboardItem image/png)` landed as a 20x10 image on the Windows clipboard. |
| FP-18 | pass (API) | CDP | A | `writeText` works; the 60 s auto-clear was not waited for. |
| FP-19 | pass-with-fix | CDP | B | A URL printed in a terminal, Ctrl+click: the default browser opened it, no in-app window (link rule in `od-links.js`, bridge). |
| FP-20 | pass-with-fix | OS, CDP | B | Help menu > Docs opened `https://orca.dev/docs` in the default browser and the Orca window stayed. `window.open(url,"_blank","noopener,noreferrer")` and `<a target=_blank>` likewise. |
| FP-21 | pass-with-fix | CDP | B | Markdown preview link opened once in the default browser. A `mailto:` link is handed to the default handler. Defect found and fixed in this run: the rich Markdown editor opens a link from its own handler as well, so one click opened the browser twice; `od-links.js` now opens the same URL once within one second. In Edge the same click navigated the Orca tab itself to the link. |
| FP-22 | pass | Screen, CDP | B | Monaco opened `sample.ts` with syntax colours; `nb.ipynb` rendered. No CSP errors. |
| FP-23 | pass | OS, Runtime | B | Typing then Ctrl+S saved to disk (74 to 76 bytes); Ctrl+F opened Monaco's find widget; Ctrl+H the replace part; undo plus save restored the file. No WebView2 UI. |
| FP-24 | pass-with-fix | CDP | B | Unsaved edit then reload: WebView2 raised the `beforeunload` dialog (dismissed in the test). Closing the window only hides it (`--hide-on-close`), so nothing is lost. |
| FP-25 | pass (primitive) | CDP | B | `<input type=file multiple>` filled with two real files; names, sizes and types read back. Orca's attach button needs the chat UI. |
| FP-26 | pass | CDP | B | Drop of `notes.md` and `pic.png` (`app/test/os-drop.mjs`) arrived as `DataTransfer.files` with names, sizes, types. A hand drag from Explorer was not performed. |
| FP-27 | pass | CDP, Edge, Runtime | B | Drag of `a.txt` from the file tree onto the terminal (`app/test/cdp-drag.mjs`): the same events (`text/x-orca-file-path`, `application/x-orca-workspace-file-drag-token`) in the app and in Edge, and the terminal received the file path. A drag with OS mouse events did not start an HTML5 drag in this run; tab and worktree reordering were not tried. |
| FP-28 | pass | CDP | B | Blob `a[download]` saved `od-download-test.txt` with its content to the Downloads folder (deleted after the test). |
| FP-29 | N/A | - | - | Stubbed in Orca Web. |
| FP-30 | pass-with-fix | Screen, CDP | B | `doc.pdf` rendered in Orca's PDF viewer. `window.open(blob:)` opens an in-app window (`od-links.js`). The viewer's own download and open buttons were not driven. |
| FP-31 | pass (API) | CDP | A | Workers and `OffscreenCanvas` present; no HEIC file sent. |
| FP-32 | pass | Screen, CDP | B | CSV opened (31 rows rendered, virtualised); Markdown preview rendered 2 KaTeX formulas; the notebook rendered its cells and output. Spellcheck suggestions were not checked. |
| FP-33 | pass (primitive) | CDP, Edge | B | A `sandbox="allow-scripts"` srcdoc frame ran and posted to the parent (`origin: null`) in the app and in Edge. Chat HTML visuals and plugin panels need an agent or plugin, not set up on the throwaway runtime. |
| FP-34 | untestable | Edge | B | A browser tab created on the runtime (`orca tab create`) is not shown by this web client build in either the app or Edge, and the new-tab menu offers terminals only. |
| FP-35 | N/A | - | - | Stubbed in Orca Web. |
| FP-36 | pass | CDP, Screen | B | WebView2 prompt "Use your microphones" (Allow); `getUserMedia` granted with 1 track, permission `granted`, `AudioWorklet` loads. Dictation itself not run (see FP-38). |
| FP-37 | pass | CDP | B | Three audio inputs listed with labels after the grant. |
| FP-38 | untestable | - | B | This web client build has no voice settings (searching settings for "voice" finds only the Dictation shortcut), and no speech model is set up on the throwaway runtime. |
| FP-39 | untestable | - | B | No agent account is configured on the throwaway runtime (`orca account list`: no managed accounts), so no agent session was started. |
| FP-40 | pass | OS | A, B | Ctrl+F shows no WebView2 find UI; Monaco's find widget opened (FP-23). |
| FP-41 | pass-with-fix | OS, CDP, Edge | A, B | Ctrl+K and Ctrl+P open no palette in this web build, in the app and in Edge alike: the keydown reaches the page, is not prevented, and no overlay appears, from the sidebar, the page body and the file tree. The palette opens from the sidebar Search button in both. Unclaimed Ctrl+P is cancelled in the app (Edge opens print preview). Defect found and fixed in this run: an unclaimed Ctrl+Shift+P opened the Windows print dialog in the app; `od-keys.js` now cancels it too. |
| FP-42 | pass-with-fix | OS | A | Collision walk with real keys: Ctrl+L, Ctrl+Shift+H, Ctrl+[ / ], Alt+Right, F7, Ctrl+Shift+F11, Ctrl+Up/Down reach Orca; Ctrl+R, Ctrl+Shift+R and F5 reload as in Edge; Ctrl+= / - / 0 zoom; F11 toggles native fullscreen. Ctrl+U and Ctrl+D are consumed by WebView2 with no visible effect (Orca binds neither). Fix made in this run: Alt+Left in the page body went back to the launcher (it was in the history); the launcher now replaces itself in the history when it opens a server. |
| FP-43 | pass | CDP | A | Right-click in a terminal shows Orca's menu (Copy, Add to chat, Select All, Paste). |
| FP-44 | pass-with-fix | OS, CDP | B | Two Ctrl+= presses: 120 % (`devicePixelRatio` 1.146 to 1.375); still 120 % after a restart; Ctrl+0 back to 100 % (`od-keys.js` through the bridge). |
| FP-45 | pass-with-fix | CDP | B | Orca on "system", Windows dark: `<html class="dark">`, 0 class changes in 12 s (`od-theme.js`). A live Windows theme switch was not tried. |
| FP-46 | pass | OS, Screen | B | A real drag of the window corner stops at 801x561 CSS px (`--min-width 800 --min-height 560`); the layout at that size has no clipped controls. |
| FP-47 | pass | Screen | A, B | Terminal and UI glyphs render. |
| FP-48 | pass | Screen, CDP | B | Settings > Experimental > Pet shows the animated pet (WebP) at the bottom right. `<video>` reports `probably` for H.264 MP4 and VP9 WebM; an attachment video was not played (needs the chat). |
| FP-49 | untestable | - | B | This web client build shows no mobile pairing page (no setting or page matched "mobile"), in the app or in Edge on the same server. |
| FP-50 | pass-with-fix | Screen, CDP | A, B | With the window minimized, `Write-Host ([char]7)` in an Orca terminal made Orca dispatch a `terminal-bell` notification and Windows showed the toast "Orca Desktop / Terminal needs attention / parity-repo · main · parity-repo" from the portable exe (`od-notify.js`, bridge, toast identity patch). A direct bridge call showed "Agent finished" the same way. The agent-finished path from a real agent run was not exercised (FP-39). |
| FP-51 | pass | OS, Screen | B | The diff of a 1,200-line change opened in Monaco's diff editor and scrolled with PageDown. |
| FP-52 | pass | CDP | B | Window closed to the tray: the page stayed `visible` and a 100 ms timer ran 101 times in 10 s. |
| FP-53 | N/A | - | - | Stubbed in Orca Web. |

## Counts

N/A rows counted as pass, as in the parity spike.

| Result | Count | Rows |
|---|---|---|
| pass | 37 | FP-01 to FP-11, FP-13, FP-14, FP-16 to FP-18, FP-22, FP-23, FP-25 to FP-29, FP-31 to FP-33, FP-35 to FP-37, FP-40, FP-43, FP-46 to FP-48, FP-51 to FP-53 |
| pass-with-fix | 12 | FP-12, FP-15, FP-19, FP-20, FP-21, FP-24, FP-30, FP-41, FP-42, FP-44, FP-45, FP-50 |
| fail | 0 | - |
| untestable | 4 | FP-34, FP-38, FP-39, FP-49 |

## App behaviour outside the matrix

| Check | Result | Method |
|---|---|---|
| Toast from the portable exe, no installer | pass: on start the app registered `HKCU\Software\Classes\AppUserModelId\vn.id.duykhiem.orcadesktop` (`DisplayName` "Orca Desktop", `IconUri` `%LOCALAPPDATA%\vn.id.duykhiem.orcadesktop\toast-icon.png`) and toasts showed | Screen, registry |
| Tray icon | the process owns a `tray_icon_app` window | window enumeration |
| Hide on close | WM_CLOSE hid the window; process count stayed 1 | window enumeration |
| Single instance | a second start showed the hidden window; process count stayed 1 | window enumeration |
| Restart restores the last server and its pairing | pass; first-run screen shows an empty list; a start reached the server page 9.3 s after the process start (WebView2 start, 1.2 s countdown, reachability check through the tunnel) | CDP |
| Launcher: switch, Escape cancels auto-open, per-origin isolation | pass (`e2e-switch.mjs`: auto-open in 1,304 ms, Escape kept the launcher, server B saw none of A's storage) | CDP, simulation |
| Link rule and Access chain | pass (`e2e-links.mjs`, `e2e-access.mjs`: external links to the browser, Access and IdP pages in the app, `CF_Authorization` sent on the WebSocket upgrade) | CDP, simulation |
