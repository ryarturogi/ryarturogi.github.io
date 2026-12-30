// Fetches the files of the mountain, and counts them, so that a slow connection can see how far along it is.
import color from '../../../assets/picoduarte/world/color.webp?url';
import colorSmall from '../../../assets/picoduarte/world/color-sm.webp?url';
import cover from '../../../assets/picoduarte/world/cover.webp?url';
import farColor from '../../../assets/picoduarte/world/far-color.webp?url';
import farHeight from '../../../assets/picoduarte/world/far-height.webp?url';
import flora from '../../../assets/picoduarte/world/flora.webp?url';
import floraSmall from '../../../assets/picoduarte/world/flora-sm.webp?url';
import height from '../../../assets/picoduarte/world/height.webp?url';
import heightSmall from '../../../assets/picoduarte/world/height-sm.webp?url';
import materials from '../../../assets/picoduarte/world/materials.webp?url';
import materialsSmall from '../../../assets/picoduarte/world/materials-sm.webp?url';
import modelList from '../../../assets/picoduarte/world/models.json?url';
import models from '../../../assets/picoduarte/world/models.bin?url';
import scans from '../../../assets/picoduarte/world/scans.webp?url';
import scansSmall from '../../../assets/picoduarte/world/scans-sm.webp?url';
import shade from '../../../assets/picoduarte/world/shade.webp?url';
import world from '../../../assets/picoduarte/world/world.json?url';

const FILES = {
  'world.json': world, 'height.webp': height, 'height-sm.webp': heightSmall, 'far-height.webp': farHeight, 'shade.webp': shade, 'cover.webp': cover,
  'color.webp': color, 'color-sm.webp': colorSmall, 'far-color.webp': farColor, 'materials.webp': materials, 'materials-sm.webp': materialsSmall,
  'scans.webp': scans, 'scans-sm.webp': scansSmall, 'flora.webp': flora, 'flora-sm.webp': floraSmall, 'models.json': modelList, 'models.bin': models,
} as const;
export type WorldFileName = keyof typeof FILES;

const ATTEMPTS = 3;
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function download(name: WorldFileName): Promise<Blob> {
  for (let attempt = 1; ; attempt++) {
    try {
      // Pictures and text on the page go first.
      const response = await fetch(FILES[name], { priority: 'low' });
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      return await response.blob();
    } catch (cause) {
      if (attempt === ATTEMPTS) throw new Error(name, { cause });
      await pause(1500 * attempt);
    }
  }
}

/** True where the full set of files would take too long. Browsers that do not say are taken as fast. */
export function slowConnection(): boolean {
  const { connection } = navigator as { connection?: { effectiveType?: string; downlink?: number; saveData?: boolean } };
  return Boolean(connection && (connection.saveData || (connection.effectiveType ?? '4g') !== '4g' || (connection.downlink ?? 10) < 3));
}
