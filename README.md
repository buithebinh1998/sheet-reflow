# Sheet Reflow

Turn phone screenshots of piano sheet music (2 bars per line) into a printable **A4 PDF with 4 bars per line** at normal reading size.

Runs entirely in the browser — screenshots never leave your device. No note recognition: bars are cut out of the screenshots and re-arranged, so the notes are exactly what the app showed.

## Use

1. Choose (or drop) the screenshots of one piece, first page first. Files are sorted by name.
2. Check the preview. If a bar looks wrong, open **Check barlines**: tap a red line to remove it, tap between notes to add a missing barline.
3. Optional: type a title to replace the one taken from the first screenshot.
4. **Download PDF** (on iPhone this opens the share sheet → Save to Files / Print).

Supported input: clean digital screenshots of a grand staff (treble + bass), as produced by the score app the tool was built for. Other apps may work; camera photos of paper will not.

## How it works

| Step | Module |
|---|---|
| Ink mask (coloured cursor/UI ignored) | `src/core/ink-image-from-rgba.ts` |
| Staff lines → staves → piano systems | `src/core/find-staves.ts`, `detect-image-systems.ts` |
| Barlines (full-height vertical lines) | `src/core/find-barlines.ts` |
| Clef / key / time-signature width (systems compared to each other) | `src/core/assign-header-ends.ts` |
| Bars → tiles with ink reach + stretchable white space | `src/core/build-bar-tiles.ts`, `measure-slice.ts` |
| 4 bars per line (3 if the staff would get < 6 mm), justify, paginate (never split a line) | `src/core/plan-systems.ts`, `paginate-systems.ts` |
| Composite lines, repaint staff lines, PDF | `src/render/*` |
| UI | `src/ui/*`, `src/main.ts` |

Layout rules live in `src/core/layout-config.ts` (staff 7 mm target / 6 mm minimum, margins, bars per line).

## Develop

Requires Node 26 (pinned in `.node-version`; with [fnm](https://github.com/Schniz/fnm): `fnm use`).

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # vitest
npm run build    # static site in dist/
```

Sample-screenshot tests need `tests/fixtures/IMG_0563.PNG … IMG_0567.PNG` (personal score, gitignored); without them those tests are skipped. `tests/debug/*` holds local scripts that render systems/PDF to `tests/debug/out/` for eyeballing (`npx vitest run tests/debug`).

## Deploy

Push to `main` on GitHub with Pages enabled (Settings → Pages → Source: GitHub Actions). `.github/workflows/deploy-pages.yml` tests, builds and publishes `dist/`.

## Known limits

- Ties/slurs crossing a new line break end with a hard edge.
- Key-signature or clef changes in the middle of a piece are not handled specially.
- Screenshots from different devices (different staff sizes) in one PDF are not rescaled.
