# Start a built spike app with WebView2 remote debugging on a port.
#   .\launch.ps1 -Variant baseline -Port 9222
param([string]$Variant = 'baseline', [int]$Port = 9222, [string]$ExeName = 'OWC Parity Spike.exe', [switch]$NoDebugPort)
$exe = Join-Path $env:TEMP "owc-pake\$Variant\$ExeName"
if (-not $NoDebugPort) { $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$Port" }
$p = Start-Process -FilePath $exe -PassThru
if (-not $NoDebugPort) {
  for ($i = 0; $i -lt 40; $i++) {
    try { Invoke-RestMethod "http://127.0.0.1:$Port/json/version" | Out-Null; break } catch { Start-Sleep -Milliseconds 500 }
  }
}
$p.Id
