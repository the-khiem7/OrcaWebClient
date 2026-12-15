# Terminal key test with real OS key presses. Starts a PowerShell ReadKey loop in the
# focused Orca terminal that appends each received character code to %TEMP%\owc-pake\keys.txt,
# then sends each key and reports what the shell received.
# Expected in Edge: Ctrl+A=1, Ctrl+X=24, Ctrl+C=3 (no selection), Ctrl+Z=26,
# Ctrl+V / Ctrl+Shift+V / Shift+Insert = clipboard text exactly once ("ab" = 97,98).
param([string]$Label = 'run')
. (Join-Path $PSScriptRoot 'lib.ps1')
Cdp eval (Get-Content (Join-Path $PSScriptRoot 'keylog.js') -Raw) | Out-Null
StartKeyLoop
$rows = @()
foreach ($k in 'Ctrl+A', 'Ctrl+X', 'Ctrl+C', 'Ctrl+Z', 'Ctrl+V', 'Ctrl+Shift+V', 'Shift+Insert') {
  Set-Clipboard 'ab'
  FocusTerm | Out-Null
  & (Join-Path $script:Root 'sendkeys.ps1') -Keys $k
  Start-Sleep -Milliseconds 800
  $rows += [pscustomobject]@{ key = $k; received = (KeyCodes) }
}
# Right-click: Orca shows its context menu (or pastes if right-click paste is enabled).
Set-Clipboard 'ab'; FocusTerm | Out-Null
Cdp click 600 300 right | Out-Null; Start-Sleep 1
$menu = Cdp eval "[...document.querySelectorAll('[role=menu] [role=menuitem]')].map(e=>e.innerText.split('\n')[0]).slice(0,4).join('|')"
$rows += [pscustomobject]@{ key = 'RightClick'; received = (KeyCodes) + " menu=$menu" }
& (Join-Path $script:Root 'sendkeys.ps1') -Keys 'Esc'
# quit the loop
FocusTerm | Out-Null; Cdp type 'q' | Out-Null
$rows | ConvertTo-Json | Set-Content (Join-Path $script:Tmp "terminal-keys-$Label.json")
$rows | Format-Table -AutoSize | Out-String
