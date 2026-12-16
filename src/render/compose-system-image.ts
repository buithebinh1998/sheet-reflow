import type { BarTile, HeaderTile, SystemSlice } from '../core/bar-tile-types';
import type { SystemPlan } from '../core/plan-systems';
import { whiteImage, type GrayImage } from './gray-image';
import { planColumnSegments } from './plan-column-segments';
import { repaintStaffLines } from './repaint-staff-lines';

/** Bar number label to draw as text (px in the composed image). */
export interface BarNumberLabel {
  text: string;
  x: number;
  baselineY: number;
  fontPx: number;
}

export interface ComposedSystem {
  plan: SystemPlan;
  image: GrayImage;
  barNumber: BarNumberLabel | null;
}

const isHeader = (sl: SystemSlice): sl is HeaderTile => 'braceXb' in sl;

/** Columns of a vertical line that must be continued through the gap between the staves. */
function isGapLineColumn(sl: SystemSlice, sx: number): boolean {
  if (isHeader(sl)) return sx >= sl.startLineXa && sx <= sl.startLineXb;
  const bar = sl as BarTile;
  if (bar.openingLine && sx >= bar.openingLine.xa && sx <= bar.openingLine.xb) return true;
  return bar.barlineThroughGap && sx >= bar.barlineXa && sx <= bar.barlineXb;
}

/**
 * Composite one output system from source slices. Every slice's treble staff lands on
 * geometry.trebleTop and bass staff on geometry.bassTop; rows outside a slice's own
 * system stay white. Braces are stretched to the new staff distance; barlines and the
 * start line are continued through the (possibly taller) gap.
 */
export function composeSystemImage(plan: SystemPlan, sources: GrayImage[], showBarNumber: boolean): ComposedSystem {
  const g = plan.geometry;
  const segs = planColumnSegments(plan);
  const width = segs.length ? segs[segs.length - 1].outXb : 1;
  const out = whiteImage(width, g.height);
  const s = g.spacing;

  for (const seg of segs) {
    const sl = seg.slice;
    const sys = sl.system;
    const src = sources[sys.imageIndex];
    const tTop = Math.round(sys.treble.top);
    const bTop = Math.round(sys.bass.top);
    const rowMinAt = (sx: number): number => {
      if (!isHeader(sl) || sl.maskAbove === null) return sys.inkTop;
      const above = sx >= sl.clefMarkXa ? sl.clefMarkAbove : sl.maskAbove;
      return Math.max(sys.inkTop, Math.round(sys.treble.top - above));
    };
    const outLen = seg.outXb - seg.outXa;
    const srcLen = seg.srcXb - seg.srcXa + 1;
    // brace: source rows [tTop - s, bBottom + s] -> output rows [trebleTop - s, bassBottom + s]
    const braceSrcA = tTop - s;
    const braceSrcLen = sys.bass.bottom - sys.treble.top + 2 * s;
    const braceOutA = g.trebleTop - s;
    const braceOutLen = g.bassTop + g.staffHeight - g.trebleTop + 2 * s;

    for (let ox = seg.outXa; ox < seg.outXb; ox++) {
      const sx = seg.resample ? seg.srcXa + Math.floor(((ox - seg.outXa) * srcLen) / outLen) : seg.srcXa + (ox - seg.outXa);
      const rowMin = rowMinAt(sx);
      const brace = isHeader(sl) && sx <= sl.braceXb;
      for (let oy = 0; oy < g.height; oy++) {
        let sy: number;
        if (brace) {
          const t = (oy - braceOutA) / braceOutLen;
          if (t < 0 || t > 1) continue;
          sy = Math.round(braceSrcA + t * braceSrcLen);
        } else if (oy < g.splitY) {
          sy = oy - g.trebleTop + tTop;
          if (sy < rowMin || sy > sl.splitY) continue;
        } else {
          sy = oy - g.bassTop + bTop;
          if (sy <= sl.splitY || sy > sys.inkBottom) continue;
        }
        if (sy >= 0 && sy < src.height) out.data[oy * width + ox] = src.data[sy * src.width + sx];
      }
      if (!brace && isGapLineColumn(sl, sx)) {
        const v = src.data[Math.round(tTop + 1.5 * s) * src.width + sx]; // line pixel between staff lines
        for (let oy = g.trebleTop + Math.round(g.staffHeight); oy <= g.bassTop; oy++) out.data[oy * width + ox] = v;
      }
    }
  }

  // staff lines start at the header's start line (never through the brace)
  const startSeg = segs.find((sg) => sg.slice === plan.header);
  const startX = startSeg ? startSeg.outXa + (plan.header.startLineXa - startSeg.srcXa) : 0;
  repaintStaffLines(out, plan.header, g, sources, startX);

  const barNumber = showBarNumber
    ? { text: String(plan.bars[0].number), x: Math.round(s * 0.2), baselineY: Math.round(g.trebleTop - 1.1 * s), fontPx: Math.round(1.3 * s) }
    : null;
  return { plan, image: out, barNumber };
}
