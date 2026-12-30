// The buildings of the park, each drawn after public photographs of the real one. Footprints come from OpenStreetMap.
import type { Builder, Finish, Point } from './builder';
import type { BuildingRole } from './load';
import {
  beam, boarding, boards, door, fireRing, flag, gableRoof, hatch, hipRoof, iron, louvers, type Models, plain, planks, railing, type Random, type Rgb, settle, skirtRoof, slope, steel, stonework, timber, trestle, woodpile, zinc,
} from './parts';

export interface House {
  wall: Finish;
  /** How the boards run. Smooth is plastered block. */
  lap: 'level' | 'upright' | 'smooth';
  trim: Finish;
  door: Finish;
  roof: Finish;
  tall: number;
  /** Metres the roof climbs for every metre it covers. */
  pitch: number;
  /** The ridge follows the long side of the footprint, or crosses it. */
  ridge: 'long' | 'cross';
  /** The way in: under a gable or along the side. */
  entry: 'gable' | 'side';
  /** Where the roof shelters people: all round under a lower roof, all round under one hipped roof, or only in front. */
  porch?: { kind: 'skirt' | 'hip' | 'front'; deep: number; rail: 'cross' | 'bars' | 'none'; wood: Finish; floor?: Finish };
  base: 'stone' | 'stilts' | 'slab';
  /** Metres from the ground to the floor. */
  step?: number;
  /** Metres between windows. */
  windows: number;
  shutter: Finish;
  /** The lower boards painted another colour, this many metres up. */
  dado?: { wall: Finish; tall: number };
  /** A band of louvered shutters along the upper half instead of single windows. */
  louvered?: boolean;
  chimney?: boolean;
  /** Doors stand open unless they are kept shut. */
  shut?: boolean;
  /** A lower shed built against one side, metres deep. */
  shed?: number;
}

export interface Pavilion {
  roof: Finish;
  wood: Finish;
  /** A camp fire in the middle instead of tables. */
  fire?: boolean;
}

export interface Found {
  smoke?: Point;
  light?: Point;
}

const RED = zinc([0.2, 0.044, 0.033]);
const GREY = zinc([0.23, 0.232, 0.238]);
const RUSTY = zinc([0.23, 0.18, 0.155]);
const PURPLE = zinc([0.2, 0.172, 0.182]);
const YELLOW = planks([0.42, 0.25, 0.022]);
const PARK_GREEN = planks([0.026, 0.066, 0.058]);
const WORN_GREEN = planks([0.08, 0.106, 0.09]);
const SMOKED = planks([0.15, 0.1, 0.07]);
const CONCRETE = stonework([0.3, 0.29, 0.27]);
const CREAM = plain([0.62, 0.55, 0.4]);
const BARE = planks([0.27, 0.23, 0.19]);

/** The long bunkhouse of La Compartición: weathered boards, small hatches, a brick chimney at one end. */
const BUNKHOUSE: House = {
  wall: SMOKED, lap: 'level', trim: planks([0.14, 0.072, 0.047]), door: planks([0.19, 0.085, 0.052]), roof: PURPLE, tall: 2.35, pitch: 0.34,
  ridge: 'long', entry: 'side', base: 'stone', windows: 2.1, shutter: planks([0.165, 0.078, 0.048]), chimney: true,
};
/** The wardens' house: a small gabled room inside a raised veranda with crossed railings. */
const WARDENS: House = {
  wall: planks([0.15, 0.09, 0.055]), lap: 'level', trim: timber, door: planks([0.2, 0.11, 0.065]), roof: RUSTY, tall: 2.75, pitch: 0.36,
  step: 0.75, ridge: 'long', entry: 'gable', porch: { kind: 'skirt', deep: 1.7, rail: 'cross', wood: planks([0.24, 0.17, 0.115]) }, base: 'stone', windows: 2.4, shutter: planks([0.12, 0.075, 0.05]),
};
/** Los Tablones: the same house, wider than deep, under red sheets on a mown lawn. */
const TABLONES: House = {
  ...WARDENS, wall: planks([0.1, 0.055, 0.035]), roof: RED, ridge: 'cross', pitch: 0.24, tall: 2.6, step: 0.35,
  porch: { kind: 'skirt', deep: 1.9, rail: 'cross', wood: planks([0.12, 0.058, 0.038]) }, trim: planks([0.11, 0.052, 0.034]),
};
/** The park office at La Ciénaga: cream plaster, red roof, crossed railings. */
const OFFICE: House = {
  ...WARDENS, wall: CREAM, lap: 'smooth', trim: planks([0.2, 0.09, 0.055]), roof: RED, tall: 2.8, door: planks([0.24, 0.1, 0.06]), shutter: planks([0.26, 0.11, 0.065]),
};
/** Small huts of bare weathered boards. */
const HUT: House = { ...BUNKHOUSE, wall: BARE, trim: BARE, roof: RUSTY, chimney: false, windows: 3, shutter: planks([0.2, 0.16, 0.13]), base: 'stilts' };

