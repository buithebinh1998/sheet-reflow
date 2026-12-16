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

/** Blank bands separated by less ink than this (× s) belong together: only a dot (ộ, ạ) is between. */
const DOT_HEIGHT_SPACES = 0.4;

/**
 * Row between the two staves with the least ink: the blank band closest to the middle, cut
 * at its center. Where a lyric's dot below splits that band, the taller part wins, so the
 * dot stays with its letter.
 */
export function findSplitRow(img: InkImage, treble: Staff, bass: Staff, xa: number, xb: number): number {
  const from = Math.ceil(treble.bottom) + 2;
  const to = Math.floor(bass.top) - 2;
  const mid = (treble.bottom + bass.top) / 2;
  const rows: number[] = [];
  for (let y = from; y <= to; y++) {
    let ink = 0;
    const off = y * img.width;
    for (let x = xa; x <= xb; x++) ink += img.ink[off + x];
    rows.push(ink);
  }
  const least = Math.min(...rows);
  // groups of blank bands [first row, last row]; bands of one group are split only by a dot
  const groups: Array<Array<[number, number]>> = [];
  rows.forEach((ink, i) => {
    if (ink !== least) return;
    const y = from + i;
    const group = groups[groups.length - 1];
    const band = group?.[group.length - 1];
    if (band && y === band[1] + 1) band[1] = y;
    else if (band && y - band[1] - 1 <= DOT_HEIGHT_SPACES * treble.spacing) group.push([y, y]);
    else groups.push([[y, y]]);
  });
  if (groups.length === 0) return Math.round(mid);
  const distance = ([a, b]: [number, number]) => Math.max(0, a - mid, mid - b);
  const groupDistance = (g: Array<[number, number]>) => Math.min(...g.map(distance));
  const nearest = groups.reduce((p, g) => (groupDistance(g) < groupDistance(p) ? g : p));
  const [a, b] = nearest.reduce((p, band) => (band[1] - band[0] > p[1] - p[0] ? band : p));
  return Math.floor((a + b) / 2);
}
