// Turns the baked rasters of src/assets/picoduarte/world into geometry inputs. Units are km:
// x grows east, z grows south, y is altitude. Nothing is exaggerated.
import { DataUtils, Vector3 } from 'three';
import { download, type WorldFileName } from './download';
import { levelled, levelYards, type Yard } from './yards';

/** Where the sun rises from, in degrees clockwise from north. The baked shade depends on it. */
export const SUN_AZIMUTH = 114;
/** The baked horizon angle covers 0..MAX_HORIZON degrees in one byte. */
export const MAX_HORIZON = 32;
export const METRE = 0.001;

export type PlaceKind = 'trailhead' | 'shelter' | 'rest' | 'valley' | 'summit';
export type BuildingRole = 'dorm' | 'kitchen' | 'latrine' | 'office' | 'guides' | 'fire' | 'open' | 'house' | 'village';

export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  /** Metres from the middle of the map. */
  at: [x: number, z: number];
  elevation: number;
}

interface WorldFile {
  near: { box: [number, number, number, number]; widthKm: number; heightKm: number; low: number; step: number };
  far: { box: [number, number, number, number]; low: number; step: number };
  places: Place[];
  buildings: [place: string, role: BuildingRole, x: number, z: number, length: number, width: number, angle: number][];
  /** Steps in metres from one point to the next: x, z, x, z... */
  route: number[];
  rivers: [width: number, steps: number[]][];
}

export interface Raster {
  width: number;
  height: number;
  data: Float32Array;
}

/** Rocks piled on the land. */
export interface Relief {
  /** Altitude of the highest rock, km; null where there are none. */
  heightAt(x: number, z: number): number | null;
}

export interface Terrain {
  near: Raster;
  far: Raster;
  /** Size of the surveyed land, and of the coarse land around it. */
  extent: [width: number, height: number];
  farExtent: [width: number, height: number];
  farCenter: [x: number, z: number];
  /** Per near cell, as half floats: normal x, normal z, horizon towards the sun, open sky. Bytes would show as bands on a meadow. */
  info: Uint16Array<ArrayBuffer>;
  /** Small bumps, repeated: metres per cell and the raster itself. */
  bumps: Raster;
  cover: ImageData;
  places: Place[];
  buildings: WorldFile['buildings'];
  route: [x: number, z: number][];
  rivers: { width: number; points: [x: number, z: number][] }[];
  /** Terraces under the buildings, already part of heightAt. */
  yards: Yard[];
  /** Levels more ground, for what is placed after the map is read. */
  terrace(yards: Yard[]): void;
  /** The crag of the summit, once it is built; already part of heightAt. */
  relief: Relief | null;
  /** What people and cameras stand on. */
  heightAt(x: number, z: number): number;
  /** The same without the crag. */
  surveyAt(x: number, z: number): number;
}

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

