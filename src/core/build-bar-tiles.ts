import type { BarTile, HeaderTile } from './bar-tile-types';
import { BRACE_WIDTH_SPACES } from './detect-image-systems';
import { findVerticalLineGroups } from './find-barlines';
import { findEmptyRuns, measureReach } from './measure-slice';
import { systemSpacing, type GrandSystem, type InkImage } from './score-geometry-types';

/** Source bar numbers sit higher than this above the treble staff (× s); clefs stay below. */
const BAR_NUMBER_MASK_SPACES = 1.65;

/** Cut every system into bars (musical order). Each tile ends with its barline. */
export function buildBarTiles(systems: GrandSystem[], images: InkImage[]): BarTile[] {
  const tiles: BarTile[] = [];
  for (const sys of systems) {
    const img = images[sys.imageIndex];
    let xa = sys.headerEnd;
    const minBarWidth = systemSpacing(sys);
    for (const bl of sys.barlines) {
      if (bl.xa - xa < minBarWidth) continue; // barline inside the header or right after another
      const contentXb = bl.xa - 1;
      tiles.push({
        system: sys,
        number: tiles.length + 1,
        xa,
        xb: bl.xb,
        barlineXa: bl.xa,
        barlineXb: bl.xb,
        barlineThroughGap: !bl.final,
        reach: measureReach(img, sys, xa, contentXb),
        emptyRuns: findEmptyRuns(img, sys, xa, contentXb),
      });
      xa = bl.xb + 1;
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
  return {
    system: sys,
    xa: Math.max(0, Math.round(sys.x0 - BRACE_WIDTH_SPACES * s)),
    xb: glyphXb,
    braceXb: sys.x0 - 1,
    startLineXa: sys.x0,
    startLineXb,
    maskAbove,
    reach: measureReach(img, sys, glyphXa, glyphXb, maskAbove),
    emptyRuns: [], // header keeps its natural spacing
  };
}
