import { describe, expect, it } from 'vitest';
import { detectImageSystems } from '../../src/core/detect-image-systems';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

describe.skipIf(!hasSampleFixtures)('detectImageSystems on sample screenshots', () => {
  const perImage = () => loadAllSamples().map((f, i) => detectImageSystems(f.inkImage, i));

  it('finds 22 systems: 4/5/5/5/3', () => {
    expect(perImage().map((s) => s.length)).toEqual([4, 5, 5, 5, 3]);
  });

  it('finds 43 bars: 8/10/10/10/5', () => {
    const bars = perImage().map((systems) => systems.reduce((n, s) => n + s.barlines.length, 0));
    expect(bars).toEqual([8, 10, 10, 10, 5]);
  });

  it('only the very last barline is a final barline', () => {
    const all = perImage().flat().flatMap((s) => s.barlines);
    expect(all.filter((b) => b.final).length).toBe(1);
    expect(all[all.length - 1].final).toBe(true);
  });

  it('every system ends with a barline at the end of its staff lines', () => {
    for (const sys of perImage().flat()) {
      const last = sys.barlines[sys.barlines.length - 1];
      expect(Math.abs(last.xb - sys.x1)).toBeLessThanOrEqual(2);
    }
  });

  it('ink extents enclose the staves and split row lies between them', () => {
    for (const sys of perImage().flat()) {
      expect(sys.inkTop).toBeLessThanOrEqual(sys.treble.top);
      expect(sys.inkBottom).toBeGreaterThanOrEqual(sys.bass.bottom);
      expect(sys.splitY).toBeGreaterThan(sys.treble.bottom);
      expect(sys.splitY).toBeLessThan(sys.bass.top);
    }
  });
});
