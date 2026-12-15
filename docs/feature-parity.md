# Orca Web Client: feature-parity inventory

Orca Web Client is a Windows x64 shell (Pake 3.22.x, Tauri 2, WebView2) around the Orca Web client. The shell is only useful if everything that works in Orca Web in Edge or Chrome also works inside the shell window. This document lists what Orca Web does, which browser capability each feature needs, and how to check each one in a Pake WebView2 window.

## 1. What Orca Web is, from the client's point of view

- A static single-page app. `index.html` loads one module entry (`web-DoqKTlfl.js`), about 1,500 JavaScript chunks, 22 CSS files, 16 WASM files and fonts/images, all with relative `./assets/*` URLs. Almost everything beyond the entry is a lazily imported chunk.
- It has no server-side session. It talks to one Orca runtime through a WebSocket (`wss://` through the tunnel at `https://<your-orca>.example.com`). Terminals, files, git, browser tabs and chat agents all run on the runtime; the client only renders them and sends input.
- Pairing: a pairing code carries a v2 JSON document (`{v:2, endpoint, deviceToken, publicKey, hostDescriptor...}`, base64url, at most 132,096 characters). The client accepts it from:
  - the query string, keys `pairing`, `pair`, `code`, `token`;
  - the URL hash (`#pairing=...`, `#orca://pair?...`, or the bare hash);
  - a pasted `orca://pair?code=...` link or raw code in the "Pairing URL or code" field.
  After reading it, the client strips query and hash with `history.replaceState`.
- Persistence is per origin: `localStorage` (keys `orca.web.*`, per-environment settings), `sessionStorage`, and `IndexedDB` (`orca-web-device-keys`, store `keys`, holds a non-extractable Ed25519 device key). A different origin or a wiped profile means a new pairing.
- The page is the desktop Orca renderer with a web shim for `window.api`. Desktop-only calls are stubbed and throw "unavailable in the web client" (see section 6 for the full list). Those features are not part of the parity target, because Orca Web in Edge does not have them either.

### Bundle analysed

