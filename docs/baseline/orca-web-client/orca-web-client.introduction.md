---
baseline_schema: "3.1.0"
pack: "orca-web-client"
document: "introduction"
status: "active"
updated: "2026-12-31"
code_ref: "6f9716e"
---

# Orca Web Client: introduction

## Scope

Orca Web Client is a Windows x64 desktop app that wraps the Orca Web client in its own window. It is built with Pake (tw93/Pake, pinned to 3.22.0, which runs on Tauri 2 and WebView2; OWC-D16).

Each user runs their own Orca runtime and publishes its web client through a Cloudflare Tunnel at their own hostname, written in docs as `https://<your-orca>.example.com`. The app is a shell around that URL. It adds no features to Orca Web other than the native extras listed under Target.

## Current truth

- Implemented: the app in `app/` (launcher and bridge, injected scripts, Pake config, toast patch, icon, build script, tests), the end-user guide `README.md`, the two spikes in `spikes/` with their reports in `docs/spikes/`, the parity inventory `docs/feature-parity.md` and the parity result `docs/parity-checklist.md`. Code layout: `orca-web-client.sourcecode.md`.
- Verified: `app/build.ps1` builds `dist/Orca Web Client.exe` (portable, 8,465,408 bytes). The built exe was run against two throwaway runtimes behind temporary quick tunnels: 37 rows pass, 12 pass with an app fix, 0 fail, 4 untestable on a throwaway runtime (FP-34, FP-38, FP-39, FP-49). Toasts show from the portable exe. Cloudflare Access was exercised only against a local simulation (OWC-D9).
- Decided: OWC-D1 to OWC-D32 in `orca-web-client.hallucination.md`. No question is open.
- Launcher redesigned (OWC-P9, 2026-12-31): centred card with reachability dots, pinning, search above 8 servers, in-page dialogs and a 2 s countdown; verified headless, not yet in a released exe.
- Verified on a real user tunnel (OWC-P8, 2026-12-15): pairing through the launcher, restore after restart and reload, the browser tab (FP-34), chat composer paste and attach, agent-finished and terminal-bell notifications through the bridge; 23 of 53 rows pass, 0 fail, 30 not run (real input needed or the check would change the real runtime).
- Not done: the OWC-P8 rows that need real OS input, dictation, the mobile page, and Cloudflare Access (no Access application on that tunnel).
## Target

- Full feature parity with Orca Web running in Edge or Chrome. If a feature is missing, users have no reason to use the app instead of the browser. The 53 rows FP-01 to FP-53 in `docs/feature-parity.md` are the acceptance checklist. That file also holds the shortcut collisions (its section 3), the outbound navigation targets (section 4), the Pake configuration implied by the matrix (section 5), the features stubbed in the web client that are not part of parity (section 6), and the unknowns (section 7). This pack refers to it and does not copy it.
- One build works for any Orca tunnel URL. The URL changes over time and differs per user, so a rebuild per URL is not acceptable as the main path.
- Tunnels protected by Cloudflare Access (OAuth or identity-provider login, email one-time PIN) work. `*.cloudflareaccess.com` and identity-provider pages stay inside the app, and the `CF_Authorization` cookie persists across restarts. No Access-protected test tunnel is available, so this is designed from Cloudflare documentation and stays marked as not verified against a live Access application until one is available.
- Native extras beyond browser parity: a system tray icon with hide-on-close, and native Windows notifications when an agent finishes or needs attention. Orca Web has no Notification API usage; the app hooks Orca Web's own notification dispatch instead (OWC-D12).
- Out of scope: a global activation shortcut, multiple windows, an `orca://` protocol handler, an installer, any platform other than Windows x64.

## Chosen approach

One build serves any tunnel URL through a packaged launcher page and injected scripts (approach B, OWC-D10). The alternatives A, C and D and why they lost are recorded in OWC-D10. Link routing is decided at runtime by the inject (OWC-D11); native calls from remote pages go through a launcher-origin bridge frame because a local build grants remote pages no IPC.
## Constraints

- Platform: Windows x64 with WebView2 Runtime. Deliverable: a portable `.exe` from Pake's `--keep-binary` output, no MSI or NSIS installer.
- Naming: app name `Orca Web Client`, bundle identifier `vn.id.duykhiem.orca.webclient`, executable `Orca Web Client.exe`.
- Pake's built-in web shortcuts are disabled (`--disabled-web-shortcuts`) so Orca Web keybindings win.
- External links open in the default browser. Orca server pages and the Access login pages stay in the app.
- Repo docs and launcher UI are in English.
- Toolchain: Node >= 22.12, pnpm, Rust stable (MSVC), Visual Studio Build Tools 2022 with the C++ workload, WebView2 Runtime, `pake-cli`, `cloudflared`.
- Test material: spikes use a throwaway Orca runtime started with `orca serve` under its own profile (`ORCA_USER_DATA_PATH` pointing to a throwaway folder), exposed through a temporary Cloudflare quick tunnel (`cloudflared tunnel --url`, hostnames under `*.trycloudflare.com`). A real user tunnel and runtime are used only in Phase 8, because pairing a new device to a real runtime is a sensitive action (OWC-D8).
- Records: repo files carry no real tunnel hostname, only `https://<your-orca>.example.com`.

## Document map

- `orca-web-client.roadmap.md`: phases, gates, risks status and the next action.
- `orca-web-client.hallucination.md`: closed decisions with reasons, and lessons.
- `orca-web-client.sourcecode.md`: layout of `app/`, build and test entry points.
- `README.md` (repository root): the end-user guide (install, first run, switching servers, Access, permissions, notifications, shortcuts, limits, build from source).
- `docs/parity-checklist.md`: result of every parity row in the built app.
- `docs/feature-parity.md`: the parity inventory and acceptance checklist, outside the pack.
