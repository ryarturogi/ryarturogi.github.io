// The rock the summit stands on: cliffs scanned from real ones, fitted around the top the way drone films show it.
// A wall falls away to the west and north; to the south and east the forest reaches up to a lower step.
import { Builder, type Point } from './builder';
import { METRE, type Relief, type Terrain } from './load';
import type { ScanName } from './models';
import type { Models, Rgb } from './parts';
import { breathe } from './pace';
import { randomFrom } from './plants';

/** Metres covered by the relief, corner to corner, and between its heights. */
const SPAN = 72;
const STEP = 0.4;

interface Slab {
  name: ScanName;
  /** Metres east and south of the top, and above the surveyed ground there. */
  at: Point;
  size: number | Point;
  /** Compass direction the rock looks towards. */
  faces: number;
  /** Degrees it leans back. */
  lean?: number;
  tint?: Rgb;
}

/** Grey where the weather works, red where iron does. */
const GREY: Rgb = [0.52, 0.49, 0.49];
const RED: Rgb = [0.62, 0.49, 0.44];

const SLABS: Slab[] = [
  // The west wall, in two storeys.
  { name: 'wall', at: [-8, -4.7, -2], size: [1.2, 1.3, 1], faces: 276, tint: GREY },
  { name: 'wall', at: [-13.5, -7.6, 1], size: [1.35, 1.3, 1], faces: 264, lean: 6, tint: GREY },
  { name: 'wall', at: [-6, -5.6, -9], size: [-1.05, 1.3, 1], faces: 325, tint: RED },
  { name: 'wall', at: [-11.5, -6.6, -12], size: [-0.9, 1.15, 1], faces: 312, tint: GREY },
  { name: 'crag', at: [3.5, -4, -9.5], size: [1.7, 1.6, 1.3], faces: 10, tint: RED },
  { name: 'wall', at: [-18, -9, -5], size: [1.2, 1.25, 1], faces: 285, lean: 8, tint: RED },
  { name: 'crag', at: [-16, -8.6, 11], size: [1.9, 1.7, 1.4], faces: 255, tint: GREY },
  // Below it, outcrop after outcrop down the slope.
  { name: 'wall', at: [-25, -12.6, 3], size: [-1.3, 1.5, 1.2], faces: 268, tint: GREY },
  { name: 'wall', at: [-20, -11.6, -17], size: [1.2, 1.4, 1.2], faces: 300, tint: GREY },
  { name: 'wall', at: [-8, -6.6, -18], size: [1, 1.2, 1.1], faces: 335, tint: RED },
  // Towards the forest.
  { name: 'wall', at: [7, -2.6, -4], size: [0.72, 1, 1], faces: 68, tint: GREY },
  { name: 'wall', at: [6.8, -2.8, 4.6], size: [-0.8, 1.02, 1], faces: 122, tint: RED },
  { name: 'wall', at: [-7, -4.8, 7], size: [-0.85, 1.1, 1], faces: 212, tint: GREY },
];

/** The great blocks of the crest, as they lie: metres east and south of the top, height of their back, size and turn. */
const BLOCKS: [name: ScanName, x: number, z: number, back: number, size: Point, yaw: number, tint: Rgb][] = [
  ['block', 0.2, 0.4, 6.3, [2.7, 2.4, 2.2], 1.3, RED],
  ['redrock', -0.9, -4.2, 6.9, [2.1, 2.2, 1.9], 0.4, RED],
  ['shelf', -3.8, 1.4, 6, [2.7, 3.6, 3.2], 1.9, GREY],
  ['block', 4.2, -1.6, 5.2, [2.2, 2.6, 2], 2.7, GREY],
  ['redrock', 3.9, 3.3, 5, [2, 2.1, 2.1], 4.4, RED],
  ['block', -0.9, 4.8, 5.6, [2.1, 2.6, 1.8], 0.2, GREY],
  ['block', -4.9, -3.6, 5.7, [2.1, 2.7, 2], 3.6, GREY],
  ['redrock', -5.2, 5, 4.7, [2, 2.2, 1.9], 2.2, GREY],
  ['shelf', 2.9, -5.6, 4.9, [2.4, 3.8, 2.8], 0.7, RED],
  ['shelf', 7, 0.9, 3.4, [2.4, 3.6, 2.9], 1.4, RED],
  ['block', 6.6, -4.6, 3.5, [1.8, 2.4, 1.8], 5.1, GREY],
  ['block', 1.8, 7, 3.7, [1.9, 2.3, 1.6], 2.1, RED],
  ['block', -7.6, 0.3, 5.2, [1.9, 2.8, 2], 0.9, GREY],
  ['redrock', -7.4, -6.4, 3.6, [1.8, 2.1, 1.9], 5.4, RED],
  ['shelf', 6.4, 5.8, 2.6, [2, 3.4, 2.4], 0.3, GREY],
  ['block', -8.4, -3.6, 4.7, [2, 2.8, 2], 1.9, RED],
  ['block', 0.4, -10, 3.2, [2.1, 2.6, 2], 4, RED],
  ['block', -9, 4.4, 3.7, [1.9, 2.8, 1.9], 3, GREY],
  ['block', 4.6, 8.5, 4, [2.1, 3.2, 1.9], 1.1, RED],
  ['redrock', -5.6, 8.8, 2.6, [2, 2.5, 2], 0.8, RED],
  ['block', -2.4, 8.4, 2.9, [1.7, 2.4, 1.7], 2.9, GREY],
  ['shelf', -1.6, -8, 4.4, [2.4, 3.4, 2.6], 2.6, GREY],
];

