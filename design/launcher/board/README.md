# Launcher sketch board

Sketches for the redesign of the launcher (`app/launcher/`): every screen and state in three layout directions, each in light and dark, at desktop, minimum-window and narrow sizes. All data is fake (`*.example.com`, `*.example.net`, `*.example.org`, `localhost`). Tokens and rules: `../design-system.md`, `../tokens.css`, icons: `../icons.svg`.

## Open the board

The board links the icon sprite and the app mark by relative path, and browsers block external SVG `<use>` on `file://`, so serve the repository root over local HTTP:

```sh
python -m http.server 8765 --bind 127.0.0.1
# then open http://127.0.0.1:8765/design/launcher/board/
```

Toolbar: theme (both, light, dark), direction (all, A, B, C), scale (35 to 100 %), reduced motion (stops spinners and pulses). The same options work as query parameters, for example `?dir=B&theme=dark&scale=1`. `?view=overview&dir=A&theme=light` shows one direction and theme on one sheet.

## Directions

| | Name | Idea |
| --- | --- | --- |
| A | Centred card | One card in the middle: the last used server is a large Continue block, the list and Add sit one step below. Closest to today, lowest build risk. |
| B | Split panel | List on the left, the selected server on the right: status, progress and errors always have the same home, and the layout holds 50 servers. |
| C | Command palette | One field does everything: type to filter saved servers or paste a new address or pairing link. Keyboard first, fastest for daily switching. |

Test ids used by `app/test/e2e-*.mjs` (`#input`, `#add-connect`, `#add-only`, `#list li .url/.badge/button.primary`, `#opening`, `#msg`):

- A: easy. All ids keep a natural home; the row body is the `button.primary`; the "last used" badge becomes the hero block, so one assertion changes.
- B: medium. Ids stay, but Open moves from each row to the detail pane, so tests select a row first, then press the detail Open.
- C: hard. One field serves search and add, add actions become result options and rows are `role=option`; the e2e scripts would be rewritten around Enter and arrow keys.

## Screens

Sizes: `d` desktop 960 x 640, `m` minimum window 800 x 560 (`app/pake.config.json`), `n` narrow 400 x 720 (layout robustness only).

| # | Screen id | Title | Sizes |
| --- | --- | --- | --- |
| 1 | `first-run` | First run, no servers | d m n |
| 2 | `list` | Saved and recent servers | d m n |
| 3 | `list-long` | Long list with search (12 servers) | d |
| 4 | `menu` | Row actions menu | d |
| 5 | `add-url` | Add server: valid address | d |
| 6 | `add-pairing` | Add server: pairing link detected | d n |
| 7 | `add-error` | Add server: inline error | d |
| 8 | `add-duplicate` | Add server: already saved | d |
| 9 | `connecting` | Connecting (preflight) | d n |
| 10 | `countdown` | Auto-open countdown, 1.2 s | d m |
| 11 | `countdown-2s` | Auto-open countdown, 2 s option | d |
| 12 | `unreachable` | Not reachable, with Retry and Open anyway | d m n |
| 13 | `rename` | Inline rename | d |
| 14 | `remove-undo` | Remove, undo toast variant | d |
| 15 | `remove-confirm` | Remove, confirm dialog variant | d |
| 16 | `settings` | Options and shortcuts | d |
| 17 | `switch` | Switch mode (`#switch`) | d |
| 18 | `narrow` | Narrow window with row actions | n |

Each screen is drawn in A, B and C, in light and dark: 27 frames per direction and theme, 162 in total.

## Renders

Headless Edge through Playwright (the installed Edge, nothing downloaded), lossless WebP at 1x:

```sh
uvx --from playwright --with pillow python design/launcher/board/render.py
# --only B-  renders the frames whose id starts with B-;  --overviews-only skips frames
```

| File | Content |
| --- | --- |
| `renders/overview-A-light.webp`, `renders/overview-A-dark.webp` | Every A frame on one sheet |
| `renders/overview-B-light.webp`, `renders/overview-B-dark.webp` | Every B frame |
| `renders/overview-C-light.webp`, `renders/overview-C-dark.webp` | Every C frame |
| `renders/system-light.webp`, `renders/system-dark.webp` | Icon set, colour swatches, status, buttons, keycaps, monograms |
| `renders/frames/<dir>-<screen>-<size>-<theme>.webp` | One frame, for example `frames/B-unreachable-m-dark.webp` |

## Files

| File | Role |
| --- | --- |
| `index.html` | Board page and toolbar |
| `board.js` | Fake data, the three direction renderers, the screen list |
| `app.css` | Launcher components and the A, B, C layouts (container queries for width) |
| `board.css` | Board chrome only |
| `render.py` | Headless render to `renders/` |
