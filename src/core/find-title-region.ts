import { BLANK_BAND_SPACES, rowHasInk } from './measure-system-extents';
import { systemSpacing, type GrandSystem, type InkImage } from './score-geometry-types';

/** Ink bands starting this close to the top are the phone status bar (fraction of height). */
const STATUS_BAR_RATIO = 0.06;

export interface Region {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** One line of the title block and how it sits relative to the music on the phone. */
export interface TitleLine extends Region {
  align: 'center' | 'left' | 'right';
}

function inkColumns(img: InkImage, y0: number, y1: number): [number, number] {
  let x0 = img.width;
  let x1 = -1;
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < img.width; x++) {
      if (!img.ink[y * img.width + x]) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
    }
  }
  return [x0, x1];
}

/**
 * Title / subtitle / composer lines above the first system of the first screenshot
 * (ink bands between the status bar and the system's own ink such as the tempo mark).
 * Alignment is judged against the system's horizontal extent.
 */
export function findTitleLines(img: InkImage, firstSystem: GrandSystem): TitleLine[] {
  const s = systemSpacing(firstSystem);
  const blankRows = Math.round(BLANK_BAND_SPACES * s);
  const limit = firstSystem.inkTop - blankRows;
  const bands: Array<[number, number]> = [];
  let start = -1;
  let blank = 0;
  for (let y = 0; y <= limit; y++) {
    if (rowHasInk(img, y, 0, img.width - 1)) {
      if (start < 0) start = y;
      blank = 0;
    } else if (start >= 0 && ++blank >= blankRows) {
      bands.push([start, y - blank]);
      start = -1;
    }
  }
  if (start >= 0) bands.push([start, limit]);

  // the first system may be indented; the phone's centre is the reference for centring
  const left = firstSystem.x0;
  const right = firstSystem.x1;
  const mid = img.width / 2;
  return bands
    .filter(([y0]) => y0 > img.height * STATUS_BAR_RATIO)
    .map(([y0, y1]) => {
      const [x0, x1] = inkColumns(img, y0, y1);
      const centre = (x0 + x1) / 2;
      const align: TitleLine['align'] =
        Math.abs(centre - mid) < 2 * s ? 'center' : Math.abs(x1 - right) < Math.abs(x0 - left) ? 'right' : 'left';
      return { x0, y0, x1, y1, align };
    })
    .filter((l) => l.x1 >= l.x0);
}
