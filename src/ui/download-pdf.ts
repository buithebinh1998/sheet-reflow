import { DEFAULT_LAYOUT } from '../core/layout-config';
import type { ReflowResult } from '../reflow-score';
import { buildPdf } from '../render/build-pdf';
import { grayToPngDataUrl } from './canvas-gray-helpers';

/** Safe file name from the typed title (fallback: sheet-reflow.pdf). */
export function pdfFileName(title: string): string {
  const base = title
    .trim()
    // path separators, reserved characters, control and bidi-override characters
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return `${base || 'sheet-reflow'}.pdf`;
}

/**
 * Build the PDF and hand it to the user: iOS / Android share sheet when available
 * (lets you save to Files or print), otherwise a normal download.
 */
export async function downloadPdf(result: ReflowResult, fileName: string): Promise<void> {
  const doc = buildPdf({ ...result, config: DEFAULT_LAYOUT, encodePng: grayToPngDataUrl });
  const blob = doc.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (isTouch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: fileName });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return; // user closed the share sheet
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