const PALE_WOOD = planks([0.27, 0.165, 0.085]);
const OLD_WOOD = planks([0.13, 0.08, 0.052]);
const OPEN: Pavilion = { roof: GREY, wood: PALE_WOOD };

/** How each building looks, by place and use; then by place; then by use. */
const LOOKS: Partial<Record<string, House | Pavilion>> = {
  'comparticion:dorm': BUNKHOUSE,
  'comparticion:kitchen': { ...BUNKHOUSE, chimney: false, wall: planks([0.19, 0.125, 0.085]), roof: RUSTY, windows: 2.8 },
  'comparticion:office': WARDENS,
  'comparticion:guides': HUT,
  'comparticion:fire': { roof: RUSTY, wood: OLD_WOOD, fire: true },
  'tablones:dorm': TABLONES,
  'tablones:kitchen': { ...HUT, wall: WORN_GREEN, roof: RED, trim: PARK_GREEN },
  'cienaga:office': OFFICE,
  fire: { roof: GREY, wood: OLD_WOOD, fire: true },
  open: OPEN,
};

/** The painted houses of La Ciénaga: wall, trim and door. */
const VILLAGE: [Rgb, Rgb, Rgb][] = [
  [[0.09, 0.42, 0.42], [0.62, 0.6, 0.52], [0.5, 0.48, 0.42]],
  [[0.5, 0.11, 0.1], [0.6, 0.55, 0.48], [0.16, 0.3, 0.42]],
  [[0.13, 0.42, 0.11], [0.5, 0.52, 0.44], [0.06, 0.17, 0.46]],
  [[0.68, 0.36, 0.05], [0.05, 0.16, 0.09], [0.06, 0.18, 0.1]],
  [[0.52, 0.2, 0.24], [0.62, 0.6, 0.54], [0.5, 0.42, 0.34]],
  [[0.25, 0.21, 0.17], [0.23, 0.19, 0.155], [0.2, 0.17, 0.14]],
];

function village(random: Random): House {
  const [wall, trim, leaf] = VILLAGE[Math.floor(random() * VILLAGE.length)]!;
  return {
    wall: planks(wall), lap: 'level', trim: planks(trim), door: planks(leaf), shutter: planks(leaf), roof: random() < 0.5 ? RUSTY : GREY, tall: 2.6, pitch: 0.4,
    ridge: 'long', entry: 'side', base: 'slab', windows: 2.6, porch: random() < 0.65 ? { kind: 'front', deep: 1.6, rail: random() < 0.4 ? 'bars' : 'none', wood: planks(trim), floor: CONCRETE } : undefined,
  };
}

const lookOf = (place: string, role: BuildingRole, random: Random) =>
  LOOKS[`${place}:${role}`] ?? (role === 'fire' || role === 'open' ? LOOKS[role]! : (LOOKS[place] ?? village(random)));

/** The way a building faces: which axis of its footprint runs out through the door. */
export function frontOf(place: string, role: BuildingRole): 'long' | 'wide' {
  if (role === 'latrine') return 'wide';
  const look = lookOf(place, role, () => 0);
  if (!('wall' in look)) return 'wide';
  return (look.entry === 'gable') === (look.ridge === 'long') ? 'long' : 'wide';
}

/** Metres from the ground to the floor. Under an open roof people stand on the earth itself. */
export function stepOf(place: string, role: BuildingRole): number {
  if (role === 'latrine') return 0.2;
  const look = lookOf(place, role, () => 0);
  return 'wall' in look ? (look.step ?? 0.3) : 0.03;
}

