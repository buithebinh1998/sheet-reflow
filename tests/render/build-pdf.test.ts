import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PNG } from 'pngjs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LAYOUT } from '../../src/core/layout-config';
import { analyzeScreenshots, reflowScore } from '../../src/reflow-score';
import { buildPdf } from '../../src/render/build-pdf';
import { grayToRgba, type GrayImage } from '../../src/render/gray-image';
import { hasSampleFixtures, loadAllSamples } from '../helpers/load-png-fixture';

function encodePng(img: GrayImage): Uint8Array {
  const png = new PNG({ width: img.width, height: img.height });
  png.data = Buffer.from(grayToRgba(img));
  return new Uint8Array(PNG.sync.write(png));
}

describe.skipIf(!hasSampleFixtures)('end-to-end PDF from sample screenshots', () => {
  it('builds a 2-page A4 PDF with title', () => {
    const analysis = analyzeScreenshots(loadAllSamples());
    const result = reflowScore(analysis);
    expect(result.title).not.toBeNull();
    expect(result.pages.length).toBe(2);

    const doc = buildPdf({ ...result, config: DEFAULT_LAYOUT, encodePng });
    expect(doc.getNumberOfPages()).toBe(2);
    const bytes = new Uint8Array(doc.output('arraybuffer'));
    expect(bytes.length).toBeLessThan(5 * 1024 * 1024);

    // write for manual inspection (gitignored)
    const out = join(__dirname, '..', 'debug', 'out');
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'sample.pdf'), bytes);
    const p2 = buildPdf({ ...result, pages: result.pages.slice(1), config: DEFAULT_LAYOUT, encodePng });
    writeFileSync(join(out, 'sample-page2-only.pdf'), new Uint8Array(p2.output('arraybuffer')));
  });
});
