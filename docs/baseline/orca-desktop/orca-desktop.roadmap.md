---
baseline_schema: "3.1.0"
pack: "orca-desktop"
document: "roadmap"
status: "active"
updated: "2026-12-15"
code_ref: "ae3162c"
---

# Orca Desktop: roadmap

## Phase index

| Phase | Name | Status | Depends on |
|---|---|---|---|
| OD-P1 | Feature inventory | complete | - |
| OD-P2 | Spike: Pake on Windows against a plain URL | not started | OD-P1 |
| OD-P3 | Spike: multi-server approach B | not started | OD-P2 |
| OD-P4 | Spike: native notifications and tray | not started | OD-P2 |
| OD-P5 | Decide approach and flags | not started | OD-P3, OD-P4 |
| OD-P6 | Build the app | not started | OD-P5 |
| OD-P7 | Parity verification on the temporary tunnel | not started | OD-P6 |
| OD-P8 | Final acceptance on a real user tunnel | not started | OD-P7 |

## OD-P1: feature inventory

- Status: complete.
- Gate: `docs/feature-parity.md` lists 53 rows FP-01 to FP-53, shortcut collisions, outbound targets, implied Pake configuration, stubbed features and unknowns.
- Evidence: the inventory is a static analysis of one Orca Web build. Nothing in it was run.

## OD-P2: spike, Pake on Windows against a plain URL

- Goal: build a plain URL app with `pake <url>` against a temporary tunnel and test every parity row. Record which Pake flags and injected fixes each row needs.
- Steps: install the toolchain (Node >= 22.12, pnpm, Rust stable MSVC, Visual Studio Build Tools 2022 C++ workload, WebView2 Runtime, `pake-cli`, `cloudflared`); start the throwaway runtime and quick tunnel (OD-D8); build with `--disabled-web-shortcuts` (OD-D4) and `--keep-binary`; pair a throwaway device; walk FP-01 to FP-53.
- Must check: Ed25519 WebCrypto (FP-04), terminal Ctrl+C and Ctrl+V (OD-Q5), clipboard read prompt, `window.open` with and without `--new-window` (OD-Q4, FP-19, FP-20), microphone permission, shortcut collisions, F11 handler, sleep and resume (FP-06).
- Gate: every parity row has a result (pass, fail with a needed flag or injected fix, or blocked) and a table of flags and fixes per row is recorded. Closes inputs to OD-Q4 and OD-Q5.
- Status: not started. Evidence: none.

## OD-P3: spike, multi-server approach B

- Goal: show that a packaged launcher page can serve any tunnel URL with one build.
- Steps: launcher page with paste field for a tunnel URL or full pairing link; server list; last-server restore on start; `--inject` script with "Switch server"; test that `--inject` runs on the remote origin after cross-origin navigation; test microphone, clipboard, WebSocket, downloads and storage after that navigation; link policy for arbitrary hosts (`--internal-url-regex`, `--safe-domain`, `--force-internal-navigation`); Cloudflare Access hosts and `CF_Authorization` persistence by design only (OD-D9).
- Gate: OD-Q1 and OD-Q2 have a recommendation backed by observed results, or approach B is shown to fail and the next approach is proposed.
- Status: not started. Evidence: none.

## OD-P4: spike, native notifications and tray

- Goal: tray icon with hide-on-close, and a native Windows notification when an agent finishes or needs attention.
- Steps: compare inject-based detection against the Pake or Tauri notification plugin (OD-Q3); confirm tray and hide-on-close work with the portable exe.
- Gate: OD-Q3 has a recommendation backed by a working notification or a documented failure.
- Status: not started. Evidence: none.

## OD-P5: decide approach and flags

- Goal: close OD-Q1 to OD-Q5 as decisions with reasons.
- Gate: each open question is closed by a decision entry in the hallucination document, and the final flag list is written down.
- Status: not started.

## OD-P6: build the app

- Goal: launcher, injected scripts, Pake config, a reproducible build script producing the portable exe (OD-D2), and a user README. Executable `Orca Desktop.exe`, identifier `vn.id.duykhiem.orcadesktop` (OD-D3).
- Gate: a clean checkout builds the exe with one documented command. The README states the toolchain and how to add a server.
- Status: not started.

## OD-P7: parity verification on the temporary tunnel

- Goal: tick every row FP-01 to FP-53 in the built app against the throwaway runtime and quick tunnel.
- Gate: all 53 rows pass, or each failure has a recorded reason accepted as a deliberate gap.
- Status: not started.

## OD-P8: final acceptance on a real user tunnel

- Goal: pair a device to a real runtime through a real tunnel and run the parity checklist once more.
- Gate: checklist passes on the real tunnel. Access behaviour stays marked not verified unless an Access-protected tunnel is used (OD-D9).
- Status: not started. Entered only after OD-P7 passes (OD-D8).

## Risks

| Risk | Where tracked |
|---|---|
| Ed25519 WebCrypto in WebView2 | OD-P2, FP-04 |
| Pake clipboard handler on terminal Ctrl+C and Ctrl+V | OD-P2, OD-Q5 |
| Clipboard read permission prompt | OD-P2 |
| `window.open` without `--new-window` | OD-P2, OD-Q4 |
| Microphone permission in WebView2 | OD-P2, OD-P3 |
| Shortcut collisions | OD-P2, OD-D4 |
| Pake F11 handler | OD-P2 |
| Access login flow unverified | OD-D9, OD-P8 |

## Next action

Start OD-P2. First install and check the toolchain listed in OD-P2 (Node >= 22.12, pnpm, Rust stable MSVC, Visual Studio Build Tools 2022 C++ workload, WebView2 Runtime, `pake-cli`, `cloudflared`), then start the throwaway runtime with `orca serve` and `ORCA_USER_DATA_PATH` pointing to a throwaway folder, and expose it with `cloudflared tunnel --url`.
