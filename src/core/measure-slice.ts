import type { EmptyRun, InkReach } from './bar-tile-types';
import { rowHasInk } from './measure-system-extents';
import { columnHasContent } from './staff-column-ink';
import { systemSpacing, type GrandSystem, type InkImage } from './score-geometry-types';

/** Only empty runs at least this wide (× s) are worth stretching / shrinking. */
const MIN_EMPTY_RUN_SPACES = 0.5;

function firstInkRow(img: InkImage, from: number, to: number, step: 1 | -1, xa: number, xb: number): number | null {
  for (let y = from; step > 0 ? y <= to : y >= to; y += step) if (rowHasInk(img, y, xa, xb)) return y;
  return null;
}

/**
 * How far ink of columns xa..xb reaches beyond the staves.
 * `maskAbove` (px) ignores rows higher than that above the treble top (bar numbers).
 */
export function measureReach(img: InkImage, sys: GrandSystem, xa: number, xb: number, maskAbove: number | null = null): InkReach {
  const { treble, bass } = sys;
  const tTopRow = treble.lines[0].y0 - 2;
  const tBottomRow = treble.lines[4].y1 + 2;
  const bTopRow = bass.lines[0].y0 - 2;
  const bBottomRow = bass.lines[4].y1 + 2;
  const above = maskAbove === null ? sys.inkTop : Math.max(sys.inkTop, Math.round(treble.top - maskAbove));
  const up = firstInkRow(img, above, tTopRow, 1, xa, xb);
  const tDown = firstInkRow(img, sys.splitY, tBottomRow, -1, xa, xb);
  const bUp = firstInkRow(img, sys.splitY + 1, bTopRow, 1, xa, xb);
  const down = firstInkRow(img, sys.inkBottom, bBottomRow, -1, xa, xb);
  return {
    trebleAbove: up === null ? 0 : treble.top - up,
    trebleBelow: tDown === null ? 0 : tDown - treble.bottom,
    bassAbove: bUp === null ? 0 : bass.top - bUp,
    bassBelow: down === null ? 0 : down - bass.bottom,
  };
}

/** Runs of columns (within xa..xb) holding nothing but staff lines. */
export function findEmptyRuns(img: InkImage, sys: GrandSystem, xa: number, xb: number): EmptyRun[] {
  const minLen = MIN_EMPTY_RUN_SPACES * systemSpacing(sys);
  const runs: EmptyRun[] = [];
  let start = -1;
  for (let x = xa; x <= xb + 1; x++) {
    const empty = x <= xb && !columnHasContent(img, sys, x);
    if (empty && start < 0) start = x;
    if (!empty && start >= 0) {
      if (x - start >= minLen) runs.push({ xa: start, xb: x - 1 });
      start = -1;
    }
  }
  return runs;
}
