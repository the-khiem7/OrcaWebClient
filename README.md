# Orca Web Client

Orca Web Client is a Windows app that shows [Orca Web](https://github.com/stablyai/orca) in its own window. You run an Orca runtime on a machine you control, publish its web client through a Cloudflare Tunnel, and open that address in Orca Web Client. The app adds a tray icon, native notifications and a server list. Everything else is Orca Web itself.

One download works for any tunnel address. You do not rebuild the app when your address changes.

## Requirements

- Windows 10 or 11, x64.
- The Microsoft Edge WebView2 Runtime. It ships with Windows 11 and current Windows 10 updates. If the app does not start, install the Evergreen runtime from Microsoft.
- An Orca runtime reachable over HTTPS (see the next section).

There is no installer. `Orca Web Client.exe` runs from any folder.

## Publish Orca Web through a Cloudflare Tunnel

1. Start the Orca runtime with its web client and tell it the public address it will be reached at, for example:

   ```powershell
   orca serve --port 6790 --bind 127.0.0.1 --pairing-address wss://<your-orca>.example.com
   ```

2. Point a Cloudflare Tunnel at the runtime. For a named tunnel, add a public hostname `<your-orca>.example.com` whose service is `http://127.0.0.1:6790`. For a quick test, `cloudflared tunnel --url http://127.0.0.1:6790` prints a temporary `https://....trycloudflare.com` address (it changes on every start).
3. Open `https://<your-orca>.example.com/` in a browser once to check that Orca Web loads.
4. Create a pairing link for the app with `orca pair --address wss://<your-orca>.example.com`. The web form of it looks like `https://<your-orca>.example.com/web-index.html#pairing=...`. Treat it like a password: anyone holding it can pair a device.

The address must be `https://` (the app also accepts `http://localhost:<port>` for local tests).

## First run

1. Start `Orca Web Client.exe`. The launcher page opens with one field.
2. Paste the server address (`https://<your-orca>.example.com`) or the whole pairing link (from `orca pair` on the machine that runs Orca). The page checks it as you type: it shows the kind of input, the address that will be saved, a preview of the new list row and whether the address answers. For an `http://` address on a public host it offers a one-click **Use https://...** fix. A pasted pairing link is used once to pair and is not stored by the launcher.
3. Choose **Connect** (or press Enter). The page shows the connection steps on the server and a **Cancel** button (Esc). If nothing answers within 6 seconds, it explains the likely causes and offers **Retry**, **Open anyway** (skips the check) and **Edit address**.
4. Orca Web loads in the window and pairs. From then on the app opens the last used server by itself when it starts, after a 2 second countdown. Press any key, such as **Escape**, Shift, Ctrl or Alt, or click **Cancel**, to stay on the launcher. The countdown can be turned off in **Settings**.

Pairing is stored by Orca Web in the app's WebView2 profile (`%APPDATA%\Orca Web Client`), per server address, as it is in a browser. Deleting that folder removes all pairings.

## Switching servers

- Press **Ctrl+Alt+Shift+S**, or hover the small **Switch server** tab at the bottom centre of the window and click it. The launcher opens with your server list, names the server you came from and offers **Back to** that server. No countdown runs.
- The last used server sits at the top with **Open**. Below it, pinned servers come first, then the others by when they were last opened. Each row shows a reachability dot (Reachable, Not reachable, Checking or Not checked; it only means that something answered at the address) and when the server was last opened. **Check again** repeats the check.
- Click a row or press Enter to open it. Up and Down move through the list. The row menu (the ... button, Shift+F10 or the menu key) has **Rename** (F2, inline), **Pin to top**, **Copy address**, **Edit address**, **Check again** and **Remove** (Delete). Removing shows **Undo** for 6 seconds and does not delete the server's pairing from the profile.
- With more than 8 servers a search field appears; press `/` or Ctrl+F to use it.
- **Ctrl+Alt+Shift+H** hides or shows the Switch server tab. **Settings** lists every shortcut.

## Cloudflare Access

If your tunnel hostname is protected by Cloudflare Access, the login pages (`*.cloudflareaccess.com` and the common identity providers: Google, Microsoft, Okta, GitHub sign-in) stay inside the app, and the Access cookie is kept in the profile. This is built from Cloudflare's documentation and exercised against a local simulation of the login chain only. It has not been verified against a live Access application.

## Permission prompts

WebView2 asks the first time a server needs one of these, once per server address, and remembers the answer:

- **Microphone**, for voice dictation.
- **Clipboard**, "See text and images copied to the clipboard", the first time you paste into a terminal or paste an image.

Choose **Allow**. A **Block** answer can only be undone by deleting the profile folder (which also removes pairings).

## Notifications

When Orca Web reports that an agent finished or a terminal needs attention, the app shows a Windows notification titled "Orca Web Client". Orca's own notification settings (enabled, agent finished, terminal bell, suppress when focused) apply.

To show notifications from a portable exe, the app registers its name and icon for the current user at every start:

- registry key `HKCU\Software\Classes\AppUserModelId\vn.id.duykhiem.orca.webclient` (values `DisplayName` and `IconUri`),
- the icon file `%LOCALAPPDATA%\vn.id.duykhiem.orca.webclient\toast-icon.png`.

No administrator rights are needed. To remove both:

```powershell
Remove-Item 'HKCU:\Software\Classes\AppUserModelId\vn.id.duykhiem.orca.webclient' -Recurse
Remove-Item "$env:LOCALAPPDATA\vn.id.duykhiem.orca.webclient" -Recurse
```

## Window, tray and keyboard

- Closing the window hides it to the tray icon; the app and your sessions keep running. Left-click the tray icon to show it again, or use its menu to quit. Starting the exe a second time shows the existing window.
- Added shortcuts: **F11** toggles full screen. **Ctrl+=**, **Ctrl+-**, **Ctrl+0** zoom the page (kept per server). **Ctrl+Alt+Shift+S** and **Ctrl+Alt+Shift+H** as above. A **Ctrl+P** or **Ctrl+Shift+P** that Orca does not use is ignored instead of opening a print dialog.
- Pake's own web shortcuts are turned off, so every Orca Web key binding reaches Orca.
- Links to other sites open in your default browser. Ctrl+click or middle-click on any link also opens the default browser.

## Known limits

- Windows x64 only. No installer, no `orca://` protocol handler, no global activation shortcut, one window.
- Orca Web features that are desktop-only in the web client (see `docs/feature-parity.md` section 6) are not available here either.
- A server that does not load leaves a WebView2 error page. Press Ctrl+Alt+Shift+S (if the inject ran) or restart the app and press Escape during the countdown.
- Clicks on links inside iframes on a remote page are not routed by the app.
- Cloudflare Access: see above.
- Results of the feature-parity run are in `docs/parity-checklist.md`.

## Build from source

Tools: Node 22.12 or newer, pnpm, Rust stable with the MSVC toolchain, Visual Studio Build Tools 2022 with the C++ workload, the WebView2 Runtime.

```powershell
cd app
pwsh -File build.ps1
```

The script installs the pinned `pake-cli` (see `app/package.json`), applies the small toast patch to Pake's template (`app/patches/README.md`), builds with a short `CARGO_TARGET_DIR` (`%LOCALAPPDATA%\owc-target`, because the pnpm path is too long for the linker otherwise), and copies `Orca Web Client.exe` to `dist/`, printing its size and SHA-256. A first build takes 10 to 15 minutes. Pake also tries to build an MSI; it is not used and a failure of that step is harmless.

Tests:

```powershell
cd app
pnpm test                                   # input parser and link rule unit tests
$env:OWC_ALLOW_WIPE = 1                      # the e2e scripts delete the app profile
node test/e2e-server.mjs --url https://<your-orca>.example.com   # smoke test against a server
node test/e2e-switch.mjs                    # launcher: restart restore, switch, isolation (local simulation; needs openssl, or set OPENSSL)
```

Layout: `app/launcher` (launcher and bridge page), `app/inject` (scripts injected into every page), `app/patches` (Pake template patch), `app/icons`, `app/test`. `spikes/` keeps the two investigations the design is based on, and `docs/` holds the parity inventory and checklist.
