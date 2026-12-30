// What stands at every stop: the buildings of houses.ts, tents, signs and the summit. Buildings stand where
// OpenStreetMap has them; what lies around them follows public photographs of each camp.
import type { BufferGeometry } from 'three';
import { Builder, type Finish, type Point, SURFACE } from './builder';
import type { Crag } from './crag';
import { building, type Found, frontOf, REST_ROOF, restRoof, stepOf } from './houses';
import { boardOf, BOARDS, CARVED, pictureOf } from './lettering';
import { METRE, type Place, type Terrain } from './load';
import { boards, flag, log, type Models, pillar, plain, planks, type Random, type Rgb, steel, trestle, woodpile } from './parts';
import { breathe } from './pace';
import type { Spot } from './trail';
import { levelYards } from './yards';

/** Things people leave around a camp, placed before the trees grow so nothing overlaps. */
export type ItemKind = 'tent' | 'table' | 'bench' | 'wood' | 'rail' | 'sign' | 'laundry' | 'weather' | 'board' | 'saddle' | 'roof';
export interface Item {
  place: string;
  kind: ItemKind;
  /** Metres from the middle of the map. */
  x: number;
  z: number;
  angle: number;
}

/** The four corners of a footprint. */
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** Radius in metres kept clear of trees. */
const ROOM: Record<ItemKind, number> = {
  tent: 2.6, table: 2, bench: 1.5, wood: 1.4, rail: 3, sign: 1.4, laundry: 2.6, weather: 1.6, board: 1.6, saddle: 1.2, roof: 5.2,
};

/** Ground worn bare and kept free of trees around everything that stands. */
export function spotsOf(terrain: Terrain, items: Item[]): Spot[] {
  return [
    ...items.map(({ kind, x, z }) => ({ x: x * METRE, z: z * METRE, room: ROOM[kind] * METRE })),
    // People have trodden the ridge bare around the roofs and the fork.
    ...items.filter(({ kind }) => kind === 'roof').map(({ x, z }) => ({ x: x * METRE, z: z * METRE, room: 15 * METRE, open: 8.5 * METRE })),
    ...terrain.places.map(({ at: [x, z], id, kind }) => {
      const [room, open] = id === 'cruce' ? [15, 8] : id === 'aguita' ? [8, 7] : id === 'cumbre' ? [0.5, 6] : kind === 'summit' ? [2.5, 13] : kind === 'rest' ? [4, 5] : id === 'comparticion' ? [13, 15] : id === 'tablones' ? [4, 12] : [4, 24];
      return { x: x * METRE, z: z * METRE, room: room * METRE, open: open * METRE };
    }),
  ];
}

