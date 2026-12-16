import type { InkImage } from '../../src/core/score-geometry-types';

export const S = 18; // staff space, as in real phone screenshots
const WIDTH = 1200;
export const X0 = 60;
export const X1 = 1140;
const SYSTEM_HEIGHT = 450;
/** right edge of the drawn header (clef + key signature), relative to X0 */
export const HEADER_END = 98;

export interface SystemSpec {
  /** 1 px shift of the clef's right part: anti-aliasing / JPEG noise between systems */
  jitter?: number;
  /** opening repeat barline (thick + thin + dots) right after the header */
  openingRepeat?: boolean;
  /** faint tie from the previous line, between header and first note */
  tie?: boolean;
  /** x (relative to X0) and staff step of the first note */
  noteX: number;
  noteStep: number;
}

/** Draw grand-staff systems: header, two bars with one note per staff each. */
export function drawScore(specs: SystemSpec[]): InkImage {
  const height = specs.length * SYSTEM_HEIGHT;
  const ink = new Uint8Array(WIDTH * height);
  const rect = (xa: number, ya: number, xb: number, yb: number) => {
    for (let y = ya; y <= yb; y++) ink.fill(1, y * WIDTH + xa, y * WIDTH + xb + 1);
  };
  specs.forEach((spec, i) => {
    const treble = i * SYSTEM_HEIGHT + 120;
    const bass = treble + 10 * S;
    const bottom = bass + 4 * S;
    for (const top of [treble, bass]) {
      for (let l = 0; l < 5; l++) rect(X0, top + l * S, X1, top + l * S + 1);
      // clef: solid stem with a hollow, sharp-edged part that jitters; then a key signature
      const j = spec.jitter ?? 0;
      rect(X0 + 15, top + S, X0 + 30 + j, top + 3 * S);
      rect(X0 + 31 + j, top + S, X0 + 45 + j, top + S + 8);
      rect(X0 + 46 + j, top - 10, X0 + 58, top + 4 * S + 10);
      rect(X0 + 80, top - S, X0 + HEADER_END - 1, top + S);
      for (const x of [X0 + spec.noteX, 800]) {
        const y = top + spec.noteStep * (S / 2);
        rect(x, y - 8, x + 22, y + 8);
      }
    }
    rect(X0, treble, X0 + 2, bottom);
    rect(600, treble, 602, bottom);
    rect(X1 - 2, treble, X1, bottom);
    if (spec.openingRepeat) {
      rect(X0 + 127, treble, X0 + 135, bottom);
      rect(X0 + 143, treble, X0 + 145, bottom);
    }
    if (spec.tie) rect(X0 + 114, treble + S + 6, X0 + 130, treble + S + 7);
  });
  return { width: WIDTH, height, ink };
}
