# Builds the launcher spike app with the local pake-cli. Output: out\OrcaLauncherSpike.exe (git-ignored).
# The deliverable is the raw binary (--keep-binary); the MSI bundle step is not needed and may fail
# (for example when the Windows Installer service cannot start), so a failed bundle is tolerated
# as long as the raw binary was produced by this run.
# Usage: pwsh -File build.ps1
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path node_modules\pake-cli)) { pnpm install --frozen-lockfile }
# The pnpm path of pake-cli plus Cargo's nested folders exceeds Windows MAX_PATH (260), which fails the link step with LNK1104.
# A short target directory avoids it.
$target = Join-Path $env:LOCALAPPDATA 'owc-launcher-target'
$env:CARGO_TARGET_DIR = $target
$started = Get-Date
pnpm exec pake ./launcher-dist --config pake.config.json
$exitCode = $LASTEXITCODE
New-Item -ItemType Directory out -Force | Out-Null
$raw = Join-Path $target 'x86_64-pc-windows-msvc\release\pake-orcalauncherspike.exe'
if ((Test-Path $raw) -and (Get-Item $raw).LastWriteTime -gt $started) {
    Copy-Item $raw out\OrcaLauncherSpike.exe -Force
    Write-Host "Build finished: out\OrcaLauncherSpike.exe (pake exit code $exitCode)"
} elseif ($exitCode -ne 0) {
    throw "pake failed with exit code $exitCode"
}
# pake also leaves copies next to this script; keep only out\.
Remove-Item OrcaLauncherSpike.exe, OrcaLauncherSpike.msi -ErrorAction SilentlyContinue
