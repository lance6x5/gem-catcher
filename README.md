<p align="center"><img src="icons/logo.svg" alt="Gemfall" width="400" /></p>

# Gemfall

**Catch the sparkle. Dodge the rocks.** A space catching game for kids and grown-ups. Slide your star scoop to catch falling stars, gems and bonus multipliers while dodging space rocks. Play Endless until your hearts run out, or race the clock in a 60-second Time Attack.

A **Silverlight DevTech** project · © 2026 Silverlight DevTech. Source-available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

More apps: https://lance6x5.github.io/

![Visits](https://abacus.jasoncameron.dev/get/lance6x5.github.io/gem-catcher/shield)

_Repository: `gem-catcher` ("Asteroid & Gem Catcher"). Game 4 of the Family Arcade._

**Play it:** https://lance6x5.github.io/gem-catcher/

## How to play

Pick a mode on the start screen: **Endless** or **Time Attack**.

- **Stars** are worth 10 points, **gems** 25.
- **Combos:** every catch in a row plays a higher note. Every 5 catches in a row raise your combo multiplier (x2 at 5, x3 at 10 ... up to x5). Letting a star or gem fall resets the combo.
- **Bonus multipliers:** glowing **x2** and **x3** orbs multiply every catch for 8 seconds (on top of the combo). Catching another one refreshes the timer.
- **Space rocks:** in **Endless**, a rock costs a heart and the game ends when your hearts run out. In **Time Attack** there are no hearts: a rock costs 20 points, your combo and your multiplier, and briefly slows your scoop. Score as much as you can in 60 seconds.
- Items fall faster and more often as you play.

| | Kid Mode | Pro Mode |
| --- | --- | --- |
| Scoop | Wide | Narrow |
| Falling speed / rocks | Slower, fewer rocks | Faster, more rocks (some drift sideways) |
| Endless hearts | 5, with a longer safe blink after a bump | 3 |

### Controls

| | Keyboard | Touch / mouse | Tilt (optional) |
| --- | --- | --- | --- |
| Choose a mode (start screen) | ← Endless, → Time Attack | Tap a mode card | |
| Start | Space or Enter | Tap a mode card | |
| Move the scoop | ← → (or A D) | Drag anywhere (the scoop follows your finger); with a mouse it also follows the pointer | Tilt the device left/right |
| Pause / resume | P or Esc | Pause button | |

**Tilt:** on phones and tablets an **Enable tilt** button appears on the start screen. It asks for motion-sensor permission where the browser requires it (iPhone/iPad, `DeviceOrientationEvent.requestPermission()`). If permission is refused or there is no sensor, the button quietly disappears and drag keeps working. Dragging or the arrow keys always take over from tilt while you use them.

Best scores are saved **per mode and per difficulty** on your device: Endless Kid, Endless Pro, Time Attack Kid and Time Attack Pro. Switching Kid/Pro returns to the start screen. How to Play opens automatically on your first visit and any time from the **?** button. The game pauses by itself when you switch tabs. The mute button mutes every Family Arcade game on this site.

## Features

- Zero dependencies, no build step: plain HTML, CSS and ES modules, Canvas 2D graphics and Web Audio sound.
- Combo streaks with a rising pitch (one semitone per catch), sparkle bursts, floating points, a gentle shake on rock bumps, a ticking last-10-seconds countdown in Time Attack.
- Fixed-timestep game loop, so speed and the Time Attack clock are identical on 60 Hz and 120 Hz screens; crisp on high-DPI screens. The play field adapts from portrait phones to wide desktops.
- Works offline after the first visit (great for car trips) and can be installed as an app: an **Install app** button appears in the header when your browser supports it (on iPhone/iPad it shows the Share > Add to Home Screen steps).
- Respects `prefers-reduced-motion` (gentler shake, fewer particles, no twinkling or blinking).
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

`tests/logic.test.mjs` covers catch detection (including fast items that skip past the rim in one step), forgiving rock collisions, misses, combo multipliers and rising pitch, catch scoring with bonus multipliers, hearts vs. Time Attack penalties, the 60-second Time Attack timer at a fixed 60 Hz step and its display, per-mode score keys, the difficulty ramp, item spawning odds, and the tilt dead zone. The smoke test checks for console errors, How to Play, keyboard/touch/mouse input, the Kid/Pro toggle, pause/resume, a forced game over with the high score saved, no page scroll at 375px and 1100px, an offline reload through the service worker, and installability.

## Deployment

GitHub Pages serves the `main` branch root as-is (`.nojekyll` is present). Every path is relative, so the game works at `https://lance6x5.github.io/gem-catcher/`. The service worker cache is named `familyArcade-gem-catcher-v<version>`; bump `CACHE_VERSION` in `sw.js` with `version.js` on each release so players get the update.

## Project layout

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | The game page (plus the "Enable tilt" button) and its game-specific styles |
| `game.js` | Start screen, rendering, input (keys, drag, mouse, tilt), sound and wiring to the kit |
| `logic.js` | Pure game rules: catch/collision checks, combos, scoring, bonus multipliers, Time Attack timer, difficulty, tilt mapping (unit-tested) |
| `arcade.config.js` | Per-game kit configuration (id, brand, version, repo, colours, How to Play text) |
| `version.js` | The version shown in the footer and pause menu |
| `shared/` | The **Family Arcade kit** (unchanged copy): `arcade.js`, `install.js` + `install.css`, `audio.js`, `scores.js`, `input.js`, `ui.js`, `fx.js`, `engine.js`, `feedback.js`, `visits.js` |
| `style.base.css` | Kit base styles (header, dialogs, footer) |
| `sw.js`, `manifest.json`, `icons/` | PWA files |
| `tests/` | `logic.test.mjs`, `kit.test.mjs`, `helpers.mjs`, `smoke.mjs` |

### Saved data

All keys start with `familyArcade:gem-catcher:` (the kit store): `difficulty`, `seenHelp`, `variant` (last chosen mode), `best:kid` / `best:pro` (Endless), `best:time:kid` / `best:time:pro` (Time Attack). The global mute is `familyArcade:muted`, shared by all arcade games.

## Privacy & analytics

Your scores and settings stay on your device (browser storage, keys starting with `familyArcade:`). There's no backend, no accounts and no ads. Tilt readings are used only to move the scoop and never leave your device.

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

The current version is shown in the footer and the pause menu ("Gemfall v1.0.0"). All changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

Gemfall is **source-available**, not open source in the OSI sense. It is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md) (SPDX: `PolyForm-Noncommercial-1.0.0`).

- **Free for noncommercial use:** personal, educational, research, nonprofit and other noncommercial use is allowed under the license terms.
- **Commercial use needs a separate license:** this includes selling it, hosting it as a paid service, or using it inside a business product. Commercial licenses are available from Silverlight DevTech; to ask, open a [GitHub issue on this repo](https://github.com/lance6x5/gem-catcher/issues).
- **Redistribution:** anyone who shares a copy must keep [LICENSE.md](LICENSE.md) and its `Required Notice:` line.

There are no third-party dependencies; all code, art and sound are original.

## Trademarks

Gemfall and its logo are trademarks of Silverlight DevTech. The license covers the code only, not the names or logos, so forks must use a different name and logo.