/** Heights of whatever covers a square of land, highest first. */
export class Heights implements Relief {
  private readonly side = Math.round(SPAN / STEP) + 1;
  private readonly data = new Float32Array(this.side * this.side);

  constructor(private readonly x: number, private readonly z: number, private readonly base: number, ground: (x: number, z: number) => number) {
    for (let j = 0; j < this.side; j++) for (let i = 0; i < this.side; i++) this.data[j * this.side + i] = ground(i * STEP - SPAN / 2, j * STEP - SPAN / 2);
  }

  /** Lays a mesh over what is there. */
  cover({ position, index }: Pick<Builder, 'position' | 'index'>) {
    const cell = (value: number) => (value + SPAN / 2) / STEP;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
      const [ax, az, bx, bz, cx, cz] = [cell(position[a]!), cell(position[a + 2]!), cell(position[b]!), cell(position[b + 2]!), cell(position[c]!), cell(position[c + 2]!)];
      const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
      if (Math.abs(area) < 1e-9) continue;
      for (let z = Math.max(0, Math.ceil(Math.min(az, bz, cz))); z <= Math.min(this.side - 1, Math.max(az, bz, cz)); z++) {
        for (let x = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); x <= Math.min(this.side - 1, Math.max(ax, bx, cx)); x++) {
          const v = ((x - ax) * (cz - az) - (cx - ax) * (z - az)) / area;
          const w = ((bx - ax) * (z - az) - (x - ax) * (bz - az)) / area;
          if (v < 0 || w < 0 || v + w > 1) continue;
          const y = position[a + 1]! * (1 - v - w) + position[b + 1]! * v + position[c + 1]! * w;
          if (y > this.data[z * this.side + x]!) this.data[z * this.side + x] = y;
        }
      }
    }
  }

  /** Metres above the base, or null outside. */
  at(x: number, z: number): number | null {
    const [i, j] = [(x + SPAN / 2) / STEP, (z + SPAN / 2) / STEP];
    if (i < 0 || j < 0 || i >= this.side - 1 || j >= this.side - 1) return null;
    const [i0, j0] = [Math.floor(i), Math.floor(j)];
    const [fi, fj] = [i - i0, j - j0];
    const on = (di: number, dj: number) => this.data[(j0 + dj) * this.side + i0 + di]!;
    return (on(0, 0) * (1 - fi) + on(1, 0) * fi) * (1 - fj) + (on(0, 1) * (1 - fi) + on(1, 1) * fi) * fj;
  }

  heightAt(x: number, z: number): number | null {
    const y = this.at(x / METRE - this.x, z / METRE - this.z);
    return y === null ? null : this.base + y * METRE;
  }
}

export interface Crag {
  /** The rocks themselves, metres from the surveyed top. */
  b: Builder;
  /** Altitude of that top, km. */
  base: number;
  /** Highest rock at a point, in the same metres. */
  top(x: number, z: number): number;
}

