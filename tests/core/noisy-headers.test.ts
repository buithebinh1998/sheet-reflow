import { describe, expect, it } from 'vitest';
import { buildBarTiles } from '../../src/core/build-bar-tiles';
import { detectScore } from '../../src/core/detect-score';
import { findSplitRow } from '../../src/core/measure-system-extents';
import { drawScore, HEADER_END, S, X0, X1, type SystemSpec } from '../helpers/synthetic-score-image';

const headerEnds = (specs: SystemSpec[]) => detectScore([drawScore(specs)]).map((s) => s.headerEnd - s.x0);

describe('headers of noisy (JPEG) screenshots', () => {
  // Regression: a 1 px glyph shift ended the header inside the clef, so every source line's
  // clef + key signature was printed in the middle of the output lines.
  it('a 1 px glyph shift does not cut the clef', () => {
    const ends = headerEnds([
      { noteX: 150, noteStep: 1 },
      { noteX: 150, noteStep: 5, jitter: 1 },
      { noteX: 170, noteStep: 3 },
    ]);
    for (const e of ends) expect(e).toBeGreaterThanOrEqual(HEADER_END), expect(e).toBeLessThan(150);
  });

  it('a tie from the previous line belongs to the bar, not to the header', () => {
    const ends = headerEnds([
      { noteX: 140, noteStep: 1 },
      { noteX: 140, noteStep: 5, tie: true },
      { noteX: 140, noteStep: 7 },
    ]);
    expect(ends[1]).toBeGreaterThanOrEqual(HEADER_END);
    expect(ends[1]).toBeLessThanOrEqual(114);
  });

  it('an opening repeat barline starts the bar instead of counting as one', () => {
    const img = drawScore([
      { noteX: 150, noteStep: 1 },
      { noteX: 185, noteStep: 5, openingRepeat: true },
      { noteX: 150, noteStep: 3 },
    ]);
    const tiles = buildBarTiles(detectScore([img]), [img]);
    expect(tiles).toHaveLength(6);
    expect(tiles.map((t) => !!t.openingLine)).toEqual([false, false, true, false, false, false]);
    expect(tiles[2].xa).toBeLessThanOrEqual(X0 + 127); // thick line is kept
    expect(tiles[2].xa).toBeGreaterThanOrEqual(X0 + HEADER_END);
  });
});

describe('findSplitRow', () => {
  const split = (inkRows: Array<[number, number]>) => {
    const img = drawScore([{ noteX: 150, noteStep: 1 }]);
    const [sys] = detectScore([img]);
    for (const [a, b] of inkRows) {
      for (let y = a; y <= b; y++) img.ink.fill(1, (sys.treble.bottom + y) * img.width + 300, (sys.treble.bottom + y) * img.width + 320);
    }
    return findSplitRow(img, sys.treble, sys.bass, X0, X1) - sys.treble.bottom;
  };

  it('keeps the dot below a lyric letter with the letter', () => {
    expect(6 * S).toBe(108); // gap between the staves
    expect(split([[30, 50], [53, 56]])).toBeGreaterThan(56);
  });

  it('splits below the lyrics even when the blank band above them is taller', () => {
    expect(split([[28, 58], [68, 107]])).toBeGreaterThan(58);
  });
});
