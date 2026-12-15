import { jsPDF } from 'jspdf';
import type { LayoutConfig } from '../core/layout-config';
import type { PagePlan } from '../core/paginate-systems';
import type { SystemPlan } from '../core/plan-systems';
import type { ComposedSystem } from './compose-system-image';
import type { GrayImage } from './gray-image';

const PT_PER_MM = 72 / 25.4;

/** One title line (title, subtitle, composer...) with its alignment on the page. */
export interface TitleLineImage {
  image: GrayImage;
  align: 'center' | 'left' | 'right';
  /** offset from the top of the title block, px */
  topPx: number;
}

/** Title block drawn at the top of page 1, scaled like the music. */
export interface TitleBlock {
  lines: TitleLineImage[];
  heightPx: number;
  mmPerPx: number;
}

export interface PdfInput {
  pages: PagePlan[];
  composed: Map<SystemPlan, ComposedSystem>;
  title: TitleBlock | null;
  config: LayoutConfig;
  /** PNG encoder: data URL (browser canvas) or PNG file bytes (node) */
  encodePng: (img: GrayImage) => string | Uint8Array;
}

export const titleHeightMm = (t: TitleBlock | null) => (t ? t.heightPx * t.mmPerPx : 0);

/** Assemble the A4 PDF: title, systems at their planned positions, bar numbers, page numbers. */
export function buildPdf({ pages, composed, title, config: c, encodePng }: PdfInput): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  pages.forEach((page, pi) => {
    if (pi > 0) doc.addPage('a4', 'portrait');
    if (page.hasTitle && title) {
      for (const line of title.lines) {
        const w = line.image.width * title.mmPerPx;
        const h = line.image.height * title.mmPerPx;
        const x = line.align === 'center' ? (c.pageWidthMm - w) / 2 : line.align === 'right' ? c.pageWidthMm - c.marginXMm - w : c.marginXMm;
        doc.addImage(encodePng(line.image), 'PNG', x, c.marginTopMm + line.topPx * title.mmPerPx, w, h, undefined, 'FAST');
      }
    }
    for (const placed of page.systems) {
      const sys = composed.get(placed.plan);
      if (!sys) continue;
      const k = placed.plan.mmPerPx;
      const x = c.marginXMm;
      doc.addImage(encodePng(sys.image), 'PNG', x, placed.yMm, sys.image.width * k, sys.image.height * k, undefined, 'FAST');
      if (sys.barNumber) {
        doc.setFont('times', 'italic');
        doc.setFontSize(sys.barNumber.fontPx * k * PT_PER_MM);
        doc.text(sys.barNumber.text, x + sys.barNumber.x * k, placed.yMm + sys.barNumber.baselineY * k);
      }
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`${pi + 1} / ${pages.length}`, c.pageWidthMm / 2, c.pageHeightMm - c.marginBottomMm, { align: 'center' });
  });
  return doc;
}
