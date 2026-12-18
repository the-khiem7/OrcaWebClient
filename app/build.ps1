# Reproducible build of "Orca Web Client.exe" (portable, no installer). Output: ..\dist\Orca Web Client.exe
#   pwsh -File build.ps1            # from the app folder
# Needs: Node >= 22.12, pnpm, Rust stable (MSVC), Visual Studio Build Tools 2022 (C++ workload), WebView2 Runtime.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$pkg = Get-Content package.json -Raw | ConvertFrom-Json
$pinned = $pkg.devDependencies.'pake-cli'
if ($pinned -notmatch '^\d+\.\d+\.\d+$') { throw "pake-cli must be pinned to an exact version in package.json (found '$pinned')" }

pnpm install --frozen-lockfile
if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed' }
$tpl = Join-Path $PSScriptRoot 'node_modules\pake-cli\src-tauri'
$installed = (Get-Content (Join-Path $PSScriptRoot 'node_modules\pake-cli\package.json') -Raw | ConvertFrom-Json).version
if ($installed -ne $pinned) { throw "installed pake-cli $installed differs from pinned $pinned" }

# --- Template patch: register the toast identity (see patches/README.md). ------------------------------------------
# A hard-linked file in a pnpm store must not be edited in place; .npmrc copies packages, and files are rewritten
# (delete, then create) so no other copy changes.
function Write-Fresh([string]$path, [string]$text) {
  if (Test-Path $path) { Remove-Item $path -Force }
  [System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
}
$libPath = Join-Path $tpl 'src\lib.rs'
$lib = [System.IO.File]::ReadAllText($libPath)
# A template patched by an older version of this script (another module name) still runs that module, which can
# overwrite the toast icon with an outdated one. Reinstall the pinned template from the lockfile in that case.
if ([regex]::IsMatch($lib, '(?m)^mod (?!owc_toast;)\w+_toast;')) {
  Write-Host 'Template carries an outdated toast patch; reinstalling pake-cli from the lockfile.'
  Remove-Item (Join-Path $PSScriptRoot 'node_modules') -Recurse -Force
  pnpm install --frozen-lockfile
  if ($LASTEXITCODE -ne 0) { throw 'pnpm install failed' }
  $lib = [System.IO.File]::ReadAllText($libPath)
  if ([regex]::IsMatch($lib, '(?m)^mod \w+_toast;') -and $lib -notmatch 'owc_toast') { throw 'outdated toast patch survived the reinstall' }
}
if ($lib -notmatch 'owc_toast') {
  if ($installed -ne '3.22.0') { throw "The toast patch was written for pake-cli 3.22.0; check patches/README.md before using $installed" }
  $nl = if ($lib.Contains("`r`n")) { "`r`n" } else { "`n" }
  $a1 = "mod app;$nl"; $a2 = "    let (pake_config, tauri_config) = get_pake_config();$nl"
  if (-not $lib.Contains($a1) -or -not $lib.Contains($a2)) { throw 'patch anchors not found in lib.rs' }
  $call = "    #[cfg(windows)]$nl    owc_toast::register_toast_identity(&tauri_config.identifier, tauri_config.product_name.as_deref().unwrap_or(`"Orca Web Client`"));$nl"
  $lib = $lib.Replace($a1, "mod app;${nl}mod owc_toast;$nl").Replace($a2, $a2 + $call)
  Write-Fresh $libPath $lib
}
Copy-Item (Join-Path $PSScriptRoot 'patches\owc_toast.rs') (Join-Path $tpl 'src\owc_toast.rs') -Force
Copy-Item (Join-Path $PSScriptRoot 'patches\owc-toast.png') (Join-Path $tpl 'png\owc-toast.png') -Force

# --- Build ------------------------------------------------------------------------------------------------------
# The pnpm path of pake-cli plus Cargo's nested folders exceeds MAX_PATH (260) and fails the link step (LNK1104).
$target = Join-Path $env:LOCALAPPDATA 'owc-target'
$env:CARGO_TARGET_DIR = $target
# Keep build-machine paths out of the binary. Rust embeds source paths (panic locations) and Pake embeds the
# absolute inject paths in its config, so the build runs from a temporary drive letter mapped to this folder
# and every remaining machine prefix is remapped to a neutral one.
$cargoHome = if ($env:CARGO_HOME) { $env:CARGO_HOME } else { Join-Path $env:USERPROFILE '.cargo' }
$rustupHome = if ($env:RUSTUP_HOME) { $env:RUSTUP_HOME } else { Join-Path $env:USERPROFILE '.rustup' }
$letter = @('O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W') | Where-Object { -not (Test-Path "${_}:\") } | Select-Object -First 1
if (-not $letter) { throw 'No free drive letter for the build mapping (tried O to W)' }
$drive = "${letter}:"
subst $drive $PSScriptRoot
if ($LASTEXITCODE -ne 0) { throw "subst $drive failed" }
$env:RUSTFLAGS = (@(
    "--remap-path-prefix=$cargoHome=/cargo",
    "--remap-path-prefix=$rustupHome=/rustup",
    "--remap-path-prefix=$target=/target",
    "--remap-path-prefix=$drive\=/owc",
    "--remap-path-prefix=$PSScriptRoot=/owc"
  ) -join ' ')
$started = Get-Date
Push-Location "$drive\"
try {
  pnpm exec pake ./launcher --config pake.config.json
  $exitCode = $LASTEXITCODE
}
finally {
  Pop-Location
  subst $drive /d | Out-Null
  Remove-Item Env:RUSTFLAGS -ErrorAction SilentlyContinue
}

# --- Collect ----------------------------------------------------------------------------------------------------
# Pake leaves the raw binary (--keep-binary) and may try an MSI; only the exe is shipped (the MSI step can fail
# without harm, for example when the Windows Installer service cannot start).
$dist = Join-Path (Split-Path $PSScriptRoot -Parent) 'dist'
New-Item -ItemType Directory $dist -Force | Out-Null
$exe = Get-ChildItem $PSScriptRoot -File -Filter '*.exe' | Where-Object { $_.LastWriteTime -gt $started } | Select-Object -First 1
if (-not $exe) {
  $exe = Get-ChildItem (Join-Path $target 'x86_64-pc-windows-msvc\release') -File -Filter 'pake*.exe' | Where-Object { $_.LastWriteTime -gt $started } | Select-Object -First 1
}
if (-not $exe) { throw "No exe was produced (pake exit code $exitCode)" }
$out = Join-Path $dist 'Orca Web Client.exe'
Copy-Item $exe.FullName $out -Force
Get-ChildItem $PSScriptRoot -File | Where-Object { $_.Extension -in '.exe', '.msi' } | Remove-Item -Force
$hash = (Get-FileHash $out -Algorithm SHA256).Hash
"Built: $out"
"Size:  {0:N0} bytes" -f (Get-Item $out).Length
"SHA-256: $hash"

