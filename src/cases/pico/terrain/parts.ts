// What the park's buildings are made of: boards, corrugated sheets, railings, doors, benches.
import { type Builder, type Finish, type Point, SURFACE } from './builder';
import { MATERIALS } from './ground';
import type { Model, ModelName } from './models';
import { pictureOf } from './lettering';

export type Rgb = [number, number, number];
export type Models = Record<ModelName, Model>;
export type Random = () => number;

export const planks = (tint: Rgb): Finish => ({ layer: MATERIALS.planks, tint, repeat: 2.2 });
export const boards = (tint: Rgb): Finish => ({ layer: MATERIALS.boards, tint, repeat: 2 });
export const zinc = (tint: Rgb = [0.4, 0.41, 0.42]): Finish => ({ layer: MATERIALS.zinc, tint, repeat: 2.4 });
export const stonework = (tint: Rgb = [0.185, 0.165, 0.14]): Finish => ({ layer: MATERIALS.stone, tint, repeat: 1.6 });
export const plain = (tint: Rgb, glow = 0): Finish => ({ layer: SURFACE.plain, tint, glow });
export const log: Finish = { layer: MATERIALS.bark, tint: [0.2, 0.13, 0.085], repeat: 1.2 };
export const timber = planks([0.23, 0.15, 0.09]);
export const dark = plain([0.018, 0.015, 0.013]);
export const iron = plain([0.1, 0.1, 0.105]);
export const steel = plain([0.36, 0.37, 0.38]);

const shade = (finish: Finish, by: number): Finish => ({ ...finish, tint: finish.tint.map((v) => v * by) as Rgb });

/** A squared beam from one point to another. */
export const beam = (b: Builder, from: Point, to: Point, thick: number, finish: Finish) => b.rod(from, to, thick * 0.7, thick * 0.7, 4, finish, true);

/**
 * A wall in its own frame: x along it, z out of it, starting at the ground. `peak` adds a gable on top.
 * Every board is its own piece of wood, so walls catch the light in lines the way real ones do.
 */
export function boarding(b: Builder, width: number, tall: number, peak: number, finish: Finish, lap: 'level' | 'upright', random: Random) {
  const half = width / 2;
  if (lap === 'level') {
    const rows = Math.ceil((tall + peak) / 0.2);
    const reach = (y: number) => (y <= tall || !peak ? half : half * Math.max(0, 1 - (y - tall) / peak));
    for (let i = 0; i < rows; i++) {
      const [y0, y1] = [((tall + peak) * i) / rows, ((tall + peak) * (i + 1)) / rows];
      const [w0, w1] = [reach(y0), reach(y1)];
      const wood = shade(finish, 0.78 + random() * 0.36);
      b.quad([-w0, y0, 0.03], [w0, y0, 0.03], [w1, y1, 0.006], [-w1, y1, 0.006], wood);
      b.quad([-w0, y0, 0.004], [w0, y0, 0.004], [w0, y0, 0.03], [-w0, y0, 0.03], shade(wood, 0.45));
    }
    return;
  }
  const count = Math.max(2, 2 * Math.round(width / 0.44));
  const top = (x: number) => tall + peak * (1 - Math.abs(x) / half);
  for (let i = 0; i < count; i++) {
    const [x0, x1] = [-half + (width * i) / count, -half + (width * (i + 1)) / count];
    const wood = shade(finish, 0.76 + random() * 0.4);
    b.quad([x0, 0, 0.01], [x1, 0, 0.01], [x1, top(x1), 0.01], [x0, top(x0), 0.01], wood, undefined, true);
    if (i) b.box([x0, 0, 0.018], [0.045, Math.max(0.1, top(x0) - 0.02), 0.022], shade(wood, 0.92));
  }
}

/**
 * One side of a roof in corrugated sheets, each a little different from the next. `eave` runs from `a` to `c`,
 * `up` climbs from there to the ridge, and `cut` is how far each end leans in on the way: zero for a gable, more for a hip.
 */
