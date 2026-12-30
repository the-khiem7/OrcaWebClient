# Launcher design system

Tokens and rules for the Orca Web Client launcher, the local page where a saved server is picked or a new address or pairing link is added. The values live in `tokens.css`; the icons in `icons.svg`; the sketch board that applies them is `board/index.html`.

The look is meant to read as the front door of Orca: neutral greys, an inverted near-black / near-white primary button, hairline borders, 8 to 14 px radii, compact rows and quick motion. Colour is used for state, and one accent taken from the app mark (`app/icons/icon.svg`) marks focus, progress and selection.

## Type

| Token | Size / line | Use |
| --- | --- | --- |
| `--fs-xs` | 12 / 16 | Captions, keycaps, status words, last opened time |
| `--fs-sm` | 13 / 18 | Addresses, hints, field errors, row secondary text |
| `--fs-md` | 14 / 20 | Body, buttons, inputs, row names |
| `--fs-lg` | 16 / 22 | Hero server name, panel titles |
| `--fs-xl` | 20 / 26 | Dialog titles, narrow headings |
| `--fs-2xl` | 26 / 32 | First-run heading, detail title |

- Text face: `"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif`. Headings 20 px and up use the Display face with `-0.01em` tracking. No web fonts.
- Addresses and anything the user pastes are monospace: `"Cascadia Mono", Consolas, ui-monospace, monospace`, at 12 or 13 px.
- Weights: 400 body, 500 buttons and row names, 600 titles and server names. Nothing heavier.
- Sentence case everywhere. No exclamation marks. Verb-first buttons ("Open", "Retry", "Add and open").

## Space and size

4 px base: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 20, `--s-6` 24, `--s-8` 32, `--s-10` 40, `--s-12` 48, `--s-16` 64.

| Control | Height |
| --- | --- |
| Icon button in a row | 28 (`--h-control-sm`), hit area at least 24 x 24 |
| Button | 32 (`--h-control`) |
| Hero button, address field | 40 (`--h-control-lg`) |
| List row | 44 to 48 (`--h-row`) |

Rules: gaps inside a component are 4 to 12; between blocks 16 to 24; outer padding 20 to 40 by width. The 800 x 560 window shows the last used server and five rows without scrolling.

## Colour

Light is the default. Dark follows `prefers-color-scheme`; `[data-theme="light"|"dark"]` overrides it (the board uses this to show both side by side).

### Surfaces and lines

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--c-shell` | `#f5f5f5` | `#0a0a0a` | Page behind cards |
| `--c-surface` | `#ffffff` | `#161616` | Cards, panes, dialogs, menus |
| `--c-surface-2` | `#fafafa` | `#1c1c1c` | Sidebars, hero block, footers |
| `--c-hover` | `#f0f0f0` | `#232323` | Row and ghost hover |
| `--c-selected` | `#e6f1f8` | `#13303b` | Selected row, active option, info banner |
| `--c-border` | `#e5e5e5` | `#2a2a2a` | Hairlines (decorative) |
| `--c-border-strong` | `#8c8c8c` | `#6e6e6e` | Input, toggle and empty-dot outlines |
| `--c-scrim` | black 32 % | black 60 % | Behind dialogs and sheets |

### Text and actions, with contrast

Ratios are WCAG 2.2, computed from the hex values. Text needs 4.5:1, non-text (outlines, rings, dots) 3:1.

| Pair | Light | Ratio | Dark | Ratio |
| --- | --- | --- | --- | --- |
| text on surface | `#0a0a0a` / `#ffffff` | 19.8 | `#f2f2f2` / `#161616` | 16.2 |
| text on shell | `#0a0a0a` / `#f5f5f5` | 18.2 | `#f2f2f2` / `#0a0a0a` | 17.7 |
| text-2 on surface | `#404040` | 10.4 | `#cfcfcf` | 11.6 |
| muted on surface | `#666666` | 5.7 | `#a3a3a3` | 7.2 |
| muted on shell | `#666666` / `#f5f5f5` | 5.3 | `#a3a3a3` / `#0a0a0a` | 7.9 |
| muted on surface-2 | `#666666` / `#fafafa` | 5.5 | `#a3a3a3` / `#1c1c1c` | 6.8 |
| on-primary on primary | `#fafafa` / `#171717` | 17.2 | `#0a0a0a` / `#f2f2f2` | 17.7 |
| accent on surface | `#1679b8` | 4.7 | `#4cc3e3` | 8.8 |
| accent-text on selected | `#12659a` / `#e6f1f8` | 5.5 | `#7fd6ee` / `#13303b` | 8.4 |
| on-danger on danger | `#ffffff` / `#c4111f` | 6.1 | `#0a0a0a` / `#ff6b6b` | 7.1 |
| border-strong on surface (non-text) | `#8c8c8c` | 3.4 | `#6e6e6e` | 3.6 |
| focus ring on surface (non-text) | `#1679b8` | 4.7 | `#4cc3e3` | 8.8 |

