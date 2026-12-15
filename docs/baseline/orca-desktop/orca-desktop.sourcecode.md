---
baseline_schema: "3.1.0"
pack: "orca-desktop"
document: "sourcecode"
status: "active"
updated: "2026-12-15"
code_ref: "14a9fae"
---

# Orca Desktop: source code

## Topology

| Path | Role |
|---|---|
| `app/package.json`, `app/pnpm-lock.yaml`, `app/.npmrc` | pins `pake-cli` 3.22.0; `package-import-method=copy` so the template can be patched without touching a shared pnpm store file |
| `app/pake.config.json` | Pake options: name, identifier, icon, tray icon, window size, minimum size, `disabledWebShortcuts`, `showSystemTray`, `hideOnClose`, `keepBinary`, inject order (OD-D16) |
| `app/build.ps1` | one-command build: `pnpm install --frozen-lockfile`, version check, toast patch, `CARGO_TARGET_DIR=%LOCALAPPDATA%\od-target`, `pake ./launcher --config pake.config.json`, copies the raw exe to `dist/Orca Desktop.exe`, deletes the MSI, prints size and SHA-256 |
| `app/patches/` | `od_toast.rs` (per-user AppUserModelID registration), `od-toast.png`, `README.md` (what is patched and how to move to a newer Pake) (OD-D12) |
| `app/launcher/` | the packaged first page at `http://tauri.localhost`: `index.html`, `launcher.js` (server list in `localStorage["orca.desktop.launcher.v1"]`, auto-open, add, rename, remove), `parse.js` (input parser), `bridge.html` and `bridge.js` (native calls for remote pages) |
| `app/inject/` | scripts Pake adds to every main-frame page, in this order: `od-rule.js` (link rule, pure), `od-bridge.js` (hidden bridge frame, `window.__odBridge.call`), `od-links.js` (link routing, OD-D11, OD-D13), `od-switch.js` (Switch server tab and keys), `od-keys.js` (F11, zoom, print keys), `od-clipboard.js` (OD-D14), `od-notify.js` (OD-D12), `od-theme.js` (theme loop fix) |
| `app/icons/` | `make-icon.ps1` and its outputs (OD-D15) |
| `app/test/` | unit tests (`parse.test.mjs`, `rule.test.mjs`), CDP scripts against a URL passed with `--url` or `OD_URL` (`e2e-server.mjs`), the local HTTPS simulation (`sim-server.mjs`, `e2e-links.mjs`, `e2e-access.mjs`, `e2e-switch.mjs`), parity probes (`palette-keys.mjs`, `ime.mjs`, `cdp-drag.mjs`, `os-drop.mjs`, `file-input.mjs`, `dialog-probe.mjs`, `ctrl-click.mjs`, `net-proxy.mjs`) and OS-input helpers in `test/tools/` |
| `spikes/` | the launcher and parity spikes, kept as the record |
| `README.md` | the end-user guide |

## Execution flow

1. The exe starts; the patched `run_app()` registers the toast identity under `HKCU` and writes the toast icon, then Pake opens `http://tauri.localhost/index.html`.
2. The launcher reads its server list. With a last-used server and auto-open on, it waits 1.2 s (Escape, Shift, Ctrl, Alt or typing cancels), checks reachability with a `no-cors` fetch, writes `window.name = "orca-desktop:<origin>"` and replaces itself with the server URL (plus a one-shot `#pairing=` fragment when a pairing link was pasted).
3. On every server, Access or IdP page, Pake runs the injects at DOMContentLoaded in the main frame. `od-bridge.js` mounts `http://tauri.localhost/bridge.html` in a hidden frame; the other injects call it for open-external, notify, fullscreen-toggle and set-zoom.
4. Ctrl+Alt+Shift+S or the tab replaces the page with `index.html#switch`, which never auto-opens.

## Tests

- `cd app; pnpm test`: 19 unit tests.
- `OD_ALLOW_WIPE=1 node test/e2e-server.mjs --url https://<your-orca>.example.com` (with `PAIRING_LINK_FILE` for a fresh pairing): deletes the app profile, pairs through the launcher and checks every inject and bridge operation.
- `node test/e2e-switch.mjs`, `e2e-links.mjs`, `e2e-access.mjs`: local simulation; needs `openssl` on PATH or `OPENSSL`.
