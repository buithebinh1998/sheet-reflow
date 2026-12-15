import type { InkImage } from './score-geometry-types';

/** Longest ink run on row y as [start, end], bridging gaps up to `maxGap` px. */
export function longestInkRun(img: InkImage, y: number, maxGap: number): [number, number] {
  let best: [number, number] = [0, -1];
  let start = -1;
  let lastInk = -1;
  const off = y * img.width;
  for (let x = 0; x < img.width; x++) {
    if (img.ink[off + x] !== 1) continue;
    if (start < 0 || x - lastInk - 1 > maxGap) start = x;
    lastInk = x;
    if (lastInk - start > best[1] - best[0]) best = [start, lastInk];
  }
  return best;
}

/** Longest run over rows y0..y1 (a 2-3 px thick line). */
export function longestInkRunInRows(img: InkImage, y0: number, y1: number, maxGap: number): [number, number] {
  let best: [number, number] = [0, -1];
  for (let y = y0; y <= y1; y++) {
    const run = longestInkRun(img, y, maxGap);
    if (run[1] - run[0] > best[1] - best[0]) best = run;
  }
  return best;
}