function randomFrom(seed: number) {
  let state = (seed % 2147483646) + 1;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
const seedOf = (text: string) => [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);

const SHELTER: [ItemKind, number][] = [['tent', 5], ['table', 1], ['wood', 2], ['rail', 1], ['laundry', 1], ['board', 1], ['saddle', 2]];
const STOCK: Record<Place['kind'], [ItemKind, number][]> = {
  trailhead: [['board', 1], ['rail', 2], ['bench', 2], ['saddle', 3], ['wood', 1]],
  shelter: SHELTER,
  valley: SHELTER,
  rest: [['bench', 1]],
  summit: [],
};
/** Places whose photographs show something else. Fires are only lit where the park has a hearth. */
const EXTRA: Partial<Record<string, [ItemKind, number][]>> = {
  tablones: [['board', 1], ['table', 2], ['bench', 1], ['rail', 1], ['tent', 2]],
  cotorra: [['roof', 1]],
  laguna: [['roof', 1], ['rail', 1]],
  cruce: [],
  aguita: [['bench', 1]],
  comparticion: [['board', 1], ['tent', 9], ['table', 1], ['wood', 2], ['rail', 1], ['laundry', 1], ['saddle', 2]],
  lilis: [['bench', 2], ['weather', 1]],
};

function nearestOnRoute(terrain: Terrain, x: number, z: number): { away: number; angle: number; x: number; z: number } {
  let best = { away: Infinity, angle: 0, x, z };
  const points = terrain.route;
    for (let i = 1; i < points.length; i++) {
      // Asked thousands of times while the camps are laid out: most of the path is dismissed here.
      const from = points[i - 1]!;
      if (Math.abs(from[0] / METRE - x) > 400 || Math.abs(from[1] / METRE - z) > 400) continue;
      const [ax, az] = [from[0] / METRE, from[1] / METRE];
      const [bx, bz] = [points[i]![0] / METRE, points[i]![1] / METRE];
      const along = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
      const [px, pz] = [ax + (bx - ax) * along, az + (bz - az) * along];
      const away = Math.hypot(px - x, pz - z);
      if (away < best.away) best = { away, angle: Math.atan2(bz - az, bx - ax), x: px, z: pz };
    }
  return best;
}

const furnished = new WeakMap<Terrain, Item[]>();

/** Decided once per land: placing a roof levels the ground under it, and a second look would find other ground. */
export function furnish(terrain: Terrain): Item[] {
  const known = furnished.get(terrain);
  if (known) return known;
  const items: Item[] = [];
  furnished.set(terrain, items);
  const height = (x: number, z: number) => terrain.heightAt(x * METRE, z * METRE) / METRE;
  /** Rivers within reach of the place being furnished. */
  let banks = terrain.rivers;
  // Nobody pitches a tent in the river.
  const wet = (x: number, z: number, room: number) =>
    banks.some(({ points, width }) => points.some(([px, pz], i) => {
      if (!i || Math.abs(px - x * METRE) > 0.3 || Math.abs(pz - z * METRE) > 0.3) return false;
      const [ax, az] = points[i - 1]!;
      const k = Math.max(0, Math.min(1, ((x * METRE - ax) * (px - ax) + (z * METRE - az) * (pz - az)) / ((px - ax) ** 2 + (pz - az) ** 2 || 1)));
      return Math.hypot(ax + (px - ax) * k - x * METRE, az + (pz - az) * k - z * METRE) < width * 0.6 + (room + 1) * METRE;
    }));
  for (const place of terrain.places) {
    const random = randomFrom(seedOf(place.id));
    banks = terrain.rivers.filter(({ points }) => points.some(([x, z]) => Math.abs(x - place.at[0] * METRE) < 0.7 && Math.abs(z - place.at[1] * METRE) < 0.7));
    const buildings = terrain.buildings.filter(([, , x, z]) => Math.hypot(x - place.at[0], z - place.at[1]) < 160);
    const taken: [number, number, number][] = buildings.map(([, , x, z, length, width]) => [x, z, Math.max(length, width) / 2 + 1.2]);
    const center = buildings.length && place.kind !== 'trailhead' ? [buildings[0]![2], buildings[0]![3]] : place.at;

    // The sign stands beside the path, facing whoever arrives.
    const trail = nearestOnRoute(terrain, place.at[0], place.at[1]);
    if (place.kind !== 'summit') {
      const side = [-Math.sin(trail.angle) * 2.6, Math.cos(trail.angle) * 2.6];
      items.push({ place: place.id, kind: 'sign', x: trail.x + side[0]!, z: trail.z + side[1]!, angle: trail.angle + Math.PI / 2 });
      taken.push([trail.x + side[0]!, trail.z + side[1]!, 1.6]);
    }
    const steep = (x: number, z: number, reach = 2) => Math.hypot(height(x + reach, z) - height(x - reach, z), height(x, z + reach) - height(x, z - reach)) / (2 * reach);
    for (const [kind, count] of EXTRA[place.id] ?? STOCK[place.kind]) {
      if (kind === 'roof') {
        // The one place level enough for a roof, near the path and lined up with it.
        let best = { cost: Infinity, x: 0, z: 0 };
        for (let i = 0; i < 160; i++) {
          const [reach, angle] = [6 + (i / 160) * 24, i * 2.4];
          const [x, z] = [center[0]! + Math.cos(angle) * reach, center[1]! + Math.sin(angle) * reach];
          if (taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + 4.2) || nearestOnRoute(terrain, x, z).away < 5 || wet(x, z, 5)) continue;
          const cost = steep(x, z, 4) + reach * 0.006;
          if (cost < best.cost) best = { cost, x, z };
        }
        if (best.cost === Infinity) continue;
        items.push({ place: place.id, kind, x: best.x, z: best.z, angle: nearestOnRoute(terrain, best.x, best.z).angle });
        taken.push([best.x, best.z, ROOM.roof]);
        terrain.terrace(levelYards([{ x: best.x, z: best.z, ...REST_ROOF, angle: items[items.length - 1]!.angle }], (x, z) => terrain.heightAt(x, z)));
        continue;
      }
      for (let n = 0; n < count; n++) {
        for (let attempt = 0; attempt < 60; attempt++) {
          const reach = 5 + (attempt / 60) * 26 + random() * 14;
          const angle = random() * Math.PI * 2;
          const [x, z] = [center[0]! + Math.cos(angle) * reach, center[1]! + Math.sin(angle) * reach];
          const room = ROOM[kind];
          if (taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + room)) continue;
          if (nearestOnRoute(terrain, x, z).away < room + 1.4) continue;
          if (wet(x, z, room)) continue;
          if (steep(x, z) > 0.3 + attempt * 0.004) continue;
          items.push({ place: place.id, kind, x, z, angle: random() * Math.PI * 2 });
          taken.push([x, z, room]);
          break;
        }
      }
    }
  }
  return items;
}

