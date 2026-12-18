# Pake template patch: toast identity

Pinned against `pake-cli` 3.22.0 (`package.json`). `build.ps1` applies it to the installed copy of the template
(`node_modules/pake-cli/src-tauri`) before every build, and stops if the pinned version changes.

## Why

Windows shows a toast only for an AppUserModelID it knows. A portable exe has no installer and no Start-menu shortcut,
so Windows drops the toast silently. Pake's remote pages and the launcher page have no IPC command that can write the
registry, so the app has to do it itself in Rust at start.

## What it changes

| File | Change |
|---|---|
| `src/owc_toast.rs` (new, from `patches/owc_toast.rs`) | `register_toast_identity(identifier, display_name)` writes `HKCU\Software\Classes\AppUserModelId\<identifier>` with `DisplayName` and `IconUri`, and writes `%LOCALAPPDATA%\<identifier>\toast-icon-<hash>.png` (FNV-1a hash of the icon bytes; older `toast-icon*.png` files are removed, so a new icon gets a new `IconUri` and is not served from the Windows icon cache). Uses `windows-sys` Registry calls Pake already depends on. |
| `src/lib.rs` | `mod owc_toast;` and one call in `run_app()` right after `get_pake_config()`. |
| `png/owc-toast.png` (new, from `patches/owc-toast.png`) | Icon embedded in the exe and written to disk for `IconUri`. |

Per user, no admin rights, idempotent (runs at every start). To remove it: delete the registry key and the folder
`%LOCALAPPDATA%\vn.id.duykhiem.orca.webclient`.

## Upgrading Pake

Raise `pake-cli` in `package.json` (exact version), run `pnpm install`, re-read `src/lib.rs` `run_app()` and
`src/util.rs`, update the anchors and the version check in `build.ps1`, rebuild, and re-run the notification check.
