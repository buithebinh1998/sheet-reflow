import type { SystemSlice } from './bar-tile-types';
import { systemSpacing } from './score-geometry-types';

/** Room above the treble staff for our own bar number (× s). */
const MIN_TOP_SPACES = 2.8;
const PAD_SPACES = 0.5;
/** Never put the staves closer than this (× s), typical grand-staff gap. */
const MIN_STAFF_GAP_SPACES = 4.8;

/** Vertical layout of one output system, in source px (before scaling to mm). */
export interface SystemGeometry {
  /** staff space in px (from the first slice) */
  spacing: number;
  trebleTop: number;
  bassTop: number;
  /** rows < splitY come from treble parts, rows >= splitY from bass parts */
  splitY: number;
  /** staff height (top line to bottom line) */
  staffHeight: number;
  height: number;
}

/**
 * Common vertical frame for slices from different source systems: every slice's staves
 * land on the same rows, with enough room for the highest / lowest notes of any slice.
 */
export function systemGeometry(slices: SystemSlice[]): SystemGeometry {
  const first = slices[0].system;
  const s = systemSpacing(first);
  const staffHeight = first.treble.bottom - first.treble.top;
  const max = (f: (sl: SystemSlice) => number) => Math.max(...slices.map(f));
  const tAbove = max((sl) => sl.reach.trebleAbove);
  const tBelow = max((sl) => sl.reach.trebleBelow);
  const bAbove = max((sl) => sl.reach.bassAbove);
  const bBelow = max((sl) => sl.reach.bassBelow);

  const trebleTop = Math.round(Math.max(tAbove, MIN_TOP_SPACES * s) + PAD_SPACES * s);
  const gap = Math.max(tBelow + bAbove + PAD_SPACES * s, MIN_STAFF_GAP_SPACES * s);
  const bassTop = Math.round(trebleTop + staffHeight + gap);
  const splitY = Math.round(trebleTop + staffHeight + tBelow + (gap - tBelow - bAbove) / 2);
  const height = Math.round(bassTop + staffHeight + bBelow + PAD_SPACES * s);
  return { spacing: s, trebleTop, bassTop, splitY, staffHeight, height };
}