/** Where smoke rises and light spills, metres from the origin of the site. */
export interface Hearth {
  at: Point;
  smoke: number;
  light: number;
}

/** A fallen trunk to sit on, held by two stones. */
function trunk(b: Builder, models: Models, x: number, z: number, along: 'x' | 'z' = 'x') {
  b.model(models.trunk, [x, 0.2, z], [0.68, 1.15, 1.15], along === 'x' ? 0 : Math.PI / 2, [1.5, 1.4, 1.3]);
  for (const s of [-0.62, 0.62]) b.model(models.moss2, [x + (along === 'x' ? s : 0), -0.12, z + (along === 'z' ? s : 0)], [0.17, 0.3, 0.17], s * 9, [1.3, 1.25, 1.2]);
}

/** The sign of a stop, both sides printed. Its middle is at the height people read. */
function sign(b: Builder, slot: number, carved: boolean, high = 1.62) {
  const [wide, tall, gap] = carved ? [1.3, 0.27, 0.012] : [1.04, 0.225, 0.03];
  const top = high + ((tall + gap) * BOARDS) / 2;
  const posts = carved ? planks([0.27, 0.2, 0.13]) : steel;
  for (const s of [-1, 1]) {
    if (carved) b.box([s * 0.42, -0.5, -0.07], [0.12, top + 0.42, 0.09], posts);
    else b.rod([s * 0.34, -0.5, -0.045], [s * 0.34, top + 0.03, -0.045], 0.032, 0.032, 8, posts);
  }
  for (let i = 0; i < BOARDS; i++) {
    const y = top - (i + 1) * (tall + gap) + gap;
    // Planks never sit quite straight.
    const lean = carved ? Math.sin(slot * 5.1 + i * 2.3) * 0.012 : 0;
    const half = wide / 2;
    b.box([0, y, 0], [wide, tall, carved ? 0.045 : 0.018], carved ? planks([0.17, 0.11, 0.07]) : plain([0.24, 0.245, 0.25]));
    const [u0, v0, u1, v1] = boardOf(slot, i);
    const front = carved ? 0.026 : 0.012;
    b.quad([-half, y - lean, front], [half, y + lean, front], [half, y + tall + lean, front], [-half, y + tall - lean, front], { layer: SURFACE.print, tint: [1, 1, 1] }, [u0, v0, u1, v1]);
  }
}

