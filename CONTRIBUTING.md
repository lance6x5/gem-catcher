# Contributing to Gemfall

Thanks for helping improve Gemfall!

## Reporting bugs and requesting features

Use the **Feedback** menu in the game footer or pause menu, or open an issue using one of the
[issue forms](https://github.com/lance6x5/gem-catcher/issues/new/choose). Please never include personal data
(names, photos of people or contact details). This is a family game; keep everything kid-friendly.

## Triage flow

1. **New issue**: every issue from the forms is labelled `triage` (plus `bug` or `enhancement`).
2. **Triage**: the maintainer reviews it, removes `triage`, and relabels as needed (e.g. confirms `bug`, adds priority, or closes as duplicate / won't fix).
3. **Work**: changes happen on a branch (e.g. `fix/12-short-name` or `feat/34-short-name`) and are submitted as a pull request whose description references the issue with `Fixes #N`, so the issue closes automatically on merge.
4. **Release**: user-facing changes are recorded under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md); on release they move to a dated version section, `version.js` and the `CACHE_VERSION` in `sw.js` are bumped following SemVer (see README), and a tag + GitHub release is published.

## Development

There is no build step and no dependencies. You need Python (or any static file server) and Node 22+ for tests.

```bash
# from the folder that CONTAINS gem-catcher/, so relative paths are tested from a subfolder
python -m http.server 8000
# open http://localhost:8000/gem-catcher/

node --test                                   # logic + kit unit tests
node tests/smoke.mjs http://localhost:8000/gem-catcher/   # headless Chrome/Edge smoke test
```

Rules of the road:

- Keep pure rules in `logic.js` (tested) and drawing/wiring in `game.js`.
- `shared/` is the Family Arcade kit shared with sibling games: change it only in a game-agnostic way, and make new
  behaviour configurable through `arcade.config.js`.
- All storage goes through the kit store (keys prefixed `familyArcade:gem-catcher:`); the only global key is
  `familyArcade:muted`.
- Relative paths only (`./`), no external requests other than the anonymous visit counter (fonts are bundled in `fonts/`), original art only.
- Colours are tokens in `style.css` (light and dark); `game.js` reads the `--case-*`, `--tray-*` and `--gem-*` tokens for the canvas.
- When you add a file the game needs at runtime, add it to `ASSETS` in `sw.js` (a test checks this).
- Never commit secrets or `.env` files.

## Licensing of contributions

Gemfall is licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). By submitting a pull request,
you agree that your contribution is licensed to Silverlight DevTech under the same terms, and that Silverlight
DevTech may also offer it under its commercial licenses.
