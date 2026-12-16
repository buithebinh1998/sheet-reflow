import { describe, expect, it } from 'vitest';
import { buildBarTiles, buildHeaderTile } from '../../src/core/build-bar-tiles';
import { detectScore } from '../../src/core/detect-score';
import { DEFAULT_LAYOUT as C } from '../../src/core/layout-config';
import { paginateSystems } from '../../src/core/paginate-systems';
import { planSystems } from '../../src/core/plan-systems';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

describe.skipIf(!hasSampleFixtures)('layout of the sample score', () => {
  const setup = () => {
    const images = loadAllSamples().map((f) => f.inkImage);
    const systems = detectScore(images);
    const bars = buildBarTiles(systems, images);
    const first = buildHeaderTile(systems[0], images[0], true);
    const rest = buildHeaderTile(systems[1], images[systems[1].imageIndex], false);
    const plans = planSystems(bars, first, () => rest, C);
    return { plans, pages: paginateSystems(plans, 22, C) };
  };

  it('4 bars per system, last system holds the remaining 3', () => {
    const { plans } = setup();
    expect(plans.map((p) => p.bars.length)).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 3]);
  });

  it('staff height stays between min and target size', () => {
    for (const p of setup().plans) {
      const staffMm = p.geometry.staffHeight * p.mmPerPx;
      expect(staffMm).toBeGreaterThanOrEqual(C.minStaffMm - 1e-6);
      expect(staffMm).toBeLessThanOrEqual(C.targetStaffMm + 1e-6);
    }
  });

  it('full systems span the line width, none overflow it', () => {
    const { plans } = setup();
    const line = C.pageWidthMm - 2 * C.marginXMm;
    for (const p of plans.slice(0, -1)) expect(p.widthMm).toBeCloseTo(line, 1);
    for (const p of plans) expect(p.widthMm).toBeLessThanOrEqual(line + 0.01);
  });

  it('fits on 2 pages and never splits a system across pages', () => {
    const { pages } = setup();
    expect(pages.length).toBe(2);
    const bottom = C.pageHeightMm - C.marginBottomMm - C.footerMm;
    for (const page of pages) {
      for (const s of page.systems) {
        expect(s.yMm).toBeGreaterThanOrEqual(C.marginTopMm);
        expect(s.yMm + s.plan.heightMm).toBeLessThanOrEqual(bottom + 1e-6);
      }
    }
    expect(pages.flatMap((p) => p.systems).length).toBe(11);
  });
});
