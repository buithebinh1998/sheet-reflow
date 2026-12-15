import { describe, expect, it } from 'vitest';
import { detectScore } from '../../src/core/detect-score';
import { toggleBarlineAt } from '../../src/core/toggle-barline';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

describe.skipIf(!hasSampleFixtures)('toggleBarlineAt', () => {
  const setup = () => {
    const images = loadAllSamples().map((f) => f.inkImage);
    return { images, systems: detectScore(images) };
  };

  it('removes a middle barline and adds it back at the same place', () => {
    const { images, systems } = setup();
    const sys = systems[1];
    const original = { ...sys.barlines[0] };
    const x = (original.xa + original.xb) / 2;
    expect(toggleBarlineAt(sys, images[0], x)).toBe('removed');
    expect(sys.barlines.length).toBe(1);
    expect(toggleBarlineAt(sys, images[0], x + 5)).toBe('added');
    expect(sys.barlines.length).toBe(2);
    expect(Math.abs(sys.barlines[0].xa - original.xa)).toBeLessThanOrEqual(2);
  });

  it('refuses to remove the end-of-line barline or edit inside the header', () => {
    const { images, systems } = setup();
    const sys = systems[1];
    const last = sys.barlines[sys.barlines.length - 1];
    expect(toggleBarlineAt(sys, images[0], last.xb)).toBe('locked');
    expect(toggleBarlineAt(sys, images[0], sys.x0 + 10)).toBe('locked');
    expect(sys.barlines.length).toBe(2);
  });
});
