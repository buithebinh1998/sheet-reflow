import { assignHeaderEnds } from './assign-header-ends';
import { detectImageSystems } from './detect-image-systems';
import type { GrandSystem, InkImage } from './score-geometry-types';

/**
 * Detect all systems of all screenshots (in the given order) and assign header ends.
 * Throws when an image contains no grand staff, naming the image.
 */
export function detectScore(images: InkImage[]): GrandSystem[] {
  const systems: GrandSystem[] = [];
  images.forEach((img, i) => {
    const found = detectImageSystems(img, i);
    if (found.length === 0) throw new Error(`Không tìm thấy nhạc piano trong ảnh ${i + 1}`);
    systems.push(...found);
  });
  assignHeaderEnds(systems, images);
  return systems;
}
