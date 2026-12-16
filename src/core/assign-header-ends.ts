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
/** Glyph edges may be shifted this many px between systems (sub-pixel drawing, JPEG noise). */
const EDGE_SHIFT_PX = 1;
/** Only a mismatch at least this wide (× s) is different music; narrower ones are noise. */
const MIN_MISMATCH_SPACES = 0.3;
/** Systems whose staff size differs more than this (other device / zoom) are not compared. */
const SPACING_TOLERANCE_RATIO = 0.05;
/** Ignore rows higher than this above the treble staff: source bar numbers, "8" of octave clefs. */
const COMPARE_ABOVE_SPACES = 1.3;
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

/**
 * First dx (from x0) where two systems' column profiles stop matching. Glyph edges that are
 * a pixel off (anti-aliasing, JPEG screenshots) must not end the header in the middle of the
 * clef, so neighbouring columns may match too and the mismatch has to last a few columns.
 */
function divergence(imgA: InkImage, a: GrandSystem, imgB: InkImage, b: GrandSystem): number {
  const s = systemSpacing(a);
  const max = Math.round(MAX_HEADER_SPACES * s);
  const minRun = Math.max(2, Math.round(MIN_MISMATCH_SPACES * s));
  const profiles = (img: InkImage, sys: GrandSystem) =>
    Array.from({ length: max + EDGE_SHIFT_PX }, (_, dx) => columnProfile(img, sys, sys.x0 + dx));
  const pa = profiles(imgA, a);
  const pb = profiles(imgB, b);
  // per staff: the two staves' glyph edges shift independently
  const matches = (dx: number) =>
    [0, 1].every((staff) => {
      for (let d = -EDGE_SHIFT_PX; d <= EDGE_SHIFT_PX; d++) {
        const other = pb[dx + d];
        if (other && sameColumn(pa[dx][staff], other[staff], s)) return true;
      }
      return false;
    });
  let run = 0;
  for (let dx = 0; dx < max; dx++) {
    run = matches(dx) ? 0 : run + 1;
    if (run >= minRun) return dx - run + 1;
  }
  return max - run;
}

/**
 * Pull the shared width back to the last column that has ink in EVERY system: thin marks
 * after the header (a tie coming from the previous line) are too faint to count as a mismatch.
 */
function trimToSharedInk(systems: GrandSystem[], images: InkImage[], dx: number): number {
  let end = dx;
  while (end > 0 && !systems.every((s) => columnHasContent(images[s.imageIndex], s, s.x0 + end - 1))) end--;
  return end;
}

/** First content column after the header glyph that ends around `glyphEnd`. */
function nextContent(img: InkImage, sys: GrandSystem, glyphEnd: number): number {
  let x = glyphEnd;
  while (x < sys.x1 && columnHasContent(img, sys, x)) x++; // glyph may be a pixel wider here
  while (x < sys.x1 && !columnHasContent(img, sys, x)) x++;
  return x;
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
  let endsAtGlyph = false; // commonDx = right edge of the last header glyph
  let comparable: GrandSystem[] = [];
  if (systems.length > 1) {
    const sRef = systemSpacing(ref);
    comparable = systems.filter((s) => s !== ref && Math.abs(systemSpacing(s) - sRef) <= SPACING_TOLERANCE_RATIO * sRef);
    commonDx = comparable.length ? Math.min(...comparable.map((s) => divergence(img(ref), ref, img(s), s))) : 0;
    const trimmed = trimToSharedInk([ref, ...comparable], images, commonDx);
    // no trimming = the systems differ inside their first notes; the walk-back below handles it
    endsAtGlyph = trimmed > 0 && trimmed < commonDx;
    if (endsAtGlyph) commonDx = trimmed;
  } else {
    // single system: header = the clef blob (first treble blob)
    const clef = firstBlob(img(ref), ref, 'treble', ref.x0 + 0.3 * systemSpacing(ref), ref.x1);
    commonDx = clef ? clef.xb + 1 - ref.x0 : 0;
  }
  for (const sys of systems) {
    const s = systemSpacing(sys);
    let contentX = sys.x0 + commonDx;
    if (endsAtGlyph && (sys === ref || comparable.includes(sys))) contentX = nextContent(img(sys), sys, contentX);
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
