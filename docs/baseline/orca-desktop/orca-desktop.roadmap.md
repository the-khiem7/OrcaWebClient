---
baseline_schema: "3.1.0"
pack: "orca-desktop"
document: "roadmap"
status: "active"
updated: "2026-12-15"
code_ref: "3f4e090"
---

# Orca Desktop: roadmap

## Phase index

| Phase | Name | Status | Depends on |
|---|---|---|---|
| OD-P1 | Feature inventory | complete | - |
| OD-P2 | Spike: Pake on Windows against a plain URL | complete | OD-P1 |
| OD-P3 | Spike: multi-server approach B | complete | OD-P2 |
| OD-P4 | Spike: native notifications and tray | complete | OD-P2 |
| OD-P5 | Decide approach and flags | complete | OD-P3, OD-P4 |
| OD-P6 | Build the app | complete | OD-P5 |
| OD-P7 | Parity verification on the temporary tunnel | complete | OD-P6 |
| OD-P8 | Final acceptance on a real user tunnel | partially complete | OD-P7 |

## OD-P1: feature inventory

- Status: complete.
- Gate: `docs/feature-parity.md` lists 53 rows FP-01 to FP-53, shortcut collisions, outbound targets, implied Pake configuration, stubbed features and unknowns.
- Evidence: the inventory is a static analysis of one Orca Web build. Nothing in it was run.

## OD-P2: spike, Pake on Windows against a plain URL

- Goal: build a plain URL app with `pake <url>` against a temporary tunnel and test every parity row. Record which Pake flags and injected fixes each row needs.
- Steps: install the toolchain (Node >= 22.12, pnpm, Rust stable MSVC, Visual Studio Build Tools 2022 C++ workload, WebView2 Runtime, `pake-cli`, `cloudflared`); start the throwaway runtime and quick tunnel (OD-D8); build with `--disabled-web-shortcuts` (OD-D4) and `--keep-binary`; pair a throwaway device; walk FP-01 to FP-53.
- Must check: Ed25519 WebCrypto (FP-04), terminal Ctrl+C and Ctrl+V, clipboard read prompt, `window.open` with and without `--new-window` (FP-19, FP-20), microphone permission, shortcut collisions, F11 handler, sleep and resume (FP-06).
- Gate: every parity row has a result (pass, fail with a needed flag or injected fix, or blocked) and a table of flags and fixes per row is recorded. Inputs to OD-D13 and OD-D14.
- Status: complete. Evidence: `docs/spikes/pake-parity.md` and `spikes/pake-parity/`: 30 pass in plain Pake, 10 pass with a flag or inject, 0 fail, 13 untested; recommended flag set and five injects.

## OD-P3: spike, multi-server approach B

- Goal: show that a packaged launcher page can serve any tunnel URL with one build.
- Steps: launcher page with paste field for a tunnel URL or full pairing link; server list; last-server restore on start; `--inject` script with "Switch server"; test that `--inject` runs on the remote origin after cross-origin navigation; test microphone, clipboard, WebSocket, downloads and storage after that navigation; link policy for arbitrary hosts; Cloudflare Access hosts and `CF_Authorization` persistence by design only (OD-D9).
- Gate: OD-D10 and OD-D11 have a recommendation backed by observed results, or approach B is shown to fail and the next approach is proposed.
- Status: complete. Evidence: `docs/spikes/launcher.md` and `spikes/launcher/`: inject runs on the remote origin, pairing and per-origin storage survive switch and restart, link rule and simulated Access chain pass, 12 parser unit tests pass.

## OD-P4: spike, native notifications and tray

