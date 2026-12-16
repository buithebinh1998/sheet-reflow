import type { BarTile } from './core/bar-tile-types';
import { buildBarTiles, buildHeaderTile } from './core/build-bar-tiles';
import { detectScore } from './core/detect-score';
import { findTitleLines } from './core/find-title-region';
import { inkImageFromRgba } from './core/ink-image-from-rgba';
import { DEFAULT_LAYOUT, type LayoutConfig } from './core/layout-config';
import { paginateSystems, type PagePlan } from './core/paginate-systems';
import { planSystems, type SystemPlan } from './core/plan-systems';
import type { GrandSystem, InkImage } from './core/score-geometry-types';
import { titleHeightMm, type TitleBlock } from './render/build-pdf';
import { composeSystemImage, type ComposedSystem } from './render/compose-system-image';
import { cropGray, grayFromRgba, type GrayImage } from './render/gray-image';

export interface RgbaScreenshot {
  rgba: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

/** Detection result for a set of screenshots (computed once, edited by the user). */
export interface ScoreAnalysis {
  inks: InkImage[];
  grays: GrayImage[];
  systems: GrandSystem[];
}

export interface ReflowResult {
  bars: BarTile[];
  plans: SystemPlan[];
  pages: PagePlan[];
  composed: Map<SystemPlan, ComposedSystem>;
  title: TitleBlock | null;
}

/** Find staves, systems, barlines and headers in all screenshots (in order). */
export function analyzeScreenshots(shots: RgbaScreenshot[]): ScoreAnalysis {
  const inks = shots.map((s) => inkImageFromRgba(s.rgba, s.width, s.height));
  const grays = shots.map((s) => grayFromRgba(s.rgba, s.width, s.height));
  return { inks, grays, systems: detectScore(inks) };
}

/** Title lines cropped from the first screenshot, at the same scale as the music. */
function titleFromScreenshot(a: ScoreAnalysis, mmPerPx: number): TitleBlock | null {
  const lines = findTitleLines(a.inks[0], a.systems[0]);
  if (lines.length === 0) return null;
  const pad = 3;
  const top = lines[0].y0 - pad;
  return {
    mmPerPx,
    heightPx: lines[lines.length - 1].y1 + pad - top + 1,
    lines: lines.map((l) => ({
      align: l.align,
      topPx: l.y0 - pad - top,
      image: cropGray(a.grays[0], l.x0 - pad, l.y0 - pad, l.x1 - l.x0 + 1 + 2 * pad, l.y1 - l.y0 + 1 + 2 * pad),
    })),
  };
}

/** A single centred title line from an image (e.g. typed text rendered by the UI). */
export function titleFromImage(image: GrayImage, mmPerPx: number): TitleBlock {
  return { mmPerPx, heightPx: image.height, lines: [{ image, align: 'center', topPx: 0 }] };
}

/**
 * Re-flow analysed screenshots onto A4 pages. `titleOverride` replaces the cropped title
 * (null = no title, undefined = crop from the first screenshot).
 */
export function reflowScore(a: ScoreAnalysis, config: LayoutConfig = DEFAULT_LAYOUT, titleOverride?: GrayImage | null): ReflowResult {
  const bars = buildBarTiles(a.systems, a.inks);
  if (bars.length === 0) throw new Error('Không tìm thấy ô nhịp nào');
  const firstHeader = buildHeaderTile(a.systems[0], a.inks[0], true);
  const refSys = a.systems[Math.min(1, a.systems.length - 1)];
  // each line repeats the clef / key of its first bar's source line; the first source line
  // would repeat the time signature, so its later bars borrow the second line's header
  const headerFor = (bar: BarTile) => {
    const sys = bar.system === a.systems[0] ? refSys : bar.system;
    return buildHeaderTile(sys, a.inks[sys.imageIndex], a.systems.length === 1);
  };
  const plans = planSystems(bars, firstHeader, headerFor, config);

  const mmPerPx = plans[0].mmPerPx;
  const title = titleOverride === undefined ? titleFromScreenshot(a, mmPerPx) : titleOverride && titleFromImage(titleOverride, mmPerPx);
  const pages = paginateSystems(plans, titleHeightMm(title), config);
  const composed = new Map(plans.map((p, i) => [p, composeSystemImage(p, a.grays, i > 0)]));
  return { bars, plans, pages, composed, title };
}