export function slope(b: Builder, a: Point, c: Point, up: Point, cut: [number, number], finish: Finish, random: Random) {
  const long = Math.hypot(c[0] - a[0], c[2] - a[2]);
  const way: Point = [(c[0] - a[0]) / long, 0, (c[2] - a[2]) / long];
  const steep = Math.hypot(...up);
  // Straight up out of the sheet.
  const out: Point = [(way[1] * up[2] - way[2] * up[1]) / -steep, (way[2] * up[0] - way[0] * up[2]) / -steep, (way[0] * up[1] - way[1] * up[0]) / -steep];
  const flip = out[1] < 0 ? -1 : 1;
  const reach = (s: number) => Math.max(0, Math.min(1, cut[0] > 0 ? s / cut[0] : 1, cut[1] > 0 ? (long - s) / cut[1] : 1));
  const point = (s: number, k: number, lift: number): Point => [
    a[0] + way[0] * s + up[0] * k + out[0] * flip * lift,
    a[1] + up[1] * k + out[1] * flip * lift,
    a[2] + way[2] * s + up[2] * k + out[2] * flip * lift,
  ];
  const sheets = Math.max(1, Math.round(long / 0.8));
  const stops = [...new Set([...Array.from({ length: sheets + 1 }, (_, i) => (long * i) / sheets), cut[0], long - cut[1]].map((s) => Math.round(s * 1000) / 1000))].filter((s) => s >= 0 && s <= long).sort((p, q) => p - q);
  for (let i = 1; i < stops.length; i++) {
    const [s0, s1] = [stops[i - 1]!, stops[i]!];
    if (s1 - s0 < 0.01) continue;
    const [k0, k1] = [reach(s0), reach(s1)];
    const lift = i % 2 ? 0.012 : 0;
    const drop = random() * 0.05;
    const low = (s: number, l: number): Point => {
      const [x, y, z] = point(s, 0, l);
      return [x - (up[0] / steep) * drop, y - (up[1] / steep) * drop, z - (up[2] / steep) * drop];
    };
    const tone = 0.8 + random() * 0.34;
    // Long slopes take two sheets, the upper one lapped over the lower.
    const joint = steep > 2.6 && k0 === 1 && k1 === 1 ? 0.45 + random() * 0.08 : 0;
    const face = (points: Point[], by: number) => b.panel(points, shade(finish, by), a, way);
    if (joint) {
      face([low(s0, lift), low(s1, lift), point(s1, joint, lift), point(s0, joint, lift)], tone);
      face([point(s0, joint - 0.04, lift + 0.014), point(s1, joint - 0.04, lift + 0.014), point(s1, 1, lift), point(s0, 1, lift)], tone * (0.86 + random() * 0.26));
    } else face([low(s0, lift), low(s1, lift), ...(k1 > 0 ? [point(s1, k1, lift)] : []), ...(k0 > 0 ? [point(s0, k0, lift)] : [])], tone);
    const under = [low(s1, lift - 0.02), low(s0, lift - 0.02), ...(k0 > 0 ? [point(s0, k0, lift - 0.02)] : []), ...(k1 > 0 ? [point(s1, k1, lift - 0.02)] : [])];
    b.panel(under, shade(finish, 0.5), a, way);
    b.quad(low(s0, lift - 0.02), low(s1, lift - 0.02), low(s1, lift), low(s0, lift), shade(finish, tone * 0.7));
  }
}

/** Two slopes and a ridge along x. `eaves` is the height over the wall line at z = ±half; `over` hangs out past walls and ends. */
export function gableRoof(b: Builder, x0: number, x1: number, half: number, eaves: number, rise: number, over: number, finish: Finish, random: Random, trim?: Finish) {
  const [ax, cx, z] = [x0 - over, x1 + over, half + over];
  const low = eaves - (over * rise) / half;
  const top = eaves + rise;
  slope(b, [ax, low, z], [cx, low, z], [0, top - low, -z], [0, 0], finish, random);
  slope(b, [cx, low, -z], [ax, low, -z], [0, top - low, z], [0, 0], finish, random);
  for (const s of [1, -1]) b.quad(...ridge(ax, cx, top, s, low, z), shade(finish, 0.9));
  if (trim) for (const x of [ax + 0.03, cx - 0.03]) for (const s of [-1, 1]) beam(b, [x, low - 0.07, s * z], [x, top - 0.07, 0], 0.09, trim);
}