| Item | Value |
| --- | --- |
| Entry | `web-DoqKTlfl.js` (SHA-256 `F6A8CDF2697C55B29B50D46D121EA8105A3D3F6A120E7E59F019C519593A2060`) |
| Shared client chunk | `client-CbSR-CuJ.js` (SHA-256 `D6000E7A4D722EE96F1CF1B807FE07225AA6368A704DE0BA577C0703153DF29C`) |
| `index.html` | SHA-256 `1AA10B9ADD01268FC03752A0ABE6CF63FAD3A9DF4618F155096FA394A17551BB` |
| Stylesheet | `client-G1-URYJb.css` |
| Version string | The client reports `getVersion() = "web"`; there is no embedded semantic version. The hashed file names identify the build. |
| Crawled | 1,646 files (1,493 `.js`, 1 `.mjs`, 22 `.css`, 16 `.wasm`, 21 `.woff2`, 1 `.ttf`, 63 `.webp`, 5 `.png`, 24 `.svg`), about 84 MB, by plain `GET` of static files only. |
| Cross-check | The installed Orca desktop app (version 1.4.0) ships a `client-CbSR-CuJ.js` with the same file name under `%LOCALAPPDATA%\Programs\orca\resources\`. |

The bundle is minified. Evidence below is a chunk file name plus the short token searched in it. Large vendor chunks (`use-monaco-theme`, `ts.worker`, `heic-to`, `pdf.worker.min`, tree-sitter WASM) were searched for capability tokens only, not read.

Pake container facts used for the risk column (Pake 3.22.0 sources and docs):

- Pake injects `event.js` into the page. It binds `keydown` in the bubble phase on `window`/`document` and skips keys the page already called `preventDefault()` on, unless noted below.
- `disable_drag_drop_handler()` is set on Windows, so HTML5 drag and drop reaches the page and OS file drops arrive as DOM `drop` events.
- Without `--new-window`, `window.open` is denied unless it is `about:blank` or a sized popup. `--force-internal-navigation`, `--internal-url-regex` and `--safe-domain` change link routing.
- Downloads are captured by a native handler and written to the download folder (`--download-dir`) with an in-window toast.
- Pake adds no WebView2 permission handler on Windows. Microphone, clipboard read and notification prompts are whatever WebView2 does by default.
- `--disabled-web-shortcuts` turns off Pake's Ctrl+[ / ], Ctrl+R, Ctrl+W, Ctrl+Q, Ctrl+L, Ctrl+Shift+H, Alt+Left/Right, zoom keys and F11 handlers. The clipboard handler (Ctrl+C/X/V/A on editable elements) is registered in either case.

## 2. Parity matrix

Risk scale: **none**, **low**, **medium**, **HIGH** (the feature likely breaks, or breaks silently, unless the shell is configured or patched for it). "Test" steps assume a Pake build of the shell pointed at an Orca Web origin, a runtime you own, and the debug build when DevTools are needed.

| ID | Feature | Browser/webview capability used | Evidence | Pake/WebView2 risk | How to test |
| --- | --- | --- | --- | --- | --- |
| FP-01 | Pair by opening a link carrying a pairing code | `URLSearchParams(location.search)` keys `pairing`,`pair`,`code`,`token`; `location.hash` incl. `#orca://pair`; `history.replaceState` strips them | `web-DoqKTlfl.js`: `ni(`, `["pairing","pair","code","token"]`, `ai()` | low: Pake restores the last URL on start, so a code in the URL could be saved before the strip runs | Launch the shell on `https://<your-orca>.example.com/#pairing=<code from your own runtime>`; confirm the connection comes up and the address no longer shows the code after restart |
| FP-02 | Paste a pairing URL or code into the connect screen | `<input>` with paste, `orca://` prefix parse, 132,096-char limit | `web-DoqKTlfl.js`: `Pairing URL or code`, `startsWith("orca://")` | low | Paste an `orca://pair?code=...` link with Ctrl+V and with right-click paste; both must fill the field |
| FP-03 | Open `orca://` links from outside the page | None in the web client: the scheme is only parsed from text; no protocol handler is registered by the page | `web-DoqKTlfl.js`: `ti(`; no `registerProtocolHandler` anywhere in the bundle | none (absent in Orca Web too) | Click an `orca://` link in another app: nothing happens in Edge, so nothing is expected here |
| FP-04 | Keep the device paired across restarts (device key) | `crypto.subtle.generateKey({name:"Ed25519"},false,["sign","verify"])`, `window.isSecureContext`, `indexedDB` DB `orca-web-device-keys`; falls back to `session-no-ed25519` (session-only) or `token-insecure-origin` | `web-runtime-environment-Ba9Xz56l.js`: `Ed25519`, `isSecureContext`, `orca-web-device-keys`; `web-runtime-session-BecQhlGI.js`: `crypto.subtle`, `indexedDB` | **HIGH**: WebView2 must be new enough for WebCrypto Ed25519 (Chromium 137 or later; confirm on the target runtime). Without it the client silently becomes session-only and asks to pair on every launch. The origin must also be `https` | In the debug build run `await crypto.subtle.generateKey({name:"Ed25519"},false,["sign"])` and `isSecureContext`; then pair, quit the shell, relaunch, confirm no re-pair prompt |
| FP-05 | Stored environments and settings survive restart | `localStorage` keys `orca.web.runtimeEnvironment.v1` (+ per-environment suffix), `orca.web.onboarding.v1`, `orca.web.keybindings.v1`, `orca.web.defaultsCohort.v1`, `orca.web.appRailDefaultsCohort.v1`, `orca.web.pendingExplorerRoots.v1`; `sessionStorage` | `web-DoqKTlfl.js`: `localStorage.getItem`; `web-runtime-environment-Ba9Xz56l.js`; `App-B9wldr1J.js`: `sessionStorage` | medium: `--incognito` must stay off; Pake's "clear cache and restart" shortcut (Ctrl+Shift+Delete) wipes the profile and with it the pairing | Change a setting, close and reopen the shell, confirm it persisted; confirm the profile folder is kept on shell update |
| FP-06 | Live connection to the runtime | `new WebSocket(endpoint)` (binary frames, `wss`), automatic reconnect with backoff, `visibilitychange` handling | `web-runtime-session-BecQhlGI.js`: `new WebSocket(`; `App-B9wldr1J.js`: `visibilitychange` | medium: the socket crosses the tunnel; behaviour after sleep/resume, window hide (Pake hides on Ctrl+W when `hide-on-close` is on) and background throttling is unverified | Pair, disable the network for 15 s, re-enable, confirm terminals resume; sleep and wake the PC; minimise for 10 minutes and confirm no re-pair |
| FP-07 | Several saved Orca runtimes and switching the active one | `localStorage` `orca.web.runtimeEnvironment.v1.<id>` keys, `setActiveRuntimeEnvironmentPreference` | `web-DoqKTlfl.js`: `setActiveRuntimeEnvironmentPreference`, `orca.web.runtimeEnvironment.v1` | low | Add a second environment, switch, restart, confirm the active one is remembered |
| FP-08 | Cross-window sync | `BroadcastChannel("orca:mcp-stale-sessions-restarted")`; `storage` event for keybindings | `App-B9wldr1J.js`: `BroadcastChannel`; `web-DoqKTlfl.js`: `storage` listener | low (single window); medium if `--multi-window` or `--multi-instance` is used | With two windows, edit a shortcut in one, check the other updates |
| FP-09 | Relaunch / restart from the UI | `window.location.reload()` for relaunch and restart | `web-DoqKTlfl.js`: `relaunch:()=>Promise.resolve(window.location.reload())` | low | Run "Force Reload" from the palette and confirm the app returns to the same screen without losing the pairing |
| FP-10 | Terminal rendering (xterm) | WebGL2 (`canvas.getContext("webgl2")`, `failIfMajorPerformanceCaveat`), DOM fallback, `ResizeObserver`, `devicePixelRatio`/`matchMedia(resolution)`, `document.fonts`, OffscreenCanvas | `addon-webgl--G_KuMe6.js`, `pane-webgl-renderer-7zRAgZwG.js`, `xterm-DB3s1kG2.js`, `terminal-ligatures-addon-DjpBtrGE.js` | medium: WebView2 GPU blocklist or remote desktop sessions can fall back to the DOM renderer | Run `yes` for 10 s and resize the window; confirm no flicker; check the terminal renderer setting reports WebGL |
| FP-11 | Terminal inline images and ligatures | WASM (`WebAssembly.instantiate`, sixel decoder), `createImageBitmap`, font tables | `addon-image-BRcQgH_H.js`, `terminal-ligatures-addon-DjpBtrGE.js` | low | In a terminal, show a sixel image (`img2sixel`), and type `=>` `!=` with a ligature font |
| FP-12 | Type into a terminal, including Ctrl+C, Ctrl+A, Ctrl+X, Ctrl+V | xterm hidden `<textarea>` keydown/keypress | `xterm-DB3s1kG2.js`, `xterm-bypass-policy-C4lMCOUz.js` | **HIGH**: Pake's clipboard handler runs in the capture phase on `document` for Ctrl+C, X, V, A when the focused element is editable. xterm's helper textarea counts as editable, so Pake calls `execCommand("copy"/"cut")` and `preventDefault()` before the terminal sees the key. Whether the interrupt (`^C`) still reaches the shell is not provable from source | Run `sleep 100` then press Ctrl+C: the prompt must return. Run `cat`, type text, press Ctrl+A (readline: line start) and Ctrl+X in `nano`/`vim` |
| FP-13 | IME input (Vietnamese Telex/VNI, Chinese Pinyin, Japanese) in terminal, chat composer and text fields | `compositionstart`/`compositionend`, `isComposing` | `ime-text-field-Cxcq6tD8.js`, `xterm-DB3s1kG2.js`, `NativeChatComposer-DEGgYX84.js`, `TerminalPane-EhhPWa8v.js` | medium | With each IME type a word, confirm no duplicated or dropped characters, and Enter during composition does not send |
| FP-14 | Copy from terminal, editor, chat, markdown | `copy` event with `clipboardData.setData`, `navigator.clipboard.writeText`, fallback `document.execCommand("copy")`; terminal copy keys Ctrl+Shift+C and Ctrl+C with selection | `web-DoqKTlfl.js`: `writeText`, `execCommand("copy")`; `terminal-right-click-paste-gesture-BGEfgO1R.js`: `addEventListener("copy"` | medium: Pake also handles Ctrl+C (see FP-12) | Select terminal text, press Ctrl+Shift+C and Ctrl+C, paste into Notepad; repeat for chat text and the editor |
| FP-15 | Paste into terminal and fields (Ctrl+V, Ctrl+Shift+V, Shift+Insert, right-click paste) | `navigator.clipboard.readText()`, `paste` event, `clipboardData.getData`, bracketed paste | `web-DoqKTlfl.js`: `readText`; `terminal-right-click-paste-gesture-BGEfgO1R.js`; `terminal-agent-paste-bracketing-BAUSRvHp.js` | **HIGH**: `readText` triggers a WebView2 permission prompt that Pake does not manage. A denied or dismissed prompt makes right-click paste fail. Pake's own Ctrl+V keyup fallback may double-paste if the native `paste` event also fires | Right-click paste in a terminal on first use and after restart; Ctrl+V a multi-line snippet once and confirm it is inserted exactly once |
| FP-16 | Paste an image into chat or an agent terminal | `ClipboardEvent.clipboardData.items[type=image/*].getAsFile()`, fallback `navigator.clipboard.read()` (needs permission), chunked upload (`clipboard.startImageUpload`, 512 KiB chunks, 25 MiB cap) | `native-chat-clipboard-event-Dz8qDEul.js`: `getAsFile`; `web-DoqKTlfl.js`: `clipboard.read`, `startImageUpload`, `25165824` | **HIGH**: same permission prompt as FP-15; large screenshots stress the upload path | Take a screenshot (Win+Shift+S), paste into the chat composer with Ctrl+V and again after a restart; confirm a thumbnail and a successful send |
| FP-17 | Copy an image to the clipboard | `navigator.clipboard.write([new ClipboardItem({"image/png": blob})])` | `web-DoqKTlfl.js`: `ClipboardItem` | medium (needs user gesture and clipboard-write permission) | Use "Copy image" on an image preview and paste into Paint |
| FP-18 | Copy secrets with auto-clear | `clipboard.writeText` then after 60 s `readText` compare and `writeText("")` | `web-DoqKTlfl.js`: `writeSecretClipboardText`, `6e4` | medium (needs readText permission to clear) | Copy a secret, wait 60 s, paste: the clipboard should be empty |
| FP-19 | Open external links from terminal output | `window.open()` then `win.opener=null; win.location.href=url`, preceded by `confirm()` | `xterm-DB3s1kG2.js`: `Do you want to navigate to`; `terminal-right-click-paste-gesture-BGEfgO1R.js`: `window.open()` | **HIGH**: Pake denies new windows without `--new-window` except blank popups. A blank popup becomes an in-app Pake window instead of the system browser. `confirm()` is a WebView2 modal | Print `https://example.com` in a terminal, Ctrl+click it, accept the dialog, confirm it opens in the default browser and not in a second Pake window |
| FP-20 | Open documentation, GitHub, Discord, X, changelog links | `window.open(url,"_blank","noopener,noreferrer")` via `window.api.shell.openUrl`, `<a target="_blank">` | `web-DoqKTlfl.js`: `openUrl:e=>Promise.resolve(window.open(e,"_blank","noopener,noreferrer"))`; `HelpMenuItems-C4qHUwBc.js` | **HIGH**: `noopener` popups are denied by default Pake (`builds_requested_popup` is false), so external links may do nothing, or load inside the main window and replace the Orca SPA | Help menu, Documentation, Changelog, GitHub, Discord: each must open in the system browser and leave the Orca window intact |
| FP-21 | Markdown links and `mailto:` | `<a href target=_blank>`, `mailto:`/`tel:` links, TipTap `window.open(href,target)` | `CommentMarkdown-BhC6wArc.js`: `_blank`; `dist-*.js`: `openOnClick`; `markdown-preview-document-engine-Dle8Fx6Q.js`: `mailto:` | medium (Pake routes `mailto:` to the OS; external http links per FP-20) | Click an https link and a `mailto:` link in a PR comment and a markdown preview |
| FP-22 | Code editor (Monaco) with language services | ES module Web Workers (`new Worker(new URL("ts.worker-Dn7xxiHf.js",import.meta.url),{type:"module"})` for ts, css, html, json), tree-sitter WASM, `ResizeObserver`, clipboard | `tsMode-C-c4wuTW.js`, `cssMode`, `htmlMode`, `jsonMode`, `use-monaco-theme-D3Xz4ydR.js`, `tree-sitter-*.wasm` | low-medium: module workers and WASM need the server's CSP to allow `worker-src` and `wasm-unsafe-eval`; Pake adds no CSP, so the result equals Edge | Open `.ts`, `.json`, `.css`, `.html`, `.rs`, `.cs` files; confirm diagnostics and syntax colours; confirm no CSP errors in the debug console |
| FP-23 | Save a file (Ctrl+S), undo/redo, find/replace (Ctrl+F, Ctrl+H) | keydown handling with `preventDefault` | `client-CbSR-CuJ.js`: `editor.save`, `editor.find`, `editor.replace` | medium: WebView2 may offer "Save as", find and history UI if the page does not cancel the key | Edit a file, press Ctrl+S, Ctrl+F, Ctrl+H: only Orca's UI may appear |
| FP-24 | Warn before leaving with unsaved edits; flush settings on exit | `window.addEventListener("beforeunload", ...)` (App, Terminal, DebouncedSettingsTextInput, ContextualTourOverlay, PdfViewer) | `Terminal-CNtCcB2l.js`: `beforeunload` with dirty-file check; `DebouncedSettingsTextInput-CepcjNXI.js` | medium: closing the Tauri window does not show the browser "Leave site?" dialog, so dirty-file protection may be lost | Edit a file without saving, then close the window and reload with Ctrl+R: compare against Edge |
| FP-25 | Pick files to attach | `document.createElement("input")` `type=file`, `multiple`, `change`/`cancel` events, `.click()` | `web-DoqKTlfl.js`: `Zc()`; `BotPicturePicker-CjuDoToE.js`, `settings-project-section-renderer-DhUN1i6t.js` (`accept=".env,.txt,text/plain"`) | low | Attach two files and an image; cancel the dialog once and confirm the UI recovers |
| FP-26 | Drop files from Windows Explorer onto chat, avatar pickers, workspace composer | HTML5 drag and drop, `DataTransfer.files`, `dragenter/dragover/drop` | `NewWorkspaceComposerModal-BXLjiLyM.js`, `BotPicturePicker-CjuDoToE.js`, `use-native-chat-picker-state-mDcH3G1f.js`, `os-file-drop-cancellation-guard-dprvtZZ_.js` | medium: depends on Pake keeping Tauri's drop handler disabled on Windows (true in 3.22.0). In web mode, folder import and uploading local files to the runtime are stubbed (section 6) | Drag a PNG and a `.txt` from Explorer into the chat composer; drag a PNG onto an avatar picker; drag a folder and note the same result as Edge |
| FP-27 | Drag and drop inside the app (file tree to chat/terminal, tab and worktree reordering, activity bar) | HTML5 DnD with custom MIME types `text/x-orca-file-path`, `text/x-orca-file-paths`, `application/x-orca-workspace-file-drag-token`; `dragstart`, `dragend`, `drop` | `os-file-drop-cancellation-guard-dprvtZZ_.js`; `FileExplorer-Crg7boMq.js`; `App-B9wldr1J.js` | medium: breaks if the Tauri drag-drop handler is enabled | Drag a file from the explorer into the chat composer and a terminal; reorder two tabs; reorder two worktrees |
| FP-28 | Download a generated text attachment | `URL.createObjectURL(new Blob(...))` + `a[download]` click, revoked after 30 s | `NativeChatTextAttachments-CZdIrsTM.js`: `t.download=e,t.click()` | medium: Pake's native handler writes to its download folder with a toast; no Save As dialog | Download a text attachment from a chat message; confirm the file exists in the configured download folder with the right name |
| FP-29 | Download a file from the runtime to this PC | Web shim stub: `startDownloadedFile`, `saveDownloadedFile`, `Remote file download is unavailable in paired web clients` | `web-DoqKTlfl.js`: that message | none (absent in Orca Web too) | Confirm the menu entry is hidden or errors identically in Edge and in the shell |
| FP-30 | PDF viewer (pdf.js) | Module Worker (`pdf.worker.min-Dswkl-cV.mjs`), canvas, OffscreenCanvas, `a[download]` + `#pdfjs.action=download`, `window.open(blobUrl)`, `navigator.clipboard.writeText`, `contextmenu`, `beforeunload`, `createObjectURL` | `PdfViewer-CegNZLFG.js`: `GlobalWorkerOptions`, `window.open(`, `download` | medium: "open in new tab" uses `window.open` (FP-20); download uses Pake's handler (FP-28) | Open a PDF, scroll, search, select text and copy, click download, click open |
| FP-31 | Image preview and HEIC/HEIF conversion | Module worker `agent-image-convert.worker`, libheif WASM (`heic-to-DcxrCQr7.js`, 3.2 MB), `createImageBitmap`, canvas `toDataURL`, `OffscreenCanvas`, `URL.createObjectURL` | `agent-image-convert.worker-iKEUie0y.js`, `use-native-chat-picker-state-mDcH3G1f.js`: `new Worker(` | low | Attach a `.heic` photo and a large PNG; confirm both preview and send |
| FP-32 | CSV, Markdown preview, rich Markdown editor, notebooks | Module workers (`csv-preview.worker`, `markdown-preview-document.worker`, `navigation.worker`), KaTeX, WASM highlighters, `document.execCommand("indent")`, spellcheck, `contextmenu` | `CsvPagedViewer-D1Wklh3e.js`, `MarkdownPreview-DasfYDfa.js`, `RichMarkdownEditor-Cfu_t9Es.js`, `rich-markdown-spellcheck-CSKjV0rj.js`, `IpynbViewer-Di11---u.js` | low; spellcheck suggestions come from the WebView2 profile (not verified) | Open a large CSV, a markdown file with a formula, an `.ipynb`; right-click a misspelled word |
| FP-33 | Sandboxed HTML previews, chat visuals, plugin panels | `<iframe sandbox="allow-scripts" srcdoc=...>`, `postMessage`, `referrerPolicy=no-referrer` | `bot-item-status-name-BhNDMyje.js`, `structured-agent-session-delivery-notices-CI7NqgRm.js`, `use-plugin-frame-entry-1Pa_qigw.js` | low: Pake injects scripts into all frames (`initialization_script_for_all_frames`); sandboxed frames cannot reach Tauri IPC, so Pake downloads from inside them rely on the native handler | Open a chat message with an HTML visual and one plugin panel; confirm they render and a download button inside works |
| FP-34 | Browser tab (remote browser streamed from the runtime) | `browser.screencast.v1` over the socket: JPEG frames decoded via `Image.decode()`/`Blob`/`createObjectURL`/canvas, pointer, wheel and key forwarding, `setPointerCapture`, `ResizeObserver`; the Electron `<webview>` path is desktop-only | `browser-workspace-pane-CqD1iVbW.js`: `browser.screencast`; `web-runtime-browser-creation-CBz5lDIw.js`: `browser.tabCreate`, `browser.goto`; `BrowserPaneOverlayLayer-C7K-mLJg.js`: `webview` (not used on web) | medium: key events are forwarded to a remote page while Pake and WebView2 shortcuts compete (Ctrl+L, Ctrl+R, Alt+Left, Ctrl+F). Grab, hover extraction and in-pane find are stubbed on web | Open a browser tab on a page with a form and a scrolling list; type, scroll with the wheel, click, press Alt+Left and Ctrl+R inside it |
| FP-35 | Mobile emulator tab | Web client reports `Mobile emulator is unavailable on web.`; the overlay chunk contains `new WebSocket` and pointer capture | `EmulatorPaneOverlayLayer-M1l9tPbY.js`; `web-DoqKTlfl.js` message | none if it is hidden in Edge too | In Edge and in the shell, check whether the "new emulator tab" entry appears |
| FP-36 | Voice dictation | `navigator.mediaDevices.getUserMedia({audio:{deviceId?}})`, `new AudioContext()`, `audioWorklet.addModule(new URL("dictation-capture-worklet-DpVT-FQR.js", import.meta.url))`, `AudioWorkletNode`, `enumerateDevices`; gated by `voice.enabled && !!navigator.mediaDevices?.getUserMedia`; default key Ctrl+E | `dictation-silence-stop-C2IFZVxs.js`, `dictation-capture-worklet-DpVT-FQR.js`, `DictationController-Eip7Qvxo.js`, `web-DoqKTlfl.js`: `yo(` | **HIGH**: microphone permission goes through the WebView2 default prompt. Pake only handles media permissions on Linux. A denied prompt is remembered per profile and the UI shows a generic error | Press Ctrl+E in a text field, accept the prompt, speak, confirm text is inserted; restart and confirm no second prompt; deny once and check how to reset it |
| FP-37 | Choose a microphone in Settings | `enumerateDevices()` + `devicechange` listener, device labels | `settings-capability-section-renderers-mc5hk8pi.js` | medium: labels are empty until permission is granted | Open Settings, voice settings, plug a USB headset, confirm the list updates and labels show |
| FP-38 | Dictation result delivery | Insert into focused field, otherwise `window.api.ui.writeClipboardText` and a toast | `DictationController-Eip7Qvxo.js`: `dictation-missed-text` | low | Dictate with no text field focused; confirm the toast and the clipboard content |
| FP-39 | Chat UI for agents (streaming, attachments, quote selection, find) | contenteditable/textarea composer, `ResizeObserver`, `Selection`, `clipboardData`, scroll anchoring | `NativeChatView-DEjWY8A6.js`, `NativeChatComposer-DEGgYX84.js`, `native-chat-quote-selection-KjQJzdlX.js` | low | Send a message, quote a selection into the composer, search with Ctrl+F in chat |
| FP-40 | In-app find (terminal, editor, chat, settings, page, browser pane) | key `Mod+F` handled per scope; custom find bars | `client-CbSR-CuJ.js`: `terminal.search`, `editor.find`, `chat.find`, `settings.search`, `page.search`, `browser.find` | medium: do not enable Pake's `--enable-find` (it would add a second find UI on Ctrl+F); WebView2's own find is not exposed by default | In each scope press Ctrl+F and confirm exactly one find UI appears |
| FP-41 | Command palette, go to file, worktree switching | `Mod+K`, `Mod+P`, `Mod+Shift+Up/Down`; `ResizeObserver`; focus management | `client-CbSR-CuJ.js`: `worktree.palette`, `worktree.quickOpen` | medium: Ctrl+P is the WebView2 print accelerator; Ctrl+K is not a WebView2 key | Press Ctrl+P and Ctrl+K: the palette opens and no print dialog appears |
| FP-42 | Keyboard shortcuts and the shortcut editor | `keydown` with `code`/`key`/modifier capture, `localStorage` `orca.web.keybindings.v1`, `storage` event | `client-CbSR-CuJ.js`: `defaultBindings` table; `use-keybinding-action-editor-TmpwTDME.js`; `editor-shortcuts-CsrA7UpS.js` | **HIGH**: 108 actions; collisions listed in section 3 | Walk the collision table in section 3 in a debug build; record each outcome |
| FP-43 | Right-click context menus (terminal, file tree, tabs, editor, PDF, links) | `contextmenu` event with `preventDefault`, custom menus | `App-B9wldr1J.js`, `FileExplorer-Crg7boMq.js`, `SortableTabContextMenu-IjwnozYu.js`, `TerminalContextMenu-CScTs1T8.js` | low (WebView2's default menu only appears if the page does not cancel it, and "Inspect" only in debug) | Right-click each surface and confirm only the Orca menu appears |
| FP-44 | Zoom the interface | App setting `uiZoomLevel` plus `Mod+=`, `Mod+-`, `Mod+0`, `Mod+NumpadAdd/Subtract` | `client-CbSR-CuJ.js`: `zoom.in`, `zoom.out`, `zoom.reset`; `web-DoqKTlfl.js`: `getZoomLevel`, `setZoomLevel` | medium: Pake also zooms natively on Ctrl+=/-/0 (WebView2 ZoomFactor), so one press may zoom twice or the two zoom states may disagree | Press Ctrl+= three times and Ctrl+0; compare size and layout against Edge; restart and check which zoom persists |
| FP-45 | Light, dark and system theme | `matchMedia("(prefers-color-scheme: dark)")`, `(prefers-reduced-motion: reduce)`, `(hover:none)`, `(pointer:coarse)`, `(forced-colors:active)`; CSS media queries | `App-B9wldr1J.js`, `use-reduce-visual-effects-DW72a-6d.js`, `client-G1-URYJb.css` | low: `--dark-mode` forces the window theme; system theme must follow Windows | Switch Windows between light and dark with Orca on "system"; confirm Orca follows without a restart |
| FP-46 | Responsive and touch layout | CSS `@media` (`max-width:600px`, `any-pointer:coarse`, `min-width:40rem`...), `MobilePage` layout | `client-G1-URYJb.css`, `MobilePage-CagBi5ky.js` | low: minimum window size matters (set `--min-width`) | Resize the window to the minimum size and confirm no clipped controls |
| FP-47 | Fonts and icons | Self-hosted `woff2`/`ttf` (21 + 1, incl. a Nerd Font symbol font), `document.fonts.ready`; web shim `listFonts` returns `[]` (no `queryLocalFonts`) | `SymbolsNerdFontMono-Regular-CoUzE12l.woff2`, `plugin-fonts-OQCkPhe6.js` | none | Confirm glyphs in the terminal (Powerline, icons) render |
| FP-48 | Animated images, video and pets | WebP animation, `<video>.play()` for ambient and attachment video, `PetOverlay` pointer capture | `App-B9wldr1J.js`, `NativeChatImageAttachmentPreview-Ce8YMfog.js`, `PetOverlay-CpUkNtU8.js` | low (autoplay policy equals Edge's) | Attach a short `.mp4` and play it; enable a pet overlay |
| FP-49 | Pairing QR for the mobile app and remote-access setup | Canvas QR render to data URL (`pairing-qr-data-url`), `clipboard.writeText`, copy of pairing link | `pairing-qr-data-url-CKtTLZft.js`, `MobilePage-CagBi5ky.js`, `remote-pairing-copy-CcCwHt4N.js` | low | Open the mobile pairing page, confirm the QR renders and the copy buttons work |
| FP-50 | Sound and notifications | No `new Notification(`, `Notification.requestPermission`, `serviceWorker`, `navigator.setAppBadge`, `wakeLock` or `Audio` object in any chunk. Agent attention is shown in-app (toasts, activity inbox, status segments) | searched all non-vendor JS chunks | none: nothing to break; OS toast notifications would be a new feature, not parity | Finish an agent run in the background and confirm the in-app indicators appear |
| FP-51 | Spreadsheet-style and diff viewers, combined diff, large lists | Web Workers (`native-chat-diff-worker-pool`, `pierre-range-tokens.worker`), `ResizeObserver`, pointer events | `native-chat-diff-worker-pool-CI7QZuEm.js`, `CombinedDiffViewer-DyDwaXYb.js` | low | Open a 1,000-line diff and scroll |
| FP-52 | Keep the page alive when hidden or minimised | `document.visibilityState`/`visibilitychange` in 26 chunks (agent lists, dictation, landing, pet) | `App-B9wldr1J.js`, `DictationController-Eip7Qvxo.js` | medium: WebView2 throttles timers in hidden windows; Pake can hide the window on Ctrl+W | Start a long agent run, hide the window to the tray, return after 5 minutes, confirm the stream is current |
| FP-53 | Window and PC state hooks | `window.api.computerAwake`, `app.window.isMaximized`, `setWindowMaterialSuppressed`: all stubbed in web (`active:false`, `Promise.resolve(false)`) | `web-DoqKTlfl.js`: `agentAwake`, `isMaximized` | none (parity equals Edge) | none |

Matrix rows: 53.

## 3. Keyboard shortcuts registered by Orca Web (Windows defaults)

Source: `client-CbSR-CuJ.js`, array `oJt` plus `uJt` and `lJt` (`defaultBindings` per platform, `Mod` = Ctrl on Windows). All are user-editable and stored in `localStorage` `orca.web.keybindings.v1`. Only the win32 defaults are listed. Actions with no default binding on Windows are listed at the end.

Collision flags: **P** = Pake handler, **W** = WebView2/Edge browser accelerator. Pake's `Ctrl+W/Q/L/Shift+H/Alt+Left/Right/[/]/R/-/=/0` handlers run after the page and are skipped when Orca calls `preventDefault()`; Pake's `F11` and clipboard handlers run in the capture phase and are not. "Verify" means the default was taken from documentation, not observed.

| Keys | Orca action (scope) | Collision |
| --- | --- | --- |
| Ctrl+P | Go to File (global) | W print |
| Ctrl+K | Search everything / palette (global) | none |
| Ctrl+Shift+R | Force Reload (global); Hard Reload Browser Page (browser) | W hard reload; P reload |
| Ctrl+Shift+Up / Down | Previous / next worktree | none |
| Ctrl+N, Ctrl+Shift+N | Create worktree | W new window (verify: not active in WebView2) |
| Ctrl+Shift+Backspace | Delete selected workspace | none |
| Ctrl+1..9 | Select workspace 1-9 | none |
| Ctrl+E | Dictation | none |
| Ctrl+Shift+Y | Open Plugins | none |
| Ctrl+B | Toggle sidebar | none |
| Ctrl+L | Toggle right sidebar (global); Focus browser address bar (browser) | **P** copy page URL (only if not prevented) |
| Ctrl+Shift+E / F / G | Show Explorer / Search / Source Control | none (Ctrl+Shift+F is a W find-in-files key in some builds; verify) |
| Ctrl+Shift+0 | Focus worktree list | none |
| Ctrl+Alt+A | Toggle floating terminal | AltGr clash on some layouts (verify) |
| Ctrl+=, Ctrl+Shift+Plus, Ctrl+NumpadAdd | Zoom in | **P** zoom, **W** zoom |
| Ctrl+-, Ctrl+NumpadSubtract | Zoom out | **P** zoom, **W** zoom |
| Ctrl+0 | Reset size | **P** zoom, **W** zoom |
| Ctrl+Alt+Left / Ctrl+Alt+Minus | Worktree history back | AltGr clash (verify) |
| Ctrl+Alt+Right / Ctrl+Alt+Equal | Worktree history forward | AltGr clash (verify) |
| Ctrl+T | New terminal tab | W new tab (verify: not active in WebView2) |
| Ctrl+Shift+B | New browser tab | W favourites bar (verify) |
| Ctrl+Shift+M | New markdown tab | none |
| Ctrl+Shift+O | Open markdown tab | W favourites manager (verify) |
| Ctrl+W | Close active tab (tabs); Close active pane (terminal) | **P** close/hide window if Orca does not prevent it (for example with no tab open) |
| Ctrl+Alt+W | Close all editor tabs | none |
| Ctrl+Shift+T | Reopen closed tab | W reopen closed tab (verify) |
| Ctrl+Alt+] / Ctrl+Alt+[ | Next / previous tab, same type | none |
| Ctrl+Shift+] / Ctrl+Shift+[ | Next / previous tab, all types | none |
| Ctrl+Tab | Previous recent tab | W next tab |
| Ctrl+PageDown / Ctrl+PageUp | Next / previous terminal tab | W next / previous tab |
| Alt+1..9 | Select tab 1-9 | none |
| Ctrl+F | Find in browser, editor, settings, page, terminal, chat | **W** find; **P** find only with `--enable-find` |
| Alt+Left / Alt+Right | Browser back/forward; editor navigate back/forward; bot item back (win32) | **P** back/forward, **W** back/forward |
| Ctrl+H | Browser history (browser); Replace in editor (editor) | W history |
| Ctrl+R | Reload browser page (browser) | **P** reload, **W** reload |
| Ctrl+C | Grab page element (browser); copy terminal selection (terminal) | **P** clipboard handler (capture phase) |
| Alt+Shift+N | Annotate page element | none |
| Ctrl+S | Save file | W save page (verify) |
| Ctrl+Shift+V | Show Markdown preview (editor); Paste into terminal (terminal) | **P** paste as plain text |
| Alt+Z | Toggle word wrap | none |
| Ctrl+Alt+C | Copy context (editor) | AltGr clash (verify) |
| F7 / Shift+F7 | Next / previous change (editor) | **W** caret browsing (Edge F7; verify) |
| Ctrl+Shift+A | Add review note (editor); Select all terminal text (terminal) | **P** select-all on editable elements (terminal) |
| Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | File explorer undo, redo | none |
| Alt+Shift+C, Ctrl+Alt+Shift+C | Copy file path, relative path | none |
| Delete | Delete file (explorer) | none |
| Ctrl+Shift+. | Toggle dotfiles | none |
| Ctrl+Shift+C, Ctrl+C | Copy terminal selection | **P** clipboard handler |
| Ctrl+V, Ctrl+Shift+V, Shift+Insert | Paste into terminal | **P** clipboard handler / paste fallback |
| Ctrl+] / Ctrl+[ | Focus next / previous terminal pane | **P** back/forward (skipped inside editable elements such as xterm) |
| Ctrl+Shift+Enter | Expand / collapse terminal pane | none |
| Ctrl+Shift+D / Alt+Shift+D | Split terminal right / down | W bookmark all tabs (verify) |
| Ctrl+Shift+H | Collapse / expand all projects | **P** go home (skipped if Orca prevents it) |
| Ctrl+Shift+F11, Ctrl+Shift+J | Switch between chat UI and terminal | **P** F11 fullscreen handler matches on `key === "F11"` without checking modifiers, in the capture phase, and calls `stopImmediatePropagation()` |
| Ctrl+Alt+Up / Ctrl+Alt+Down | Previous / next bot item | none |
| Ctrl+Shift+S | Go to symbol in workspace | none |

Actions with no default binding on Windows: Open Settings, Rename worktree, Toggle workspace board, Toggle agent dashboard, Open Tasks, Show Checks, Show Ports, Toggle sleeping workspaces, Maximize/Minimize floating workspace panel, New agent tab, New browser tab in right split, New mobile emulator tab, Rename active tab, Toggle Quick Commands menu, Toggle changes view, Send review notes to agent, Clear active pane, Equalize pane sizes, Set title, Clear pane title, Copy session ID, Toggle child workspaces, Switch input source, Move tab left/right.

Not collisions but worth testing: Pake Ctrl+Up / Ctrl+Down (scroll to top/bottom, skipped in editable elements), Ctrl+Q (quit, no Orca binding), Ctrl+Shift+I (DevTools in debug builds only, no Orca binding), F5 and F12 (no Orca binding), Ctrl+Shift+Delete (Pake clear cache; Orca uses Ctrl+Shift+Backspace).

Hard-coded keys outside this table (Escape to close dialogs and cancel, arrow/Enter in lists, Esc to interrupt an agent via `agent-interrupt-key-event`, Tab trapping) exist in about 120 chunks and were not enumerated; see Unknowns.

## 4. Outbound navigation targets

Everything the client loads at runtime comes from its own origin (`https://<your-orca>.example.com`: assets, WebSocket). The classification below is for navigation (clicks and `window.open`). The shell must keep the Orca origin internal and send the rest to the system browser.

| Class | Target | Where |
| --- | --- | --- |
| Internal | `https://<your-orca>.example.com/` (SPA, hash and query routing, `history.replaceState`), `blob:` and `data:` URLs for previews/downloads, `about:blank` popups opened by terminal links, srcdoc iframes | whole app |
| Internal (embedded) | The runtime's remote browser pane renders any site as streamed frames; those sites never navigate the shell | `browser-workspace-pane-CqD1iVbW.js` |
| External: product | `https://orca.dev/docs`, `https://orca.dev/docs/*` (terminal, review, model/worktrees, android-apk), `https://orca.dev/changelog`, `https://orca.dev/download/android`, `https://orca.dev/plugins?kind=translations`, `https://orca.dev/docs/telemetry`, `https://www.onorca.dev`, `https://www.onorca.dev/privacy`, `https://app.orca.dev/bots/share/`, `https://app.orca.dev/skills/share/`, `https://apps.apple.com/app/orca-ide/id6766130217` | `HelpMenuItems`, `MobilePage`, `App`, `SkillsPage`, `BotShareReceiveFlow` |
| External: community | `https://github.com/stablyai/orca`, `https://github.com/stablyai/orca/issues/`, `https://github.com/stablyai/orca-community-plugins.git`, `https://discord.gg/<invite>`, `https://x.com/orca_build`, `https://x.com/intent/post?text=` | `HelpMenuItems`, `SidebarFeedbackDialog`, `App`, `settings-interface-secondary-section-renderers` |
| External: auth / sign-in | `https://login.onorca.dev/` (cloud sign-in, stubbed in web: "Orca Cloud sign-in is not available in the browser fallback"), `https://accounts.google.com` (Gemini sign-in help), `https://id.atlassian.com/manage-profile/security/api-tokens`, `https://api.slack.com/apps`, `https://t.me/BotFather`, `https://console.cloud.google.com`, `https://www.larksuite.com`, `https://feishu.cn` | `bot-host-orca-account`, `structured-agent-session-delivery-notices`, `jira-connect-dialog`, `SlackWorkspacesSettings`, `BotTelegramSetupDialog`, `BotLarkSetupSteps` |
| External: provider docs and API-key pages | about 60 hosts, e.g. `cursor.com`, `code.claude.com`, `docs.github.com`, `cli.github.com`, `gitlab.com`, `platform.deepseek.com`, `aistudio.google.com`, `docs.x.ai`, `open.bigmodel.cn`, `z.ai`, `platform.minimax.io`, `opencode.ai`, `kilo.ai`, `docs.cline.bot`, `git-scm.com`, `nodejs.org`, `tailscale.com/download`, `developer.android.com/studio`, `chromewebstore.google.com`, `learn.microsoft.com`, `support.atlassian.com`, `dev.azure.com`; full list in the crawl | `agent-catalog-iSeW9UjN.js`, `settings-capability-section-renderers-mc5hk8pi.js`, `FeatureWallSetupChecklist-Be3dcDEH.js`, `Landing-R08d2G3X.js`, `remote-runtime-tailscale-hint-B8kt5GBS.js` |
| External: MCP connector endpoints | `https://mcp.<vendor>.com/mcp` for about 20 vendors (Notion, Linear, Sentry, Stripe, Vercel, Supabase, Atlassian...). These are shown as text or copied, not opened | `App-B9wldr1J.js`, `mcp-server-words-CGHmt8qf.js` |
| External: sub-resources (not navigation) | `avatars.githubusercontent.com` (images), `www.google.com/s2/favicons` (favicons), `fonts.googleapis.com`, `fonts.gstatic.com`, `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`, `esm.sh`, `unpkg.com` (allow-list strings for sandboxed visuals) | `GitHubInstallSurface`, `plugin-fonts`, `App` |
| Protocol links | `mailto:`, `tel:` | `markdown-preview-document-engine`, `ActivityInbox` |
| Namespace-only (never navigated) | `http://www.w3.org/*`, `http://json-schema.org/*`, `https://example.com/*` placeholders | libraries |

## 5. Pake configuration implied by the matrix

These are open decisions to settle in the spikes, not conclusions.

- Allow-list the Orca origin as internal (`--internal-url-regex` or `--safe-domain`) and keep `--incognito` off.
- Decide between `--new-window` (popups become Pake windows) and the default (popups denied, FP-19/FP-20 depend on `link_policy.js` routing). Test both.
- Keep `--enable-find` off (FP-40).
- Decide whether `--disabled-web-shortcuts` is needed to stop Pake's Ctrl+W/R/L/Q, F11 and zoom handlers (FP-12, FP-44, section 3). It does not disable the clipboard handler.
- Set `--download-dir` to a known folder (FP-28).
- Set `--min-width` and `--min-height` (FP-46).
- Do not use `--wasm` unless a spike shows a need: the bundle contains no `SharedArrayBuffer` use beyond a type check in `use-plugin-frame-entry`.

## 6. Features stubbed in the web client (not part of parity)

The web shim in `web-DoqKTlfl.js` returns an error or an empty value for these, so they are absent in Orca Web in Edge too: local PTYs, SSH target management and port forwarding, workspace port scan, local folder pickers (`pickDirectory`, `pickImage`, `pickAudio`, `pickRepoIconImage` return null), file-manager and external-editor open, remote file download and "save server download", uploading local files to the runtime and `prepareDroppedPaths`, dropped-file path resolution, selection clipboard, native menu and window controls, auto-update, telemetry, browser data and cookie import, grab and hover extraction in the browser pane, selection screenshots, mobile emulator, Orca Cloud sign-in, skill install/publish/update, diagnostics send, commit-message, PR-detail and Jira-title generation, computer-awake mode, administrator restart, agent session history clear, and review-file views.

## 7. Unknowns

1. Which keys Orca prevents versus lets through. Whether Pake's handlers (Ctrl+W, Ctrl+L, Ctrl+Shift+H, Alt+Left/Right, Ctrl+Shift+F11, Ctrl+C/X/A/V on xterm's textarea) actually fire needs a runtime test; the source analysis only shows that they can.
2. Whether WebView2 on the target PCs supports WebCrypto Ed25519 (FP-04). The required Chromium version and the WebView2 Evergreen version on Windows 10/11 are not confirmed here.
3. Exact WebView2 permission behaviour with Pake: prompt wording, persistence, and how a user resets a denied microphone or clipboard permission.
4. Whether the server's response headers set a CSP (`worker-src`, `wasm-unsafe-eval`, `frame-src`) that differs from what Edge shows. Only the static files were fetched, not the tunnel's headers on a paired session.
5. Behaviour of the `confirm()` dialog and `window.open()` with Pake's `link_policy.js` (FP-19, FP-20); the injected script was read, not run.
6. Hard-coded key handling outside the `defaultBindings` table (Escape, arrow navigation, agent interrupt, Tab handling). About 120 chunks mention `Escape`; none were mapped one by one.
7. The `uiZoomLevel` mechanism: `getZoomLevel`/`setZoomLevel` are stubbed in the shim (they store a number), so how the zoom is applied was not traced (FP-44).
8. Chunks that reference desktop-only elements (`<webview>` in `ArtifactsPage`, `BrowserPaneOverlayLayer`) may be reachable on web through a feature flag; not confirmed.
9. Wire-level details of the encrypted WebSocket protocol (frame sizes, heartbeat interval, reconnect backoff) were not read; they matter for sleep/resume tests (FP-06).
10. Web Speech, camera, screen capture, Web Share, File System Access, Notifications, Service Workers, Wake Lock, `window.print`, `EyeDropper` and fullscreen APIs were searched in the non-vendor chunks and not found, which is why they have no matrix rows. Vendor chunks (`use-monaco-theme`, `ts.worker`, `heic-to`, `pdf.worker.min`) were not scanned for them.
11. The lazy chunk set can change when the runtime is upgraded; the file hashes above identify the analysed build only.
