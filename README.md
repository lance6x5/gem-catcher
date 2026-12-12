<p align="center"><img src="icons/logo.svg" alt="Gemfall" width="400" /></p>

# Gemfall

**Catch the sparkle. Dodge the rocks.** A jewel-box catching game for kids and grown-ups. Slide a jeweller's velvet tray along a velvet-lined specimen case to catch falling emeralds, rubies, sapphires, diamonds, amber and opal, grab brass loupes for bonus points and keep clear of the rough rocks. Every gem you catch goes into your own collection drawer. Play Endless until your hearts run out, or race the clock in a 60-second Time Attack.

A **Silverlight DevTech** project · © 2026 Silverlight DevTech. Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

More apps: https://lance6x5.github.io/

![Visits](https://abacus.jasoncameron.dev/get/lance6x5.github.io/gem-catcher/shield)

_Repository: `gem-catcher` ("Asteroid & Gem Catcher"). Game 4 of the Family Arcade._

**Play it:** https://lance6x5.github.io/gem-catcher/

## How to play

Pick a mode on the start screen: **Endless** or **Time Attack**.

- **Cabochons** (smooth amber and opal) are worth 10 points; **cut gems** (emerald, ruby, sapphire and the rarer diamond) 25.
- **Combos:** every catch in a row plays a higher note. Every 5 catches in a row raise your combo multiplier (×2 at 5, ×3 at 10 ... up to ×5). Letting a gem fall resets the combo.
- **Loupes:** brass **×2** and **×3** loupes multiply every catch for 8 seconds (on top of the combo). Catching another one refreshes the timer.
- **Rocks:** a dark shadow on the velvet shows where each rock will land. In **Endless**, a rock costs a heart and the game ends when your hearts run out. In **Time Attack** there are no hearts: a rock costs 20 points, your combo and your multiplier, and briefly slows your tray. Score as much as you can in 60 seconds.
- **Collection drawer:** the drawer under the case counts every specimen you catch this run; on the start screen it shows your whole cabinet, everything you have ever caught on this device.
- Items fall faster and more often as you play.

| | Kid Mode | Pro Mode |
| --- | --- | --- |
| Tray | Wide | Narrow |
| Falling speed / rocks | Slower, fewer rocks | Faster, more rocks (some drift sideways) |
| Endless hearts | 5, with a longer safe blink after a bump | 3 |

### Controls

| | Keyboard | Touch / mouse | Tilt (optional) |
| --- | --- | --- | --- |
| Choose a game (start screen) | ← Endless, → Time Attack (or Tab to the buttons) | Tap a game | |
| Start | Space or Enter | Tap a game | |
| Move the tray | ← → (or A D) | Drag anywhere (the tray follows your finger); with a mouse it also follows the pointer | Tilt the device left/right |
| Leave a run | Pause, then **Back to start** | Pause button, then **Back to start** | |
| Pause / resume | P or Esc | Pause button | |

**Tilt:** on phones and tablets an **Enable tilt** button appears on the start screen. It asks for motion-sensor permission where the browser requires it (iPhone/iPad, `DeviceOrientationEvent.requestPermission()`). If permission is refused or there is no sensor, the button quietly disappears and drag keeps working. Dragging or the arrow keys always take over from tilt while you use them.

Kid and Pro are chosen on the start screen. Best scores are saved **per game and per difficulty** on your device: Endless Kid, Endless Pro, Time Attack Kid and Time Attack Pro. How to Play opens automatically on your first visit and any time from the **?** button. The game pauses by itself when you switch tabs. The mute button mutes every Family Arcade game on this site. On phones that support it, a rock hit gives a short buzz; it follows the sound setting, so muting turns it off too.

## Features

- Zero dependencies, no build step: plain HTML, CSS and ES modules, Canvas 2D graphics and Web Audio sound. The two typefaces (Marcellus and Red Hat Display) are bundled in `fonts/`, never loaded from the internet.
- A light theme (a bright museum gallery: pale oak and a glass case lined with linen) and a dark theme (a walnut jewel box lined with black velvet), following your device setting.
- Gems are crisp faceted shapes (step cut, oval and round brilliants, cabochons) drawn from SVG path data, each with one travelling highlight; the same artwork appears in the start-screen legend and the collection drawer.
- Combo streaks with a rising pitch (one semitone per catch), gems that settle into the tray's slots, small museum labels with the name and points of each catch, a red flash and a shake on rock bumps, a ticking last-10-seconds countdown in Time Attack.
- Screen-reader announcements for the start of a run, lost hearts, loupes, combos, the last 10 seconds and the final score; the start screen is real buttons you can reach with Tab.
- Fixed-timestep game loop, so speed and the Time Attack clock are identical on 60 Hz and 120 Hz screens; crisp on high-DPI screens. The play field adapts from portrait phones to wide desktops.
- Works offline after the first visit (great for car trips) and can be installed as an app: an **Install app** button appears in the header when your browser supports it (on iPhone/iPad it shows the Share > Add to Home Screen steps).
- Respects `prefers-reduced-motion` (gentler shake, fewer particles, still highlights, labels that fade without drifting, no blinking).
- Kid-safe: no ads, no accounts, no links out except the homepage, feedback and license links.

## Run locally

No install needed. Serve the **parent** folder so relative paths are tested from a subfolder, just like on GitHub Pages:

```bash
cd ..            # the folder that contains gem-catcher/
python -m http.server 8000
# open http://localhost:8000/gem-catcher/
```

Tests (Node 22+, no npm packages):

```bash
node --test                                               # logic + kit unit tests
node tests/smoke.mjs http://localhost:8000/gem-catcher/   # headless Chrome/Edge smoke test
```

`tests/logic.test.mjs` covers catch detection (including fast items that skip past the rim in one step), forgiving rock collisions, misses, combo multipliers and rising pitch, catch scoring with bonus multipliers, hearts vs. Time Attack penalties, the 60-second Time Attack timer at a fixed 60 Hz step and its display, per-mode score keys, the difficulty ramp, item spawning odds, the tilt dead zone, which specimen a catch turns out to be, safe loading of the saved cabinet, and the specimen artwork paths. The smoke test checks for console errors, How to Play, keyboard/touch/mouse input, the Kid/Pro toggle, pause/resume, a forced game over with the high score saved, no page scroll at 375px and 1100px, an offline reload through the service worker, and installability.

## Deployment

GitHub Pages serves the `main` branch root as-is (`.nojekyll` is present). Every path is relative, so the game works at `https://lance6x5.github.io/gem-catcher/`. The service worker cache is named `familyArcade-gem-catcher-v<version>`; bump `CACHE_VERSION` in `sw.js` with `version.js` on each release so players get the update.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | The game page (start panel with the Kid/Pro choice and the two games, the collection drawer, the "Enable tilt" button) and its styles, including the light and dark colour tokens and the `@font-face` rules |
| `game.js` | Start panel and drawer wiring, rendering (the case, specimens, tray, labels, HUD), input (keys, drag, mouse, tilt), sound, announcements and wiring to the kit |
| `specimens.js` | The specimen artwork as SVG path data (faceted cuts, cabochons, rocks, the loupe), used on the canvas and in the page |
| `logic.js` | Pure game rules: catch/collision checks, combos, scoring, bonus multipliers, Time Attack timer, difficulty, tilt mapping, specimens and the saved cabinet (unit-tested) |
| `arcade.config.js` | Per-game kit configuration (id, brand, version, repo, How to Play text); the colours live in `style.css` |
| `version.js` | The version shown in the footer and pause menu |
| `shared/` | The **Family Arcade kit** (unchanged copy): `arcade.js`, `install.js` + `install.css`, `audio.js`, `scores.js`, `input.js`, `ui.js`, `fx.js`, `engine.js`, `feedback.js`, `visits.js` |
| `style.base.css` | Kit base styles (header, dialogs, footer) |
| `fonts/` | Marcellus and Red Hat Display (woff2, Latin subset; see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)) |
| `sw.js`, `manifest.json`, `icons/` | PWA files |
| `tests/` | `logic.test.mjs`, `kit.test.mjs`, `helpers.mjs`, `smoke.mjs` |

