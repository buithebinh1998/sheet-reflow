/**
 * Shared geometry types for the detection pipeline.
 * All coordinates are source-image pixels unless a name ends in `Mm`.
 */

/** Binary ink mask of a screenshot: ink[y * width + x] === 1 means dark "music ink". */
export interface InkImage {
  width: number;
  height: number;
  ink: Uint8Array;
}

/** One horizontal staff line found by row projection. */
export interface StaffLine {
  /** first / last pixel row of the (possibly 2-3 px thick) line */
  y0: number;
  y1: number;
  /** center row (may be fractional) */
  y: number;
}

/** Five equally spaced staff lines, top to bottom. */
export interface Staff {
  lines: StaffLine[];
  /** distance between neighbouring lines in px (the "staff space", s) */
  spacing: number;
  top: number;
  bottom: number;
}

/** A barline: columns xa..xb (inclusive). `final` = thin+thick end barline merged. */
export interface Barline {
  xa: number;
  xb: number;
  final: boolean;
}

/** One piano system (treble + bass staff) inside one screenshot. */
export interface GrandSystem {
  imageIndex: number;
  treble: Staff;
  bass: Staff;
  /** x of the system-start line (left end of staff lines) */
  x0: number;
  /** right end of staff lines */
  x1: number;
  /** row with least ink between the staves; treble part above, bass part below */
  splitY: number;
  /** topmost / bottommost ink row belonging to this system */
  inkTop: number;
  inkBottom: number;
  /** barlines that END bars (the system-start line is excluded) */
  barlines: Barline[];
  /** x where bar content starts (after clef / key / time signature) */
  headerEnd: number;
}

/** Mean staff space of a system (treble and bass usually identical). */
export function systemSpacing(sys: GrandSystem): number {
  return (sys.treble.spacing + sys.bass.spacing) / 2;
}
