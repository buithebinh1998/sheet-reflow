import type { Barline, InkImage, Staff } from './score-geometry-types';

/** A barline column must be ink on this fraction of each staff's height. */
const STAFF_COVERAGE = 0.92;
/** ...and on this fraction of the gap between the staves (grand-staff barlines are connected). */
const GAP_COVERAGE = 0.85;
/** Thin+thick pairs closer than this (× staff space) merge into one final barline. */
const FINAL_PAIR_MAX_GAP = 1.5;
/** Single groups wider than this (× staff space) are not barlines (e.g. beams of chords). */
const MAX_THICK_WIDTH = 0.9;
/** The second line of a final barline is at least this many times thicker than the first. */
const FINAL_THICK_RATIO = 1.8;

function columnCoverage(img: InkImage, x: number, yTop: number, yBottom: number): number {
  let ink = 0;
  const y0 = Math.round(yTop);
  const y1 = Math.round(yBottom);
  for (let y = y0; y <= y1; y++) ink += img.ink[y * img.width + x];
  return ink / (y1 - y0 + 1);
}

/**
 * Does column x look like part of a full grand-staff barline?
 * `allowOpenGap`: the final (thin+thick) barline is drawn per staff, not through the gap.
 */
export function isBarlineColumn(img: InkImage, x: number, treble: Staff, bass: Staff, allowOpenGap = false): boolean {
  return (
    columnCoverage(img, x, treble.top, treble.bottom) >= STAFF_COVERAGE &&
    columnCoverage(img, x, bass.top, bass.bottom) >= STAFF_COVERAGE &&
    (allowOpenGap || crossesStaffGap(img, x, treble, bass))
  );
}

/** Is the line at column x drawn through the gap between the staves? */
export function crossesStaffGap(img: InkImage, x: number, treble: Staff, bass: Staff): boolean {
  return columnCoverage(img, x, treble.bottom, bass.top) >= GAP_COVERAGE;
}

/** Raw vertical line groups (adjacent barline columns merged), left to right. */
export function findVerticalLineGroups(img: InkImage, treble: Staff, bass: Staff, xFrom: number, xTo: number): Barline[] {
  const s = (treble.spacing + bass.spacing) / 2;
  const openGapFrom = xTo - FINAL_PAIR_MAX_GAP * s * 1.5;
  const groups: Barline[] = [];
  let start = -1;
  for (let x = Math.max(0, xFrom); x <= Math.min(img.width, xTo + 1); x++) {
    const hit = x <= xTo && x < img.width && isBarlineColumn(img, x, treble, bass, x >= openGapFrom);
    if (hit && start < 0) start = x;
    if (!hit && start >= 0) {
      groups.push({ xa: start, xb: x - 1, final: false });
      start = -1;
    }
  }
  return groups;
}

/**
 * Barlines that end bars. The system-start line (at x0) is dropped; a thin+thick
 * pair at the end merges into one `final` barline.
 */
export function findBarlines(img: InkImage, treble: Staff, bass: Staff, x0: number, x1: number): Barline[] {
  const s = (treble.spacing + bass.spacing) / 2;
  const groups = findVerticalLineGroups(img, treble, bass, x0, x1).filter((g) => g.xa > x0 + s * 0.5);
  const result: Barline[] = [];
  for (const g of groups) {
    const prev = result[result.length - 1];
    if (prev && g.xa - prev.xb <= s * FINAL_PAIR_MAX_GAP) {
      // thin + thick = final barline (drawn per staff); thin + thin = double barline
      prev.final = g.xb - g.xa + 1 >= FINAL_THICK_RATIO * (prev.xb - prev.xa + 1);
      prev.xb = g.xb;
      continue;
    }
    if (g.xb - g.xa + 1 > s * MAX_THICK_WIDTH) continue;
    result.push({ ...g });
  }
  return result;
}