const TENTS: Rgb[] = [[0.12, 0.17, 0.21], [0.26, 0.34, 0.05], [0.06, 0.18, 0.085], [0.34, 0.055, 0.035], [0.46, 0.24, 0.03]];

function tent(b: Builder, random: Random) {
  // A dome on two crossed poles, with its fly and a dark door.
  const tint = TENTS[Math.floor(random() * TENTS.length)]!;
  const [rings, sides, half, tall] = [12, 40, 1.25, 1.15];
  const cloth = (rgb: Rgb): Finish => ({ layer: SURFACE.cloth, tint: rgb, glow: 0.1, repeat: 1 });
  const point = (i: number, j: number): Point => {
    const [up, a] = [(i / rings) * (Math.PI / 2), (j / sides) * Math.PI * 2];
    const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.55;
    // The fly sags between its poles.
    const sag = 1 - 0.05 * Math.sin(up * 2) * Math.abs(Math.sin(a * 2));
    return [Math.cos(a) * Math.cos(up) * half * square * 1.12 * sag, Math.sin(up) * tall * sag, Math.sin(a) * Math.cos(up) * half * square * 0.92 * sag];
  };
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const entrance = i < 8 && j > 6 && j < 12;
      const shade = j % 10 === 0 ? 0.62 : 1;
      b.quad(point(i, j + 1), point(i, j), point(i + 1, j), point(i + 1, j + 1), entrance ? plain([0.05, 0.05, 0.055], 0.55) : cloth(tint.map((v) => v * shade * 0.8) as Rgb), undefined, false, [0, -0.25, 0]);
    }
  }
}

function item(b: Builder, { kind, place }: Item, slot: number, footing: number, models: Models, random: Random): Found {
  switch (kind) {
    case 'tent':
      tent(b, random);
      return {};
    case 'table':
      trestle(b, 1.8, planks([0.26, 0.19, 0.125]));
      b.model(models.pot, [0.4, 0.765, 0.05], 0.8, random() * 6);
      b.model(models.bucket, [1.05, -0.02, 1.35], 0.62, random() * 6, [1.4, 1.3, 1.2]);
      return {};
    case 'bench':
      trunk(b, models, 0, 0);
      return {};
    case 'wood':
      woodpile(b, 0, 0);
      return {};
    case 'rail':
      for (const x of [-2, 0, 2]) b.rod([x, -0.4, 0], [x, 1.15, 0], 0.075, 0.065, 6, log);
      b.rod([-2.4, 1.02, 0.02], [2.4, 1.08, 0.02], 0.05, 0.045, 6, log);
      return {};
    case 'saddle':
      // Pack loads waiting for a mule: sacks and a crate.
      b.box([0, 0, 0], [0.62, 0.42, 0.42], boards([0.32, 0.22, 0.13]));
      b.rod([0.62, 0.02, -0.2], [0.68, 0.7, -0.14], 0.24, 0.16, 8, plain([0.19, 0.15, 0.095]));
      b.rod([-0.6, 0.02, 0.1], [-0.55, 0.62, 0.16], 0.22, 0.15, 8, plain([0.22, 0.175, 0.11]));
      b.rod([-0.25, 0.5, -0.1], [0.3, 0.53, -0.05], 0.13, 0.13, 8, plain([0.09, 0.16, 0.11]));
      return {};
    case 'laundry':
      for (const s of [-1, 1]) b.rod([s * 2.2, -0.3, 0], [s * 2.2, 1.9, 0], 0.05, 0.04, 6, log);
      b.rod([-2.2, 1.75, 0], [2.2, 1.75, 0], 0.008, 0.008, 4, plain([0.5, 0.5, 0.45]));
      for (let i = 0; i < 6; i++) {
        const [x, wide, long] = [-1.7 + i * 0.66, 0.4 + random() * 0.12, 0.5 + random() * 0.45];
        b.box([x, 1.75 - long, 0], [wide, long, 0.02], plain([[0.5, 0.1, 0.07], [0.55, 0.52, 0.46], [0.08, 0.15, 0.32], [0.55, 0.4, 0.08]][i % 4]! as Rgb));
      }
      return {};
    case 'roof':
      return restRoof(b, footing, models, random);
    case 'sign':
      sign(b, slot, CARVED.has(place));
      return {};
    case 'board': {
      // The yellow notices of the environment ministry, on two metal posts; at a trailhead, the map.
      const map = place === 'cienaga';
      for (const s of [-1, 1]) b.rod([s * 0.5, -0.5, -0.05], [s * 0.5, 2.3, -0.05], 0.035, 0.035, 8, steel);
      b.box([0, 1.35, 0], [1.7, 0.86, 0.03], plain([0.24, 0.245, 0.25]));
      b.quad([-0.84, 1.36, 0.018], [0.84, 1.36, 0.018], [0.84, 2.2, 0.018], [-0.84, 2.2, 0.018], { layer: SURFACE.print, tint: [1, 1, 1] }, pictureOf(map ? 'map' : 'notice'));
      return {};
    }
    case 'weather':
      b.rod([0, -0.4, 0], [0, 3.2, 0], 0.035, 0.03, 6, plain([0.5, 0.5, 0.5]));
      b.box([0, 1.4, 0], [0.4, 0.45, 0.3], plain([0.7, 0.7, 0.68]));
      b.rod([-0.45, 3.1, 0], [0.45, 3.1, 0], 0.014, 0.014, 5, plain([0.4, 0.4, 0.4]));
      for (const s of [-1, 1]) b.rod([s * 0.45, 3.1, 0], [s * 0.45, 3.28, 0], 0.05, 0.02, 6, plain([0.08, 0.08, 0.08]));
      b.quad([-0.35, 2, 0.12], [0.35, 2, 0.12], [0.35, 2.4, -0.16], [-0.35, 2.4, -0.16], plain([0.02, 0.03, 0.07]));
      return {};
  }
}

