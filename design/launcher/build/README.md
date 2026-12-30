# Launcher build captures

Headless captures of the shipped launcher (`app/launcher/`), direction A "Centred card" of the sketch board with the picked borrowings (the https fix from C, the add preview and bulleted causes from B, the undo toast, the 2 s countdown). Compare each with its board frame in `../board/renders/frames/`.

Made with `node test/launcher-ui.mjs --shots ../design/launcher/build` from `app/`: the script serves `app/launcher/` on 127.0.0.1, drives Edge headless over CDP with a temporary profile, seeds `localStorage` per state, and answers the fake `*.example.*` hosts through CDP request interception (Studio, Lab, Staging and Docs answer, Build box never answers, Night runner fails). The `localhost:<port>` server is a closed local port, so its port number changes from run to run. All data is fake. 72 WebP files at quality 82, 1.6 MB in total.

File names: `<state>-<size>-<theme>.webp`. Sizes: `d` 960 x 640, `m` 800 x 560 (the minimum window), `n` 400 x 720 (layout check), `w` 1280 x 800 (the default window). Every capture exists in `light` and `dark`.

## Captures

| State | Sizes | What it shows | Board frame |
| --- | --- | --- | --- |
| `first-run` | d m n w | No servers: heading, the field focused, Connect and Save without opening, three hints | `A-first-run-d`, `-m`, `-n` |
| `list` | d m n w | Five servers, Studio last used in the hero, Open focused, pinned and recent groups, every status | `A-list-d`, `-m`, `-n` |
| `list-long` | d m | Twelve servers, so the search field shows; the list scrolls with a fade | `A-list-long-d` |
| `menu` | d m n | Row actions menu for Lab; a bottom sheet at 400 px | `A-menu-d`, `A-narrow-n` |
| `add-url` | d m | Add a server with `docs.example.com`: kind tag, saved origin and name, preview row with Reachable | `A-add-url-d`, `B-add-url-d` |
| `add-pairing` | d m | A web pairing link: "Pairing link · used once, not saved", Pair and open, preview row | `A-add-pairing-d`, `B-add-pairing-d` |
| `add-error` | d m | `http://lab.example.net`: field error and the one-click "Use https://lab.example.net" | `A-add-error-d`, `C-add-error-d` |
| `add-duplicate` | d m | `studio.example.com`: "Already saved as Studio." with Open Studio, actions dimmed | `A-add-duplicate-d` |
| `connecting` | d m | Build box connecting: steps, elapsed time, Cancel focused, the rest of the page inert and dimmed | `A-connecting-d` |
| `countdown` | d m | Auto-open of Studio about 0.75 s into the 2 s countdown, Cancel focused | `A-countdown-2s-d` (and `A-countdown-m` for the layout) |
| `unreachable` | d m n | The closed local port did not answer: likely causes as bullets, Retry focused, Open anyway, Edit address | `A-unreachable-d`, `-m`, `-n`, `B-unreachable-d` |
| `rename` | d m | Inline rename of Lab with the name selected and the hint below | `A-rename-d` |
| `remove` | d m | Build box removed, toast with Undo focused and the 6 s timer bar | `A-remove-undo-d` |
| `settings` | d m | Settings view, the auto-open switch focused, shortcuts and about | `A-settings-d` |
| `switch` | d m | `#switch` from Studio: banner, "You came from", Back to Studio focused, no countdown | `A-switch-d` |

Key captures: `list-d-light.webp`, `list-d-dark.webp`, `connecting-d-light.webp`, `unreachable-d-light.webp`.

## Deviations from the board

| Where | Board | Build | Reason |
| --- | --- | --- | --- |
| List header | Add server only | Check again (ghost) beside Add server; also in the row menu | The settled scope asks for a "Check again" action. |
| Add, valid input | Status under the field (A) and in the preview (B) | Status in the preview row only | The same word twice in 60 px read as noise. |
| Add, http error | "Only https:// addresses work here..." | The parser's wording "Only https:// addresses are accepted (http:// is allowed for localhost and 127.0.0.1)." | Every `parse.js` message stays as it is. |
| Empty field | Buttons drawn enabled | Enabled; disabled (`aria-disabled`) only for an error, a duplicate or a full list | Submitting an empty field shows the parser's "Enter a server address or a pairing link." |
| Not reachable | One line of causes (A) | "Nothing answered at {origin} within 6 seconds. Common causes:" and three bullets | Picked from B. |
| 800 x 560 | Hero and four rows | Hero and five rows | Below 600 px of height the spacing tightens, as the design system asks for five rows at the minimum window. |
| Narrow menu | Sheet with a name and address header | Sheet with the menu items only | The row the sheet belongs to stays visible above it. |
| Settings, About | "Orca Web Client 0.1.2" | No version number | The page cannot read the app version without new IPC. |
| Toasts | Undo toast only | The same toast without Undo for "Added", "Copied", "Pinned" (3 s) | Feedback for actions that close their own panel. |
| Monograms | Hues picked per host | Hue from a hash of the origin | The design rule; it keeps a host's colour stable. |
| Statuses | One of each | Real probe results; Build box shows Checking because its stub never answers within the capture time | Captures show behaviour, not drawings. |
| Remove | Undo toast and confirm dialog drawn | Undo toast only | Picked. |

## Contrast

WCAG 2.2 ratios computed from the token values in `../tokens.css` (`app/launcher/tokens.css` is a copy). Text needs 4.5:1, non-text 3:1. Every pair passes.

