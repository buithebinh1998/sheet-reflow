import { DEFAULT_LAYOUT as C } from '../core/layout-config';
import type { ReflowResult } from '../reflow-score';
import type { ComposedSystem } from '../render/compose-system-image';
import { grayToCanvas } from './canvas-gray-helpers';

/** Preview resolution (canvas px per mm); CSS scales the page to the screen width. */
const PX_PER_MM = 4;

const canvasCache = new WeakMap<object, HTMLCanvasElement>();
function cachedCanvas(key: ComposedSystem | object, make: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = canvasCache.get(key);
  if (!c) canvasCache.set(key, (c = make()));
  return c;
}

/** Draw one A4 page the same way the PDF is laid out. */
function renderPage(r: ReflowResult, pageIndex: number): HTMLCanvasElement {
  const page = r.pages[pageIndex];
  const k = PX_PER_MM;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(C.pageWidthMm * k);
  canvas.height = Math.round(C.pageHeightMm * k);
  canvas.className = 'page';
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';

  if (page.hasTitle && r.title) {
    const t = r.title;
    for (const line of t.lines) {
      const w = line.image.width * t.mmPerPx;
      const x = line.align === 'center' ? (C.pageWidthMm - w) / 2 : line.align === 'right' ? C.pageWidthMm - C.marginXMm - w : C.marginXMm;
      const img = cachedCanvas(line, () => grayToCanvas(line.image));
      ctx.drawImage(img, x * k, (C.marginTopMm + line.topPx * t.mmPerPx) * k, w * k, line.image.height * t.mmPerPx * k);
    }
  }
  for (const placed of page.systems) {
    const sys = r.composed.get(placed.plan)!;
    const m = placed.plan.mmPerPx * k;
    const img = cachedCanvas(sys, () => grayToCanvas(sys.image));
    ctx.drawImage(img, C.marginXMm * k, placed.yMm * k, sys.image.width * m, sys.image.height * m);
    if (sys.barNumber) {
      ctx.fillStyle = '#000';
      ctx.font = `italic ${sys.barNumber.fontPx * m}px "Times New Roman", serif`;
      ctx.fillText(sys.barNumber.text, C.marginXMm * k + sys.barNumber.x * m, placed.yMm * k + sys.barNumber.baselineY * m);
    }
  }
  ctx.fillStyle = '#444';
  ctx.font = `${3.2 * k}px Helvetica, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`${pageIndex + 1} / ${r.pages.length}`, (C.pageWidthMm / 2) * k, (C.pageHeightMm - C.marginBottomMm) * k);
  return canvas;
}

export function renderPagePreview(container: HTMLElement, r: ReflowResult | null): void {
  container.replaceChildren(...(r ? r.pages.map((_, i) => renderPage(r, i)) : []));
}
