# Link routing: each case runs in the page (CDP, user gesture) the way Orca Web calls it,
# then records whether the Orca page stayed, whether an in-app window (new CDP target or
# new Pake top-level window) appeared, and whether the default browser was launched.
# Uses https://example.com/ and https://example.org/ only.
param([string]$Label = 'run', [string]$Browser = 'zen')
. (Join-Path $PSScriptRoot 'lib.ps1')
Add-Type -TypeDefinition @"
using System; using System.Text; using System.Runtime.InteropServices;
public class EW2 { public delegate bool P(IntPtr h, IntPtr l);
 [DllImport("user32.dll")] public static extern bool EnumWindows(P p, IntPtr l);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
 [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
 [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
 public static int Count(uint want){ int n=0; EnumWindows((h,l)=>{uint p; GetWindowThreadProcessId(h,out p); if(p==want){var sb=new StringBuilder(64); GetClassName(h,sb,64); if(sb.ToString()=="Tauri Window" && IsWindowVisible(h)) n++;} return true;},IntPtr.Zero); return n; } }
"@ -ErrorAction SilentlyContinue
$cases = [ordered]@{
  'Help/Docs: window.open(url,"_blank","noopener,noreferrer")' = "window.open('https://example.com/?case=noopener','_blank','noopener,noreferrer'); 1"
  'window.open(url,"_blank") (no features)'                    = "window.open('https://example.com/?case=blank','_blank'); 1"
  'terminal link: window.open() then location.href'            = "(()=>{const w=window.open(); if(!w) return 'null'; w.opener=null; w.location.href='https://example.org/?case=terminal'; return 'opened'})()"
  '<a target=_blank href=external> click'                       = "(()=>{const a=document.createElement('a'); a.href='https://example.com/?case=anchor'; a.target='_blank'; a.rel='noopener'; a.textContent='x'; document.body.appendChild(a); a.click(); a.remove(); return 1})()"
  '<a href=external> (same tab) click'                          = "(()=>{const a=document.createElement('a'); a.href='https://example.com/?case=self'; a.textContent='x'; document.body.appendChild(a); a.click(); a.remove(); return 1})()"
  'window.open(blob pdf) (PDF viewer "open")'                   = "(()=>{const u=URL.createObjectURL(new Blob(['%PDF-1.4\n%%EOF'],{type:'application/pdf'})); const w=window.open(u); return w?'window':'null'})()"
}
$rows = @()
$pid0 = (Get-Process 'OWC Parity Spike').Id
foreach ($name in $cases.Keys) {
  Cdp eval 'window.__marker=1; 1' | Out-Null
  $t0 = Get-Date
  $before = [EW2]::Count($pid0)
  $targets0 = (Cdp targets | ConvertFrom-Json).Count
  $ids0 = @(Get-Process $Browser -ea 0).Id
  $ret = Cdp eval $cases[$name]
  $seen = @{}
  for ($i = 0; $i -lt 30; $i++) { Get-Process $Browser -ea 0 | Where-Object { $_.Id -notin $ids0 } | ForEach-Object { $seen[$_.Id] = 1 }; Start-Sleep -Milliseconds 100 }
  $after = [EW2]::Count($pid0)
  $targets = Cdp targets | ConvertFrom-Json
  $stay = Cdp eval 'JSON.stringify({m: window.__marker===1, path: location.pathname})' 2>$null
  $launched = $seen.Count
  $rows += [pscustomobject]@{
    case = $name; returned = $ret
    orcaPageKept = $stay
    inAppWindows = "$before->$after"; cdpTargets = "$targets0->$($targets.Count)"
    newTargetUrls = (($targets | Select-Object -Skip $targets0).url -join ' ')
    browserProcsStarted = $launched
  }
  # close any extra Pake windows the case opened, keep the main one
  if ($after -gt $before) { foreach ($u in 'example.org','example.com','blob:') { node (Join-Path $script:Root 'cdp.mjs') eval 'window.close(); 1' --target $u 2>$null | Out-Null } }
}
$rows | ConvertTo-Json | Set-Content (Join-Path $script:Tmp "links-$Label.json")
$rows | Format-List | Out-String -Width 200