| Pair | Light | Ratio | Dark | Ratio |
| --- | --- | --- | --- | --- |
| text on surface | `#0a0a0a` / `#ffffff` | 19.8 | `#f2f2f2` / `#161616` | 16.2 |
| muted on surface | `#666666` / `#ffffff` | 5.7 | `#a3a3a3` / `#161616` | 7.2 |
| muted on shell | `#666666` / `#f5f5f5` | 5.3 | `#a3a3a3` / `#0a0a0a` | 7.8 |
| muted on surface-2 (hero, add panel) | `#666666` / `#fafafa` | 5.5 | `#a3a3a3` / `#1c1c1c` | 6.8 |
| muted on hover row | `#666666` / `#f0f0f0` | 5.0 | `#a3a3a3` / `#232323` | 6.2 |
| text-2 on error tint | `#404040` / `#fdeded` | 9.1 | `#cfcfcf` / `#3a1616` | 10.3 |
| error-text on error tint | `#b00e1b` / `#fdeded` | 6.3 | `#ff8080` / `#3a1616` | 6.6 |
| error on surface (row status) | `#c4111f` / `#ffffff` | 6.1 | `#ff6b6b` / `#161616` | 6.5 |
| error on surface-2 (field error) | `#c4111f` / `#fafafa` | 5.8 | `#ff6b6b` / `#1c1c1c` | 6.1 |
| on-primary on primary | `#fafafa` / `#171717` | 17.2 | `#0a0a0a` / `#f2f2f2` | 17.7 |
| accent-text on selected (banner, tag) | `#12659a` / `#e6f1f8` | 5.5 | `#7fd6ee` / `#13303b` | 8.4 |
| accent-text on surface-2 (countdown caption) | `#12659a` / `#fafafa` | 6.0 | `#7fd6ee` / `#1c1c1c` | 10.4 |
| accent-text on surface (Shortcuts link) | `#12659a` / `#ffffff` | 6.3 | `#7fd6ee` / `#161616` | 11.0 |
| ok on surface-2 (step done) | `#157a3d` / `#fafafa` | 5.2 | `#4ade80` / `#1c1c1c` | 9.8 |
| warn on warn tint (save failure banner) | `#8f5400` / `#fdf3e1` | 5.6 | `#f5c04a` / `#352a0e` | 8.4 |
| ok dot on surface (non-text) | `#1f9a4f` / `#ffffff` | 3.6 | `#4ade80` / `#161616` | 10.4 |
| checking dot on surface (non-text) | `#737373` / `#ffffff` | 4.7 | `#8f8f8f` / `#161616` | 5.6 |
| border-strong on surface (non-text) | `#8c8c8c` / `#ffffff` | 3.4 | `#6e6e6e` / `#161616` | 3.5 |
| focus ring on surface (non-text) | `#1679b8` / `#ffffff` | 4.7 | `#4cc3e3` / `#161616` | 8.8 |
| focus ring on error tint (Retry) | `#1679b8` / `#fdeded` | 4.1 | `#4cc3e3` / `#3a1616` | 7.8 |

## Test results

- `pnpm test` in `app/`: 31 tests, 31 pass (12 parser, 12 model, 7 link rule).
- `node test/launcher-ui.mjs` (headless, end to end), every check passed:
  - old schema v1 data without the new optional fields loads unchanged;
  - first run focuses the field; a pasted web pairing link is detected live, Enter adds it and reaches the stub server page with `window.name = "orca-web-client:<origin>"` and the one-shot `#pairing=` fragment; the stored list holds no pairing code;
  - the stub's switch (`index.html#switch`) comes back to the list, names the server in the banner and in "Back to", and runs no countdown;
  - Save only adds a second server; F2 rename, the menu key, Pin to top and Delete work by keyboard; Undo restores the row; the removal is written only after the toast closes; after a reload the name, the pin and the removal persist;
  - a closed local port gives the not reachable block with Retry focused and the row marked Not reachable;
  - while connecting the list is inert, a second Open does not start, Esc cancels and focus returns to the row;
  - the countdown shows with Cancel focused, Shift stops it, and without input it opens the server after about 2.05 s;
  - the edit address dialog takes focus, keeps Tab inside, closes on Esc and returns focus to the menu button;
  - the search field appears above 8 servers, `/` focuses it, it filters by address and shows "No server matches ..." when nothing matches;
  - initial focus is the hero Open, Down moves through the rows, the list has one Tab stop.
- The packaged-app scripts (`e2e-switch.mjs`, `e2e-server.mjs`, `e2e-links.mjs`, `e2e-access.mjs`) were updated for the new DOM but not run: they need a built exe and the build was not needed for these checks.

## Test id changes

| Before | After |
| --- | --- |
| `#list` was the `ul` of rows; tests counted `#list.children` | `#list` holds the group headings and one `ul` per group; tests count `#list li` (`e2e-server.mjs`, `e2e-switch.mjs`) |
| `li .badge` visible "last used" badge | `li .badge` kept as visually hidden text on the last used row; the hero shows it on screen |
| `#auto-open` checkbox | `#auto-open` switch button (`role="switch"`, `aria-checked`) in Settings |
| `#msg` status line under the form | `#msg` status line inside the add panel (duplicate, added, list full); parser errors go to `#input-err` |

Kept: `#input`, `#add-connect`, `#add-only`, `#list li .url` (origin only; a path shows in a sibling `.url-path`), `li button.primary` (the row body), `#opening` with its `hidden` property, `#opening-cancel`, `#opening-text`.
