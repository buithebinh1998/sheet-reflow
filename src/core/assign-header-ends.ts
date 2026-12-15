import { columnHasContent, columnInk, firstBlob } from './staff-column-ink';
import { systemSpacing, type GrandSystem, type InkImage } from './score-geometry-types';

/** Compare at most this far right of x0 when looking for the shared header (× s). */
const MAX_HEADER_SPACES = 14;
/** Column ink counts are "the same glyph" when within this tolerance (anti-aliasing noise). */
const COUNT_TOLERANCE_PX = 3;
const COUNT_TOLERANCE_RATIO = 0.25;
/** ...and with the ink at the same mean height (× s). */
const POSITION_TOLERANCE_SPACES = 0.5;
const MIN_POSITION_PX = 4;
/** Systems whose staff size differs more than this (other device / zoom) are not compared. */
const SPACING_TOLERANCE_RATIO = 0.05;
/** Ignore rows higher than this above the treble staff (source bar numbers live there). */
const COMPARE_ABOVE_SPACES = 1.6;
/** Window margin below treble / around bass staff (× s); clefs reach ~1.6 s past the staff. */
const COMPARE_BELOW_SPACES = 2;
/** Leading white space kept in front of the first note of a bar (× s). */
const LEAD_SPACE_SPACES = 0.8;
/** How far back (× s) a matched note edge may be re-attached to its note. */
const MAX_WALK_BACK_SPACES = 1;

/**
 * Non-staff-line ink count of column x around each staff. Fixed staff-relative windows
 * (not the split row) so the start line through the gap counts the same in every system;
 * rows high above the treble staff (source bar numbers) are excluded.
 */
function columnProfile(img: InkImage, sys: GrandSystem, x: number): GlyphColumn[] {
  const s = systemSpacing(sys);
  const above = Math.round(COMPARE_ABOVE_SPACES * s);
  const margin = Math.round(COMPARE_BELOW_SPACES * s);
  const { treble, bass } = sys;
  const t = columnInk(img, treble, x, Math.round(treble.top) - above, Math.round(treble.bottom) + margin);
  const b = columnInk(img, bass, x, Math.round(bass.top) - margin, Math.round(bass.bottom) + margin);
  // vertical position relative to the own staff, so different notes at the same x differ
  return [
    { count: t.count, meanY: t.count ? t.sumY / t.count - treble.top : 0 },
    { count: b.count, meanY: b.count ? b.sumY / b.count - bass.top : 0 },
  ];
}

interface GlyphColumn {
  count: number;
  /** mean height of the ink relative to the own staff top (robust to stray pixels) */
  meanY: number;
}

/** Same glyph column: similar ink amount (anti-aliasing noise) at the same height. */
function sameColumn(a: GlyphColumn, b: GlyphColumn, s: number): boolean {
  if (Math.abs(a.count - b.count) > Math.max(COUNT_TOLERANCE_PX, COUNT_TOLERANCE_RATIO * Math.max(a.count, b.count))) return false;
  // tiny anti-aliasing slivers (glyph edges) have no meaningful height
  if (a.count < MIN_POSITION_PX || b.count < MIN_POSITION_PX) return true;
  return Math.abs(a.meanY - b.meanY) <= POSITION_TOLERANCE_SPACES * s;
}

/** First dx (from x0) where two systems' column profiles stop matching. */
function divergence(imgA: InkImage, a: GrandSystem, imgB: InkImage, b: GrandSystem): number {
  const s = systemSpacing(a);
  const max = Math.round(MAX_HEADER_SPACES * s);
  for (let dx = 0; dx < max; dx++) {
    const pa = columnProfile(imgA, a, a.x0 + dx);
    const pb = columnProfile(imgB, b, b.x0 + dx);
    if (!sameColumn(pa[0], pb[0], s) || !sameColumn(pa[1], pb[1], s)) return dx;
  }
  return max;
}

/**
 * Snap x into the white space before the content that starts at `contentX`.
 * The faint left edge of a note can match between systems, so `contentX` may sit a few
 * columns inside the first note: walk back to the glyph start, but at most ~1 staff space
 * (never through a whole clef).
 */
