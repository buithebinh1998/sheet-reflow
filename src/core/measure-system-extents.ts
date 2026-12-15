import type { InkImage, Staff } from './score-geometry-types';

/** This many blank rows (× staff space) end a system's vertical ink extent. */
export const BLANK_BAND_SPACES = 1.2;

/** Does row y contain any ink between columns xa..xb? */
export function rowHasInk(img: InkImage, y: number, xa: number, xb: number): boolean {
  const off = y * img.width;
  for (let x = Math.max(0, xa); x <= Math.min(img.width - 1, xb); x++) if (img.ink[off + x]) return true;
  return false;
}

/**
 * Walk from `fromY` in direction `dir` (-1 up, +1 down) and return the last ink row
 * before a blank band of `blankRows` rows (or the limit). Returns fromY if nothing found.
 */
export function scanInkExtent(
  img: InkImage, fromY: number, dir: -1 | 1, limitY: number, xa: number, xb: number, blankRows: number,
): number {
  let last = fromY;
  let blank = 0;
  for (let y = fromY; dir < 0 ? y >= limitY : y <= limitY; y += dir) {
    if (y < 0 || y >= img.height) break;
    if (rowHasInk(img, y, xa, xb)) {
      last = y;
      blank = 0;
    } else if (++blank >= blankRows) break;
  }
  return last;
}

/** Row between the two staves with the least ink (ties -> closest to the middle). */
export function findSplitRow(img: InkImage, treble: Staff, bass: Staff, xa: number, xb: number): number {
  const from = Math.ceil(treble.bottom) + 2;
  const to = Math.floor(bass.top) - 2;
  const mid = (treble.bottom + bass.top) / 2;
  let best = Math.round(mid);
  let bestInk = Infinity;
  for (let y = from; y <= to; y++) {
    let ink = 0;
    const off = y * img.width;
    for (let x = xa; x <= xb; x++) ink += img.ink[off + x];
    if (ink < bestInk || (ink === bestInk && Math.abs(y - mid) < Math.abs(best - mid))) {
      best = y;
      bestInk = ink;
    }
  }
  return best;
}
