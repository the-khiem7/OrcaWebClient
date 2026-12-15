# Helpers dot-sourced by the manual test steps: . .\tests\lib.ps1
$script:Root = Split-Path $PSScriptRoot
$script:Tmp = Join-Path $env:TEMP 'od-desktop'
function Cdp { node (Join-Path $script:Root 'cdp-cli.mjs') @args }
function Keys { & (Join-Path $script:Root 'sendkeys.ps1') -Keys $args }
function Klear { Cdp eval 'window.__kl.length=0' | Out-Null }
function Klog { (Cdp eval 'JSON.stringify(window.__kl.map(e=>e.invoke?("INVOKE "+e.invoke):(e.phase+":"+(e.ctrl?"C+":"")+(e.shift?"S+":"")+(e.alt?"A+":"")+e.key+(e.prevented?"[prevented]":""))))' | ConvertFrom-Json | ConvertFrom-Json) -join '  ' }
function TermRun([string]$cmd) { Cdp type $cmd | Out-Null; Cdp key Enter | Out-Null; Start-Sleep -Milliseconds 700 }
function Shot($name) { Cdp shot (Join-Path $script:Tmp "$name.png") | Out-Null; Join-Path $script:Tmp "$name.png" }
function CloseTip { Cdp click 1085 171 | Out-Null; Start-Sleep -Milliseconds 500 }
function OpenWs { Cdp eval "(()=>{const el=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()==='main')[0]; el&&el.click(); return !!el})()" | Out-Null; Start-Sleep 2 }
function FocusTerm { Cdp eval "(()=>{const t=document.querySelector('.xterm-helper-textarea'); t&&t.focus(); return !!t})()" }
function StartKeyLoop { $f = Join-Path $script:Tmp 'keys.txt'; FocusTerm | Out-Null; TermRun ("node '" + (Join-Path $PSScriptRoot 'key-reader.js') + "' '$f'"); Start-Sleep 2; Remove-Item $f -ea 0 }
function KeyCodes { Start-Sleep 1; $f = Join-Path $script:Tmp 'keys.txt'; $c = ((Get-Content $f -ea 0) -join ','); Remove-Item $f -ea 0; $c }
function PromptButton([string]$Id = 'allow-button') {
  # Clicks a button in WebView2's own permission prompt (edge://permission-request-dialog).
  node (Join-Path $script:Root 'cdp-cli.mjs') eval "(()=>{let hit=null;const walk=(r)=>{r.querySelectorAll('*').forEach(e=>{if(e.id==='$Id')hit=e;if(e.shadowRoot)walk(e.shadowRoot)})};walk(document);if(!hit)return 'none';hit.click();return 'clicked'})()" --target permission-request
}
function PromptText { node (Join-Path $script:Root 'cdp-cli.mjs') eval "document.body.innerText" --target permission-request }

function ClickText([string]$Text) { Cdp eval "(()=>{const el=[...document.querySelectorAll('[role=menuitem],button,a,[role=tab],label,div,span')].filter(e=>e.innerText&&e.innerText.trim()==='$Text'&&e.getBoundingClientRect().width>0).pop(); if(!el) return 'none'; el.click(); return 'ok'})()" }

