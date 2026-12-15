import { toggleBarline, type AppState } from './app-state';

const BAR_COLOR = 'rgba(220, 38, 38, 0.85)';
const SYSTEM_COLOR = 'rgba(37, 99, 235, 0.18)';
/** Review canvases are drawn at most this wide (saves memory on phones; taps are mapped back). */
const MAX_REVIEW_WIDTH = 700;

/** Decoded screenshots, reused across re-renders. */
const imageCache = new Map<string, HTMLImageElement>();
function loadImage(url: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(url);
  if (cached?.complete) return Promise.resolve(cached);
  return new Promise((resolve, reject) => {
    const img = cached ?? new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    if (!cached) {
      imageCache.set(url, img);
      img.src = url;
    }
  });
}

/** Screenshot with detected systems (blue) and barlines (red); tap to add / remove a barline. */
function reviewCanvas(s: AppState, imageIndex: number, onMessage: (m: string) => void): HTMLCanvasElement {
  const shot = s.shots[imageIndex];
  const systems = s.analysis!.systems.filter((x) => x.imageIndex === imageIndex);
  const k = Math.min(1, MAX_REVIEW_WIDTH / shot.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(shot.width * k);
  canvas.height = Math.round(shot.height * k);
  canvas.className = 'review-canvas';
  const ctx = canvas.getContext('2d')!;
  void loadImage(shot.url).then((img) => {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.scale(k, k); // draw overlays in image pixels
    for (const sys of systems) {
      ctx.fillStyle = SYSTEM_COLOR;
      ctx.fillRect(sys.x0, sys.treble.top, sys.x1 - sys.x0, sys.bass.bottom - sys.treble.top);
      ctx.fillStyle = BAR_COLOR;
      for (const b of sys.barlines) {
        ctx.fillRect(b.xa - 3, sys.treble.top - 12, b.xb - b.xa + 7, sys.bass.bottom - sys.treble.top + 24);
      }
    }
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * shot.width;
    const y = ((e.clientY - rect.top) / rect.height) * shot.height;
    const res = toggleBarline(imageIndex, x, y);
    if (res === 'locked') onMessage('Không thể sửa phần đầu dòng và vạch nhịp cuối dòng.');
    else if (res === null) onMessage('Hãy chạm vào bên trong một dòng nhạc.');
  });
  return canvas;
}

/** "Kiểm tra vạch nhịp — tìm thấy N ô nhịp trong M dòng" (shared with main.ts). */
export function reviewSummaryText(s: AppState): string {
  if (!s.analysis || !s.result) return 'Kiểm tra vạch nhịp';
  return `Kiểm tra vạch nhịp — tìm thấy ${s.result.bars.length} ô nhịp trong ${s.analysis.systems.length} dòng`;
}

export function renderBarlineReview(container: HTMLElement, summary: HTMLElement, s: AppState, onMessage: (m: string) => void): void {
  if (!s.analysis || !s.result) {
    container.replaceChildren();
    summary.textContent = 'Kiểm tra vạch nhịp';
    return;
  }
  for (const url of imageCache.keys()) if (!s.shots.some((sh) => sh.url === url)) imageCache.delete(url);
  summary.textContent = reviewSummaryText(s);
  container.replaceChildren(...s.shots.map((_, i) => reviewCanvas(s, i, onMessage)));
}
