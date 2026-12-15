import { describe, expect, it } from 'vitest';
import { buildBarTiles, buildHeaderTile } from '../../src/core/build-bar-tiles';
import { detectScore } from '../../src/core/detect-score';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

describe.skipIf(!hasSampleFixtures)('bar tiles from sample screenshots', () => {
  const setup = () => {
    const images = loadAllSamples().map((f) => f.inkImage);
    const systems = detectScore(images);
    return { images, systems, tiles: buildBarTiles(systems, images) };
  };

  it('first system header includes the 4/4 time signature, others only the clef', () => {
    const { systems } = setup();
    const widths = systems.map((s) => (s.headerEnd - s.x0) / s.treble.spacing);
    expect(widths[0]).toBeGreaterThan(5.5);
    for (const w of widths.slice(1)) expect(w).toBeGreaterThan(3.5), expect(w).toBeLessThan(5);
  });

  it('43 numbered bars, only the last has the final barline', () => {
    const { tiles } = setup();
    expect(tiles.map((t) => t.number)).toEqual(Array.from({ length: 43 }, (_, i) => i + 1));
    expect(tiles.filter((t) => !t.barlineThroughGap).map((t) => t.number)).toEqual([43]);
  });

  it('bar 8 (notes up to F6) reaches higher above the staff than bar 10', () => {
    const { tiles } = setup();
    expect(tiles[7].reach.trebleAbove).toBeGreaterThan(tiles[9].reach.trebleAbove + 2 * 18);
  });

  it('sparse bar 1 has more stretchable white space than dense bar 7', () => {
    const { tiles } = setup();
    const empty = (i: number) => tiles[i].emptyRuns.reduce((n, r) => n + r.xb - r.xa + 1, 0);
    expect(empty(0)).toBeGreaterThan(empty(6));
  });

  it('header of a later system masks the source bar number', () => {
    const { images, systems } = setup();
    const h0 = buildHeaderTile(systems[0], images[0], true);
    const h1 = buildHeaderTile(systems[1], images[0], false);
    expect(h0.maskAbove).toBeNull();
    expect(h1.maskAbove).toBeGreaterThan(0);
    expect(h1.reach.trebleAbove).toBeLessThanOrEqual(h1.maskAbove!);
  });
});
