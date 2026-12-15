import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { inkImageFromRgba } from '../../src/core/ink-image-from-rgba';
import type { InkImage } from '../../src/core/score-geometry-types';

const FIXTURE_DIR = join(__dirname, '..', 'fixtures');

/** The 5 sample screenshots (personal score, gitignored). */
export const SAMPLE_FILES = ['IMG_0563.PNG', 'IMG_0564.PNG', 'IMG_0565.PNG', 'IMG_0566.PNG', 'IMG_0567.PNG'];

export const hasSampleFixtures = SAMPLE_FILES.every((f) => existsSync(join(FIXTURE_DIR, f)));

export interface LoadedFixture {
  width: number;
  height: number;
  rgba: Uint8Array;
  inkImage: InkImage;
}

export function loadPngFixture(name: string): LoadedFixture {
  const png = PNG.sync.read(readFileSync(join(FIXTURE_DIR, name)));
  const rgba = new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.length);
  return { width: png.width, height: png.height, rgba, inkImage: inkImageFromRgba(rgba, png.width, png.height) };
}

let cache: LoadedFixture[] | undefined;
export function loadAllSamples(): LoadedFixture[] {
  cache ??= SAMPLE_FILES.map(loadPngFixture);
  return cache;
}
