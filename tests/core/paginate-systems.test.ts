import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT as C } from '../../src/core/layout-config';
import { paginateSystems } from '../../src/core/paginate-systems';
import type { SystemPlan } from '../../src/core/plan-systems';
import { syntheticBars, syntheticHeader, syntheticPlan, syntheticSystem } from '../helpers/synthetic-tiles';

const BOTTOM = C.pageHeightMm - C.marginBottomMm - C.footerMm; // 281 mm
const TOP = C.marginTopMm; // 12 mm

/** Systems of a given height (mm); paginate only reads heightMm. */
function plans(n: number, heightMm = 40): SystemPlan[] {
  const sys = syntheticSystem();
  const header = syntheticHeader(sys);
  return Array.from({ length: n }, () => syntheticPlan(header, syntheticBars(sys, [200]), 0, heightMm));
}

describe('paginateSystems (synthetic plans, no fixtures)', () => {
  it('returns no pages for no systems', () => {
    expect(paginateSystems([], 22, C)).toEqual([]);
  });

  it('fills page 1 below the title block, then full pages, never splitting a system', () => {
    // title 22 mm + 6 mm gap -> page 1 starts at 40 mm; 40 mm systems, 4 mm min gap
    // page 1: 5 systems (ends 256), 6th would end at 300 > 281
    // page 2: 6 systems (ends 272); last page: 2 systems
    const pages = paginateSystems(plans(13), 22, C);
    expect(pages.map((p) => p.systems.length)).toEqual([5, 6, 2]);
    for (const page of pages) {
      for (const s of page.systems) {
        expect(s.yMm).toBeGreaterThanOrEqual(TOP - 1e-9);
        expect(s.yMm + s.plan.heightMm).toBeLessThanOrEqual(BOTTOM + 1e-9);
      }
    }
    expect(pages.flatMap((p) => p.systems).length).toBe(13);
  });

  it('marks only page 1 as titled and starts it below the title', () => {
    const pages = paginateSystems(plans(7), 22, C);
    expect(pages.map((p) => p.hasTitle)).toEqual([true, false]);
    expect(pages[0].systems[0].yMm).toBeCloseTo(TOP + 22 + C.titleGapMm, 6);
    expect(pages[1].systems[0].yMm).toBeCloseTo(TOP, 6);
  });

  it('without a title, page 1 starts at the top margin and has no title flag', () => {
    const pages = paginateSystems(plans(3), 0, C);
    expect(pages.length).toBe(1);
    expect(pages[0].hasTitle).toBe(false);
    expect(pages[0].systems[0].yMm).toBeCloseTo(TOP, 6);
  });

  it('spreads a full page evenly between systems within the gap limits', () => {
    // page 1: free = 281 - 40 - 200 = 41 mm over 4 gaps = 10.25 mm (<= maxSystemGapMm)
    const [page1] = paginateSystems(plans(13), 22, C);
    const gaps = page1.systems.slice(1).map((s, i) => s.yMm - (page1.systems[i].yMm + page1.systems[i].plan.heightMm));
    for (const g of gaps) expect(g).toBeCloseTo(10.25, 6);
  });

  it('clamps a gap to maxSystemGapMm on a sparse non-last page', () => {
    // page 1: two 10 mm systems (free 221 mm -> clamped to 14); the 240 mm system forces page 2
    const sys = syntheticSystem();
    const header = syntheticHeader(sys);
    const mk = (h: number) => syntheticPlan(header, syntheticBars(sys, [200]), 0, h);
    const pages = paginateSystems([mk(10), mk(10), mk(240)], 22, C);
    expect(pages.length).toBe(2);
    const [a, b] = pages[0].systems;
    expect(b.yMm - (a.yMm + a.plan.heightMm)).toBeCloseTo(C.maxSystemGapMm, 6);
  });

  it('last page reuses the gap of the previous full page', () => {
    // page 2 (6 systems): free = 281 - 12 - 240 = 29 mm over 5 gaps = 5.8 mm
    const pages = paginateSystems(plans(13), 22, C);
    const last = pages[2].systems;
    const gap = last[1].yMm - (last[0].yMm + last[0].plan.heightMm);
    expect(gap).toBeCloseTo(29 / 5, 6);
  });

  it('places an oversized system alone on a page instead of dropping it (no overflow guard)', () => {
    const [big, small] = paginateSystems(
      [...plans(1, 400), ...plans(1, 40)],
      22,
      C,
    ).flatMap((p) => p.systems);
    expect(big.plan.heightMm).toBe(400);
    expect(big.yMm + big.plan.heightMm).toBeGreaterThan(BOTTOM); // overflows: caller must reject
    expect(small.plan.heightMm).toBe(40);
  });
});
