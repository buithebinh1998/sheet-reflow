import { longestInkRunInRows } from './longest-ink-run';
import type { InkImage, Staff, StaffLine } from './score-geometry-types';

/** A row is a staff-line row when this fraction of the image width is ink. */
const LINE_ROW_MIN_RATIO = 0.45;
/** Thicker horizontal runs are UI blocks (player bar), not staff lines. Relative to image height. */
const MAX_LINE_THICKNESS_RATIO = 0.004;
/** The 4 gaps of a staff must each be within this fraction of their mean. */
const SPACING_TOLERANCE = 0.2;
const MIN_SPACING_PX = 4;
/**
 * A staff line is one long continuous run (tiny gaps bridged). Rows of ledger lines
 * under a run of high notes can fill a row too, but only as short pieces.
 */
const MIN_CONTINUOUS_RATIO = 0.4;
const RUN_GAP_PX = 3;

/** Count ink pixels of every row. */
export function rowInkCounts(img: InkImage): Uint32Array {
  const counts = new Uint32Array(img.height);
  for (let y = 0; y < img.height; y++) {
    let c = 0;
    const off = y * img.width;
    for (let x = 0; x < img.width; x++) c += img.ink[off + x];
    counts[y] = c;
  }
  return counts;
}

/** Long horizontal lines (rows mostly ink), merged into line objects. */
export function findHorizontalLines(img: InkImage): StaffLine[] {
  const counts = rowInkCounts(img);
  const minCount = img.width * LINE_ROW_MIN_RATIO;
  const maxThick = Math.max(4, Math.round(img.height * MAX_LINE_THICKNESS_RATIO));
  const lines: StaffLine[] = [];
  let start = -1;
  for (let y = 0; y <= img.height; y++) {
    const isLine = y < img.height && counts[y] >= minCount;
    if (isLine && start < 0) start = y;
    if (!isLine && start >= 0) {
      const y1 = y - 1;
      const [ra, rb] = longestInkRunInRows(img, start, y1, RUN_GAP_PX);
      const continuous = rb - ra + 1 >= img.width * MIN_CONTINUOUS_RATIO;
      if (y1 - start + 1 <= maxThick && continuous) lines.push({ y0: start, y1, y: (start + y1) / 2 });
      start = -1;
    }
  }
  return lines;
}

/** Group lines into 5-line staves with near-equal spacing (greedy, top to bottom). */
export function findStaves(img: InkImage): Staff[] {
  const lines = findHorizontalLines(img);
  const staves: Staff[] = [];
  let i = 0;
  while (i + 4 < lines.length) {
    const group = lines.slice(i, i + 5);
    const gaps = group.slice(1).map((l, k) => l.y - group[k].y);
    const mean = gaps.reduce((a, b) => a + b, 0) / 4;
    const even = mean >= MIN_SPACING_PX && gaps.every((g) => Math.abs(g - mean) <= mean * SPACING_TOLERANCE);
    if (even) {
      staves.push({ lines: group, spacing: mean, top: group[0].y, bottom: group[4].y });
      i += 5;
    } else {
      i += 1;
    }
  }
  return staves;
}
