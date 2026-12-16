import { describe, expect, it } from 'vitest';
import { buildBarTiles, buildHeaderTile } from '../../src/core/build-bar-tiles';
import { detectScore } from '../../src/core/detect-score';
import { DEFAULT_LAYOUT } from '../../src/core/layout-config';
import { planSystems } from '../../src/core/plan-systems';
import { reflowScore } from '../../src/reflow-score';
import { drawScore, S, X0 } from '../helpers/synthetic-score-image';

const specs = [1, 5, 3, 1].map((noteStep) => ({ noteX: 150, noteStep }));

describe('clef changes within the piece', () => {
  // Regression: one header was reused for every line, so passages with an octave clef
  // ("8" above the treble clef) were printed an octave off.
  it('every output line uses the header of its first bar', () => {
    const ink = drawScore(specs);
    const systems = detectScore([ink]);
    const gray = { width: ink.width, height: ink.height, data: new Uint8Array(ink.ink.map((v) => (v ? 0 : 255))) };
    const { plans } = reflowScore({ inks: [ink], grays: [gray], systems }, { ...DEFAULT_LAYOUT, barsPerSystem: 2 });
    expect(plans.map((p) => systems.indexOf(p.header.system))).toEqual([0, 1, 2, 3]);
  });

  it('keeps the "8" above the clef but hides the source bar number', () => {
    const img = drawScore(specs);
    const top = 450 + 120; // treble top of the second system
    const mark = (xa: number, above: number) => {
      for (let y = top - above; y < top - 24; y++) img.ink.fill(1, y * img.width + xa, y * img.width + xa + 8);
    };
    mark(X0 - 10, 50); // bar number
    const plain = buildHeaderTile(detectScore([img])[1], img, false);
    expect(plain.reach.trebleAbove).toBeLessThanOrEqual(plain.maskAbove!);
    mark(X0 + 46, 40); // octave "8"
    const octave = buildHeaderTile(detectScore([img])[1], img, false);
    expect(octave.reach.trebleAbove).toBeGreaterThanOrEqual(40);
  });
});

it('bars whose notes overlap in height are split separately', () => {
  const img = drawScore(specs.slice(0, 2));
  const below = 120 + 4 * S; // treble bottom of the first system
  const note = (x: number, from: number, to: number) => {
    for (let y = below + from; y <= below + to; y++) img.ink.fill(1, y * img.width + x, y * img.width + x + 20);
  };
  note(300, 2, 30); // bar 1: treble stays high, bass note reaches up to row 45
  note(340, 45, 106);
  note(700, 2, 60); // bar 2: treble reaches down to row 60
  note(740, 75, 106);
  const systems = detectScore([img]);
  const [a, b] = buildBarTiles(systems, [img]);
  expect(a.splitY - below).toBeGreaterThan(30);
  expect(a.splitY - below).toBeLessThan(45);
  expect(b.splitY - below).toBeGreaterThan(60);
  expect(b.splitY - below).toBeLessThan(75);
  const header = buildHeaderTile(systems[0], img, true);
  expect(planSystems([a, b], header, () => header, DEFAULT_LAYOUT)).toHaveLength(1);
});
