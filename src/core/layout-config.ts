/** Page + engraving rules for the A4 output. All lengths in mm unless named otherwise. */
export interface LayoutConfig {
  pageWidthMm: number;
  pageHeightMm: number;
  marginXMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  /** space reserved under the content for the page number */
  footerMm: number;
  /** comfortable printed staff height (5 lines, top to bottom) */
  targetStaffMm: number;
  /** never shrink a staff below this; use fewer bars per system instead */
  minStaffMm: number;
  barsPerSystem: number;
  /** fraction of each empty run's extra white space that may be removed */
  maxSqueeze: number;
  /** every empty run keeps at least this many staff spaces */
  minRunKeepSpaces: number;
  /** last system is justified only when its natural width fills this much of the line */
  justifyLastFill: number;
  minSystemGapMm: number;
  maxSystemGapMm: number;
  titleGapMm: number;
}

export const DEFAULT_LAYOUT: LayoutConfig = {
  pageWidthMm: 210,
  pageHeightMm: 297,
  marginXMm: 10,
  marginTopMm: 12,
  marginBottomMm: 10,
  footerMm: 6,
  targetStaffMm: 7,
  minStaffMm: 6,
  barsPerSystem: 4,
  maxSqueeze: 0.85,
  minRunKeepSpaces: 0.6,
  justifyLastFill: 0.75,
  minSystemGapMm: 4,
  maxSystemGapMm: 14,
  titleGapMm: 6,
};

export const contentWidthMm = (c: LayoutConfig) => c.pageWidthMm - 2 * c.marginXMm;
