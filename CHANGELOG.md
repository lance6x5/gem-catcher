# Changelog

All notable changes to Gemfall are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/lance6x5/gem-catcher/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/lance6x5/gem-catcher/releases/tag/v1.0.0