/** `length` runs along x. The door looks at +z when `frontOf` says "wide", at +x when it says "long". */
export function building(b: Builder, place: string, role: BuildingRole, length: number, width: number, footing: number, models: Models, random: Random): Found {
  if (role === 'latrine') return latrine(b, place, length, footing);
  const look = lookOf(place, role, random);
  if (!('wall' in look)) return pavilion(b, look, Math.max(length, 3), Math.max(width, 2.6), footing, models, random);
  let found: Found = {};
  if (look.ridge === 'long') found = house(b, look, length, width, footing, random);
  else {
    // Turned a quarter, so the ridge crosses the footprint and the gable still looks out through the door.
    b.inner([0, 0, 0], Math.PI / 2, () => {
      found = house(b, look, width, length, footing, random);
    });
    const turn = (p?: Point): Point | undefined => p && [-p[2], p[1], p[0]];
    found = { smoke: turn(found.smoke), light: turn(found.light) };
  }
  if (role === 'kitchen') {
    woodpile(b, -length * 0.3, width / 2 + 0.6);
    const pipe: Point = [length * 0.28, look.tall + width * 0.5 * look.pitch + 0.7, -width * 0.2];
    b.rod([pipe[0], 2.2, pipe[2]], pipe, 0.1, 0.1, 8, iron);
    b.rod(pipe, [pipe[0], pipe[1] + 0.12, pipe[2]], 0.19, 0.05, 8, iron);
    found.smoke = [pipe[0], pipe[1] + 0.3, pipe[2]];
  }
  if (role === 'office' || role === 'guides') {
    const [x, z] = [length / 2 + 1.6, width / 2 + 0.4];
    b.rod([x, -1.4, z], [x, 6.2, z], 0.045, 0.03, 7, steel);
    flag(b, x + 0.04, 5, z, 1.5);
  }
  return found;
}