export async function readPixels(name: WorldFileName): Promise<ImageData> {
  // Colour management would corrupt altitudes packed into red and green.
  const bitmap = await createImageBitmap(await download(name), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('2D canvas unavailable');
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Altitude in km. The low byte runs backwards on odd high bytes, which keeps the picture smooth and small. */
function decode({ width, height, data }: ImageData, low: number, step: number): Raster {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) {
    const high = data[i * 4]!;
    out[i] = (low + (high * 256 + (high & 1 ? 255 - data[i * 4 + 1]! : data[i * 4 + 1]!)) * step) * METRE;
  }
  return { width, height, data: out };
}

/** Weights of a cubic B-spline: smooth ground with no creases between survey points. */
function weights(f: number): [number, number, number, number] {
  const g = 1 - f;
  return [(g * g * g) / 6, (4 - 6 * f * f + 3 * f * f * f) / 6, (4 - 6 * g * g + 3 * g * g * g) / 6, (f * f * f) / 6];
}

function smoothSample({ width, height, data }: Raster, u: number, v: number): number {
  const c = Math.min(width - 1, Math.max(0, u * (width - 1)));
  const r = Math.min(height - 1, Math.max(0, v * (height - 1)));
  const [c0, r0] = [Math.floor(c), Math.floor(r)];
  const [wx, wy] = [weights(c - c0), weights(r - r0)];
  let sum = 0;
  for (let j = 0; j < 4; j++) {
    const row = Math.min(height - 1, Math.max(0, r0 + j - 1)) * width;
    for (let i = 0; i < 4; i++) sum += data[row + Math.min(width - 1, Math.max(0, c0 + i - 1))]! * wx[i]! * wy[j]!;
  }
  return sum;
}

/** Bumps repeat every this many km. */
export const BUMP_SPAN = 0.32;
const BUMP_CELLS = 128;
const BUMP_HEIGHT = 0.0011;

const smoothStep = (f: number) => f * f * (3 - 2 * f);

function makeBumps(): Raster {
  const n = BUMP_CELLS;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Float32Array(n * n);
  for (const [cells, weight] of [[8, 0.5], [16, 0.3], [32, 0.2]] as const) {
    const lattice = Array.from({ length: cells * cells }, () => random() - 0.5);
    const at = (x: number, y: number) => lattice[(y % cells) * cells + (x % cells)]!;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const [px, py] = [(x / n) * cells, (y / n) * cells];
        const [x0, y0] = [Math.floor(px), Math.floor(py)];
        const [fx, fy] = [smoothStep(px - x0), smoothStep(py - y0)];
        const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
        const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
        data[y * n + x]! += (top * (1 - fy) + bottom * fy) * weight * 2 * BUMP_HEIGHT;
      }
    }
  }
  return { width: n, height: n, data };
}

function bumpAt({ width: n, data }: Raster, x: number, z: number): number {
  const wrap = (v: number) => ((v % n) + n) % n;
  const [px, pz] = [wrap((x / BUMP_SPAN) * n), wrap((z / BUMP_SPAN) * n)];
  const [x0, z0] = [Math.floor(px), Math.floor(pz)];
  const [fx, fz] = [px - x0, pz - z0];
  const at = (i: number, j: number) => data[((z0 + j) % n) * n + ((x0 + i) % n)]!;
  return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fz) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fz;
}

function unroll(steps: number[]): [number, number][] {
  let x = 0;
  let z = 0;
  return Array.from({ length: steps.length / 2 }, (_, i) => {
    x += steps[i * 2]!;
    z += steps[i * 2 + 1]!;
    return [x * METRE, z * METRE];
  });
}

/** Side of the squares yards are sorted into, km: none reaches further than this. */
const YARD_CELL = 0.04;

let world: Promise<Terrain> | null = null;
let loadedSmall: boolean | null = null;

/** The land is large: every scene on a page shares one copy. */
export function loadTerrain(small: boolean): Promise<Terrain> {
  if (!world || loadedSmall !== small) {
    loadedSmall = small;
    world = readTerrain(small);
    world.catch(() => (world = null));
  }
  return world;
}

