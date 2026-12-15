# Captures only the spike app's own window (PrintWindow, PW_RENDERFULLCONTENT), so no other window ends up in the image.
param([string]$Out = "$env:TEMP\owc-spike\launcher-window.png", [string]$Process = 'OrcaLauncherSpike')
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W { [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
[DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint f);
public struct RECT { public int L, T, R, B; } }
"@
$h = (Get-Process $Process | ? { $_.MainWindowHandle -ne 0 } | select -First 1).MainWindowHandle
$r = New-Object W+RECT; [W]::GetWindowRect($h, [ref]$r) | Out-Null
$bmp = New-Object Drawing.Bitmap ($r.R - $r.L), ($r.B - $r.T)
$g = [Drawing.Graphics]::FromImage($bmp); $dc = $g.GetHdc(); [W]::PrintWindow($h, $dc, 2) | Out-Null; $g.ReleaseHdc($dc)
$bmp.Save($Out); "saved $Out"