function house(b: Builder, look: House, length: number, width: number, footing: number, random: Random): Found {
  const { porch, tall, pitch, entry } = look;
  const over = porch && porch.kind !== 'front' ? 0.35 : 0.45;
  const round = porch && porch.kind !== 'front' ? porch.deep : 0;
  const ahead = porch?.kind === 'front' ? porch.deep : 0;
  const shed = look.shed ?? 0;
  // The walls stand inside the outline the map gives, which is that of the roof.
  const x0 = -length / 2 + over + round;
  const x1 = Math.max(x0 + 1.6, length / 2 - over - round - (entry === 'gable' ? ahead : 0));
  const z0 = -width / 2 + over * 0.6 + round + shed;
  const z1 = Math.max(z0 + 1.6, width / 2 - over * 0.6 - round - (entry === 'side' ? ahead : 0));
  const [cx, cz, long, wide] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
  const rise = (wide / 2) * pitch;
  const gabled = porch?.kind !== 'hip';
  const front = entry === 'gable' ? { x: x1, z: cz } : { x: cx, z: z1 };

  // --- what it stands on
  const floor = porch?.floor ?? planks([0.2, 0.14, 0.09]);
  const [fx0, fx1, fz0, fz1] = [x0 - round, x1 + round + (entry === 'gable' ? ahead : 0), z0 - round, z1 + round + (entry === 'side' ? ahead : 0)];
  if (look.base === 'stilts') {
    for (let x = fx0 + 0.1; x < fx1 + 0.1; x += Math.max(1.2, (fx1 - fx0 - 0.2) / Math.max(2, Math.round((fx1 - fx0) / 1.9)))) {
      for (const z of [fz0 + 0.1, (fz0 + fz1) / 2, fz1 - 0.1]) b.box([x, -footing, z], [0.2, footing, 0.2], timber);
    }
    b.box([(fx0 + fx1) / 2, -0.16, (fz0 + fz1) / 2], [fx1 - fx0, 0.16, fz1 - fz0], look.trim, floor);
  } else {
    const wall = look.base === 'slab' ? CONCRETE : porch?.kind === 'hip' ? floor : stonework([0.2, 0.175, 0.145]);
    b.box([(fx0 + fx1) / 2, -footing, (fz0 + fz1) / 2], [fx1 - fx0 + 0.1, footing, fz1 - fz0 + 0.1], wall, floor);
  }

  // --- walls, one face at a time
  const faces = [
    { side: 'z+', at: [cx, 0, z1] as Point, angle: 0, span: long, peak: 0 },
    { side: 'x+', at: [x1, 0, cz] as Point, angle: -Math.PI / 2, span: wide, peak: rise },
    { side: 'z-', at: [cx, 0, z0] as Point, angle: Math.PI, span: long, peak: 0 },
    { side: 'x-', at: [x0, 0, cz] as Point, angle: Math.PI / 2, span: wide, peak: rise },
  ];
  const way = entry === 'gable' ? 'x+' : 'z+';
  for (const { side, at, angle, span, peak } of faces) {
    b.inner(at, angle, () => {
      const gable = gabled ? peak : 0;
      if (look.lap === 'smooth') {
        b.quad([-span / 2, 0, 0], [span / 2, 0, 0], [span / 2, tall, 0], [-span / 2, tall, 0], look.wall);
        if (gable) b.panel([[-span / 2, tall, 0], [span / 2, tall, 0], [0, tall + gable, 0]], look.wall, [0, 0, 0], [1, 0, 0]);
      } else boarding(b, span, tall, gable, look.wall, look.lap, random);
      if (look.dado) b.inner([0, 0, 0.03], 0, () => boarding(b, span, look.dado!.tall, 0, look.dado!.wall, look.lap === 'upright' ? 'upright' : 'level', random));
      for (const s of [-1, 1]) b.box([s * (span / 2 - 0.02), 0, 0], [0.12, tall, 0.12], look.trim);
      const doors = side !== way ? [] : span > 12 ? [-span * 0.24, span * 0.2] : [entry === 'gable' ? 0 : -span * 0.1];
      doors.forEach((x, i) => door(b, x, look.door, look.trim, i === 0 && !look.shut ? 0.9 : 0));
      if (look.louvered) {
        // The band stops at each door.
        const stops = [-span / 2 + 0.25, ...doors.flatMap((x) => [x - 0.7, x + 0.7]), span / 2 - 0.25];
        for (let i = 0; i < stops.length; i += 2) louvers(b, stops[i]!, stops[i + 1]!, 1.2, 1.15, look.shutter, random);
        return;
      }
      const count = Math.floor(span / look.windows);
      for (let i = 0; i < count; i++) {
        const x = ((i + 0.5) / count - 0.5) * span;
        if (doors.some((d) => Math.abs(d - x) < 1.1) || (look.chimney && side === 'x+' && Math.abs(x) < 1.2)) continue;
        const open = random() < 0.35;
        hatch(b, x, 1, 0.68, 0.82, look.shutter, look.trim, open, open ? 1 : 0);
      }
    });
  }

  // --- roof
  if (porch?.kind === 'hip') b.inner([cx, 0, cz], 0, () => hipRoof(b, long + 2 * (round + over), wide + 2 * (round + over), tall - 0.12, (wide / 2 + round + over) * pitch, look.roof, random));
  else {
    const reach = entry === 'gable' ? ahead : 0;
    b.inner([0, 0, cz], 0, () => gableRoof(b, x0, x1 + reach, wide / 2, tall, rise, porch?.kind === 'skirt' ? 0.22 : over, look.roof, random, porch?.kind === 'front' ? porch.wood : look.trim));
    if (porch?.kind === 'skirt') skirtRoof(b, { x0, x1, z0, z1 }, round + over, tall - 0.12, tall - 0.12 - (round + over) * 0.26, look.roof, random);
  }

  // --- porch
  if (porch) {
    const under = porch.kind === 'skirt' ? tall - 0.12 - round * 0.26 : porch.kind === 'hip' ? tall - 0.12 + over * pitch - 0.05 : tall;
    const edge = round || ahead;
    const run = (at: Point, angle: number, span: number, gap?: number) => b.inner(at, angle, () => railing(b, span, under, porch.rail, porch.wood, gap));
    if (round) {
      run([cx, 0, z1 + edge - 0.1], 0, long + 2 * edge - 0.2, entry === 'side' ? 0.3 : undefined);
      run([cx, 0, z0 - edge + 0.1], Math.PI, long + 2 * edge - 0.2);
      run([x1 + edge - 0.1, 0, cz], -Math.PI / 2, wide + 2 * edge - 0.2, entry === 'gable' ? 0.3 : undefined);
      run([x0 - edge + 0.1, 0, cz], Math.PI / 2, wide + 2 * edge - 0.2);
    } else if (entry === 'gable') {
      run([x1 + ahead - 0.1, 0, cz], -Math.PI / 2, wide - 0.1, 0.3);
      for (const s of [1, -1]) run([x1 + ahead / 2, 0, cz + s * (wide / 2 - 0.06)], 0, ahead - 0.2);
      // The gable over the porch is boarded, down to the beam.
      b.inner([x1 + ahead - 0.04, tall, cz], -Math.PI / 2, () => boarding(b, wide, 0, rise, look.wall, look.lap === 'smooth' ? 'upright' : look.lap, random));
    } else {
      const low = tall - 0.1 - ahead * 0.2;
      slope(b, [x0 - over, low - 0.09, z1 + ahead + 0.35], [x1 + over, low - 0.09, z1 + ahead + 0.35], [0, tall - 0.02 - low + 0.09, -ahead - 0.45], [0, 0], look.roof, random);
      b.inner([cx, 0, z1 + ahead - 0.1], 0, () => railing(b, long - 0.1, low, porch.rail, porch.wood, 0.3));
    }
    // Somewhere to take the boots off.
    if (round) b.inner(entry === 'gable' ? [x1 + 0.35, 0, cz - wide * 0.3] : [cx - long * 0.36, 0, z1 + 0.35], entry === 'gable' ? -Math.PI / 2 : 0, () => settle(b, 1.7, porch.wood));
  }
  if (footing > 0.55) {
    // Steps up to the door.
    const steps = Math.min(5, Math.ceil(footing / 0.2) - 1);
    const out = round + ahead;
    b.inner(entry === 'gable' ? [x1 + out, 0, cz + (porch ? 0.3 : 0)] : [cx + (porch ? 0.3 : -long * 0.1), 0, z1 + out], entry === 'gable' ? -Math.PI / 2 : 0, () => {
      for (let i = 0; i < steps; i++) b.box([0, -0.2 * (i + 1) - 0.3, 0.2 + i * 0.3], [1.5, 0.48, 0.32], look.base === 'stilts' ? timber : stonework([0.23, 0.21, 0.18]));
    });
  }

  if (shed) {
    const low = 1.75;
    const [a, c] = [x0 + 0.1, x1 - long * 0.28];
    slope(b, [c, low, z0 - shed], [a, low, z0 - shed], [0, tall - 0.08 - low, shed], [0, 0], RED, random);
    b.inner([(a + c) / 2, 0, z0 - shed + 0.18], Math.PI, () => boarding(b, c - a - 0.4, low, 0, WORN_GREEN, 'level', random));
    for (const x of [a + 0.15, c - 0.15]) b.box([x, -footing, z0 - shed + 0.15], [0.13, footing + low, 0.13], PALE_WOOD);
  }

  const lamp: Point = [front.x + (entry === 'gable' ? 1.3 : 0), 1.6, front.z + (entry === 'side' ? 1.3 : 0)];
  if (!look.chimney) return { light: lamp };
  // Brick, built up outside the end wall.
  const brick = stonework([0.19, 0.08, 0.055]);
  const x = x1 + 0.3;
  const top = tall + rise + 0.75;
  b.box([x, -footing, cz], [0.7, footing + 1.7, 1.5], brick);
  for (const [i, w] of [1.3, 1.1, 0.9].entries()) b.box([x - 0.02, 1.7 + i * 0.16, cz], [0.66 - i * 0.03, 0.17, w], brick);
  b.box([x - 0.02, 2.1, cz], [0.56, top - 2.1, 0.74], brick);
  b.box([x - 0.02, top, cz], [0.68, 0.1, 0.86], brick);
  return { light: lamp };
}