### Saved data

All keys start with `familyArcade:gem-catcher:` (the kit store): `difficulty`, `seenHelp`, `variant` (last chosen mode), `best:kid` / `best:pro` (Endless), `best:time:kid` / `best:time:pro` (Time Attack), `cabinet` (your collection: a JSON count per specimen, e.g. `{"ruby":3}`; anything unreadable loads as an empty cabinet). The global mute is `familyArcade:muted`, shared by all arcade games.

## Privacy & analytics

Your scores and settings stay on your device (browser storage, keys starting with `familyArcade:`). There's no backend, no accounts and no ads. Tilt readings are used only to move the tray and never leave your device.

The only outside request is an anonymous visit counter, shown in the footer:

- One anonymous page-load count per browser session, via the open-source [Abacus](https://github.com/JasonLovesDoggo/abacus) counter. Later loads in the same session only read the total.
- The request is always the same fixed URL (`/hit/lance6x5.github.io/gem-catcher`). It **never** includes scores, settings or anything about how you play. It is sent without cookies or credentials and with `referrerPolicy: no-referrer`. No cookies are set and no personal data is stored.
- [Do Not Track](https://developer.mozilla.org/docs/Web/HTTP/Headers/DNT) and [Global Privacy Control](https://globalprivacycontrol.org/) are respected (nothing is counted), and local development is never counted.
- Like any web request, the call reveals your IP address to the counter service.
- The count is approximate (it includes bots and is not unique visitors) and public (see the badge above).
- The page's Content Security Policy only allows connections to the site itself and the counter, and the service worker never caches or intercepts the counter request.

## Feedback & issues

Found a bug or have an idea? Use the **Feedback** menu in the game footer or pause menu, or go to the [Issues page](https://github.com/lance6x5/gem-catcher/issues):

- [Report a bug](https://github.com/lance6x5/gem-catcher/issues/new?template=bug_report.yml)
- [Request a feature](https://github.com/lance6x5/gem-catcher/issues/new?template=feature_request.yml)

The in-app links open a pre-filled GitHub issue form. They include only the game version and your browser, never your scores. A free GitHub account is required. See [CONTRIBUTING.md](CONTRIBUTING.md) for how issues are triaged.

## Versioning

Gemfall follows [Semantic Versioning](https://semver.org/):

- **MAJOR**: a breaking change to saved data (e.g. stored scores or settings need migration or are reset).
- **MINOR**: new features (new items, modes, options).
- **PATCH**: bug fixes.

The current version is shown in the footer and the pause menu ("Gemfall v1.1.0"). All changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

Gemfall is **source-available**, not open source in the OSI sense. It is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md) (SPDX: `PolyForm-Noncommercial-1.0.0`).

- **Free for noncommercial use:** personal, educational, research, nonprofit and other noncommercial use is allowed under the license terms.
- **Commercial use needs a separate license:** this includes selling it, hosting it as a paid service, or using it inside a business product. Commercial licenses are available from Silverlight DevTech; to ask, open a [GitHub issue on this repo](https://github.com/lance6x5/gem-catcher/issues).
- **Redistribution:** anyone who shares a copy must keep [LICENSE.md](LICENSE.md) and its `Required Notice:` line.

There are no third-party code dependencies; all code, art and sound are original. The bundled typefaces are third-party, under the SIL Open Font License 1.1: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Trademarks

Gemfall and its logo are trademarks of Silverlight DevTech. The license covers the code only, not the names or logos, so forks must use a different name and logo.
