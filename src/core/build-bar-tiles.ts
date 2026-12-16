import type { BarTile, HeaderTile } from './bar-tile-types';
import { BRACE_WIDTH_SPACES } from './detect-image-systems';
import { crossesStaffGap, findVerticalLineGroups } from './find-barlines';
import { findEmptyRuns, measureReach, sliceSplitRow } from './measure-slice';
import { columnHasContent } from './staff-column-ink';
import { systemSpacing, type GrandSystem, type InkImage } from './score-geometry-types';

/** Source bar numbers sit higher than this above the treble staff (× s); clefs stay below. */
const BAR_NUMBER_MASK_SPACES = 1.65;
/** An octave clef's "8" starts right of the source bar number (× s from x0)... */
const CLEF_MARK_FROM_SPACES = 2;
/** ...and reaches at most this high above the staff (× s). */
const CLEF_MARK_ABOVE_SPACES = 2.5;

/** A barline at most this far (× s) after the header, with nothing in between, opens a repeat. */
const OPENING_LINE_SPACES = 3;
/** White space kept in front of an opening repeat barline (× s). */
const OPENING_LEAD_SPACES = 0.4;

/** Opening repeat barline right after the header: it starts the first bar, it doesn't end one. */
function isOpeningLine(img: InkImage, sys: GrandSystem, lineXa: number): boolean {
  if (lineXa - sys.headerEnd > OPENING_LINE_SPACES * systemSpacing(sys)) return false;
  for (let x = sys.headerEnd; x < lineXa; x++) if (columnHasContent(img, sys, x)) return false;
  return true;
}

/** Grey anti-aliasing columns right of a barline; they must not start the next bar. */
const BARLINE_EDGE_PX = 2;

/** Cut every system into bars (musical order). Each tile ends with its barline. */
export function buildBarTiles(systems: GrandSystem[], images: InkImage[]): BarTile[] {
  const tiles: BarTile[] = [];
  for (const sys of systems) {
    const img = images[sys.imageIndex];
    let xa = sys.headerEnd;
    const minBarWidth = systemSpacing(sys);
    let openingLine: BarTile['openingLine'];
    for (const bl of sys.barlines) {
      if (xa === sys.headerEnd && bl.xa > xa && isOpeningLine(img, sys, bl.xa)) {
        openingLine = { xa: bl.xa, xb: bl.xb };
        xa = Math.max(xa, Math.round(bl.xa - OPENING_LEAD_SPACES * systemSpacing(sys)));
        continue;
      }
      if (bl.xa - xa < minBarWidth) continue; // barline inside the header or right after another
      const contentXb = bl.xa - 1;
      const splitY = sliceSplitRow(img, sys, xa, contentXb);
      tiles.push({
        system: sys,
        number: tiles.length + 1,
        xa,
        xb: bl.xb,
        barlineXa: bl.xa,
        barlineXb: bl.xb,
        barlineThroughGap: !bl.final || crossesStaffGap(img, bl.xb - 1, sys.treble, sys.bass),
        openingLine,
        splitY,
        reach: measureReach(img, sys, xa, contentXb, splitY),
        emptyRuns: findEmptyRuns(img, sys, xa, contentXb),
      });
      xa = bl.xb + 1 + BARLINE_EDGE_PX;
      openingLine = undefined;
    }
  }
  return tiles;
}

/**
 * Header (brace, start line, clef, key / time signature) of `sys`.
 * `keepAbove`: true for the very first source system — its rows above the staff hold the
 * tempo mark (continuing into bar 1) instead of a source bar number.
 */
export function buildHeaderTile(sys: GrandSystem, img: InkImage, keepAbove: boolean): HeaderTile {
  const s = systemSpacing(sys);
  const startLine = findVerticalLineGroups(img, sys.treble, sys.bass, sys.x0, Math.round(sys.x0 + s))[0];
  const startLineXb = startLine ? startLine.xb : sys.x0 + 2;
  const maskAbove = keepAbove ? null : Math.round(BAR_NUMBER_MASK_SPACES * s);
  const glyphXa = startLineXb + 1;
  const glyphXb = sys.headerEnd - 1;
  const splitY = sliceSplitRow(img, sys, glyphXa, glyphXb);
  const clefMarkXa = Math.round(sys.x0 + CLEF_MARK_FROM_SPACES * s);
  const clefMarkAbove = Math.round(CLEF_MARK_ABOVE_SPACES * s);
  const reach = measureReach(img, sys, glyphXa, glyphXb, splitY, maskAbove);
  if (maskAbove !== null) {
    const mark = measureReach(img, sys, clefMarkXa, glyphXb, splitY, clefMarkAbove);
    reach.trebleAbove = Math.max(reach.trebleAbove, mark.trebleAbove);
  }
  return {
    system: sys,
    xa: Math.max(0, Math.round(sys.x0 - BRACE_WIDTH_SPACES * s)),
    xb: glyphXb,
    braceXb: sys.x0 - 1,
    startLineXa: sys.x0,
    startLineXb,
    maskAbove,
    clefMarkXa,
    clefMarkAbove,
    splitY,
    reach,
    emptyRuns: [], // header keeps its natural spacing
  };
}