/** On top of the crag: Duarte in bronze looks east from his stone pedestal, the flag behind him, the wooden cross to the north. */
function summit({ b, top }: Crag, models: Models, slot: number) {
  const random = randomFrom(1844);
  // In this frame x runs north and z east.
  const on = (x: number, z: number) => top(z, -x);
  b.frame([0, 0, 0], -Math.PI / 2);
  const base = Math.min(...[-0.5, 0, 0.5].flatMap((x) => [-0.5, 0, 0.5].map((z) => on(x, z)))) - 0.1;
  const tall = 1.85;
  pillar(b, [0, base, 0], tall, [1.12, 1.04], [0.84, 0.78], random);
  b.box([0, base + tall - 0.02, 0], [0.8, 0.05, 0.74], plain([0.2, 0.18, 0.16]));
  b.box([0, base + 1.3, 0.44], [0.62, 0.36, 0.08], plain([0.1, 0.085, 0.065]));
  b.quad([-0.29, base + 1.32, 0.482], [0.29, base + 1.32, 0.482], [0.29, base + 1.64, 0.482], [-0.29, base + 1.64, 0.482], { layer: SURFACE.print, tint: [1, 1, 1] }, pictureOf('plaque'));
  b.model(models.bust, [0, base + tall + 0.02, 0], 1.8, 0, [0.028, 0.03, 0.026], SURFACE.bronze);

  const [cx, cz] = [2.1, -0.7];
  const foot = on(cx, cz) - 0.3;
  const timber = planks([0.24, 0.175, 0.115]);
  b.box([cx, foot, cz], [0.17, 3.5, 0.15], timber);
  b.box([cx, foot + 2.55, cz], [1.6, 0.17, 0.13], timber);

  const [px, pz] = [0.5, -1.5];
  const pole = on(px, pz);
  b.rod([px, pole - 0.4, pz], [px, pole + 6.4, pz], 0.045, 0.03, 8, plain([0.62, 0.63, 0.64]));
  for (const s of [-1, 1]) b.rod([px + s * 0.05, pole + 0.9, pz + 0.05], [px + s * 0.05, pole + 6.3, pz + 0.04], 0.006, 0.006, 4, plain([0.6, 0.58, 0.52]));
  flag(b, px + 0.04, pole + 5.1, pz, 1.9);

  // The park's welcome waits where the path meets the rock.
  b.frame([-1.6, top(-1.6, 13.6), 13.6], 0.25);
  sign(b, slot, true, 1.45);
}

