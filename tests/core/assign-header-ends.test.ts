import { describe, expect, it } from 'vitest';
import { detectScore } from '../../src/core/detect-score';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

describe.skipIf(!hasSampleFixtures)('assignHeaderEnds', () => {
  const headerSpaces = (imageIndexes: number[]) => {
    const all = loadAllSamples();
    const systems = detectScore(imageIndexes.map((i) => all[i].inkImage));
    return systems.map((s) => (s.headerEnd - s.x0) / s.treble.spacing);
  };

  // Regression: with few systems, two different first notes at the same x used to look
  // identical (ink count only), pushing the header end into the first note.
  it.each([[1], [4], [2, 3]])('screenshots %j alone: header = clef only (same as full score)', (...idx) => {
    for (const w of headerSpaces(idx)) {
      expect(w).toBeGreaterThan(3.5);
      expect(w).toBeLessThan(5);
    }
  });

  it('full score: first system keeps the 4/4 time signature in its header', () => {
    expect(headerSpaces([0, 1, 2, 3, 4])[0]).toBeGreaterThan(5.5);
  });
});
