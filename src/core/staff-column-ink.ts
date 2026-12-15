import type { GrandSystem, InkImage, Staff } from './score-geometry-types';

/** Ink of one column inside one staff's band, ignoring the staff-line rows themselves. */
export interface ColumnInk {
  count: number;
  minY: number;
  maxY: number;
  /** sum of ink rows (mean height = sumY / count) */
  sumY: number;
}

/** Vertical band (rows) that belongs to the treble or bass part of a system. */
export function staffBand(sys: GrandSystem, which: 'treble' | 'bass'): [number, number] {
  return which === 'treble' ? [sys.inkTop, sys.splitY] : [sys.splitY + 1, sys.inkBottom];
}

function isStaffLineRow(staff: Staff, y: number): boolean {
  return staff.lines.some((l) => y >= l.y0 - 1 && y <= l.y1 + 1);
}

/** Non-staff-line ink of column x within rows [yFrom, yTo] of `staff`'s band. */
export function columnInk(img: InkImage, staff: Staff, x: number, yFrom: number, yTo: number): ColumnInk {
  const res: ColumnInk = { count: 0, minY: Infinity, maxY: -Infinity, sumY: 0 };
  for (let y = Math.max(0, yFrom); y <= Math.min(img.height - 1, yTo); y++) {
    if (!img.ink[y * img.width + x] || isStaffLineRow(staff, y)) continue;
    res.count++;
    res.sumY += y;
    if (y < res.minY) res.minY = y;
    res.maxY = y;
  }
  return res;
}

/** Column x has musical content (anything but staff lines) in treble or bass band. */
export function columnHasContent(img: InkImage, sys: GrandSystem, x: number): boolean {
  const [ta, tb] = staffBand(sys, 'treble');
  const [ba, bb] = staffBand(sys, 'bass');
  return columnInk(img, sys.treble, x, ta, tb).count > 0 || columnInk(img, sys.bass, x, ba, bb).count > 0;
}

/** A horizontal run of content columns in one staff, with its vertical ink range. */
export interface InkBlob {
  xa: number;
  xb: number;
  minY: number;
  maxY: number;
}

/**
 * First content blob of `staff` starting at or after `fromX` (scans up to `toX`).
 * `rows` limits the vertical window (default: the staff's whole band).
 */
export function firstBlob(
  img: InkImage, sys: GrandSystem, which: 'treble' | 'bass', fromX: number, toX: number, rows?: [number, number],
): InkBlob | undefined {
  const staff = sys[which];
  const [ya, yb] = rows ?? staffBand(sys, which);
  let blob: InkBlob | undefined;
  for (let x = Math.round(fromX); x <= Math.min(toX, img.width - 1); x++) {
    const c = columnInk(img, staff, x, ya, yb);
    if (c.count === 0) {
      if (blob) return blob;
      continue;
    }
    blob ??= { xa: x, xb: x, minY: c.minY, maxY: c.maxY };
    blob.xb = x;
    blob.minY = Math.min(blob.minY, c.minY);
    blob.maxY = Math.max(blob.maxY, c.maxY);
  }
  return blob;
}
