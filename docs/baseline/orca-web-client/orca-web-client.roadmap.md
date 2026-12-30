---
baseline_schema: "3.1.0"
pack: "orca-web-client"
document: "roadmap"
status: "active"
updated: "2026-12-31"
code_ref: "bea9a86"
---

# Orca Web Client: roadmap

## Phase index

| Phase | Name | Status | Depends on |
|---|---|---|---|
| OWC-P1 | Feature inventory | complete | - |
| OWC-P2 | Spike: Pake on Windows against a plain URL | complete | OWC-P1 |
| OWC-P3 | Spike: multi-server approach B | complete | OWC-P2 |
| OWC-P4 | Spike: native notifications and tray | complete | OWC-P2 |
| OWC-P5 | Decide approach and flags | complete | OWC-P3, OWC-P4 |
| OWC-P6 | Build the app | complete | OWC-P5 |
| OWC-P7 | Parity verification on the temporary tunnel | complete | OWC-P6 |
| OWC-P8 | Final acceptance on a real user tunnel | partially complete | OWC-P7 |
| OWC-P9 | Launcher redesign | complete | OWC-P6 |

## OWC-P1: feature inventory

- Status: complete.
- Gate: `docs/feature-parity.md` lists 53 rows FP-01 to FP-53, shortcut collisions, outbound targets, implied Pake configuration, stubbed features and unknowns.
- Evidence: the inventory is a static analysis of one Orca Web build. Nothing in it was run.

## OWC-P2: spike, Pake on Windows against a plain URL

- Goal: build a plain URL app with `pake <url>` against a temporary tunnel and test every parity row. Record which Pake flags and injected fixes each row needs.
- Steps: install the toolchain (Node >= 22.12, pnpm, Rust stable MSVC, Visual Studio Build Tools 2022 C++ workload, WebView2 Runtime, `pake-cli`, `cloudflared`); start the throwaway runtime and quick tunnel (OWC-D8); build with `--disabled-web-shortcuts` (OWC-D4) and `--keep-binary`; pair a throwaway device; walk FP-01 to FP-53.
- Must check: Ed25519 WebCrypto (FP-04), terminal Ctrl+C and Ctrl+V, clipboard read prompt, `window.open` with and without `--new-window` (FP-19, FP-20), microphone permission, shortcut collisions, F11 handler, sleep and resume (FP-06).
- Gate: every parity row has a result (pass, fail with a needed flag or injected fix, or blocked) and a table of flags and fixes per row is recorded. Inputs to OWC-D13 and OWC-D14.
- Status: complete. Evidence: `docs/spikes/pake-parity.md` and `spikes/pake-parity/`: 30 pass in plain Pake, 10 pass with a flag or inject, 0 fail, 13 untested; recommended flag set and five injects.

## OWC-P3: spike, multi-server approach B

- Goal: show that a packaged launcher page can serve any tunnel URL with one build.
- Steps: launcher page with paste field for a tunnel URL or full pairing link; server list; last-server restore on start; `--inject` script with "Switch server"; test that `--inject` runs on the remote origin after cross-origin navigation; test microphone, clipboard, WebSocket, downloads and storage after that navigation; link policy for arbitrary hosts; Cloudflare Access hosts and `CF_Authorization` persistence by design only (OWC-D9).
- Gate: OWC-D10 and OWC-D11 have a recommendation backed by observed results, or approach B is shown to fail and the next approach is proposed.
- Status: complete. Evidence: `docs/spikes/launcher.md` and `spikes/launcher/`: inject runs on the remote origin, pairing and per-origin storage survive switch and restart, link rule and simulated Access chain pass, 12 parser unit tests pass.

## OWC-P4: spike, native notifications and tray

