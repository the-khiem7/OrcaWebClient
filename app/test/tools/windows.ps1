# List the top-level windows of the app process (class, title, visible) - shows the tray icon window and dialogs.
#   .\windows.ps1 [-Proc 'Orca Web Client']
param([string]$Proc = 'Orca Web Client')
Add-Type -TypeDefinition @'
using System;using System.Text;using System.Collections.Generic;using System.Runtime.InteropServices;
public class TW{public delegate bool P(IntPtr h,IntPtr l);
[DllImport("user32.dll")]public static extern bool EnumWindows(P p,IntPtr l);
[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);
[DllImport("user32.dll")]public static extern int GetClassName(IntPtr h,StringBuilder s,int n);
[DllImport("user32.dll")]public static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
[DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);
public static List<string> For(uint pid){var r=new List<string>();EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);if(p==pid){var c=new StringBuilder(100);var t=new StringBuilder(100);GetClassName(h,c,100);GetWindowText(h,t,100);r.Add(c+" | "+t+" | visible="+IsWindowVisible(h));}return true;},IntPtr.Zero);return r;}}
'@
foreach ($p in Get-Process $Proc -ErrorAction SilentlyContinue) { [TW]::For([uint32]$p.Id) | Sort-Object -Unique }