export interface Site {
  place: Place;
  /** World position of the mesh's zero, km. */
  origin: [x: number, y: number, z: number];
  geometry: BufferGeometry;
  hearths: Hearth[];
}

/** Where a front looks: metres east, metres south. */
const LOOKING: Partial<Record<string, [number, number]>> = {
  'comparticion:dorm': [-1, 0.4],
  'comparticion:office': [0.4, 1],
  'comparticion:kitchen': [0.4, 1],
};

/** One mesh per place: its buildings and everything around them. */
export async function buildSites(terrain: Terrain, items: Item[], models: Models, crag: Crag): Promise<Site[]> {
  const sites: Site[] = [];
  for (const [slot, place] of terrain.places.entries()) {
    await breathe();
    const random = randomFrom(seedOf(place.id) + 5);
    const [ox, oz] = [place.at[0] * METRE, place.at[1] * METRE];
    const top = place.id === 'cumbre';
    const oy = top ? crag.base : terrain.heightAt(ox, oz);
    const b = top ? crag.b : new Builder();
    const hearths: Hearth[] = [];
    const height = (x: number, z: number) => (terrain.heightAt(x * METRE, z * METRE) - oy) / METRE;
    const gather = (found: Found, at: Point, angle: number) => {
      const out = ([x, y, z]: Point): Point => [at[0] + x * Math.cos(angle) - z * Math.sin(angle), at[1] + y, at[2] + x * Math.sin(angle) + z * Math.cos(angle)];
      if (found.smoke) hearths.push({ at: out(found.smoke), smoke: 1, light: 0 });
      if (found.light) hearths.push({ at: out(found.light), smoke: 0, light: 1 });
    };
    for (const [owner, role, x, z, length, width, rawAngle] of terrain.buildings) {
      if (owner !== place.id) continue;
      // Houses look where the photographs show their doors; the rest look at the path.
      const front = frontOf(place.id, role) === 'long' ? [Math.cos(rawAngle), Math.sin(rawAngle)] : [-Math.sin(rawAngle), Math.cos(rawAngle)];
      const path = nearestOnRoute(terrain, x, z);
      const [lx, lz] = LOOKING[`${place.id}:${role}`] ?? [path.x - x, path.z - z];
      const angle = front[0]! * lx + front[1]! * lz < 0 ? rawAngle + Math.PI : rawAngle;
      const corners = CORNERS.map(([i, j]) =>
        height(x + (Math.cos(angle) * i * length - Math.sin(angle) * j * width) / 2, z + (Math.sin(angle) * i * length + Math.cos(angle) * j * width) / 2),
      );
      const floor = Math.max(...corners) + stepOf(place.id, role);
      const at: Point = [x - place.at[0], floor, z - place.at[1]];
      gather(building(b.frame(at, angle), place.id, role, length, width, floor - Math.min(...corners) + 0.4, models, random), at, angle);
    }
    for (const thing of items) {
      const { place: owner, kind, x, z, angle } = thing;
      if (owner !== place.id) continue;
      const under = kind === 'roof' ? CORNERS.map(([i, j]) => height(x + Math.cos(angle) * i * 3.6 - Math.sin(angle) * j * 2.4, z + Math.sin(angle) * i * 3.6 + Math.cos(angle) * j * 2.4)) : [height(x, z)];
      const floor = Math.max(...under);
      const at: Point = [x - place.at[0], floor, z - place.at[1]];
      gather(item(b.frame(at, angle), thing, slot, floor - Math.min(...under) + 0.4, models, random), at, angle);
    }
    if (top) summit(crag, models, slot);
    sites.push({ place, origin: [ox, oy, oz], geometry: b.geometry(), hearths });
  }
  return sites;
}
