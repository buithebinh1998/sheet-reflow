import type { InkImage } from './score-geometry-types';

/** Pixels darker than this luma (0..255) count as ink. */
const INK_LUMA_MAX = 140;
/** Colourful pixels (app cursor, UI accents) are ignored even when dark-ish. */
export const MAX_INK_SATURATION = 70;

/**
 * Convert RGBA pixels (canvas ImageData / pngjs buffer layout) to a binary ink mask.
 * Transparent pixels are composited on white. Saturated pixels (e.g. the blue
 * playback cursor drawn over bar 1) are treated as paper so they can't fake a barline.
 */
export function inkImageFromRgba(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): InkImage {
  const ink = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < ink.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    const r = rgba[p] * a + 255 * (1 - a);
    const g = rgba[p + 1] * a + 255 * (1 - a);
    const b = rgba[p + 2] * a + 255 * (1 - a);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max - min > MAX_INK_SATURATION) continue;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    if (luma < INK_LUMA_MAX) ink[i] = 1;
  }
  return { width, height, ink };
}