/** Piles up the summit and tells the terrain how high it now stands. Small screens get fewer loose stones and shrubs. */
export async function buildCrag(terrain: Terrain, models: Models, lite: boolean): Promise<Crag> {
  const [px, pz] = terrain.places.find(({ id }) => id === 'cumbre')!.at;
  const base = terrain.surveyAt(px * METRE, pz * METRE);
  const ground = (x: number, z: number) => (terrain.surveyAt((px + x) * METRE, (pz + z) * METRE) - base) / METRE;
  const random = randomFrom(1844);
  const heights = new Heights(px, pz, base, ground);
  const top = (x: number, z: number) => heights.at(x, z) ?? ground(x, z);
  const b = new Builder();
  const yaw = (compass: number) => (compass * Math.PI) / 180 + Math.PI;

  // What shows between the slabs: a dark dome of the same rock.
  const rock = { layer: 3, tint: [0.062, 0.05, 0.045] as Rgb, repeat: 3 };
  const dome = (i: number, j: number): Point => {
    const [a, r] = [(j / 28) * Math.PI * 2, (i / 9) * 12.5];
    const [x, z] = [Math.cos(a) * r - 1.5, Math.sin(a) * r];
    return [x, Math.max(ground(x, z) - 1.5, 4.6 - (r / 12.5) ** 2.6 * 9 + Math.sin(x * 1.7) * Math.cos(z * 1.3) * 0.4), z];
  };
  for (let i = 0; i < 9; i++) for (let j = 0; j < 28; j++) b.quad(dome(i, j + 1), dome(i + 1, j + 1), dome(i + 1, j), dome(i, j), rock, undefined, false);

  for (const { name, at, size, faces, lean = 0, tint } of SLABS) b.model(models[name], at, size, yaw(faces), tint, undefined, (lean * Math.PI) / 180);
  await breathe();
  for (const [rock, x, z, back, size, turn, tint] of BLOCKS) {
    const name = lite && rock === 'block' ? 'boulder' : lite && rock === 'shelf' ? 'slab' : rock;
    const tall = Math.max(...models[name].position.filter((_, i) => i % 3 === 1)) * size[1];
    b.model(models[name], [x, back - tall, z], size, turn, tint);
  }
  await breathe();
  heights.cover(b);
  await breathe();

  const tone = (): Rgb => {
    const v = 0.85 + random() * 0.3;
    return (random() < 0.5 ? GREY : RED).map((c) => c * v) as Rgb;
  };
  const LOOSE = ['moss0', 'moss1', 'moss2', 'moss3', 'moss4', 'moss5', 'boulder'] as const;
  /** Blocks that broke off: some still on the crest, most at its foot. */
  const drop = (count: number, from: number, to: number, least: number, most: number, sink: number) => {
    for (let i = 0; i < count; i++) {
      const a = random() * Math.PI * 2;
      const reach = from + (to - from) * random();
      const [x, z] = [Math.cos(a) * reach - 1.5, Math.sin(a) * reach];
      // Room to stand around the bust.
      if (Math.hypot(x, z) < 2.6 + most) continue;
      const size = least + (most - least) * random() ** 2;
      const name = LOOSE[Math.floor(random() * LOOSE.length)]!;
      b.model(models[name], [x, top(x, z) - sink * size, z], [size, size * (0.8 + random() * 0.35), size], random() * 6.3, tone());
    }
  };
  drop(lite ? 14 : 26, 4, 11, 0.25, 0.8, 0.5);
  drop(lite ? 22 : 44, 12, 24, 0.3, 1.5, 0.45);
  // Rubble gathers at the foot, not on the crest.
  for (let i = 0; i < (lite ? 24 : 70); i++) {
    const [a, reach] = [random() * Math.PI * 2, 10 + random() * 14];
    const [x, z] = [Math.cos(a) * reach - 1.5, Math.sin(a) * reach];
    b.model(models.stone, [x, top(x, z) - 0.03, z], 0.6 + random() * 1.8, random() * 6.3, [0.45, 0.45, 0.5]);
  }
  heights.cover(b);

  // Shrubs hold on in the joints and crowd around the foot.
  const SHRUBS = ['shrub0', 'shrub1', 'shrub2', 'shrub3'] as const;
  for (let i = 0; i < (lite ? 12 : 34); i++) {
    const [a, reach] = [random() * Math.PI * 2, 6 + random() ** 0.6 * 15];
    const [x, z] = [Math.cos(a) * reach - 1.5, Math.sin(a) * reach];
    const v = 0.8 + random() * 0.4;
    b.model(models[SHRUBS[i % 4]!], [x, top(x, z) - 0.15, z], (reach < 12 ? 0.5 : 0.8) + random() * 0.6, random() * 6.3, [v, v, v * 0.85]);
  }
  terrain.relief = heights;
  wood(terrain, px * METRE, pz * METRE);
  return { b, base, top };
}

/** The satellite sees the top as open ground; from the air, pines stand close on its south and east sides. */
function wood({ cover, extent: [wide, tall] }: Terrain, x: number, z: number) {
  const REACH = 0.13;
  const [cw, ch] = [wide / cover.width, tall / cover.height];
  const [c0, r0] = [(x / wide + 0.5) * cover.width, (z / tall + 0.5) * cover.height];
  for (let r = Math.floor(r0 - REACH / ch); r <= r0 + REACH / ch; r++) {
    for (let c = Math.floor(c0 - REACH / cw); c <= c0 + REACH / cw; c++) {
      const [dx, dz] = [(c + 0.5 - c0) * cw, (r + 0.5 - r0) * ch];
      // Open towards the north-west, where the wall is.
      const side = (dx + dz) / (Math.hypot(dx, dz) || 1);
      const k = Math.min(1, Math.max(0, (side + 0.75) * 1.4)) * Math.min(1, Math.max(0, 2.2 * (1 - Math.hypot(dx, dz) / REACH)));
      const i = (r * cover.width + c) * 4;
      cover.data[i] = Math.max(cover.data[i]!, 245 * k);
    }
  }
}
