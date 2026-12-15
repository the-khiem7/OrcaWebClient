# Start the built app with WebView2 remote debugging (and optional extra browser arguments), keeping its profile.
#   .\start-app.ps1 [-Port 9333] [-Extra '--proxy-server=127.0.0.1:8899'] [-Exe <path>]
param([int]$Port = 9333, [string]$Extra = '', [string]$Exe = (Join-Path $PSScriptRoot '..\..\..\dist\Orca Web Client.exe'))
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = ("--remote-debugging-port=$Port " + $Extra).Trim()
$p = Start-Process -FilePath (Resolve-Path $Exe) -PassThru
Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
$p.Id
