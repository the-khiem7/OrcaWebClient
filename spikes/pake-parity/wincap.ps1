# Capture the spike window (including native dialogs on top of it) as PNG.
param([Parameter(Mandatory)][string]$Out, [string]$Proc = 'OWC Parity Spike', [switch]$Screen)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public class WR { [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
 [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; } }
"@ -ErrorAction SilentlyContinue
[WR]::SetProcessDPIAware() | Out-Null
if ($Screen) { $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $x=0;$y=0;$w=$b.Width;$hh=$b.Height }
else {
  $p = Get-Process | Where-Object { $_.ProcessName -eq $Proc -and $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  $r = New-Object WR+R; [WR]::GetWindowRect($p.MainWindowHandle, [ref]$r) | Out-Null
  $x=$r.L;$y=$r.T;$w=$r.Rt-$r.L;$hh=$r.B-$r.T
}
$bmp = New-Object System.Drawing.Bitmap $w, $hh
$g = [System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($x, $y, 0, 0, $bmp.Size); $bmp.Save($Out); $g.Dispose(); $bmp.Dispose()
"$w x $hh"

