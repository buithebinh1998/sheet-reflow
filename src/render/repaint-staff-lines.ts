import type { HeaderTile } from '../core/bar-tile-types';
import type { SystemGeometry } from '../core/system-vertical-geometry';
import type { GrayImage } from './gray-image';

/** Typical darkness of source row y between columns xa..xb (median of samples). */
function rowDarkness(src: GrayImage, y: number, xa: number, xb: number): number {
  const v: number[] = [];
  for (let x = xa; x <= xb; x += 5) v.push(src.data[y * src.width + x]);
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

/**
 * Re-draw the 10 staff lines across the whole system (from the start line to the end).
 * Repairs lines erased under the removed playback cursor and hides 1 px seams between
 * slices from different screenshots. Uses min() so existing ink is never lightened.
 */
export function repaintStaffLines(out: GrayImage, header: HeaderTile, g: SystemGeometry, sources: GrayImage[], fromX: number): void {
  const sys = header.system;
  const src = sources[sys.imageIndex];
  const staves = [
    { staff: sys.treble, outTop: g.trebleTop },
    { staff: sys.bass, outTop: g.bassTop },
  ];
  for (const { staff, outTop } of staves) {
    const srcTop = Math.round(staff.top);
    for (const line of staff.lines) {
      for (let sy = line.y0 - 1; sy <= line.y1 + 1; sy++) { // incl. anti-alias rows
        const v = rowDarkness(src, sy, sys.x0, sys.x1);
        if (v > 245) continue; // row is paper, not part of the line
        const oy = sy - srcTop + outTop;
        if (oy < 0 || oy >= out.height) continue;
        const off = oy * out.width;
        for (let x = fromX; x < out.width; x++) if (out.data[off + x] > v) out.data[off + x] = v;
      }
    }
  }
}
