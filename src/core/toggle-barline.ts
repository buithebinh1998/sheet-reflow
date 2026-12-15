import { isBarlineColumn } from './find-barlines';
import { systemSpacing, type GrandSystem, type InkImage } from './score-geometry-types';

/** A tap within this distance (× s) of a barline selects it. */
const HIT_SPACES = 1.2;
/** New barlines snap to the darkest full-height column within this distance (× s). */
const SNAP_SPACES = 0.6;

export type ToggleResult = 'added' | 'removed' | 'locked';

function coverage(img: InkImage, sys: GrandSystem, x: number): number {
  let ink = 0;
  const y0 = Math.round(sys.treble.top);
  const y1 = Math.round(sys.bass.bottom);
  for (let y = y0; y <= y1; y++) ink += img.ink[y * img.width + x];
  return ink;
}

/**
 * User fix: tap near a barline to remove it, tap elsewhere in the system to add one.
 * The system's last barline (end of the line) and the header area can't be edited,
 * otherwise music would be lost. Mutates `sys.barlines`.
 */
export function toggleBarlineAt(sys: GrandSystem, img: InkImage, x: number): ToggleResult {
  const s = systemSpacing(sys);
  const idx = sys.barlines.findIndex((b) => Math.abs((b.xa + b.xb) / 2 - x) <= HIT_SPACES * s);
  if (idx >= 0) {
    if (idx === sys.barlines.length - 1) return 'locked';
    sys.barlines.splice(idx, 1);
    return 'removed';
  }
  if (x <= sys.headerEnd + s || x >= sys.x1 - s) return 'locked';

  // snap to the most barline-like column nearby (a real line the detector missed)
  let best = Math.round(x);
  let bestCov = -1;
  for (let c = Math.round(x - SNAP_SPACES * s); c <= Math.round(x + SNAP_SPACES * s); c++) {
    const cov = coverage(img, sys, c) + (isBarlineColumn(img, c, sys.treble, sys.bass) ? 1e6 : 0);
    if (cov > bestCov) [best, bestCov] = [c, cov];
  }
  sys.barlines.push({ xa: best - 1, xb: best + 1, final: false });
  sys.barlines.sort((a, b) => a.xa - b.xa);
  return 'added';
}
