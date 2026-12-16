import type { BarTile, EmptyRun, HeaderTile, InkReach, SystemSlice } from '../../src/core/bar-tile-types';
import { sliceWidth } from '../../src/core/bar-tile-types';
import type { SystemPlan } from '../../src/core/plan-systems';
import type { GrandSystem, Staff } from '../../src/core/score-geometry-types';
import { systemGeometry } from '../../src/core/system-vertical-geometry';

/** Synthetic staff space in px. Staff height = 4 * SPACING = 40 px. No sample fixtures needed. */
export const SPACING = 10;

const REACH: InkReach = { trebleAbove: 20, trebleBelow: 10, bassAbove: 10, bassBelow: 20 };

function staff(top: number): Staff {
  const lines = [0, 1, 2, 3, 4].map((i) => ({ y0: top + i * SPACING, y1: top + i * SPACING, y: top + i * SPACING }));
  return { lines, spacing: SPACING, top, bottom: top + 4 * SPACING };
}

/** Piano system with treble at rows 100..140, bass at 200..240. */
export function syntheticSystem(): GrandSystem {
  return {
    imageIndex: 0,
    treble: staff(100),
    bass: staff(200),
    x0: 0,
    x1: 2000,
    splitY: 170,
    inkTop: 60,
    inkBottom: 260,
    barlines: [],
    headerEnd: 60,
  };
}

/** 60 px header (brace 0..9, start line 10..11). */
export function syntheticHeader(sys: GrandSystem, width = 60): HeaderTile {
  return {
    system: sys,
    xa: 0,
    xb: width - 1,
    splitY: sys.splitY,
    reach: REACH,
    emptyRuns: [],
    braceXb: 9,
    startLineXa: 10,
    startLineXb: 11,
    maskAbove: null,
    clefMarkXa: 20,
    clefMarkAbove: 25,
  };
}

/**
 * Contiguous bars starting at `fromX`, one per entry of `widths`. When `runLen > 0`, each bar
 * gets one empty run of that length starting 40 px into the bar (a stretchable white gap).
 */
export function syntheticBars(sys: GrandSystem, widths: number[], runLen = 0, fromX = 60): BarTile[] {
  let x = fromX;
  return widths.map((w, i) => {
    const xa = x;
    const xb = xa + w - 1;
    const emptyRuns: EmptyRun[] = runLen > 0 ? [{ xa: xa + 40, xb: xa + 40 + runLen - 1 }] : [];
    x = xb + 1;
    return {
      system: sys,
      number: i + 1,
      xa,
      xb,
      splitY: sys.splitY,
      reach: REACH,
      emptyRuns,
      barlineXa: xb - 1,
      barlineXb: xb,
      barlineThroughGap: true,
    };
  });
}

/** Full SystemPlan built with the real geometry; only the fields under test are meaningful. */
export function syntheticPlan(header: HeaderTile, bars: SystemSlice[], adjustPx = 0, heightMm = 40): SystemPlan {
  const naturalPx = sliceWidth(header) + bars.reduce((n, b) => n + sliceWidth(b), 0);
  return {
    header,
    bars: bars as BarTile[],
    geometry: systemGeometry([header, ...bars]),
    naturalPx,
    adjustPx,
    keepPx: 6, // 0.6 staff spaces at 10 px
    mmPerPx: 1,
    widthMm: naturalPx + adjustPx,
    heightMm,
  };
}
