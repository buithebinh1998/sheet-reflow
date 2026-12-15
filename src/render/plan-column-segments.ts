import type { SystemSlice } from '../core/bar-tile-types';
import type { SystemPlan } from '../core/plan-systems';

/** A run of source columns drawn into output columns [outXa, outXb). */
export interface ColumnSegment {
  slice: SystemSlice;
  srcXa: number;
  srcXb: number; // inclusive
  outXa: number;
  outXb: number; // exclusive
  /** empty runs are resampled (staff lines only), content is copied 1:1 */
  resample: boolean;
}

interface RawSegment {
  slice: SystemSlice;
  srcXa: number;
  srcXb: number;
  len: number;
  weight: number; // share of the adjustment
}

/**
 * Map every source column of a system to output columns: content 1:1, empty runs
 * stretched or shrunk so the total adjustment `plan.adjustPx` is spread over them.
 * Boundaries are rounded cumulatively so the total width is exact.
 */
export function planColumnSegments(plan: SystemPlan): ColumnSegment[] {
  const keep = plan.keepPx;
  const shrinking = plan.adjustPx < 0;
  const raw: RawSegment[] = [];
  for (const slice of [plan.header, ...plan.bars]) {
    let x = slice.xa;
    for (const run of slice.emptyRuns) {
      if (run.xa > x) raw.push({ slice, srcXa: x, srcXb: run.xa - 1, len: run.xa - x, weight: 0 });
      const len = run.xb - run.xa + 1;
      raw.push({ slice, srcXa: run.xa, srcXb: run.xb, len, weight: shrinking ? Math.max(0, len - keep) : len });
      x = run.xb + 1;
    }
    if (x <= slice.xb) raw.push({ slice, srcXa: x, srcXb: slice.xb, len: slice.xb - x + 1, weight: 0 });
  }
  const totalWeight = raw.reduce((n, r) => n + r.weight, 0);
  const adjust = totalWeight > 0 ? plan.adjustPx : 0; // nothing stretchable -> natural width

  let acc = 0;
  let outX = 0;
  return raw.map((r) => {
    acc += r.len + (totalWeight > 0 ? (adjust * r.weight) / totalWeight : 0);
    // content keeps its exact width; empty runs absorb the rounding
    const end = r.weight > 0 ? Math.max(outX + 1, Math.round(acc)) : outX + r.len;
    const seg = { slice: r.slice, srcXa: r.srcXa, srcXb: r.srcXb, outXa: outX, outXb: end, resample: r.weight > 0 };
    outX = end;
    return seg;
  });
}

/** Total output width in px of a planned system. */
export function plannedWidthPx(plan: SystemPlan): number {
  const segs = planColumnSegments(plan);
  return segs.length ? segs[segs.length - 1].outXb : 0;
}
