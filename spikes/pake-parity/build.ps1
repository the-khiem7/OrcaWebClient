# Rebuild a spike app with the local pake-cli.
#   .\build.ps1 -Url https://<your-orca>.example.com/ -Variant baseline
# Reads configs\<Variant>.json (camelCase Pake options), builds, and copies the exe to
# $env:TEMP\owc-pake\<Variant>\ . The URL is a parameter so it never lands in the repo.
param(
  [Parameter(Mandatory)][string]$Url,
  [string]$Variant = 'baseline',
  [string[]]$ExtraArgs = @()
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$src = Join-Path $here "configs\$Variant.json"
$outDir = Join-Path $env:TEMP "owc-pake\$Variant"
New-Item -ItemType Directory -Force $outDir | Out-Null
# Pake resolves --inject paths against the working directory; make them absolute.
$json = Get-Content $src -Raw | ConvertFrom-Json
if ($json.inject) { $json.inject = @($json.inject | ForEach-Object { Join-Path $here $_ }) }
$cfg = Join-Path $outDir 'pake-config.json'
$json | ConvertTo-Json -Depth 5 | Set-Content $cfg
# Short cargo target dir: the pnpm store path under node_modules exceeds MAX_PATH (LNK1104).
$env:CARGO_TARGET_DIR = Join-Path $env:TEMP 'owc-pake\t'
# Run from a scratch dir so the installer/exe lands there.
Push-Location $outDir
$sw = [Diagnostics.Stopwatch]::StartNew()
try {
  $cli = Join-Path $here 'node_modules\.bin\pake.CMD'
  $debug = (Get-Content $cfg -Raw | ConvertFrom-Json).debug
  $argv = @($Url, '--config', $cfg, '--json')
  if ($debug) { $argv += '--debug' }
  & $cli @argv @ExtraArgs 2> build.err | Tee-Object build.json
} finally {
  Pop-Location
}
"build $Variant elapsed $($sw.Elapsed)"
Get-ChildItem $outDir -File | Select-Object Name, Length

