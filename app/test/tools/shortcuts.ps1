# Walk the shortcut collision list with real OS key presses and record, per key:
#   page  = what the page saw (keydown first/last, prevented)
#   pake  = Pake native commands invoked (set_zoom, webview_navigate, window close, ...)
#   reload= whether the document was reloaded (marker lost)
#   zoom  = devicePixelRatio before/after (WebView2 native zoom changes it)
#   extra = new CDP targets (permission prompts, print preview, devtools)
# Usage: .\tests\shortcuts.ps1 -Context terminal|body [-Keys 'Ctrl+P','F7'] [-Label baseline]
param([ValidateSet('terminal', 'body')][string]$Context = 'body', [string[]]$Keys, [string]$Label = 'run')
. (Join-Path $PSScriptRoot 'lib.ps1')
if (-not $Keys) {
  # Ctrl+W, Ctrl+Q are run separately because they can close the app.
  $Keys = 'Ctrl+R', 'Ctrl+Shift+R', 'F5', 'Ctrl+L', 'Ctrl+Shift+H', 'Ctrl+Shift+V', 'Ctrl+Equal', 'Ctrl+Minus', 'Ctrl+0',
  'Alt+Left', 'Alt+Right', 'Ctrl+LBracket', 'Ctrl+RBracket', 'Ctrl+F', 'Ctrl+P', 'F7', 'F11', 'Ctrl+Shift+F11', 'Ctrl+K',
  'Ctrl+H', 'Ctrl+S', 'Ctrl+Shift+J', 'Ctrl+Shift+I', 'Ctrl+Up', 'Ctrl+Down'
}
$jsPrep = @"
(() => { window.__marker = 1; $((Get-Content (Join-Path $PSScriptRoot 'keylog.js') -Raw).Trim()); window.__kl.length = 0;
  if ('$Context' === 'terminal') { const t = document.querySelector('.xterm-helper-textarea'); t && t.focus(); }
  else { document.activeElement && document.activeElement.blur && document.activeElement.blur(); }
  localStorage.setItem('htmlZoom','100%'); return JSON.stringify({ dpr: devicePixelRatio, ae: document.activeElement.tagName }); })()
"@
$rows = @()
foreach ($k in $Keys) {
  if ($Context -eq 'terminal') { if ((FocusTerm) -ne 'true') { CloseTip; OpenWs; Start-Sleep 1; FocusTerm | Out-Null } }
  $before = Cdp eval $jsPrep | ConvertFrom-Json | ConvertFrom-Json
  $t0 = (Cdp targets | ConvertFrom-Json).Count
  & (Join-Path $script:Root 'sendkeys.ps1') -Keys $k
  Start-Sleep -Milliseconds 1500
  $targets = Cdp targets | ConvertFrom-Json
  $r = Cdp eval "JSON.stringify({hz: localStorage.getItem('htmlZoom'), m: window.__marker === 1, dpr: devicePixelRatio, fs: !!document.fullscreenElement, kl: (window.__kl||[]).map(e=>e.invoke?('INVOKE '+e.invoke+' '+e.args):(e.phase+':'+e.key+(e.prevented?'[p]':''))) , ae: document.activeElement.tagName})" 2>$null | ConvertFrom-Json | ConvertFrom-Json
  $row = [pscustomobject]@{
    key    = $k
    ctx    = "$Context/$($before.ae)"
    reload = if ($null -eq $r) { 'no-page' } elseif ($r.m) { 'no' } else { 'YES' }
    zoom   = "$([math]::Round($before.dpr,3))->$(if($r){[math]::Round($r.dpr,3)})"
    page   = if ($r) { ($r.kl | Where-Object { $_ -notmatch ':(Control|Shift|Alt)' -and $_ -notmatch '^INVOKE' }) -join ' ' }
    pake   = if ($r -and $r.hz -ne '100%') { 'pake-zoom ' + $r.hz } else { '' }
    extra  = (($targets | Where-Object { $_.url -notmatch '^https://<orca>' }).url) -join ' '
  }
  $rows += $row
  # undo zoom changes so later keys start at the same zoom
  if ($r -and [math]::Abs($r.dpr - $before.dpr) -gt 0.01) { & (Join-Path $script:Root 'sendkeys.ps1') -Keys 'Ctrl+0'; Start-Sleep 1 }
  if ($row.extra) { & (Join-Path $script:Root 'sendkeys.ps1') -Keys 'Esc'; Start-Sleep 1 }
  if ($r.fs) { Cdp eval 'document.exitFullscreen().then(()=>1)' | Out-Null }
}
$out = Join-Path $script:Tmp "shortcuts-$Label-$Context.json"
$rows | ConvertTo-Json | Set-Content $out
$rows | Format-Table -AutoSize -Wrap | Out-String -Width 250