Accent as text sits only on `surface` or `selected` (on the light shell it is 4.3:1, so do not set accent text there).

### State

| State | Words | Light text / dot | Ratio | Dark text / dot | Ratio |
| --- | --- | --- | --- | --- | --- |
| ok | Reachable | `#157a3d` / `#1f9a4f` | 5.4 / 3.6 | `#4ade80` | 10.4 |
| checking | Checking | `#737373` | 4.7 | `#8f8f8f` | 5.6 |
| error | Not reachable, field errors | `#c4111f` | 6.1 | `#ff6b6b` | 6.5 |
| error on tint | Error panel title | `#b00e1b` / `#fdeded` | 6.3 | `#ff8080` / `#3a1616` | 6.6 |
| warning | Reserved (save failure banner) | `#8f5400` / `#c27c00` | 6.1 / 3.4 | `#f5c04a` | 10.8 |
| unknown | Not checked | hollow ring in `border-strong` | 3.4 | same | 3.6 |

Rules:
- A status is always a dot plus words, or a dot with a tooltip and an accessible name when space is short (direction B rows, narrow rows). Colour is never the only cue.
- The words are "Reachable", "Not reachable", "Checking", "Not checked". Never "Online" or "Connected": a no-cors answer proves only that something answered at the address.
- Error text uses `--c-error`; the row label for "Not reachable" also takes the error colour. Ok and checking labels stay muted, only their dot carries colour.
- Tinted panels: state colour at about 10 % for the fill and 35 % for the border.

### Host monogram

A rounded square with the first letter or digit of the server name, drawn locally (no favicon fetch). Six hues; the hue is a stable hash of the origin modulo 6. Every pair is 6.7:1 or more.

| Hue | Light bg / letter | Dark bg / letter |
| --- | --- | --- |
| 0 sea | `#dcecf6` / `#0e4a73` | `#133349` / `#a8d6f0` |
| 1 kelp | `#dcefe3` / `#1d5a35` | `#163a25` / `#a6e0b9` |
| 2 coral | `#f8e1dc` / `#8a2f1c` | `#4a2119` / `#f4b8aa` |
| 3 sand | `#f4ead3` / `#6b4a0c` | `#3d3010` / `#ecd39a` |
| 4 dusk | `#e7e2f5` / `#46337a` | `#2b2347` / `#cbbdf2` |
| 5 slate | `#e4e7eb` / `#2f3a46` | `#262c33` / `#c4ccd6` |

Sizes: 28 in rows, 32 in sidebars and sheets, 44 in the hero, 56 in the detail pane. Corner radius 28 % of the size.

## Radii

`--r-xs` 4 keycaps and tags, `--r-sm` 6 menu items and small buttons, `--r-md` 8 buttons, inputs, rows, `--r-lg` 10 panels, hero block, toasts, `--r-xl` 14 main card, palette, dialogs, sheets, `--r-full` dots and pills.

## Elevation

| Level | Light | Dark | Use |
| --- | --- | --- | --- |
| `--e1` | 1 px shadow at 4 % plus hairline | hairline only | Main card |
| `--e2` | 0 8 24 at 12 % plus hairline | 0 12 32 at 50 % plus `#333` hairline | Menus, palette, toasts |
| `--e3` | 0 24 64 at 22 % plus hairline | 0 24 72 at 70 % plus `#333` hairline | Dialogs, bottom sheets |

Panels inside a surface are flat: a hairline and `surface-2`, no shadow. Dark mode separates by lighter surfaces, not by shadow.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--d-fast` | 120 ms | Colour, border and opacity on hover and focus |
| `--d-base` | 160 ms | Menu and toast entry, row expand, toggle thumb |
| `--d-slow` | 240 ms | Dialog entry, view change |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Things that appear |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | State changes |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Things that leave (shorter than their entry) |

- Spinner: 0.9 s linear turn. Checking dot: a 1.4 s ring pulse. Countdown bar: linear over the countdown time. Toast timer bar: linear over 6 s.
- `prefers-reduced-motion: reduce`: all durations become 0; the spinner stops and turns into a dotted ring; the checking pulse stops; the countdown bar is not animated and the remaining time is shown as text ("Opening Studio in 1.2 s"); nothing slides.
- Nothing moves on its own except progress (spinner, bars) and the checking pulse. No looping decoration.

## Focus

- Every interactive element gets `:focus-visible` with `outline: 2px solid var(--c-focus); outline-offset: 2px`. Never removed.
- Inputs: the border turns `--c-focus` and a 1 px outline doubles it (2 px in total), no offset.
- Palette field (direction C): a 2 px focus line along its bottom edge.
- Forced colours (`forced-colors: active`): the outline uses `Highlight`, dots get a `CanvasText` border.
- Focus placement: first run focuses the field; with servers, the primary Open of the last used server; during the countdown, Cancel; after a countdown cancel, the first row; after Remove with undo, the Undo button; after a dialog closes, the control that opened it; after rename, the row.

## Keyboard

| Key | Does |
| --- | --- |
| Up / Down | Move through rows (roving tabindex; Tab leaves the list) |
| Enter | Open the selected server; in the field, Add and open |
| Ctrl+Enter | Save only (directions A and C) |
| F2 | Rename the selected server inline |
| Delete | Remove (with undo or confirm) |
| Shift+F10, menu key | Row actions menu |
| / or Ctrl+F | Focus search (shown above 8 servers; always the field in C) |
| Esc | Cancel the countdown, a connection, a rename, a menu or a dialog |
| Ctrl+Alt+Shift+S | On a server: back to the launcher (`#switch`) |
| Ctrl+Alt+Shift+H | On a server: hide or show the switch tab |

