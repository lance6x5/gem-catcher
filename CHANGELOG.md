# Changelog

All notable changes to Gemfall are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-11

### Changed

- A new look: Gemfall is now a mineral specimen cabinet. In the dark theme the game plays in a walnut jewel box lined with black velvet, with brass trim; in the light theme it is a bright museum gallery with pale oak and a glass case lined with linen. The game follows your device's light or dark setting.
- The falling treasures are now real specimens: smooth amber and opal cabochons (10 points) and cut emeralds, rubies, sapphires and the rarer diamond (25 points), each with a single highlight that travels across its facets. The multiplier orbs are now brass ×2 and ×3 loupes, and the rocks are rough grey mineral specimens.
- Your star scoop is now a jeweller's velvet tray: the last five catches settle into its slots, and each catch shows a small museum label with the gem's name and points.
- New type: Marcellus for headings, labels and the score, Red Hat Display for everything else. Both are bundled with the game, so it still works offline and makes no new requests.
- New Gemfall icon and logo: a step-cut emerald over a velvet tray in a walnut and brass frame.
- The start screen is now made of real buttons: you can Tab to Endless and Time Attack, see your best for each, and pick Kid or Pro right there. On wide screens the title sits on the left like a museum label and the two games on the right.
- Kid and Pro are now chosen on the start screen instead of in the header, so a tap can no longer throw away a run in progress. On phones the header fits on one line, which leaves more room for the case.
- Rocks are easier to read: each one casts a red-tinted shadow on the velvet showing where it will land, and a hit flashes the edges of the case red and makes the lost heart pop.
- The pause button is greyed out on the start screen, where there is nothing to pause.
- How to Play is rewritten for the new look and now explains the shadows, the loupes and the drawer.

### Added

- Collection drawer: a drawer under the case counts every specimen you catch during a run, with a small label for each (name and points). On the start screen it shows your whole cabinet: every gem you have ever caught on this device. The game-over card tells you how many specimens you added.
- **Back to start** in the pause menu and on the game-over card, to leave a run or switch games without reloading.
- A short buzz on rock hits on phones that support vibration. It follows the sound setting: muting turns it off too.
- Screen-reader announcements for the start of a run, lost hearts, loupes, combos, the last 10 seconds of Time Attack and the final score.

### Fixed

- The game-over card no longer shows the word "null" above the score when you have not set a new high score.

### Technical

- Saved scores and settings are untouched; the collection is saved under the new key `familyArcade:gem-catcher:cabinet`. New unit tests cover specimens, safe loading of the saved cabinet and the specimen artwork. The service worker cache is now `familyArcade-gem-catcher-v1.1.0` and precaches the fonts and `specimens.js`.

## [1.0.0] - 2026-11-27

### Added

- Gemfall, a space catching game: slide the star scoop to catch falling stars (10) and gems (25) while dodging space rocks, with a start screen to pick the mode.
- Two modes with separate best scores per mode and difficulty: **Endless** (play until your hearts run out) and a 60-second **Time Attack** (a rock costs 20 points, your combo and multiplier).
- Combo streaks with a rising pitch on every catch in a row and a combo multiplier every 5 catches (up to x5); x2 and x3 bonus multiplier orbs that last 8 seconds.
- Controls: drag with touch or mouse (the scoop also follows a hovering mouse), arrow keys or A/D, and optional device tilt through an "Enable tilt" button that calls `DeviceOrientationEvent.requestPermission()` where it exists and falls back silently to drag.
- Kid Mode (wide scoop, slower items, fewer rocks, 5 hearts) and Pro Mode (narrow scoop, faster items, more and drifting rocks, 3 hearts), with a difficulty ramp as you play.
- How to Play dialog (shown on first visit, any time via "?"), pause/resume with P, Esc or the pause button, auto-pause when the tab is hidden, and a game-over screen with score, best score, a "New high score!" celebration and Play again.
- Synthesized sound effects (Web Audio, no audio files) with a global mute shared by all Family Arcade games; particles, floating points and gentle shake that respect `prefers-reduced-motion`.
- Fixed-timestep loop, crisp high-DPI canvas that adapts from portrait phones to wide desktops, 48px touch targets, no page scroll or pinch-zoom inside the game.
- "Install app" button in the header, installable offline-capable PWA with a hand-written service worker (`familyArcade-gem-catcher-v1.0.0`) that only ever deletes its own old caches and never touches the visit counter request.
- Branding: Gemfall logo and mark (a falling gem and a gold sparkle over a mint star scoop), favicon, SVG + PNG PWA icons, midnight/amethyst/emerald palette.
- In-app Feedback menu (footer and pause menu) that opens pre-filled GitHub issue forms, issue templates, and CONTRIBUTING.md with the triage flow.
- Anonymous visit counter in the footer via [Abacus](https://github.com/JasonLovesDoggo/abacus): one hit per browser session, no game data, skipped on localhost and with Do Not Track / Global Privacy Control.
- Studio credit in the footer (Silverlight DevTech mark, copyright, license link and "More apps" link to https://lance6x5.github.io/), a "More games" link in the header, `LICENSE.md` (PolyForm Noncommercial 1.0.0), README License and Trademarks sections.
- Built on the Family Arcade kit (`shared/`, unchanged). Plain-Node tests (`node --test`) for catch/collision checks, combo scoring and the Time Attack timer plus the kit, and a dependency-free headless-browser smoke test (`tests/smoke.mjs`).

[Unreleased]: https://github.com/lance6x5/gem-catcher/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/lance6x5/gem-catcher/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/lance6x5/gem-catcher/releases/tag/v1.0.0