/** A roof on posts with benches round the edge. The floor is the bare ground, levelled. */
function pavilion(b: Builder, look: Pavilion, length: number, width: number, footing: number, models: Models, random: Random): Found {
  const { wood } = look;
  const [x, z, tall] = [length / 2 - 0.5, width / 2 - 0.35, 2.3];
  const rise = z * 0.46;
  const bays = Math.max(1, Math.round((2 * x) / 2.5));
  const at = (i: number) => -x + (2 * x * i) / bays;
  for (let i = 0; i <= bays; i++) {
    for (const s of [-1, 1]) {
      b.box([at(i), -footing, s * z], [0.14, footing + tall, 0.14], wood);
      for (const t of [-1, 1]) if (at(i) + t * 0.6 > -x - 0.1 && at(i) + t * 0.6 < x + 0.1) beam(b, [at(i), tall - 0.6, s * z], [at(i) + t * 0.6, tall - 0.04, s * z], 0.075, wood);
    }
    // A truss over every pair of posts.
    b.box([at(i), tall - 0.02, 0], [0.1, 0.15, 2 * z + 0.2], wood);
    b.box([at(i), i % bays ? tall : -footing, 0], [0.13, (i % bays ? 0 : tall + footing) + rise, 0.13], wood);
    for (const s of [-1, 1]) beam(b, [at(i), tall + 0.05, s * z], [at(i), tall + rise + 0.04, 0], 0.09, wood);
  }
  for (const s of [-1, 1]) b.box([0, tall + 0.02, s * z], [2 * x + 0.9, 0.15, 0.1], wood);
  // Purlins under the sheets.
  for (const s of [-1, 1]) for (const k of [0.3, 0.62, 0.95]) b.box([0, tall + 0.1 + rise * k, s * z * (1 - k)], [2 * x + 0.9, 0.06, 0.08], wood);
  gableRoof(b, -x, x, z, tall + 0.19, rise, 0.5, look.roof, random, wood);

  // Benches on three sides; the fourth is the way in.
  for (const s of [-1, 1]) b.inner([0, 0, s * (z - 0.28)], s < 0 ? 0 : Math.PI, () => settle(b, 2 * x - 0.5, wood));
  b.inner([-x + 0.28, 0, 0], -Math.PI / 2, () => settle(b, 2 * z - 1.1, wood));
  for (const s of [-1, 1]) b.box([0, 0.96, s * (z + 0.02)], [2 * x, 0.09, 0.06], wood);
  if (!look.fire) {
    const tables = length > 5.5 ? [-x * 0.45, x * 0.4] : [0];
    for (const at_ of tables) b.inner([at_, 0, 0], 0, () => trestle(b, 1.7, wood));
    return {};
  }
  fireRing(b, models, random);
  return { smoke: [0, tall + rise + 0.4, 0], light: [0, 0.6, 0] };
}

