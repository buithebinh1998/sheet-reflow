import type { GrandSystem } from './score-geometry-types';

/** Horizontal run of columns that contain only staff lines (safe to stretch/shrink). */
export interface EmptyRun {
  xa: number;
  xb: number;
}

/** How far ink reaches from the staves, in source px (always >= 0). */
export interface InkReach {
  trebleAbove: number; // above treble top line
  trebleBelow: number; // below treble bottom line (into the gap)
  bassAbove: number; // above bass top line (into the gap)
  bassBelow: number; // below bass bottom line
}

/** A rectangular slice of one source system: columns xa..xb (inclusive). */
export interface SystemSlice {
  system: GrandSystem;
  xa: number;
  xb: number;
  /** last source row of the treble part; rows below belong to the bass part */
  splitY: number;
  reach: InkReach;
  emptyRuns: EmptyRun[];
}

/** One bar, including its right barline. */
export interface BarTile extends SystemSlice {
  /** 1-based musical bar number */
  number: number;
  /** barline columns at the right edge */
  barlineXa: number;
  barlineXb: number;
  /** barline continues through the gap (false for final barlines drawn per staff) */
  barlineThroughGap: boolean;
  /** opening repeat barline at the left edge (right after the source header) */
  openingLine?: { xa: number; xb: number };
}

/** Brace + start line + clef (+ key / time signature) at the start of a system. */
export interface HeaderTile extends SystemSlice {
  /** columns xa..braceXb hold the brace (stretched vertically when drawn) */
  braceXb: number;
  /** start-line columns (drawn through the gap) */
  startLineXa: number;
  startLineXb: number;
  /** hide rows higher than this many px above the treble top (source bar numbers) */
  maskAbove: number | null;
  /** from this column on (right of any bar number) ink up to `clefMarkAbove` px is kept: the "8" on an octave clef */
  clefMarkXa: number;
  clefMarkAbove: number;
}

export function sliceWidth(slice: SystemSlice): number {
  return slice.xb - slice.xa + 1;
}
