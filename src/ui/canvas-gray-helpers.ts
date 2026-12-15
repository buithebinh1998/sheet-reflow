import { grayFromRgba, grayToRgba, type GrayImage } from '../render/gray-image';
import type { RgbaScreenshot } from '../reflow-score';

/** Draw a GrayImage into a new canvas (1 canvas px per image px). */
export function grayToCanvas(img: GrayImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d')!.putImageData(new ImageData(grayToRgba(img), img.width, img.height), 0, 0);
  return canvas;
}

/** PNG data URL for jsPDF. */
export function grayToPngDataUrl(img: GrayImage): string {
  return grayToCanvas(img).toDataURL('image/png');
}

/** Decode an image file to RGBA pixels. */
export async function fileToScreenshot(file: File): Promise<RgbaScreenshot> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { rgba: data.data, width: data.width, height: data.height };
}

/** Render a typed title (any script, system fonts) to a tightly cropped GrayImage. */
export function textToGray(text: string, fontPx: number): GrayImage {
  const font = `${fontPx}px "Songti SC", "Noto Serif CJK SC", "Times New Roman", serif`;
  const probe = document.createElement('canvas').getContext('2d')!;
  probe.font = font;
  const w = Math.ceil(probe.measureText(text).width) + 8;
  const h = Math.ceil(fontPx * 1.4);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w);
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#000';
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 4, h / 2);
  const data = ctx.getImageData(0, 0, canvas.width, h);
  return grayFromRgba(data.data, canvas.width, h);
}