function ridge(x0: number, x1: number, top: number, s: number, low: number, z: number): [Point, Point, Point, Point] {
  const fall = ((top - low) / z) * 0.18;
  return s > 0
    ? [[x0, top - fall + 0.03, 0.18], [x1, top - fall + 0.03, 0.18], [x1, top + 0.035, 0], [x0, top + 0.035, 0]]
    : [[x1, top - fall + 0.03, -0.18], [x0, top - fall + 0.03, -0.18], [x0, top + 0.035, 0], [x1, top + 0.035, 0]];
}

/** Four slopes to a short ridge along x. */
export function hipRoof(b: Builder, length: number, width: number, low: number, rise: number, finish: Finish, random: Random) {
  const [x, z] = [length / 2, width / 2];
  const lean = Math.min(z, x);
  slope(b, [-x, low, z], [x, low, z], [0, rise, -z], [lean, lean], finish, random);
  slope(b, [x, low, -z], [-x, low, -z], [0, rise, z], [lean, lean], finish, random);
  slope(b, [x, low, z], [x, low, -z], [-lean, rise, 0], [z, z], finish, random);
  slope(b, [-x, low, -z], [-x, low, z], [lean, rise, 0], [z, z], finish, random);
  const cap = shade(finish, 0.85);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) b.rod([s * x, low + 0.01, t * z], [s * (x - lean), low + rise + 0.01, 0], 0.06, 0.06, 6, cap);
  }
  if (x > lean) b.rod([lean - x, low + rise + 0.01, 0], [x - lean, low + rise + 0.01, 0], 0.07, 0.07, 6, cap);
}

/** A lower roof all the way round a house, from the walls out over the porch. */
export function skirtRoof(b: Builder, inner: { x0: number; x1: number; z0: number; z1: number }, deep: number, high: number, low: number, finish: Finish, random: Random) {
  const { x0, x1, z0, z1 } = inner;
  const [a, c, e, f] = [x0 - deep, x1 + deep, z0 - deep, z1 + deep];
  const rise = high - low;
  const cut: [number, number] = [deep, deep];
  slope(b, [a, low, f], [c, low, f], [0, rise, -deep], cut, finish, random);
  slope(b, [c, low, e], [a, low, e], [0, rise, deep], cut, finish, random);
  slope(b, [c, low, f], [c, low, e], [-deep, rise, 0], cut, finish, random);
  slope(b, [a, low, e], [a, low, f], [deep, rise, 0], cut, finish, random);
  for (const [x, z, ix, iz] of [[a, e, x0, z0], [c, e, x1, z0], [a, f, x0, z1], [c, f, x1, z1]] as const) b.rod([x, low + 0.01, z], [ix, high + 0.01, iz], 0.05, 0.05, 6, shade(finish, 0.85));
}

/** A window without glass: a hatch of boards on a wall, shut or swung open on a dark room. */
export function hatch(b: Builder, x: number, y: number, wide: number, tall: number, wood: Finish, trim: Finish, open: boolean, lit: number) {
  for (const s of [-1, 1]) b.box([x + s * (wide / 2 + 0.04), y - 0.05, 0.05], [0.09, tall + 0.1, 0.06], trim);
  for (const at of [y - 0.09, y + tall]) b.box([x, at, 0.05], [wide + 0.18, 0.09, 0.07], trim);
  if (!open) {
    b.box([x, y, 0.045], [wide, tall, 0.03], wood);
    for (const at of [0.18, 0.72]) b.box([x, y + tall * at, 0.065], [wide - 0.06, 0.07, 0.025], shade(wood, 0.8));
    return;
  }
  b.quad([x - wide / 2, y, 0.036], [x + wide / 2, y, 0.036], [x + wide / 2, y + tall, 0.036], [x - wide / 2, y + tall, 0.036], plain([0.022, 0.02, 0.018], lit));
  b.inner([x - wide / 2 - 0.06, 0, 0.07], -2.5, () => b.box([wide / 2, y, 0], [wide, tall, 0.03], wood));
}