- Goal: tray icon with hide-on-close, and a native Windows notification when an agent finishes or needs attention.
- Steps: compare inject-based detection against the Pake or Tauri notification plugin; confirm tray and hide-on-close work with the portable exe.
- Gate: the notification mechanism (OD-D12) has a recommendation backed by a working notification or a documented failure.
- Status: complete. Evidence: `docs/spikes/pake-parity.md` (Orca Web's dispatch hook raised a toast from the installed app; tray, hide-on-close and single instance work) and the built app: toasts show from the portable exe after the start-up registration of OD-D12 (`docs/parity-checklist.md`, FP-50).

## OD-P5: decide approach and flags

- Goal: close the open questions as decisions with reasons.
- Gate: each open question is closed by a decision entry in the hallucination document, and the final flag list is written down.
- Status: complete. Evidence: OD-D10 to OD-D14 close every question; the flag list is OD-D16.

## OD-P6: build the app

- Goal: launcher, injected scripts, Pake config, a reproducible build script producing the portable exe (OD-D2), and a user README. Executable `Orca Desktop.exe`, identifier `vn.id.duykhiem.orcadesktop` (OD-D3).
- Gate: a clean checkout builds the exe with one documented command. The README states the toolchain and how to add a server.
- Status: complete. Evidence: `cd app; pwsh -File build.ps1` installs the pinned pake-cli 3.22.0, applies the toast patch and writes `dist/Orca Desktop.exe`: 8,465,408 bytes, SHA-256 `8A6FB3127936381AF3ADC311E32B920FAFA22424078538148D20078F1F286975` (build of commit 721d316 sources). `pnpm test` in `app/`: 19 unit tests pass (12 parser, 7 link rule). `README.md` covers the toolchain, first run and switching servers. Layout: `orca-desktop.sourcecode.md`.

## OD-P7: parity verification on the temporary tunnel

- Goal: tick every row FP-01 to FP-53 in the built app against the throwaway runtime and quick tunnel.
- Gate: all 53 rows pass, or each failure has a recorded reason accepted as a deliberate gap.
- Status: complete. Evidence: `docs/parity-checklist.md`, 2026-12-15: 37 pass (N/A counted as pass), 12 pass with an app fix, 0 fail, 4 untestable on a throwaway runtime: FP-34 (a runtime browser tab is not shown by this web build, in Edge either), FP-38 (no voice settings or speech model), FP-39 (no agent account on the runtime), FP-49 (no mobile pairing page in this web build). Three defects found in the run were fixed and rechecked on a rebuilt exe (OD-D17, OD-D18, OD-D19). The Ctrl+K and Ctrl+P palette item behaves as in Edge (OD-D20). The first throwaway runtime and tunnel stopped mid-run; the rest ran on a second throwaway runtime and quick tunnel (OD-D8).

## OD-P8: final acceptance on a real user tunnel

- Goal: pair a device to a real runtime through a real tunnel and run the parity checklist once more.
- Gate: checklist passes on the real tunnel. Access behaviour stays marked not verified unless an Access-protected tunnel is used (OD-D9).
- Carry-over to check here: FP-34, FP-38, FP-39 and FP-49 on a runtime that has a browser tab, voice, an agent account and the mobile page; FP-16 and FP-25 in the chat composer; the agent-finished toast from a real agent run and toast click routing; FP-06 PC sleep and resume; FP-45 live Windows theme switch; FP-13 with a real Windows IME; FP-27 tab and worktree reordering; the Ctrl+K palette on that Orca Web build (OD-D20); a hand drag from Explorer (FP-26).
- Status: partially complete, 2026-12-15, `docs/parity-checklist.md` section "OD-P8". One device was paired to a real runtime through its tunnel and revoked at the end (3 devices before, 4 during, 3 after). The app restored the pairing and the last server after a restart, and after a reload. Of FP-01 to FP-53: 23 pass (N/A rows counted as pass), 0 pass-with-fix, 0 fail, 30 not run. Closed here: FP-34 (OD-D22), FP-39 (composer paste and attach, no agent started), the agent-finished and terminal-bell notifications (delivered through the bridge), FP-45 read only, large diff view, the Ctrl+K palette (OD-D20), FP-16 and FP-25 in the chat composer. Remaining: (1) the "needs real input" batch in the checklist (OS accelerators, terminal clipboard, IME, drag, permission prompts and `beforeunload`, links to the default browser, tray and hide-on-close, toast click routing, live Windows theme switch, sleep and resume), run only with the owner's approval of real OS input; (2) FP-38 dictation and FP-49 mobile page, which need a setting changed or the microphone prompt answered; (3) checks that would change the real runtime or need a second server (FP-07, FP-22, FP-23, FP-28, FP-30, FP-32, FP-33, FP-37, FP-43, FP-48); (4) Cloudflare Access, not verified because the tunnel has no Access application (OD-D9). Gate: not met until those rows run or the owner accepts them as deliberate gaps.

## Risks

| Risk | Where tracked | Status |
|---|---|---|
| Ed25519 WebCrypto in WebView2 | OD-P2, FP-04 | closed: works in WebView2 158 |
| Pake clipboard handler on terminal Ctrl+C and Ctrl+V | OD-P2, OD-D14 | closed by `od-clipboard.js` |
| Clipboard read permission prompt | OD-P2 | WebView2 prompts once per origin, remembered; same as Edge |
| `window.open` without `--new-window` | OD-P2, OD-D13 | closed by `od-links.js` |
| Microphone permission in WebView2 | OD-P2, OD-P3 | WebView2 prompts once per origin, remembered |
| Shortcut collisions | OD-P2, OD-D4 | closed for the walked keys; OD-D18, OD-D19 |
| Pake F11 handler | OD-P2 | replaced by `od-keys.js` (plain F11 only) |
| Access login flow unverified | OD-D9, OD-P8 | open: simulation only; the real tunnel has no Access application |
| A pairing link leaves a device behind until it is revoked | OD-D23 | closed for this run: revoked |
| Toast patch tied to pake-cli 3.22.0 | OD-D12, OD-D16 | `build.ps1` refuses another version |
| A "Block" answer to a permission prompt can only be undone by deleting the profile | OD-P2 | open, as in the parity spike |

## Next action

Ask the owner to approve one batch of real OS input on the real tunnel (the "Needs real input" list in `docs/parity-checklist.md`), then pair a fresh device, run that batch with `app/test/tools` input scripts, update the OD-P8 section and revoke the device. Close OD-P8 when those rows run or the owner accepts them as gaps.
