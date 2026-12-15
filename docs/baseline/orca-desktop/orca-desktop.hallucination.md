---
baseline_schema: "3.1.0"
pack: "orca-desktop"
document: "hallucination"
status: "active"
updated: "2026-12-15"
code_ref: "ae3162c"
---

# Orca Desktop: open questions and decisions

## Entry index

| ID | About | Status | Related |
|---|---|---|---|
| OD-Q1 | Approach for one build with any tunnel URL (A, B, C or D) | open | OD-Q2, OD-D2 |
| OD-Q2 | Link policy flags for arbitrary user hosts and Access hosts | open | OD-Q1, OD-D5 |
| OD-Q3 | Notification mechanism: inject-based detection or Pake/Tauri notification plugin | open | OD-D6 |
| OD-Q4 | `--new-window` versus default popup handling | open | OD-D5 |
| OD-Q5 | Fix for Pake clipboard handler versus terminal Ctrl+C and Ctrl+V | open | OD-D4 |
| OD-D1 | Windows x64 is the only target | closed | OD-D2 |
| OD-D2 | Portable `.exe` from `--keep-binary`, no installer | closed | OD-D1 |
| OD-D3 | App name, bundle identifier, executable name | closed | |
| OD-D4 | Pake web shortcuts disabled | closed | OD-Q5 |
| OD-D5 | External links open in the default browser, Orca server pages stay in the app | closed | OD-Q2, OD-Q4 |
| OD-D6 | Native extras: tray with hide-on-close, notifications; exclusions | closed | OD-Q3 |
| OD-D7 | Repo docs and launcher UI in English | closed | |
| OD-D8 | Spikes run on a throwaway runtime and quick tunnel, real tunnel only in Phase 8 | closed | |
| OD-D9 | Cloudflare Access support is designed from documentation and marked not verified | closed | OD-Q2 |

## Open questions

### OD-Q1: which approach gives one build for any tunnel URL

- Options: A (one build per URL), B (packaged launcher page with server list and an injected "Switch server"), C (fixed origin, pairing code only), D (fork Pake's Rust template). Detail in `orca-desktop.introduction.md`.
- Recommendation: B, spiked first in Phase 3. A is the fallback, D only if B cannot meet parity, C is rejected for now because of client and runtime version skew.
- Settled by: Phase 3 results, recorded in Phase 5. Sub-questions: does `--inject` run on the remote origin after a cross-origin navigation from a local page; do microphone, clipboard, WebSocket, downloads and storage behave as in Edge; does the last-used server restore on start.

### OD-Q2: how do link-policy flags cover arbitrary user hosts and Access hosts

- Options: `--internal-url-regex`, `--safe-domain`, `--force-internal-navigation`, or a rule in the injected script that reads the active server from the launcher's stored list.
- Recommendation: derive the internal set at runtime from the saved server hostnames plus `*.cloudflareaccess.com` and identity-provider hosts, if Pake flags cannot take a runtime value. Falls to the injected script otherwise.
- Settled by: Phase 3. Needs the saved-server list and Access hosts from OD-D9.

### OD-Q3: how are native notifications produced

- Options: detect agent completion or attention events in an injected script and call a notification API; use the Pake or Tauri notification plugin; a combination. Orca Web has no Notification API usage today (inventory section 7 item 10), so there is nothing to hook directly.
- Recommendation: inject-based detection feeding the Tauri notification plugin, if the plugin is reachable from Pake. Settled by the Phase 4 spike.

### OD-Q4: `--new-window` or the default popup handling

- Options: `--new-window` (popups become Pake windows) or the default (popups denied, FP-19 and FP-20 depend on Pake's `link_policy.js` routing).
- Recommendation: test both in Phase 2 and pick the one that passes FP-19 and FP-20 without opening extra windows. Multi-window is out of scope (OD-D6).

### OD-Q5: how to stop Pake's clipboard handler from breaking terminal Ctrl+C and Ctrl+V

- Context: `--disabled-web-shortcuts` does not disable the clipboard handler (inventory section 5).
- Options: injected script that restores default behaviour for xterm's textarea; a Pake config change; a Rust template change (approach D territory).
- Recommendation: injected script first. Settled in Phase 2 by a terminal copy and paste test.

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
- Note: the flag does not disable the clipboard handler, tracked in OD-Q5 [agent].

### OD-D5: link routing

- Decision: external links (GitHub, docs, anything off the Orca server and its Access login) open in the default browser. Orca server pages stay in the app. Decided: product brief, 2026-12-15.
- Why: keeps the shell a single-purpose window and sends unrelated sites to the user's browser, with the target list in inventory section 4 [user].

### OD-D6: native extras and exclusions

- Decision: add a system tray icon with hide-on-close, and native Windows notifications when an agent finishes or needs attention. Out of scope: global activation shortcut, multiple windows, `orca://` protocol handler, installer. Decided: product brief, 2026-12-15.
- Why: these are the native features worth adding beyond browser parity [user]. The notification mechanism is open in OD-Q3.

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
