---
baseline_schema: "3.1.0"
pack: "orca-desktop"
document: "introduction"
status: "active"
updated: "2026-12-15"
code_ref: "ae3162c"
---

# Orca Desktop: introduction

## Scope

Orca Desktop is a Windows x64 desktop app that wraps the Orca Web client in its own window. It is built with Pake (tw93/Pake, latest 3.22.x, which runs on Tauri 2 and WebView2).

Each user runs their own Orca runtime and publishes its web client through a Cloudflare Tunnel at their own hostname, written in docs as `https://<your-orca>.example.com`. The app is a shell around that URL. It adds no features to Orca Web other than the native extras listed under Target.

## Current truth

- Implemented: nothing. The repository holds ignore rules (`.gitignore`), the parity inventory (`docs/feature-parity.md`) and this pack. No app code, launcher, Pake config or build script exists.
- Verified: nothing has been run. Pake, WebView2 behaviour, the Access flow and every parity row are untested. The inventory is a static analysis of one Orca Web build (see its section 7, Unknowns).
- Decided: the items in `orca-desktop.hallucination.md` under Closed decisions (OD-D1 to OD-D9).
- Undecided: the multi-server approach and several flag choices, tracked as open questions OD-Q1 to OD-Q5 in `orca-desktop.hallucination.md`.

## Target

- Full feature parity with Orca Web running in Edge or Chrome. If a feature is missing, users have no reason to use the app instead of the browser. The 53 rows FP-01 to FP-53 in `docs/feature-parity.md` are the acceptance checklist. That file also holds the shortcut collisions (its section 3), the outbound navigation targets (section 4), the Pake configuration implied by the matrix (section 5), the features stubbed in the web client that are not part of parity (section 6), and the unknowns (section 7). This pack refers to it and does not copy it.
- One build works for any Orca tunnel URL. The URL changes over time and differs per user, so a rebuild per URL is not acceptable as the main path.
- Tunnels protected by Cloudflare Access (OAuth or identity-provider login, email one-time PIN) work. `*.cloudflareaccess.com` and identity-provider pages stay inside the app, and the `CF_Authorization` cookie persists across restarts. No Access-protected test tunnel is available, so this is designed from Cloudflare documentation and stays marked as not verified against a live Access application until one is available.
- Native extras beyond browser parity: a system tray icon with hide-on-close, and native Windows notifications when an agent finishes or needs attention. Orca Web has no Notification API usage today, so the notification mechanism needs a spike (OD-Q3).
- Out of scope: a global activation shortcut, multiple windows, an `orca://` protocol handler, an installer, any platform other than Windows x64.

## Candidate approaches for "one build, any URL"

| Approach | Idea | Role |
|---|---|---|
| A | One build per URL (`pake <url>`) | Fallback only. Every URL change needs a rebuild with Rust and MSVC. |
| B | A local launcher page packaged in the app. The user pastes a tunnel URL or a full pairing link. The app keeps a server list, reopens the last-used server on start, and an injected script (`--inject`) offers "Switch server" to return to the launcher. | Preferred. Spike first (Phase 3). |
| C | Fixed origin, switch runtimes by pairing code only | Risk of client and runtime version skew. The client holds one environment. |
| D | Fork Pake's Rust template (native menu and config file) | Full control, heavy maintenance. Only if B cannot meet parity. |

The choice is open: OD-Q1 in `orca-desktop.hallucination.md`. Open questions under approach B: whether `--inject` runs on the remote origin after a cross-origin navigation from a local page; whether microphone, clipboard, WebSocket, downloads and storage behave as in the browser; how the internal-versus-external link flags (`--internal-url-regex`, `--safe-domain`, `--force-internal-navigation`) cover arbitrary user hosts (OD-Q2).

## Constraints

- Platform: Windows x64 with WebView2 Runtime. Deliverable: a portable `.exe` from Pake's `--keep-binary` output, no MSI or NSIS installer.
- Naming: app name `Orca Desktop`, bundle identifier `vn.id.duykhiem.orcadesktop`, executable `Orca Desktop.exe`.
- Pake's built-in web shortcuts are disabled (`--disabled-web-shortcuts`) so Orca Web keybindings win.
- External links open in the default browser. Orca server pages and the Access login pages stay in the app.
- Repo docs and launcher UI are in English.
- Toolchain: Node >= 22.12, pnpm, Rust stable (MSVC), Visual Studio Build Tools 2022 with the C++ workload, WebView2 Runtime, `pake-cli`, `cloudflared`.
- Test material: spikes use a throwaway Orca runtime started with `orca serve` under its own profile (`ORCA_USER_DATA_PATH` pointing to a throwaway folder), exposed through a temporary Cloudflare quick tunnel (`cloudflared tunnel --url`, hostnames under `*.trycloudflare.com`). A real user tunnel and runtime are used only in Phase 8, because pairing a new device to a real runtime is a sensitive action (OD-D8).
- Records: repo files carry no real tunnel hostname, only `https://<your-orca>.example.com`.

## Risks carried from the inventory

| Risk | Parity rows or section | Checked in |
|---|---|---|
| Ed25519 in WebCrypto may be unsupported in the installed WebView2 | FP-04, inventory section 7 item 2 | Phase 2 |
| Pake's clipboard handler may capture terminal Ctrl+C and Ctrl+V | inventory section 7 item 1 | Phase 2 |
| Clipboard read permission prompt behaviour | inventory section 7 item 3 | Phase 2 |
| `window.open` handling without `--new-window` | FP-19, FP-20, inventory section 7 item 5 | Phase 2 |
| Microphone permission in WebView2 on Windows | inventory section 7 item 3 | Phase 2 |
| Shortcut collisions between Orca Web and Pake | inventory section 3 | Phase 2, decided OD-D4 |
| Pake's F11 handler | inventory section 5 | Phase 2 |
| Access flow unverified against a live Access application | Target | Phase 8 if an Access tunnel exists |

## Document map

- `orca-desktop.roadmap.md`: phases, gates, risks status and the next action.
- `orca-desktop.hallucination.md`: open questions and closed decisions with reasons.
- `docs/feature-parity.md`: the parity inventory and acceptance checklist, outside the pack.
