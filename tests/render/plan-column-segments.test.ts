import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT } from '../../src/core/layout-config';
import { planSystems } from '../../src/core/plan-systems';
import { planColumnSegments, plannedWidthPx, type ColumnSegment } from '../../src/render/plan-column-segments';
import { syntheticBars, syntheticHeader, syntheticPlan, syntheticSystem } from '../helpers/synthetic-tiles';

const sys = syntheticSystem();
const header = syntheticHeader(sys); // 60 px, no runs

/** Deterministic PRNG so the property cases are reproducible. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

/** Source columns covered, in order, must be contiguous and span header.xa..lastBar.xb. */
function expectContiguous(segs: ColumnSegment[], first: number, last: number) {
  expect(segs[0].srcXa).toBe(first);
  expect(segs[segs.length - 1].srcXb).toBe(last);
  expect(segs[0].outXa).toBe(0);
  for (let i = 0; i < segs.length; i++) {
    expect(segs[i].outXb).toBeGreaterThan(segs[i].outXa);
    if (i === 0) continue;
    expect(segs[i].srcXa).toBe(segs[i - 1].srcXb + 1);
    expect(segs[i].outXa).toBe(segs[i - 1].outXb);
  }
}

describe('planColumnSegments (synthetic, no fixtures)', () => {
  // bar: 200 px, one 100 px empty run at bar.xa+40 -> content 40 | run 100 | content 60
  const bars = syntheticBars(sys, [200], 100);
  const natural = 60 + 200;

  it('content columns keep 1:1 width, only the empty run is resampled', () => {
    const segs = planColumnSegments(syntheticPlan(header, bars, 30));
    for (const s of segs) {
      if (!s.resample) expect(s.outXb - s.outXa).toBe(s.srcXb - s.srcXa + 1);
    }
    expect(segs.filter((s) => s.resample).length).toBe(1);
  });

  it('stretch: total width equals natural + adjust exactly (integer case)', () => {
    const segs = planColumnSegments(syntheticPlan(header, bars, 30));
    expectContiguous(segs, 0, 259);
    expect(plannedWidthPx(syntheticPlan(header, bars, 30))).toBe(natural + 30);
  });

  it('shrink: total width equals natural + adjust exactly (integer case)', () => {
    const plan = syntheticPlan(header, bars, -40);
    const segs = planColumnSegments(plan);
    expectContiguous(segs, 0, 259);
    expect(plannedWidthPx(plan)).toBe(natural - 40);
  });

  it('property: contiguous and within 0.5 px of natural + adjust for fractional adjusts', () => {
    const rand = lcg(42);
    for (let k = 0; k < 200; k++) {
      // bars 170..469 px; run starts 40 px in and is at most 104 px, so it always ends inside the bar
      const widths = Array.from({ length: 1 + Math.floor(rand() * 4) }, () => 170 + Math.floor(rand() * 300));
      const runLen = 5 + Math.floor(rand() * 100);
      const bs = syntheticBars(sys, widths, runLen);
      const naturalPx = 60 + widths.reduce((n, w) => n + w, 0);
      // layout never asks for less than -maxShrink (keep >= 0.6 spaces = 6 px per run, squeeze <= 85%)
      const maxShrink = 0.85 * bs.length * Math.max(0, runLen - 6);
      const adjust = -maxShrink + rand() * (maxShrink + 150);
      const plan = syntheticPlan(header, bs, adjust);
      const segs = planColumnSegments(plan);
      expectContiguous(segs, 0, bs[bs.length - 1].xb);
      expect(Math.abs(plannedWidthPx(plan) - (naturalPx + adjust))).toBeLessThanOrEqual(0.5 + 1e-9);
    }
  });

  // Regression: with no stretchable white space the layout must not promise a justified
  // width the renderer can't draw (dense lines used to end short of the planned width).
  it('dense line without empty runs: planned width equals drawn width', () => {
    const dense = syntheticBars(sys, [200, 200, 200, 200], 0);
    const [plan] = planSystems(dense, header, () => header, DEFAULT_LAYOUT);
    expect(plan.adjustPx).toBe(0);
    expect(plannedWidthPx(plan) * plan.mmPerPx).toBeCloseTo(plan.widthMm, 6);
  });
});
