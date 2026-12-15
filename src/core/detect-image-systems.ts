import { findBarlines, findVerticalLineGroups } from './find-barlines';
import { findStaves } from './find-staves';
import { longestInkRunInRows } from './longest-ink-run';
import { BLANK_BAND_SPACES, findSplitRow, scanInkExtent } from './measure-system-extents';
import type { Barline, GrandSystem, InkImage, Staff } from './score-geometry-types';

/** Treble and bass staves of one system are closer than this (× staff space). */
const MAX_STAFF_GAP_SPACES = 10;
/** Region left of x0 that holds the brace (× staff space). */
export const BRACE_WIDTH_SPACES = 1.8;

const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];

/**
 * Horizontal extent [x0, x1] of a system's staff lines. Gap-tolerant runs (the playback
 * cursor cuts every line) can also swallow the brace, so x0 snaps to the system-start
 * vertical line when one is found near the run start.
 */
function staffLinesExtent(img: InkImage, treble: Staff, bass: Staff): [number, number] {
  const s = treble.spacing;
  const starts: number[] = [];
  const ends: number[] = [];
  for (const line of [...treble.lines, ...bass.lines]) {
    const [a, b] = longestInkRunInRows(img, line.y0, line.y1, Math.round(s));
    starts.push(a);
    ends.push(b);
  }
  const [runStart, x1] = [median(starts), median(ends)];
  const startLine = findVerticalLineGroups(img, treble, bass, runStart, Math.round(runStart + 4 * s))[0];
  return [startLine ? startLine.xa : runStart, x1];
}

/**
 * A system always ends where its staff lines end. If no barline was detected there, add
 * one so the music after the last detected barline is never dropped.
 */
function withEndBarline(barlines: Barline[], x1: number, s: number): Barline[] {
  const last = barlines[barlines.length - 1];
  if (!last || last.xb < x1 - s) barlines.push({ xa: x1 - 2, xb: x1, final: false });
  return barlines;
}

function pairStaves(staves: Staff[]): Array<[Staff, Staff]> {
  const pairs: Array<[Staff, Staff]> = [];
  for (let i = 0; i + 1 < staves.length; ) {
    const [t, b] = [staves[i], staves[i + 1]];
    if (b.top - t.bottom < MAX_STAFF_GAP_SPACES * t.spacing) {
      pairs.push([t, b]);
      i += 2;
    } else i += 1;
  }
  return pairs;
}

/**
 * Find every grand-staff system of one screenshot with its barlines and vertical extents.
 * `headerEnd` is provisional (x0); `assignHeaderEnds` refines it using all systems.
 */
export function detectImageSystems(img: InkImage, imageIndex: number): GrandSystem[] {
  const pairs = pairStaves(findStaves(img));
  return pairs.map(([treble, bass], k) => {
    const s = (treble.spacing + bass.spacing) / 2;
    const [x0, x1] = staffLinesExtent(img, treble, bass);
    const xa = Math.max(0, Math.round(x0 - BRACE_WIDTH_SPACES * s));
    const blank = Math.round(BLANK_BAND_SPACES * s);
    // Never scan into the neighbouring system: stop half-way to it.
    const upLimit = k > 0 ? Math.round((pairs[k - 1][1].bottom + treble.top) / 2) : 0;
    const downLimit = k < pairs.length - 1 ? Math.round((bass.bottom + pairs[k + 1][0].top) / 2) : img.height - 1;
    return {
      imageIndex,
      treble,
      bass,
      x0,
      x1,
      splitY: findSplitRow(img, treble, bass, x0, x1),
      inkTop: scanInkExtent(img, Math.floor(treble.top), -1, upLimit, xa, x1, blank),
      inkBottom: scanInkExtent(img, Math.ceil(bass.bottom), 1, downLimit, xa, x1, blank),
      barlines: withEndBarline(findBarlines(img, treble, bass, x0, x1), x1, s),
      headerEnd: x0,
    };
  });
}
