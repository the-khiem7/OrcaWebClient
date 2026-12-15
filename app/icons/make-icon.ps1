# Draws the Orca Web Client icon (an original drawing, see README.md in this folder) and writes:
#   icon.ico       app icon, 16..256 px, PNG-compressed entries (Pake wants a 256 px .ico on Windows)
#   tray.ico       system tray icon, 16 and 32 px
#   toast-icon.png 256 px PNG used by the notification identity (IconUri)
#   icon-512.png   preview
# Usage: pwsh -File make-icon.ps1
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

function New-IconBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.PixelOffsetMode = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent)
  $s = [single]$size
  $u = $s / 100.0

  # Rounded square background, deep blue gradient.
  $r = 22 * $u
  $bg = New-Object System.Drawing.Drawing2D.GraphicsPath
  $bg.AddArc(0, 0, 2 * $r, 2 * $r, 180, 90)
  $bg.AddArc($s - 2 * $r - 1, 0, 2 * $r, 2 * $r, 270, 90)
  $bg.AddArc($s - 2 * $r - 1, $s - 2 * $r - 1, 2 * $r, 2 * $r, 0, 90)
  $bg.AddArc(0, $s - 2 * $r - 1, 2 * $r, 2 * $r, 90, 90)
  $bg.CloseFigure()
  $rect = New-Object System.Drawing.RectangleF 0, 0, $s, $s
  $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush $rect, ([System.Drawing.Color]::FromArgb(255, 18, 78, 120)), ([System.Drawing.Color]::FromArgb(255, 7, 28, 52)), 90.0
  $g.FillPath($grad, $bg)

  # Dorsal fin: a tall curved blade rising out of the water, white.
  $fin = New-Object System.Drawing.Drawing2D.GraphicsPath
  $fin.AddBezier((30 * $u), (70 * $u), (38 * $u), (52 * $u), (50 * $u), (30 * $u), (60 * $u), (14 * $u))
  $fin.AddBezier((60 * $u), (14 * $u), (66 * $u), (36 * $u), (72 * $u), (54 * $u), (76 * $u), (70 * $u))
  $fin.CloseFigure()
  $g.FillPath([System.Drawing.Brushes]::White, $fin)

  # Water: two light-blue wave strokes crossing the base of the fin.
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 120, 200, 240)), (6.5 * $u)
  $pen.StartCap = 'Round'; $pen.EndCap = 'Round'
  $g.DrawBezier($pen, (16 * $u), (72 * $u), (30 * $u), (64 * $u), (40 * $u), (80 * $u), (54 * $u), (72 * $u))
  $g.DrawBezier($pen, (50 * $u), (72 * $u), (64 * $u), (64 * $u), (74 * $u), (80 * $u), (88 * $u), (72 * $u))
  $pen2 = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(160, 120, 200, 240)), (5 * $u)
  $pen2.StartCap = 'Round'; $pen2.EndCap = 'Round'
  $g.DrawBezier($pen2, (22 * $u), (86 * $u), (34 * $u), (80 * $u), (44 * $u), (92 * $u), (58 * $u), (86 * $u))
  $g.DrawBezier($pen2, (54 * $u), (86 * $u), (66 * $u), (80 * $u), (76 * $u), (92 * $u), (84 * $u), (86 * $u))
  $g.Dispose()
  return $bmp
}

function Get-PngBytes($bmp) {
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  return , $ms.ToArray()
}

function Write-Ico([string]$path, [int[]]$sizes) {
  $images = foreach ($sz in $sizes) { $b = New-IconBitmap $sz; , (Get-PngBytes $b); $b.Dispose() }
  $fs = [System.IO.File]::Create($path)
  $w = New-Object System.IO.BinaryWriter $fs
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
  $offset = 6 + 16 * $sizes.Count
  for ($i = 0; $i -lt $sizes.Count; $i++) {
    $sz = $sizes[$i]; $bytes = $images[$i]
    $w.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz }))); $w.Write([byte]($(if ($sz -ge 256) { 0 } else { $sz })))
    $w.Write([byte]0); $w.Write([byte]0); $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$bytes.Length); $w.Write([uint32]$offset)
    $offset += $bytes.Length
  }
  foreach ($bytes in $images) { $w.Write($bytes) }
  $w.Close(); $fs.Close()
}

Write-Ico (Join-Path $here 'icon.ico') @(16, 24, 32, 48, 64, 128, 256)
Write-Ico (Join-Path $here 'tray.ico') @(16, 32)
foreach ($pair in @(@('toast-icon.png', 256), @('icon-512.png', 512))) {
  $b = New-IconBitmap $pair[1]
  $b.Save((Join-Path $here $pair[0]), [System.Drawing.Imaging.ImageFormat]::Png)
  $b.Dispose()
}
Get-ChildItem $here -File | Where-Object { $_.Extension -in '.ico', '.png' } | Select-Object Name, Length
