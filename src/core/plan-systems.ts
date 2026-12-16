import { sliceWidth, type BarTile, type HeaderTile, type SystemSlice } from './bar-tile-types';
import { contentWidthMm, type LayoutConfig } from './layout-config';
import { systemGeometry, type SystemGeometry } from './system-vertical-geometry';

/** One output line: a header + bars, scaled to mm. */
export interface SystemPlan {
  header: HeaderTile;
  bars: BarTile[];
  geometry: SystemGeometry;
  /** natural width in source px (header + bars) */
  naturalPx: number;
  /** px added (>0) or removed (<0) by stretching / shrinking empty runs */
  adjustPx: number;
  /** every empty run keeps at least this many px when shrinking */
  keepPx: number;
  mmPerPx: number;
  widthMm: number;
  heightMm: number;
}

/** White space that may be removed from a slice (px). */
export function compressiblePx(slice: SystemSlice, keepPx: number): number {
  return slice.emptyRuns.reduce((n, r) => n + Math.max(0, r.xb - r.xa + 1 - keepPx), 0);
}

/** Try to fit header+bars on one line. Returns undefined if the staff would get too small. */
function fitSystem(header: HeaderTile, bars: BarTile[], c: LayoutConfig, isLast: boolean): SystemPlan | undefined {
  const geometry = systemGeometry([header, ...bars]);
  const s = geometry.spacing;
  const targetMmPerPx = c.targetStaffMm / geometry.staffHeight;
  const lineMm = contentWidthMm(c);
  const naturalPx = sliceWidth(header) + bars.reduce((n, b) => n + sliceWidth(b), 0);
  const targetPx = lineMm / targetMmPerPx; // line width in px at the target staff size
  const keepPx = c.minRunKeepSpaces * s;
  const maxShrinkPx = c.maxSqueeze * bars.reduce((n, b) => n + compressiblePx(b, keepPx), 0);
  // only empty runs can be stretched; dense lines without any stay at natural width
  const canStretch = bars.some((b) => b.emptyRuns.length > 0);

  let mmPerPx = targetMmPerPx;
  let adjustPx: number;
  if (naturalPx <= targetPx) {
    const justify = canStretch && (!isLast || naturalPx >= c.justifyLastFill * targetPx);
    adjustPx = justify ? targetPx - naturalPx : 0;
  } else if (naturalPx - maxShrinkPx <= targetPx) {
    adjustPx = targetPx - naturalPx;
  } else {
    adjustPx = -maxShrinkPx;
    mmPerPx = lineMm / (naturalPx - maxShrinkPx);
    if (mmPerPx * geometry.staffHeight < c.minStaffMm && bars.length > 1) return undefined;
  }
  const widthMm = (naturalPx + adjustPx) * mmPerPx;
  return { header, bars, geometry, naturalPx, adjustPx, keepPx, mmPerPx, widthMm, heightMm: geometry.height * mmPerPx };
}

/**
 * Break bars into systems: `barsPerSystem` per line, falling back to fewer bars only when
 * the staff would otherwise shrink below `minStaffMm`.
 * `firstHeader` (with time signature) starts line 1; `headerFor` gives the header of every
 * other line from its first bar, so clef changes within the piece are kept.
 */
export function planSystems(bars: BarTile[], firstHeader: HeaderTile, headerFor: (firstBar: BarTile) => HeaderTile, c: LayoutConfig): SystemPlan[] {
  const plans: SystemPlan[] = [];
  let i = 0;
  while (i < bars.length) {
    const h = plans.length === 0 ? firstHeader : headerFor(bars[i]);
    let plan: SystemPlan | undefined;
    for (let n = Math.min(c.barsPerSystem, bars.length - i); n >= 1 && !plan; n--) {
      plan = fitSystem(h, bars.slice(i, i + n), c, i + n >= bars.length);
    }
    plans.push(plan!); // n = 1 always fits (shrinks if needed)
    i += plan!.bars.length;
  }
  return plans;
}