Keycaps are drawn with `.kbd`: 20 px high, 2 px bottom border, 11 px medium text.

## Components

- **Buttons**: primary (inverted neutral), secondary (surface with hairline), ghost, danger, icon. One primary per view. Disabled at 45 % opacity with `aria-disabled`.
- **Address field**: label above, monospace value, leading icon that shows the detected kind (link, server, pairing, alert). Live result under the field: a kind tag ("Server address", "Pairing link · used once, not saved"), the origin that will be saved, the default name, a reachability check. Errors under the field in error colour with an icon, `aria-invalid` and `aria-describedby`; a one-click fix where one exists ("Use https://...").
- **Row**: monogram, name (pin mark if pinned), address, status, last opened ("2 h ago"), actions menu. The whole row opens on click and Enter. Accessible name: "{name}, {origin}, {status}, last opened {time}".
- **Groups**: "Pinned" then "Recent" (pinned first, then by last opened, never-opened last).
- **Actions menu**: Open (Enter), Rename (F2), Pin to top / Unpin, Copy address, Edit address, separator, Remove (Del). On narrow widths it is a bottom sheet.
- **Connection progress**: tied to the host. Steps "Address", "Waiting for an answer", "Open", the elapsed time against the 6 s limit, Cancel (Esc). Other Open actions are disabled while one runs. Polite live region.
- **Countdown**: server name, progress bar, remaining time, Cancel focused, "Press Esc, or any key, to stay on this page".
- **Not reachable**: alert role. Title "{name} did not answer", one line of likely causes, Retry (primary), Open anyway (secondary, explained), Edit address (ghost).
- **Toast**: inverted surface, bottom of the view, Undo button and a 6 s timer bar, status role.
- **Dialog**: `<dialog>` with `showModal()`, `aria-labelledby` title, focus trapped, Esc closes, Cancel focused for destructive actions.
- **Toggle**: 36 x 20 switch with `role="switch"` and `aria-checked`.

## Copy

| Situation | Text |
| --- | --- |
| First-run heading | Connect to an Orca server |
| Field label | Server address or pairing link |
| Placeholder | https://studio.example.com or a pairing link |
| Pairing detected | Pairing link · used once, not saved |
| Duplicate | Already saved as {name}. |
| Countdown | Opening {name} in {s} s |
| Not reachable title | {name} did not answer |
| Not reachable body | Nothing answered within 6 seconds. Check that the Orca runtime or its tunnel is running, that the address has not changed, and that this device is online. |
| Open anyway hint | Open anyway skips this check. If the server is down, the window shows the browser's error page. |
| Rename hint | Enter saves, Esc cancels. Changes the name on this device only. |
| Removed toast | Removed {name}. Its pairing stays in the app profile. |
| Switch mode | You came back from {name}. |

Parser errors keep the existing wording from `app/launcher/parse.js`.

## Icons

`icons.svg` is a sprite of original drawings: 24 px grid, 1.75 stroke, round caps and joins, `currentColor`, no fill except dots and the filled pin. Shown at 14, 16, 18, 20 or 24 px.

`server`, `plus`, `link`, `pair`, `check`, `check-circle`, `alert`, `info`, `retry`, `more`, `edit`, `trash`, `pin`, `pin-fill`, `settings`, `keyboard`, `external`, `close`, `chevron-right`, `chevron-down`, `chevron-left`, `clock`, `search`, `undo`, `open`, `arrow-right`, `enter`, `copy`, `unreachable`, `address`, `sun`, `moon`.

Use: `<svg class="ic" aria-hidden="true"><use href="icons.svg#i-server"/></svg>`. In the launcher, inline the symbols the page needs into `index.html` so nothing is fetched. An icon next to words is `aria-hidden`; an icon-only button carries `aria-label` and a tooltip.

## Accessibility checklist

- Text 4.5:1, large text 3:1, non-text 3:1 in both schemes (tables above).
- Targets at least 24 x 24, row actions 28 to 32.
- Live regions: connection progress polite; failures `role="alert"`; field errors linked to the field.
- Every action reachable by keyboard; visible focus everywhere; focus moves as listed above.
- Reduced motion and forced colours handled as above.
- Checked at 100 % and 150 % display scaling; the layout uses container queries, so it also holds at 400 px.