/** Louvered shutters side by side from x0 to x1, each in its own frame. */
export function louvers(b: Builder, x0: number, x1: number, y: number, tall: number, wood: Finish, random: Random) {
  const count = Math.max(1, Math.round((x1 - x0) / 0.95));
  const wide = (x1 - x0) / count;
  b.box([(x0 + x1) / 2, y - 0.12, 0.05], [x1 - x0, 0.12, 0.09], wood);
  b.box([(x0 + x1) / 2, y + tall, 0.05], [x1 - x0, 0.12, 0.09], wood);
  for (let i = 0; i < count; i++) {
    const [left, right] = [x0 + i * wide, x0 + (i + 1) * wide];
    const own = shade(wood, 0.85 + random() * 0.3);
    b.quad([left, y, 0.034], [right, y, 0.034], [right, y + tall, 0.034], [left, y + tall, 0.034], shade(wood, 0.22));
    for (const x of [left + 0.05, right - 0.05]) b.box([x, y, 0.05], [0.1, tall, 0.06], own);
    for (let k = 0; k < 9; k++) {
      const at = y + (tall * (k + 0.15)) / 9;
      b.quad([left + 0.1, at, 0.075], [right - 0.1, at, 0.075], [right - 0.1, at + tall * 0.085, 0.045], [left + 0.1, at + tall * 0.085, 0.045], own);
    }
  }
}

export function door(b: Builder, x: number, wood: Finish, trim: Finish, lit = 0) {
  const [wide, tall] = [0.9, 2];
  for (const s of [-1, 1]) b.box([x + s * (wide / 2 + 0.05), 0, 0.05], [0.1, tall + 0.1, 0.07], trim);
  b.box([x, tall, 0.05], [wide + 0.2, 0.11, 0.075], trim);
  const leaf = () => {
    b.box([0, 0.03, 0], [wide, tall - 0.05, 0.035], wood);
    for (const y of [0.3, 1.55]) b.box([0, y, 0.028], [wide - 0.08, 0.11, 0.025], shade(wood, 0.82));
  };
  if (!lit) {
    b.inner([x, 0, 0.045], 0, leaf);
    return;
  }
  b.quad([x - wide / 2, 0.02, 0.036], [x + wide / 2, 0.02, 0.036], [x + wide / 2, tall, 0.036], [x - wide / 2, tall, 0.036], plain([0.025, 0.021, 0.018], lit));
  b.inner([x - wide / 2, 0, 0.06], -2.2, () => b.inner([wide / 2, 0, 0], 0, leaf));
}

/** Posts and a railing along x, from -long/2 to long/2. `gap` leaves the way in free. */
export function railing(b: Builder, long: number, tall: number, rail: 'cross' | 'bars' | 'none', wood: Finish, gap?: number) {
  const bays = Math.max(1, Math.round(long / 2.1));
  const post = (i: number) => -long / 2 + (long * i) / bays;
  for (let i = 0; i <= bays; i++) b.box([post(i), 0, 0], [0.12, tall, 0.12], wood);
  b.box([0, tall - 0.14, 0], [long, 0.14, 0.09], wood);
  if (rail === 'none') return;
  for (let i = 0; i < bays; i++) {
    const [x0, x1] = [post(i) + 0.06, post(i + 1) - 0.06];
    if (gap !== undefined && gap > x0 && gap < x1) continue;
    b.box([(x0 + x1) / 2, 0.86, 0], [x1 - x0, 0.08, 0.1], wood);
    b.box([(x0 + x1) / 2, 0.1, 0], [x1 - x0, 0.07, 0.07], wood);
    if (rail === 'bars') b.box([(x0 + x1) / 2, 0.48, 0], [x1 - x0, 0.07, 0.05], wood);
    else {
      beam(b, [x0, 0.17, 0], [x1, 0.86, 0], 0.055, wood);
      beam(b, [x0, 0.86, 0.01], [x1, 0.17, 0.01], 0.055, wood);
    }
  }
}

/** A plank bench with a leaning back, along x; people sit facing +z. */
export function settle(b: Builder, long: number, wood: Finish) {
  for (const s of [-0.09, 0.09]) b.box([0, 0.42, s], [long, 0.045, 0.165], shade(wood, 0.95 + s));
  for (const [y, z] of [[0.62, -0.25], [0.82, -0.31]] as const) b.box([0, y, z], [long, 0.15, 0.03], wood);
  const legs = Math.max(2, Math.round(long / 1.5) + 1);
  for (let i = 0; i < legs; i++) {
    const x = -long / 2 + 0.12 + ((long - 0.24) * i) / (legs - 1);
    b.box([x, 0, 0], [0.07, 0.42, 0.3], shade(wood, 0.8));
    beam(b, [x, 0.05, -0.12], [x, 0.99, -0.34], 0.055, shade(wood, 0.8));
  }
}

