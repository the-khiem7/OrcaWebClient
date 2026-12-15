# Send real OS-level keystrokes / mouse clicks to the spike window (keybd_event / mouse_event).
# Refuses to send unless the spike window is the foreground window.
#   .\sendkeys.ps1 -Keys 'Ctrl+C'                  one chord
#   .\sendkeys.ps1 -Keys 'Ctrl+Shift+H','Alt+Left'
#   .\sendkeys.ps1 -Click 400,300 [-Right]         client-area offset in physical px
#   .\sendkeys.ps1 -Text 'abc'                     plain typing
param([string[]]$Keys, [int[]]$Click, [switch]$Right, [string]$Text, [string]$Proc = 'OWC Parity Spike', [int]$DelayMs = 150)
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public class W {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint c, uint t);
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
}
"@ -ErrorAction SilentlyContinue
$p = Get-Process | Where-Object { $_.ProcessName -eq $Proc -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $p) { throw 'no visible window for the spike app (hidden or not running)' }
$h = $p.MainWindowHandle
[W]::ShowWindow($h, 9) | Out-Null
function EnsureFg {
  for ($try = 0; $try -lt 12 -and [W]::GetForegroundWindow() -ne $h; $try++) {
    [W]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [W]::SetForegroundWindow($h) | Out-Null; [W]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
    Start-Sleep -Milliseconds 250
    if ($try -ge 3 -and [W]::GetForegroundWindow() -ne $h) { [W]::ShowWindow($h, 6) | Out-Null; Start-Sleep -Milliseconds 200; [W]::ShowWindow($h, 9) | Out-Null; Start-Sleep -Milliseconds 300 }
  }
  if ([W]::GetForegroundWindow() -ne $h) { throw 'spike window is not in the foreground; refusing to send input' }
}
EnsureFg
$vk = @{ Ctrl = 0x11; Shift = 0x10; Alt = 0x12; Enter = 0x0D; Tab = 0x09; Esc = 0x1B; Backspace = 0x08; Left = 0x25; Up = 0x26; Right = 0x27; Down = 0x28
  Insert = 0x2D; Delete = 0x2E; PageUp = 0x21; PageDown = 0x22; Home = 0x24; End = 0x23; Space = 0x20; Plus = 0xBB; Minus = 0xBD; Equal = 0xBB
  LBracket = 0xDB; RBracket = 0xDD; Dot = 0xBE; Slash = 0xBF; NumAdd = 0x6B; NumSub = 0x6D }
1..12 | ForEach-Object { $vk["F$_"] = 0x6F + $_ }
function Code($n) { if ($vk.ContainsKey($n)) { return [byte]$vk[$n] }; if ($n.Length -eq 1) { return [byte][char]$n.ToUpper() }; throw "unknown key $n" }
$ext = 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E, 0x21, 0x22, 0x24, 0x23
function KDown($c) { $f = if ($c -in $ext) { 1 } else { 0 }; [W]::keybd_event($c, [byte][W]::MapVirtualKey($c, 0), $f, [UIntPtr]::Zero) }
function KUp($c) { $f = if ($c -in $ext) { 3 } else { 2 }; [W]::keybd_event($c, [byte][W]::MapVirtualKey($c, 0), $f, [UIntPtr]::Zero) }
foreach ($chord in $Keys) {
  EnsureFg
  $codes = @($chord -split '\+(?=.)' | ForEach-Object { Code $_ })
  $codes | ForEach-Object { KDown $_ }
  Start-Sleep -Milliseconds 40
  [array]::Reverse($codes)
  $codes | ForEach-Object { KUp $_ }
  Start-Sleep -Milliseconds $DelayMs
}
if ($Text) {
  foreach ($ch in $Text.ToCharArray()) {
    $c = Code ([string]$ch)
    if ($ch -cmatch '[A-Z]') { KDown 0x10 }
    KDown $c; KUp $c
    if ($ch -cmatch '[A-Z]') { KUp 0x10 }
    Start-Sleep -Milliseconds 30
  }
}
if ($Click) {
  $pt = New-Object W+POINT
  [W]::ClientToScreen($h, [ref]$pt) | Out-Null
  [W]::SetCursorPos($pt.X + $Click[0], $pt.Y + $Click[1]) | Out-Null
  Start-Sleep -Milliseconds 80
  if ($Right) { [W]::mouse_event(8, 0, 0, 0, [UIntPtr]::Zero); [W]::mouse_event(16, 0, 0, 0, [UIntPtr]::Zero) }
  else { [W]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); [W]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero) }
}




