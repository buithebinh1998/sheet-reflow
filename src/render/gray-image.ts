import { MAX_INK_SATURATION } from '../core/ink-image-from-rgba';

/** 8-bit grayscale raster: 0 = black, 255 = white. Used for compositing output systems. */
export interface GrayImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** RGBA -> grayscale keeping anti-aliasing; saturated pixels are dropped to white. */
export function grayFromRgba(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): GrayImage {
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    const a = rgba[p + 3] / 255;
    const r = rgba[p] * a + 255 * (1 - a);
    const g = rgba[p + 1] * a + 255 * (1 - a);
    const b = rgba[p + 2] * a + 255 * (1 - a);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    // colourful pixels (playback cursor, UI accents) become paper white
    data[i] = sat > MAX_INK_SATURATION ? 255 : Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return { width, height, data };
}

export function whiteImage(width: number, height: number): GrayImage {
  return { width, height, data: new Uint8Array(width * height).fill(255) };
}

/** Copy a rectangle (no scaling). Out-of-range parts are skipped. */
export function cropGray(src: GrayImage, x: number, y: number, w: number, h: number): GrayImage {
  const out = whiteImage(w, h);
  for (let r = 0; r < h; r++) {
    const sy = y + r;
    if (sy < 0 || sy >= src.height) continue;
    for (let c = 0; c < w; c++) {
      const sx = x + c;
      if (sx >= 0 && sx < src.width) out.data[r * w + c] = src.data[sy * src.width + sx];
    }
  }
  return out;
}

/** Expand to RGBA (for canvas ImageData / PNG encoders). */
export function grayToRgba(img: GrayImage): Uint8ClampedArray<ArrayBuffer> {
  const rgba = new Uint8ClampedArray(img.width * img.height * 4);
  for (let i = 0, p = 0; i < img.data.length; i++, p += 4) {
    rgba[p] = rgba[p + 1] = rgba[p + 2] = img.data[i];
    rgba[p + 3] = 255;
  }
  return rgba;
}