/** The open roofs at the rest stops, metres. */
export const REST_ROOF = { length: 7.4, width: 5 };
export const restRoof = (b: Builder, footing: number, models: Models, random: Random) => pavilion(b, OPEN, REST_ROOF.length, REST_ROOF.width, footing, models, random);

/** Privies: a row of stalls in boards and zinc, with yellow doors at La Compartición. */
function latrine(b: Builder, place: string, length: number, footing: number): Found {
  const stalls = Math.max(1, Math.min(4, Math.round(length / 1.6)));
  const wide = 1.35;
  const long = stalls * wide;
  const green = WORN_GREEN;
  b.box([0, -footing, 0], [long + 0.2, footing + 0.02, 1.8], stonework());
  b.box([0, 0, 0], [long, 2.1, 1.6], green);
  for (const s of [-1, 1]) b.quad([(s * long) / 2 + s * 0.01, 0, s * 0.8], [(s * long) / 2 + s * 0.01, 0, -s * 0.8], [(s * long) / 2 + s * 0.01, s > 0 ? 2.1 : 2.42, -s * 0.8], [(s * long) / 2 + s * 0.01, s > 0 ? 2.42 : 2.1, s * 0.8], zinc([0.32, 0.36, 0.4]));
  slope(b, [-long / 2 - 0.25, 2.5, 1.1], [long / 2 + 0.25, 2.5, 1.1], [0, -0.4, -2.2], [0, 0], GREY, () => 0.5);
  b.box([0, 2.05, 0.8], [long, 0.38, 0.05], timber);
  const leaf = place === 'comparticion' ? YELLOW : boards([0.28, 0.2, 0.12]);
  for (let i = 0; i < stalls; i++) b.inner([(i + 0.5 - stalls / 2) * wide, 0, 0.8], 0, () => door(b, 0, leaf, timber));
  return {};
}