/** A trestle table along x. */
export function trestle(b: Builder, long: number, wood: Finish) {
  for (let i = 0; i < 4; i++) b.box([0, 0.72, -0.33 + i * 0.22], [long, 0.045, 0.21], shade(wood, 0.6 + (i % 2) * 0.08));
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) b.box([s * (long / 2 - 0.2), 0, t * 0.3], [0.09, 0.72, 0.09], wood);
    b.box([s * (long / 2 - 0.2), 0.3, 0], [0.05, 0.09, 0.6], wood);
  }
}

export function fireRing(b: Builder, models: Models, random: Random, x = 0, z = 0) {
  b.model(models.firepit, [x, -0.04, z], 1, random() * 6);
  b.box([x, 0.02, z], [0.3, 0.05, 0.3], plain([0.03, 0.027, 0.025], 0.5));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + random();
    b.rod([x + Math.cos(a) * 0.42, 0.04, z + Math.sin(a) * 0.42], [x + Math.cos(a) * 0.05, 0.42, z + Math.sin(a) * 0.05], 0.05, 0.03, 5, { ...log, tint: [0.05, 0.035, 0.028], glow: 0.35 });
  }
}

export function flag(b: Builder, x: number, y: number, z: number, wide: number) {
  // Many narrow strips, so the wind has something to bend.
  const [u0, v0, u1, v1] = pictureOf('flag');
  const pieces = 14;
  const tall = wide / 1.6;
  for (let i = 0; i < pieces; i++) {
    const [a, c] = [i / pieces, (i + 1) / pieces];
    for (const back of [false, true]) {
      const [p, q] = back ? [c, a] : [a, c];
      b.quad([x + p * wide, y, z], [x + q * wide, y, z], [x + q * wide, y + tall, z], [x + p * wide, y + tall, z], { layer: SURFACE.flag, tint: [0.86, 0.86, 0.86] }, [u0 + (u1 - u0) * p, v0, u0 + (u1 - u0) * q, v1]);
    }
  }
}

export function woodpile(b: Builder, x: number, z: number) {
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6 - row; i++) {
      const at = x + (i - (5 - row) / 2) * 0.19;
      b.rod([at, 0.09 + row * 0.165, z - 0.42], [at, 0.09 + row * 0.165, z + 0.42], 0.095, 0.09, 6, log);
    }
  }
}

/** Rough courses of stone, each block laid by hand: a tapering pillar. */
export function pillar(b: Builder, at: Point, tall: number, foot: [number, number], head: [number, number], random: Random) {
  const courses = Math.round(tall / 0.13);
  for (let i = 0; i < courses; i++) {
    const k = i / (courses - 1);
    const [w, d] = [foot[0] + (head[0] - foot[0]) * k, foot[1] + (head[1] - foot[1]) * k];
    const y = at[1] + (tall * i) / courses;
    const h = tall / courses;
    const tone = () => {
      const v = 0.7 + random() * 0.6;
      return stonework([0.18 * v, 0.142 * v, 0.108 * v]);
    };
    b.box([at[0], y, at[2]], [w * 0.93, h, d * 0.93], stonework([0.09, 0.08, 0.07]));
    for (const [long, side] of [[w, 0], [d, 1], [w, 2], [d, 3]] as const) {
      const deep = side % 2 ? w : d;
      b.inner(at, (side * Math.PI) / 2, () => {
        const cuts = [-0.5, -0.5 + 0.22 + random() * 0.16, 0.08 + random() * 0.2, 0.5];
        for (let j = 0; j < 3; j++) {
          const [x0, x1] = [cuts[j]! * long, cuts[j + 1]! * long];
          b.box([(x0 + x1) / 2, y - at[1] + 0.008, deep / 2 - 0.05 + random() * 0.03], [x1 - x0 - 0.016, h - 0.016, 0.12], tone());
        }
      });
    }
  }
}
