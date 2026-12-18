# Icons

The mark is "wave into fin": one tapered shape runs as a wave, rises into an orca's tall dorsal fin and
arches into the rounded head, with the white eye patch left as negative space. It is an original drawing
made for this project. No Orca logo or artwork was used: no licence file for Orca's artwork was found next
to its assets, so reuse could not be confirmed.

| File | Source | Content |
|---|---|---|
| `icon.svg` | hand-written SVG | full mark with the water line and a soft shadow |
| `icon-small.svg` | hand-written SVG | simplified mark for 16, 24 and 32 px: thicker shape, larger eye patch, no water line |
| `icon.ico` | `make-icon.ps1` | 16, 24, 32 px from `icon-small.svg`; 48, 64, 128, 256 px from `icon.svg` |
| `tray.ico` | `make-icon.ps1` | 16, 24, 32 px from `icon-small.svg` |
| `toast-icon.png` | `make-icon.ps1` | 256 px from `icon.svg` (notification identity) |
| `icon-512.png` | `make-icon.ps1` | 512 px preview |

`make-icon.ps1` renders both SVGs at 1024 px with Microsoft Edge in headless mode (override with
`EDGE_PATH`), downscales them with high-quality bicubic filtering and also copies `toast-icon.png` to
`patches/owc-toast.png`. Run it after editing an SVG, then rebuild with `app/build.ps1`.
