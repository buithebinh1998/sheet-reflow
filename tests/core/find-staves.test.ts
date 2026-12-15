import { describe, expect, it } from 'vitest';
import { findStaves } from '../../src/core/find-staves';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

describe.skipIf(!hasSampleFixtures)('findStaves on sample screenshots', () => {
  it('finds 2 staves per system: 8/10/10/10/6', () => {
    const counts = loadAllSamples().map((f) => findStaves(f.inkImage).length);
    expect(counts).toEqual([8, 10, 10, 10, 6]);
  });

  it('staff spacing is consistent across all screenshots', () => {
    const spacings = loadAllSamples().flatMap((f) => findStaves(f.inkImage).map((s) => s.spacing));
    const min = Math.min(...spacings);
    const max = Math.max(...spacings);
    expect(max - min).toBeLessThan(1.5);
    expect(min).toBeGreaterThan(10);
  });
});