async function readTerrain(small: boolean): Promise<Terrain> {
  const [file, heights, shade, cover, distant] = await Promise.all([
    download('world.json').then(async (blob) => JSON.parse(await blob.text()) as WorldFile),
    readPixels(small ? 'height-sm.webp' : 'height.webp'),
    readPixels('shade.webp'),
    readPixels('cover.webp'),
    readPixels('far-height.webp'),
  ]);
  const near = decode(heights, file.near.low, file.near.step);
  const far = decode(distant, file.far.low, file.far.step);
  const { widthKm, heightKm, box } = file.near;
  const perLon = widthKm / (box[2] - box[0]);
  const perMercator = heightKm / (mercator(box[3]) - mercator(box[1]));
  const [west, south, east, north] = file.far.box;
  const farExtent: [number, number] = [(east - west) * perLon, (mercator(north) - mercator(south)) * perMercator];
  const farCenter: [number, number] = [
    ((west + east) / 2 - (box[0] + box[2]) / 2) * perLon,
    ((mercator(box[1]) + mercator(box[3])) / 2 - (mercator(south) + mercator(north)) / 2) * perMercator,
  ];

  const { width, height, data: y } = near;
  const info = new Uint16Array(width * height * 4);
  const half = (v: number) => DataUtils.toHalfFloat(v);
  const [cellX, cellZ] = [widthKm / (width - 1), heightKm / (height - 1)];
  for (let row = 0; row < height; row++) {
    const [up, down] = [Math.max(0, row - 1) * width, Math.min(height - 1, row + 1) * width];
    const shadeRow = Math.round((row / (height - 1)) * (shade.height - 1)) * shade.width;
    for (let column = 0; column < width; column++) {
      const i = row * width + column;
      const [left, right] = [Math.max(0, column - 1), Math.min(width - 1, column + 1)];
      const dx = (y[row * width + right]! - y[row * width + left]!) / ((right - left) * cellX);
      const dz = (y[down + column]! - y[up + column]!) / (2 * cellZ);
      const length = Math.hypot(dx, 1, dz);
      const s = (shadeRow + Math.round((column / (width - 1)) * (shade.width - 1))) * 4;
      info[i * 4] = half(0.5 - (dx / length) * 0.5);
      info[i * 4 + 1] = half(0.5 - (dz / length) * 0.5);
      info[i * 4 + 2] = half(shade.data[s]! / 255);
      info[i * 4 + 3] = half(Math.max(0.24, shade.data[s + 1]! / 255));
    }
  }

  const bumps = makeBumps();
  const survey = (x: number, z: number) => {
    const [u, v] = [x / widthKm + 0.5, z / heightKm + 0.5];
    // Matches slopes() in glsl.ts: surveyed land melts into the coarse land at its edge.
    const inside = Math.min(1, Math.max(0, Math.min(0.5 - Math.abs(u - 0.5), 0.5 - Math.abs(v - 0.5)) / 0.03));
    const fine = inside > 0 ? smoothSample(near, u, v) + bumpAt(bumps, x, z) : 0;
    if (inside >= 1) return fine;
    const coarse = smoothSample(far, (x - farCenter[0]) / farExtent[0] + 0.5, (z - farCenter[1]) / farExtent[1] + 0.5);
    return coarse + (fine - coarse) * inside;
  };
  // Some outlines hold a whole yard; nothing here is longer than the bunkhouses of the big camps.
  const buildings = file.buildings
    .filter(([, , , , length]) => length <= 60)
    .map(([place, role, x, z, length, width, angle]): WorldFile['buildings'][number] => [place, role, x, z, Math.min(length, role === 'dorm' ? 21 : role === 'kitchen' ? 17.6 : 14), Math.min(width, role === 'dorm' ? 11 : 9), angle]);
  const yards: Yard[] = [];
  const nearby = new Map<string, Yard[]>();
  const terrace = (more: Yard[]) => {
    for (const yard of more) {
      yards.push(yard);
      const [column, row] = [Math.floor(yard.x / YARD_CELL), Math.floor(yard.z / YARD_CELL)];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const key = `${column + i},${row + j}`;
        nearby.set(key, [...(nearby.get(key) ?? []), yard]);
      }
    }
  };
  terrace(levelYards(buildings.map(([, , x, z, length, width, angle]) => ({ x, z, length, width, angle })), survey));
  const surveyAt = (x: number, z: number) => {
    const close = nearby.get(`${Math.floor(x / YARD_CELL)},${Math.floor(z / YARD_CELL)}`);
    return close ? levelled(close, x, z, survey(x, z)) : survey(x, z);
  };
  const terrain: Terrain = {
    near,
    far,
    extent: [widthKm, heightKm],
    farExtent,
    farCenter,
    info,
    bumps,
    cover,
    places: file.places,
    buildings,
    yards,
    terrace,
    route: unroll(file.route),
    rivers: file.rivers.map(([metres, steps]) => ({ width: metres * METRE, points: unroll(steps) })),
    relief: null,
    surveyAt,
    heightAt(x, z) {
      return terrain.relief?.heightAt(x, z) ?? surveyAt(x, z);
    },
  };
  return terrain;
}

/** Lays flat points on the ground. */
export function onGround(terrain: Terrain, points: [number, number][], lift = 0): Vector3[] {
  return points.map(([x, z]) => new Vector3(x, terrain.heightAt(x, z) + lift, z));
}
