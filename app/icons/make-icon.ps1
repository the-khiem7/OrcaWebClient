# Renders the Orca Web Client icon (an original drawing, see README.md in this folder) and writes:
#   icon.ico       app icon: 16, 24, 32 px from icon-small.svg; 48, 64, 128, 256 px from icon.svg (PNG-compressed entries)
#   tray.ico       system tray icon: 16, 24, 32 px from icon-small.svg
#   toast-icon.png 256 px PNG from icon.svg, used by the notification identity (IconUri)
#   icon-512.png   512 px preview from icon.svg
#   ../patches/owc-toast.png  copy of toast-icon.png (embedded by the toast patch)
# The SVGs are rendered at 1024 px by Microsoft Edge in headless mode (set EDGE_PATH to use another
# Chromium-based browser), then downscaled with high-quality bicubic filtering (System.Drawing).
# Usage: pwsh -File make-icon.ps1
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot

$edge = if ($env:EDGE_PATH) { $env:EDGE_PATH } else { Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe' }
if (-not (Test-Path $edge)) { throw "Edge not found: set EDGE_PATH to a Chromium-based browser executable." }

$work = Join-Path ([System.IO.Path]::GetTempPath()) ("owc-icon-" + [guid]::NewGuid())
New-Item -ItemType Directory $work | Out-Null

function Render-Svg([string]$svgFile, [string]$pngFile) {
  $html = Join-Path $work ([System.IO.Path]::GetFileNameWithoutExtension($pngFile) + '.html')
  $svg = Get-Content $svgFile -Raw
  Set-Content $html "<!doctype html><html><body style=`"margin:0;background:transparent`">$svg</body></html>" -Encoding utf8
  $url = 'file:///' + ($html -replace '\\', '/')
  & $edge --headless=new --disable-gpu --hide-scrollbars --default-background-color=00000000 `
    --window-size=1024,1024 --screenshot="$pngFile" $url 2>&1 | Out-Null
  if (-not (Test-Path $pngFile)) { throw "Render failed for $svgFile" }
}

function Get-Scaled([string]$src, [int]$n) {
  $img = [System.Drawing.Image]::FromFile($src)
  $bmp = New-Object System.Drawing.Bitmap $n, $n, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'HighQuality'
  $g.PixelOffsetMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
  $g.Clear([System.Drawing.Color]::Transparent); $g.DrawImage($img, 0, 0, $n, $n)
  $g.Dispose(); $img.Dispose()
  return $bmp
}

function Get-PngBytes($bmp) {
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  return , $ms.ToArray()
}

function Write-Ico([string]$path, [object[]]$entries) {
  # $entries: @(size, sourcePng) pairs
  $images = foreach ($e in $entries) { $b = Get-Scaled $e[1] $e[0]; , (Get-PngBytes $b); $b.Dispose() }
  $fs = [System.IO.File]::Create($path)
  $w = New-Object System.IO.BinaryWriter $fs
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$entries.Count)
  $offset = 6 + 16 * $entries.Count
  for ($i = 0; $i -lt $entries.Count; $i++) {
    $sz = $entries[$i][0]; $bytes = $images[$i]
    $dim = if ($sz -ge 256) { 0 } else { $sz }
    $w.Write([byte]$dim); $w.Write([byte]$dim)
    $w.Write([byte]0); $w.Write([byte]0); $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$bytes.Length); $w.Write([uint32]$offset)
    $offset += $bytes.Length
  }
  foreach ($bytes in $images) { $w.Write($bytes) }
  $w.Close(); $fs.Close()
}

try {
  $full = Join-Path $work 'full.png'
  $small = Join-Path $work 'small.png'
  Render-Svg (Join-Path $here 'icon.svg') $full
  Render-Svg (Join-Path $here 'icon-small.svg') $small

  Write-Ico (Join-Path $here 'icon.ico') @(@(16, $small), @(24, $small), @(32, $small), @(48, $full), @(64, $full), @(128, $full), @(256, $full))
  Write-Ico (Join-Path $here 'tray.ico') @(@(16, $small), @(24, $small), @(32, $small))
  foreach ($pair in @(@('toast-icon.png', 256), @('icon-512.png', 512))) {
    $b = Get-Scaled $full $pair[1]
    $b.Save((Join-Path $here $pair[0]), [System.Drawing.Imaging.ImageFormat]::Png)
    $b.Dispose()
  }
  Copy-Item (Join-Path $here 'toast-icon.png') (Join-Path $here '..\patches\owc-toast.png') -Force
}
finally {
  Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
Get-ChildItem $here -File | Where-Object { $_.Extension -in '.ico', '.png' } | Select-Object Name, Length
