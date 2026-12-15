import type { LayoutConfig } from './layout-config';
import type { SystemPlan } from './plan-systems';

export interface PlacedSystem {
  plan: SystemPlan;
  /** top edge of the system on its page */
  yMm: number;
}

export interface PagePlan {
  systems: PlacedSystem[];
  /** page 1 carries the title block at the top */
  hasTitle: boolean;
}

/**
 * Stack systems onto A4 pages. A system is never split: if it doesn't fit it moves to the
 * next page. Full pages spread their free space evenly between systems (capped), the last
 * page reuses that gap so spacing stays consistent.
 */
export function paginateSystems(plans: SystemPlan[], titleHeightMm: number, c: LayoutConfig): PagePlan[] {
  const top = c.marginTopMm;
  const bottom = c.pageHeightMm - c.marginBottomMm - c.footerMm;
  const pages: { plans: SystemPlan[]; start: number }[] = [];
  const titleBlock = titleHeightMm > 0 ? titleHeightMm + c.titleGapMm : 0;

  let page = { plans: [] as SystemPlan[], start: top + titleBlock };
  let y = page.start;
  for (const plan of plans) {
    const needed = (page.plans.length ? c.minSystemGapMm : 0) + plan.heightMm;
    if (page.plans.length && y + needed > bottom) {
      pages.push(page);
      page = { plans: [], start: top };
      y = top;
    }
    y += (page.plans.length ? c.minSystemGapMm : 0) + plan.heightMm;
    page.plans.push(plan);
  }
  if (page.plans.length) pages.push(page);

  let lastGap = c.minSystemGapMm;
  return pages.map((p, pi) => {
    const isLast = pi === pages.length - 1;
    const used = p.plans.reduce((n, pl) => n + pl.heightMm, 0);
    const free = bottom - p.start - used;
    const evenGap = p.plans.length > 1 ? free / (p.plans.length - 1) : c.minSystemGapMm;
    const gap = isLast
      ? Math.min(Math.max(lastGap, c.minSystemGapMm), Math.max(evenGap, c.minSystemGapMm))
      : Math.min(Math.max(evenGap, c.minSystemGapMm), c.maxSystemGapMm);
    lastGap = gap;
    let yy = p.start;
    const systems = p.plans.map((plan) => {
      const placed = { plan, yMm: yy };
      yy += plan.heightMm + gap;
      return placed;
    });
    return { systems, hasTitle: pi === 0 && titleBlock > 0 };
  });
}
