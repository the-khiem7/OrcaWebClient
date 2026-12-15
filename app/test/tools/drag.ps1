# Real mouse drag (press, move in steps, release) in the app window, for HTML5 drag and drop tests.
#   .\drag.ps1 -From 120,300 -To 400,300   client-area offsets in physical px
param([int[]]$From, [int[]]$To, [string]$Proc = 'Orca Web Client', [int]$Steps = 20, [string]$Title = '*')
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public class D {
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint dx, uint dy, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
}
"@ -ErrorAction SilentlyContinue
$p = Get-Process | Where-Object { $_.ProcessName -eq $Proc -and $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -like $Title } | Select-Object -First 1
if (-not $p) { throw 'no visible window' }
[D]::SetForegroundWindow($p.MainWindowHandle) | Out-Null; Start-Sleep -Milliseconds 300
$o = New-Object D+POINT; [D]::ClientToScreen($p.MainWindowHandle, [ref]$o) | Out-Null
[D]::SetCursorPos($o.X + $From[0], $o.Y + $From[1]) | Out-Null; Start-Sleep -Milliseconds 150
[D]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 150
for ($i = 1; $i -le $Steps; $i++) {
  $x = $From[0] + ($To[0] - $From[0]) * $i / $Steps; $y = $From[1] + ($To[1] - $From[1]) * $i / $Steps
  [D]::SetCursorPos([int]($o.X + $x), [int]($o.Y + $y)) | Out-Null; Start-Sleep -Milliseconds 25
}
Start-Sleep -Milliseconds 200; [D]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero)

