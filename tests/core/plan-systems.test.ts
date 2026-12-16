import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT as C, contentWidthMm } from '../../src/core/layout-config';
import { planSystems } from '../../src/core/plan-systems';
import { syntheticBars, syntheticHeader, syntheticSystem } from '../helpers/synthetic-tiles';

// synthetic staff: 40 px high -> target 7 mm => 0.175 mm/px, line 190 mm => 1085.7 px at target
const sys = syntheticSystem();
const first = syntheticHeader(sys);
const rest = syntheticHeader(sys);

describe('planSystems (synthetic bars, no fixtures)', () => {
  it('groups bars 4 per line, last line keeps the remainder', () => {
    const bars = syntheticBars(sys, Array(10).fill(200), 100);
    const plans = planSystems(bars, first, () => rest, C);
    expect(plans.map((p) => p.bars.length)).toEqual([4, 4, 2]);
  });

  it('keeps every bar exactly once and in order', () => {
    const bars = syntheticBars(sys, Array(10).fill(200), 100);
    const plans = planSystems(bars, first, () => rest, C);
    expect(plans.flatMap((p) => p.bars)).toEqual(bars);
  });

  it('justifies a full line to the line width at target staff size', () => {
    const bars = syntheticBars(sys, Array(10).fill(200), 100);
    const [full] = planSystems(bars, first, () => rest, C);
    expect(full.mmPerPx).toBeCloseTo(7 / 40, 6);
    expect(full.widthMm).toBeCloseTo(contentWidthMm(C), 3);
  });

  it('does not stretch a short last line (natural width below justifyLastFill)', () => {
    const bars = syntheticBars(sys, Array(10).fill(200), 100);
    const last = planSystems(bars, first, () => rest, C).at(-1)!;
    expect(last.adjustPx).toBe(0);
    expect(last.widthMm).toBeCloseTo((60 + 2 * 200) * (7 / 40), 3);
  });

  it('uses the first header only on line 1', () => {
    const bars = syntheticBars(sys, Array(5).fill(200), 100);
    const f = syntheticHeader(sys, 100);
    const plans = planSystems(bars, f, () => rest, C);
    expect(plans[0].header).toBe(f);
    expect(plans.slice(1).every((p) => p.header === rest)).toBe(true);
  });

  it('falls back to 3 bars when 4 would shrink the staff below minStaffMm', () => {
    // no white space to squeeze: 4 bars = 1380 px -> staff 5.5 mm < 6 mm; 3 bars = 1050 px fits
    const bars = syntheticBars(sys, Array(5).fill(330), 0);
    const plans = planSystems(bars, first, () => rest, C);
    expect(plans.map((p) => p.bars.length)).toEqual([3, 2]);
  });

  it('squeezes white space to fit 4 bars at target size when runs allow it', () => {
    // 4 x 300 px with 250 px runs: natural 1260, max squeeze removes 829 -> fits at 7 mm
    const bars = syntheticBars(sys, Array(4).fill(300), 250);
    const plans = planSystems(bars, first, () => rest, C);
    expect(plans.length).toBe(1);
    expect(plans[0].bars.length).toBe(4);
    expect(plans[0].mmPerPx).toBeCloseTo(7 / 40, 6);
    expect(plans[0].widthMm).toBeCloseTo(contentWidthMm(C), 3);
  });

  it('falls back to 3 bars when squeezing 4 bars still leaves the staff too small', () => {
    // 4 x 400 px, 100 px runs: even max squeeze leaves 1340 px -> staff < 6 mm; 3 bars fit
    const bars = syntheticBars(sys, Array(6).fill(400), 100);
    const plans = planSystems(bars, first, () => rest, C);
    expect(plans.map((p) => p.bars.length)).toEqual([3, 3]);
  });

  it('every multi-bar line keeps its staff at or above minStaffMm', () => {
    const cases: [number, number][] = [[200, 0], [300, 250], [330, 0], [400, 100], [480, 0]];
    for (const [w, run] of cases) {
      const bars = syntheticBars(sys, Array(9).fill(w), run);
      for (const p of planSystems(bars, first, () => rest, C)) {
        if (p.bars.length < 2) continue;
        expect(p.geometry.staffHeight * p.mmPerPx).toBeGreaterThanOrEqual(C.minStaffMm - 1e-6);
      }
    }
  });

  it('a single bar wider than the line is still placed (cannot fall below 1 bar)', () => {
    const bars = syntheticBars(sys, [1500], 0);
    const plans = planSystems(bars, first, () => rest, C);
    expect(plans.length).toBe(1);
    expect(plans[0].bars.length).toBe(1);
    expect(plans[0].geometry.staffHeight * plans[0].mmPerPx).toBeLessThan(C.minStaffMm);
  });
});
