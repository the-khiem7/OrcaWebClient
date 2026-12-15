# Clipboard keys in an ordinary text field (Orca's Ctrl+K palette input) and copy from
# a terminal selection. Real OS key presses; reads the Windows clipboard to check results.
param([string]$Label = 'run')
. (Join-Path $PSScriptRoot 'lib.ps1')
$keys = Join-Path $script:Root 'sendkeys.ps1'
$val = { Cdp eval "(document.activeElement && 'value' in document.activeElement) ? document.activeElement.value : ('[' + document.activeElement.tagName + ']')" | ConvertFrom-Json }
$rows = @()
& $keys -Keys 'Esc'
# Orca's sidebar Search opens an <input> palette (CSS px coordinates, window at 1048x682 CSS px).
Cdp click 179 58 | Out-Null; Start-Sleep 1
& $keys -Text 'hello'
$rows += [pscustomobject]@{ step = 'type'; value = (& $val); clipboard = '' }
Set-Clipboard 'X'
& $keys -Keys 'Ctrl+A', 'Ctrl+C'
$rows += [pscustomobject]@{ step = 'Ctrl+A, Ctrl+C'; value = (& $val); clipboard = (Get-Clipboard -Raw) }
& $keys -Keys 'Ctrl+A', 'Ctrl+X'
$rows += [pscustomobject]@{ step = 'Ctrl+A, Ctrl+X'; value = (& $val); clipboard = (Get-Clipboard -Raw) }
& $keys -Keys 'Ctrl+V'
Start-Sleep -Milliseconds 500
$rows += [pscustomobject]@{ step = 'Ctrl+V (once)'; value = (& $val); clipboard = (Get-Clipboard -Raw) }
& $keys -Keys 'Ctrl+V'
Start-Sleep -Milliseconds 500
$rows += [pscustomobject]@{ step = 'Ctrl+V (second)'; value = (& $val); clipboard = '' }
& $keys -Keys 'Esc'
# terminal selection copy
FocusTerm | Out-Null
TermRun 'echo COPY-ME-123'
Set-Clipboard 'X'
& $keys -Keys 'Ctrl+Shift+A'; Start-Sleep -Milliseconds 400
& $keys -Keys 'Ctrl+Shift+C'; Start-Sleep -Milliseconds 400
$c1 = (Get-Clipboard -Raw)
$rows += [pscustomobject]@{ step = 'terminal Ctrl+Shift+A, Ctrl+Shift+C'; value = ''; clipboard = if ($c1 -match 'COPY-ME-123') { 'contains COPY-ME-123' } else { "[$c1]" } }
Set-Clipboard 'X'
& $keys -Keys 'Ctrl+Shift+A'; Start-Sleep -Milliseconds 400
& $keys -Keys 'Ctrl+C'; Start-Sleep -Milliseconds 400
$c2 = (Get-Clipboard -Raw)
$rows += [pscustomobject]@{ step = 'terminal Ctrl+Shift+A, Ctrl+C (with selection)'; value = ''; clipboard = if ($c2 -match 'COPY-ME-123') { 'contains COPY-ME-123' } else { "[$c2]" } }
& $keys -Keys 'Esc'
$rows | ConvertTo-Json | Set-Content (Join-Path $script:Tmp "field-clipboard-$Label.json")
$rows | Format-Table -AutoSize -Wrap | Out-String -Width 200