function snapIntoLeadingSpace(img: InkImage, sys: GrandSystem, contentX: number): number {
  const s = systemSpacing(sys);
  const start = Math.round(contentX);
  let glyphStart = start;
  for (let x = start - 1; x > sys.x0 && columnHasContent(img, sys, x); x--) {
    if (start - x > MAX_WALK_BACK_SPACES * s) {
      glyphStart = start; // long glyph = header symbol, keep position
      break;
    }
    glyphStart = x;
  }
  let x = glyphStart - 1;
  while (x > sys.x0 && !columnHasContent(img, sys, x)) x--;
  const runStart = x + 1;
  const runLen = glyphStart - runStart;
  return runStart + Math.min(LEAD_SPACE_SPACES * systemSpacing(sys), runLen / 2);
}

/** Time signature = aligned blobs in both staves that sit inside the staff and fill it. */
function timeSignatureEnd(img: InkImage, sys: GrandSystem, fromX: number): number | undefined {
  const s = systemSpacing(sys);
  const to = Math.round(fromX + 5 * s);
  // look only just around each staff: a tempo mark above the first system must not join in
  const rows = (k: GrandSystem['treble']): [number, number] => [Math.round(k.top - s), Math.round(k.bottom + s)];
  const t = firstBlob(img, sys, 'treble', fromX, to, rows(sys.treble));
  const b = firstBlob(img, sys, 'bass', fromX, to, rows(sys.bass));
  if (!t || !b) return undefined;
  const aligned = Math.abs(t.xa - b.xa) <= 0.4 * s && Math.abs(t.xb - b.xb) <= 0.4 * s;
  const narrow = [t, b].every((k) => k.xb - k.xa + 1 >= 0.8 * s && k.xb - k.xa + 1 <= 3 * s);
  const inside = (k: typeof t, top: number, bottom: number) =>
    k.minY >= top - 0.4 * s && k.maxY <= bottom + 0.4 * s && k.maxY - k.minY >= 3 * s;
  const ok = aligned && narrow && inside(t, sys.treble.top, sys.treble.bottom) && inside(b, sys.bass.top, sys.bass.bottom);
  return ok ? Math.max(t.xb, b.xb) + 1 : undefined;
}

/**
 * Set `headerEnd` for every system. Clef + key signature are pixel-identical at the start
 * of every system, so the shared header ends where systems first differ. A system that
 * additionally starts with a time signature (normally the first one) keeps it in its header.
 */
export function assignHeaderEnds(systems: GrandSystem[], images: InkImage[]): void {
  if (systems.length === 0) return;
  const img = (sys: GrandSystem) => images[sys.imageIndex];
  const ref = systems[Math.min(1, systems.length - 1)];
  let commonDx: number;
  if (systems.length > 1) {
    const sRef = systemSpacing(ref);
    const comparable = systems.filter((s) => s !== ref && Math.abs(systemSpacing(s) - sRef) <= SPACING_TOLERANCE_RATIO * sRef);
    commonDx = comparable.length ? Math.min(...comparable.map((s) => divergence(img(ref), ref, img(s), s))) : 0;
  } else {
    // single system: header = the clef blob (first treble blob)
    const clef = firstBlob(img(ref), ref, 'treble', ref.x0 + 0.3 * systemSpacing(ref), ref.x1);
    commonDx = clef ? clef.xb + 1 - ref.x0 : 0;
  }
  for (const sys of systems) {
    const s = systemSpacing(sys);
    let contentX = sys.x0 + commonDx;
    // walk back to the end of the shared header's last glyph, then look for a time signature
    const tsEnd = timeSignatureEnd(img(sys), sys, snapIntoLeadingSpace(img(sys), sys, contentX) - 0.1 * s);
    if (tsEnd !== undefined) {
      const next = firstBlob(img(sys), sys, 'treble', tsEnd + 1, sys.x1);
      const nextB = firstBlob(img(sys), sys, 'bass', tsEnd + 1, sys.x1);
      contentX = Math.min(next?.xa ?? sys.x1, nextB?.xa ?? sys.x1);
    }
    sys.headerEnd = Math.round(snapIntoLeadingSpace(img(sys), sys, contentX));
  }
}