- Goal: tray icon with hide-on-close, and a native Windows notification when an agent finishes or needs attention.
- Steps: compare inject-based detection against the Pake or Tauri notification plugin; confirm tray and hide-on-close work with the portable exe.
- Gate: the notification mechanism (OWC-D12) has a recommendation backed by a working notification or a documented failure.
- Status: complete. Evidence: `docs/spikes/pake-parity.md` (Orca Web's dispatch hook raised a toast from the installed app; tray, hide-on-close and single instance work) and the built app: toasts show from the portable exe after the start-up registration of OWC-D12 (`docs/parity-checklist.md`, FP-50).

## OWC-P5: decide approach and flags

- Goal: close the open questions as decisions with reasons.
- Gate: each open question is closed by a decision entry in the hallucination document, and the final flag list is written down.
- Status: complete. Evidence: OWC-D10 to OWC-D14 close every question; the flag list is OWC-D16.

## OWC-P6: build the app

- Goal: launcher, injected scripts, Pake config, a reproducible build script producing the portable exe (OWC-D2), and a user README. Executable `Orca Web Client.exe`, identifier `vn.id.duykhiem.orca.webclient` (OWC-D3).
- Gate: a clean checkout builds the exe with one documented command. The README states the toolchain and how to add a server.
- Status: complete. Evidence: `cd app; pwsh -File build.ps1` installs the pinned pake-cli 3.22.0, applies the toast patch and writes `dist/Orca Web Client.exe`: 8,465,408 bytes, SHA-256 `8A6FB3127936381AF3ADC311E32B920FAFA22424078538148D20078F1F286975` (build of commit 721d316 sources). `pnpm test` in `app/`: 19 unit tests pass (12 parser, 7 link rule). `README.md` covers the toolchain, first run and switching servers. Layout: `orca-web-client.sourcecode.md`.

## OWC-P7: parity verification on the temporary tunnel

- Goal: tick every row FP-01 to FP-53 in the built app against the throwaway runtime and quick tunnel.
- Gate: all 53 rows pass, or each failure has a recorded reason accepted as a deliberate gap.
- Status: complete. Evidence: `docs/parity-checklist.md`, 2026-12-15: 37 pass (N/A counted as pass), 12 pass with an app fix, 0 fail, 4 untestable on a throwaway runtime: FP-34 (a runtime browser tab is not shown by this web build, in Edge either), FP-38 (no voice settings or speech model), FP-39 (no agent account on the runtime), FP-49 (no mobile pairing page in this web build). Three defects found in the run were fixed and rechecked on a rebuilt exe (OWC-D17, OWC-D18, OWC-D19). The Ctrl+K and Ctrl+P palette item behaves as in Edge (OWC-D20). The first throwaway runtime and tunnel stopped mid-run; the rest ran on a second throwaway runtime and quick tunnel (OWC-D8).

## OWC-P8: final acceptance on a real user tunnel

- Goal: pair a device to a real runtime through a real tunnel and run the parity checklist once more.
- Gate: checklist passes on the real tunnel. Access behaviour stays marked not verified unless an Access-protected tunnel is used (OWC-D9).
- Carry-over to check here: FP-34, FP-38, FP-39 and FP-49 on a runtime that has a browser tab, voice, an agent account and the mobile page; FP-16 and FP-25 in the chat composer; the agent-finished toast from a real agent run and toast click routing; FP-06 PC sleep and resume; FP-45 live Windows theme switch; FP-13 with a real Windows IME; FP-27 tab and worktree reordering; the Ctrl+K palette on that Orca Web build (OWC-D20); a hand drag from Explorer (FP-26).
- Status: partially complete, 2026-12-15, `docs/parity-checklist.md` section "OWC-P8". One device was paired to a real runtime through its tunnel and revoked at the end (3 devices before, 4 during, 3 after). The app restored the pairing and the last server after a restart, and after a reload. Of FP-01 to FP-53: 23 pass (N/A rows counted as pass), 0 pass-with-fix, 0 fail, 30 not run. Closed here: FP-34 (OWC-D22), FP-39 (composer paste and attach, no agent started), the agent-finished and terminal-bell notifications (delivered through the bridge), FP-45 read only, large diff view, the Ctrl+K palette (OWC-D20), FP-16 and FP-25 in the chat composer. Remaining: (1) the "needs real input" batch in the checklist (OS accelerators, terminal clipboard, IME, drag, permission prompts and `beforeunload`, links to the default browser, tray and hide-on-close, toast click routing, live Windows theme switch, sleep and resume), run only with the owner's approval of real OS input; (2) FP-38 dictation and FP-49 mobile page, which need a setting changed or the microphone prompt answered; (3) checks that would change the real runtime or need a second server (FP-07, FP-22, FP-23, FP-28, FP-30, FP-32, FP-33, FP-37, FP-43, FP-48); (4) Cloudflare Access, not verified because the tunnel has no Access application (OWC-D9). Gate: not met until those rows run or the owner accepts them as deliberate gaps.

## OWC-P9: launcher redesign

- Goal: replace the one-column launcher with the direction picked on the sketch board (`design/launcher/board/`): direction A "Centred card" with the https fix from C, the add preview and bulleted causes from B, remove with undo and a 2 s countdown (OWC-D28 to OWC-D32). Keep storage schema v1, the never-stored pairing code, the framed guard, `#switch`, the preflight and `location.replace` navigation.
- Gate: `pnpm test` passes; the headless check `app/test/launcher-ui.mjs` passes end to end (add, connect to a stub server, switch back, rename, pin and remove persist across a reload); captures of every state in light and dark at 800 x 560 and 960 x 640, plus 400 px, look finished next to their board frames; AA contrast in both themes.
- Status: complete, 2026-12-31. `pnpm test`: 31 of 31 pass (12 new model tests). `node test/launcher-ui.mjs`: every check passes, including old v1 data loading unchanged, the `window.name` marker, the one-shot pairing fragment, the inert page while connecting, the 2 s countdown and the dialog focus trap. 72 captures with the board mapping, the deviations and the contrast table: `design/launcher/build/README.md`. The packaged-app scripts were updated for the new DOM (`#list li` count). Packaged run, 2026-12-31, version 0.2.0 (`cd app; pwsh -File build.ps1`): `dist/Orca Web Client.exe` 8,526,336 bytes, SHA-256 `6FF0EE538EF312EDDACB582BC1DC8BBE120293FA4265571DFB4AEA77CFDD6544`. ASCII and UTF-16LE scans found no user name, computer name, profile path, repository or parent folder name, account handle or email; the only drive paths are the `O:\inject\owc-*.js` remap residue (OWC-D26) and byte noise in machine code, the same as in 0.1.2. Against the local simulation only, with a throwaway WebView2 profile and the window minimised without activation: `e2e-switch.mjs` passes every check (first start, add and connect, switch by shortcut and by tab without a countdown, per-origin storage, duplicate refused, restart auto-open in 2.4 s, Escape keeps the launcher); `e2e-access.mjs` passes 3 of 3 after its two login-link clicks moved to DOM clicks, because CDP mouse clicks are lost while the window is minimised (5 of 6 runs stalled before). Not run: `e2e-links.mjs` (hands links to the default browser, which opens a window in front and contacts real hosts) and `e2e-server.mjs` (needs a real server).

## Risks

| Risk | Where tracked | Status |
|---|---|---|
| Ed25519 WebCrypto in WebView2 | OWC-P2, FP-04 | closed: works in WebView2 158 |
| Pake clipboard handler on terminal Ctrl+C and Ctrl+V | OWC-P2, OWC-D14 | closed by `owc-clipboard.js` |
| Clipboard read permission prompt | OWC-P2 | WebView2 prompts once per origin, remembered; same as Edge |
| `window.open` without `--new-window` | OWC-P2, OWC-D13 | closed by `owc-links.js` |
| Microphone permission in WebView2 | OWC-P2, OWC-P3 | WebView2 prompts once per origin, remembered |
| Shortcut collisions | OWC-P2, OWC-D4 | closed for the walked keys; OWC-D18, OWC-D19 |
| Pake F11 handler | OWC-P2 | replaced by `owc-keys.js` (plain F11 only) |
| Access login flow unverified | OWC-D9, OWC-P8 | open: simulation only; the real tunnel has no Access application |
| A pairing link leaves a device behind until it is revoked | OWC-D23 | closed for this run: revoked |
| Toast patch tied to pake-cli 3.22.0 | OWC-D12, OWC-D16 | `build.ps1` refuses another version |
| A "Block" answer to a permission prompt can only be undone by deleting the profile | OWC-P2 | open, as in the parity spike |

## Next action

Version 0.2.0 (the redesigned launcher of OWC-P9 and the notification icon fix of OWC-D27) is published as release v0.2.0 with `OrcaWebClient-0.2.0-x64.exe` (SHA-256 `6FF0EE538EF312EDDACB582BC1DC8BBE120293FA4265571DFB4AEA77CFDD6544`, checked on a fresh download) and its `.sha256` file; the 0.1.2 release page points to it. Still not verified: the notification icon on screen, the default-browser link hand-off, and the redesigned launcher against a live Orca server. After that: the owner-approved real-input batch for OWC-P8 ("Needs real input" in `docs/parity-checklist.md`).
