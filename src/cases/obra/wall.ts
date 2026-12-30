import { Matrix4, Quaternion, Vector3 } from "three";
import { isModern, type Design, type Wall as WallName } from "./design";
import { domeSizes, LIFT, shapeOf } from "./view";

/** A hole in a side of the wall. Distances are in metres, from its centre and from the ground. */
export interface Opening {
  s: number;
  /** Half of its width at a height, or 0 where there is wall. */
  half: (y: number) => number;
  /** How far a point is from the edge; negative inside the hole. */
  distance: (x: number, y: number) => number;
  /** Half of the width where people can walk through, when it is a door. */
  door?: number;
}

/** Metres from the outside of a wall to the plaster of its room. Thicker pieces take more. */
export const LINING: Record<WallName, number> = { superadobe: 0.45, coB: 0.41, piedra: 0.37, adobe: 0.3, madera: 0.3, quincha: 0.3 };

/** One side of the building. `s` goes along it and `c` up the wall, which leans in a dome. */
export interface Side {
  /** First and last `s` at a height. */
  limits: (c: number) => [number, number];
  /** Metres in one step of `s` at a height. */
  metres: (c: number) => number;
  /** Point of the outer face, with x along the wall, y up and z outwards. */
  frame: (s: number, c: number) => Matrix4;
  height: (c: number) => number;
  openings: Opening[];
  /** It has no corners: the end meets the beginning. */
  round?: boolean;
  /** Where it starts and ends, when that is not the ground and the top of the whole wall. */
  low?: number;
  top?: number;
}

export interface Wall {
  sides: Side[];
  /** Length of the wall from the ground to its highest point. */
  top: number;
  /** Where the wall starts, over the base of an oven. */
  from: number;
  /** Metres to another part of the house, negative inside it. The wall stops there, so that one can walk from part to part. */
  within?: (at: Vector3) => number;
  /** Metres from the axis of a dome to a surface that is `inset` metres inside its wall, `x` metres to the side and at a height. */
  skin?: (x: number, y: number, inset: number) => number;
  /** The arch at the front of this dome needs its own pieces. */
  dome?: Dome;
}

/** Doors have two leaves in the middle, or one when they are narrow. The other panes do not move. */
export const passage = (half: number, panes: number) => (panes <= 2 ? half : (2 * half) / panes);

const arch = (s: number, half: number, straight: number, from = 0, panes = 2): Opening => ({
  s,
  door: passage(half, panes),
  half: (y) => (y < from || y > straight + half ? 0 : y < straight ? half : Math.sqrt(half ** 2 - (y - straight) ** 2)),
  distance: (x, y) => Math.hypot(x, Math.max(0, y - straight)) - half,
});
const porthole = (s: number): Opening => ({
  s,
  half: (y) => Math.sqrt(Math.max(0, ROUND ** 2 - (y - SILL) ** 2)),
  distance: (x, y) => Math.hypot(x, y - SILL) - ROUND,
});
const square = (s: number, half: number, from: number, to: number, panes = 0): Opening => ({
  s,
  door: panes ? passage(half, panes) : undefined,
  half: (y) => (y > from && y < to ? half : 0),
  distance: (x, y) => Math.max(Math.abs(x) - half, from - y, y - to),
});

export const ROUND = 0.36;
/** Height of the middle of a window. */
export const SILL = 1.45;
export const DOOR = { half: 0.56, straight: 1.45 };
export const CABIN_DOOR = { half: 0.86, top: 2.2 };
export const SLOPE = 0.62;
/** Angles of the round windows, from the door. */
export const roundWindows = (windows: number) => [0.98, -0.98, 1.96, -1.96].slice(0, windows);

const basis = (right: Vector3, up: Vector3, out: Vector3, at: Vector3) => new Matrix4().makeBasis(right, up, out).setPosition(at);

/** A round wall that closes at the top, as an arch turned around its centre. */
function round(radius: number, lean: number, from: number, openings: Opening[], centre: [number, number] = [0, 0], turn = 0): Wall {
  const bow = radius * lean;
  const off = bow - radius;
  const top = Math.acos(off / bow) * bow;
  const place = new Matrix4().makeRotationY(turn).setPosition(centre[0], 0, centre[1]);
  const across = (c: number) => Math.max(0.02, bow * Math.cos(c / bow) - off);
  return {
    from,
    top,
    skin: (x, y, inset) => Math.sqrt(Math.max(0, (Math.sqrt(Math.max(0, (bow - inset) ** 2 - (Math.max(0, y) - from) ** 2)) - off) ** 2 - x * x)),
    sides: [{
      round: true,
      top,
      openings,
      limits: () => [-Math.PI, Math.PI],
      metres: across,
      height: (c) => from + bow * Math.sin(c / bow),
      frame: (s, c) => {
        const [sin, cos] = [Math.sin(s), Math.cos(s)];
        const [rise, out] = [Math.sin(c / bow), Math.cos(c / bow)];
        const q = across(c);
        return place.clone().multiply(basis(new Vector3(cos, 0, -sin), new Vector3(-sin * rise, out, -cos * rise), new Vector3(sin * out, rise, cos * out), new Vector3(sin * q, from + bow * rise, cos * q)));
      },
    }],
  };
}

export const windowPlace = (halfWidth: number) => (halfWidth + CABIN_DOOR.half) / 2 + 0.05;
export const WINDOW = { from: 0.72, to: 2.12 };
export const windowHalf = (halfWidth: number) => Math.min(0.95, halfWidth * 0.27);

function straight([halfWidth, halfDepth, eaves]: [number, number, number], windows: number): Wall {
  const x = windowPlace(halfWidth);
  const door = square(0, CABIN_DOOR.half, -1, CABIN_DOOR.top, 2);
  const pane = (s: number, half: number) => square(s, half, WINDOW.from, WINDOW.to);
  const front = windows >= 2 ? [door, pane(x, windowHalf(halfWidth)), pane(-x, windowHalf(halfWidth))] : [door];
  const end = windows >= 4 ? [pane(0, 0.55)] : [];
  const side = (turn: number, half: number, away: number, openings: Opening[], gable: boolean): Side => {
    const spin = new Matrix4().makeRotationY(turn);
    return {
      openings,
      limits: (c) => {
        // The last course stays under the roof.
        const reach = gable && c > eaves - 0.1 ? Math.max(0, half - (c + 0.1 - eaves) / SLOPE) : c > eaves - 0.05 ? 0 : half;
        return [-reach, reach];
      },
      metres: () => 1,
      height: (c) => c,
      frame: (s, c) => spin.clone().multiply(new Matrix4().makeTranslation(s, c, away)),
    };
  };
  return {
    from: 0,
    top: eaves + halfDepth * SLOPE,
    sides: [
      side(0, halfWidth, halfDepth, front, false),
      side(Math.PI / 2, halfDepth, halfWidth, end, true),
      side(Math.PI, halfWidth, halfDepth, [], false),
      side(-Math.PI / 2, halfDepth, halfWidth, end, true),
    ],
  };
}

export const OVEN_BASE = 0.82;
/** The arch of a dome, against its radius: 1 is half a ball, and more is taller. */
const DOME_LEAN = 1.42;

/** The arches of the joined domes, which are higher than a door. */
export interface Dome { centre: [number, number]; radius: number; turn: number; half: number; straight: number; leaves: number }
const LOW_LEAN = 1.15;
/** The vault that joins the middle dome with each side one: half of its width, and the height where it starts to bend. */
export const VAULT = { half: 0.6, straight: 1.3 };
/** Metres to the way through that vault, negative inside it. */
const toVault = ({ centre: [x, z] }: Dome) => {
  const long = Math.hypot(x, z);
  return (at: Vector3) => {
    const along = (at.x * x + at.z * z) / long;
    const across = (at.x * z - at.z * x) / long;
    return Math.max(Math.hypot(across, Math.max(0, at.y - VAULT.straight)) - VAULT.half, -along, along - long);
  };
};
export function domesOf({ size }: Design): Dome[] {
  const [middle, side] = domeSizes(size);
  const x = middle + side * 0.72;
  return [
    { centre: [0, 0], radius: middle, turn: 0, half: 1.12, straight: 1.12, leaves: 4 },
    ...[1, -1].map((sign): Dome => ({ centre: [sign * x, side * 0.12], radius: side, turn: sign * 0.3, half: 0.74, straight: 1.02, leaves: 2 })),
  ];
}

/** Several parts of a house as one wall. */
export const joined = (walls: Wall[]): Wall => ({ from: 0, top: Math.max(...walls.map(({ top }) => top)), sides: walls.flatMap(({ sides, top }) => sides.map((side) => ({ top, ...side }))) });

function joinedDomes(design: Design): Wall[] {
  const domes = domesOf(design);
  const vaults = domes.slice(1).map(toVault);
  const middle = round(domes[0]!.radius, LOW_LEAN, 0, []).skin!;
  return domes.map((dome) => ({ dome, ...dome })).map(({ dome, centre, radius, turn, half, straight: high }) => ({
    dome,
    ...round(radius, LOW_LEAN, 0, [arch(0, half, high, 0, dome.leaves), ...(turn ? [porthole(Math.sign(turn) * 1.35)] : [])], centre, turn),
    // The domes at the sides stop at the wall of the middle one, which is seen from their rooms.
    within: (at) => Math.min(...vaults.map((vault) => vault(at)), centre === domes[0]!.centre ? 9 : Math.hypot(at.x, at.z) - middle(0, at.y, 0.3)),
  }));
}

/** A box with a flat top. `front` are its openings at the front and `ends` at the right. */
function box(halfWidth: number, halfDepth: number, high: number, [x, z]: [number, number], front: Opening[], right: Opening[] = [], left: Opening[] = [], low = 0): Wall {
  const side = (turn: number, half: number, away: number, openings: Opening[]): Side => {
    const spin = new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(turn));
    return { openings, low, top: high, limits: () => [-half, half], metres: () => 1, height: (c) => c, frame: (s, c) => spin.clone().multiply(new Matrix4().makeTranslation(s, c, away)) };
  };
  return { from: 0, top: high, sides: [side(0, halfWidth, halfDepth, front), side(Math.PI / 2, halfDepth, halfWidth, right), side(Math.PI, halfWidth, halfDepth, []), side(-Math.PI / 2, halfDepth, halfWidth, left)] };
}

/** The straight house: a tall block of earth, and a long low one with a front of glass. */
export function blocksOf(design: Design) {
  const [a, b, high] = shapeOf(design);
  const tower = Math.min(1.9, a * 0.32);
  const half = (2 * a - 2 * tower - 0.75) / 2;
  const glass = { half, x: a - 0.5 - half, from: 0.08, to: 2.5, panes: Math.max(4, 2 * Math.round(half / 0.85)) };
  // A door joins the tall block and the long one, in the middle of the house.
  return { a, b, high, tower: { x: -a + tower, z: 0.45, half: tower, deep: b + 0.35, high: 3.75, door: { half: 0.5, to: 2.15 } }, glass, side: Math.min(1.1, b * 0.45) };
}
function blocks(design: Design): Wall[] {
  const { a, b, high, tower, glass, side } = blocksOf(design);
  const inTower = (at: Vector3) => Math.max(Math.abs(at.x - tower.x) - tower.half, Math.abs(at.z - tower.z) - tower.deep) + 0.45;
  return [
    box(tower.half, tower.deep, tower.high, [tower.x, tower.z], [], [square(tower.z, tower.door.half, -1, tower.door.to, 1)], [square(0, 0.4, 1.1, 3)]),
    { ...box(a, b, high, [0, 0], [square(glass.x, glass.half, glass.from, glass.to, glass.panes)], [square(0, side, 0.75, glass.to)]), within: inTower },
  ];
}

/** The curved house. The outline is an oval with a rounder front; `s` is measured in metres along it. */
export const ovalAt = ([a, b]: readonly number[], angle: number): [number, number] => [a! * Math.sin(angle), b! * Math.cos(angle) + b! * 0.18 - b! * 0.4 * Math.sin(angle) ** 2];
export const OVAL_GLASS = { from: 0.08, to: 2.35 };
export function ovalOf(design: Design) {
  const shape = shapeOf(design);
  const steps = 360;
  const points = Array.from({ length: steps + 1 }, (_, i) => ovalAt(shape, (i / steps) * 2 * Math.PI - Math.PI));
  const along = [0];
  for (let i = 1; i <= steps; i++) along.push(along[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  const long = along[steps];
  const frame = (s: number, c: number) => {
    const d = (((s + long! / 2) % long!) + long!) % long!;
    let i = along.findIndex((other) => other >= d);
    i = Math.max(1, i);
    const t = (d - along[i - 1]!) / (along[i]! - along[i - 1]!);
    const [p, q] = [points[i - 1], points[i]];
    const right = new Vector3(q![0] - p![0], 0, q![1] - p![1]).normalize();
    return basis(right, new Vector3(0, 1, 0), new Vector3(-right.z, 0, right.x), new Vector3(p![0] + (q![0] - p![0]) * t, c, p![1] + (q![1] - p![1]) * t));
  };
  const glass = Math.min(2.7, shape[0] * 0.5);
  const portholes = [glass + 1.25, glass + 2.7].filter((s) => s < long! / 2 - 1).flatMap((s) => [s, -s]);
  return { shape, long, frame, glass, portholes, panes: 2 * Math.round(glass / 0.85) };
}
function oval(design: Design): Wall[] {
  const { long, frame, glass, panes, portholes, shape } = ovalOf(design);
  return [{
    from: 0, top: shape[2],
    sides: [{ round: true, limits: () => [-long! / 2, long! / 2], metres: () => 1, height: (c) => c, frame, openings: [square(0, glass, OVAL_GLASS.from, OVAL_GLASS.to, panes), ...portholes.map(porthole)] }],
  }];
}

/** The house with two floors: earth below, and wood above that comes forward. */
export function floorsOf(design: Design) {
  const [a, b, eaves] = shapeOf(design);
  const glass = { half: a * 0.42, x: a * 0.46, from: 0.08, to: 2.35 };
  return { a, b, eaves, glass, door: { x: -a * 0.5, half: 0.55, to: 2.2 }, upper: { half: Math.min(1.5, a * 0.42), from: LIFT + 0.12, to: LIFT + 2.15 } };
}
function floors(design: Design): Wall[] {
  const { a, b, eaves, glass, door, upper } = floorsOf(design);
  const above = straight([a, b, eaves], 0);
  const windows = [[square(0, upper.half, upper.from, upper.to, 4)], [square(0, 0.6, LIFT + 0.8, LIFT + 2)], [], [square(0, 0.6, LIFT + 0.8, LIFT + 2)]];
  return [
    box(a, b, LIFT - 0.1, [0, 0], [square(glass.x, glass.half, glass.from, glass.to, 4), square(door.x, door.half, -1, door.to, 1)], [square(0, 0.7, 0.8, 2.2)], [square(0, 0.7, 0.8, 2.2)]),
    { ...above, sides: above.sides.map((side, i) => ({ ...side, low: LIFT, openings: windows[i]! })) },
  ];
}

/** How many panes a wide window of the garden or the terrace has. */
export const panesOf = (half: number) => Math.max(2, 2 * Math.round(half / 0.9));

/** The house around a garden: two wings and a back, open to the sky in the middle and to the front. */
export function patioOf(design: Design) {
  const [a, b, high] = shapeOf(design);
  return { a, b, high, half: a * 0.36, back: -b * 0.3, from: 0.08, to: 2.35 };
}
function patio(design: Design): Wall[] {
  const { a, b, high, half, back, from, to } = patioOf(design);
  const outer = box(a, b, high, [0, 0], [square(0, half - 0.07, -9, 99, 1)], [square(0, 0.8, 0.8, 2.2)], [square(0, 0.8, 0.8, 2.2)]);
  const deep = (b - back) / 2;
  // These look at the garden: the left wing, the right one, and the back.
  const inner = (turn: number, x: number, z: number, reach: number): Side => {
    const place = new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
    return { low: 0, top: high, limits: () => [-reach, reach], metres: () => 1, height: (c) => c, frame: (s, c) => place.clone().multiply(new Matrix4().makeTranslation(s, c, 0)), openings: [square(0, reach - 0.75, from, to, panesOf(reach))] };
  };
  const middle = (b + back) / 2;
  return [{ ...outer, sides: [...outer.sides, inner(Math.PI / 2, -half, middle, deep), inner(-Math.PI / 2, half, middle, deep), inner(0, 0, back, half)] }];
}

/** The house with a terrace: the rooms above take the left half, and the rest of the roof is a floor. */
export function terraceOf(design: Design) {
  const [a, b, top] = shapeOf(design);
  const half = a * 0.47;
  const glass = { half: a * 0.4, x: a * 0.48, from: 0.08, to: 2.35, panes: Math.max(4, panesOf(a * 0.4)) };
  return { a, b, top, glass, door: { x: -a * 0.42, half: 0.55, to: 2.2 }, upper: { half, x: -a + half, z: -b * 0.12, deep: b * 0.88 }, high: { from: LIFT + 0.12, to: LIFT + 2.2 } };
}
function terrace(design: Design): Wall[] {
  const { a, b, top, glass, door, upper, high } = terraceOf(design);
  return [
    box(a, b, LIFT - 0.05, [0, 0], [square(glass.x, glass.half, glass.from, glass.to, glass.panes), square(door.x, door.half, -1, door.to, 1)], [square(0, 0.7, 0.8, 2.2)], [square(0, 0.7, 0.8, 2.2)]),
    box(upper.half, upper.deep, top, [upper.x, upper.z], [square(upper.half * 0.42, 0.62, LIFT + 0.75, high.to)], [square(0, upper.deep * 0.55, high.from, high.to, 4)], [square(0, 0.6, LIFT + 0.8, LIFT + 2)], LIFT),
  ];
}

/** The parts of a house of today, each with its own drawings. */
export function partsOf(design: Design): Wall[] {
  if (design.kind === "domes") return joinedDomes(design);
  if (design.kind === "flat") return blocks(design);
  if (design.kind === "curve") return oval(design);
  if (design.kind === "patio") return patio(design);
  if (design.kind === "terrace") return terrace(design);
  return floors(design);
}

/** Metres from the outer face of the building to a point of the ground, negative inside. */
export function awayFrom(design: Design): (x: number, z: number) => number {
  const [a, b] = shapeOf(design);
  if (design.kind === "dome") return (x, z) => Math.hypot(x, z) - a;
  if (design.kind === "oven") return (x, z) => Math.hypot(x, z) - a - 0.24;
  if (design.kind === "domes") return (x, z) => Math.min(...domesOf(design).map(({ centre, radius }) => Math.hypot(x - centre[0], z - centre[1]) - radius));
  if (design.kind === "curve") return (x, z) => { const [dx, dz] = [x / a, (z + b * 0.05) / (b * 1.05)]; return (Math.hypot(dx, dz) - 1) * b; };
  return (x, z) => { const [dx, dz] = [Math.abs(x) - a, Math.abs(z) - b]; return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0); };
}

export function wallOf(design: Design): Wall {
  const shape = shapeOf(design);
  if (isModern(design.kind)) return joined(partsOf(design));
  if (design.kind === "cabin") return straight(shape, design.windows);
  if (design.kind === "oven") return round(shape[0], 1.04, OVEN_BASE, [arch(0, shape[0] * 0.5, OVEN_BASE + 0.02, OVEN_BASE)]);
  return round(shape[0], DOME_LEAN, 0, [arch(0, DOOR.half, DOOR.straight), ...roundWindows(design.windows).map(porthole)]);
}

/** A bag, a brick, a stone or a plank, in metres. */
export interface Piece {
  length: number;
  height: number;
  depth: number;
  /** How much each one differs from the next, from 0 to 1. */
  loose: number;
}

export interface Placed {
  matrix: Matrix4;
  /** The moment it is laid: metres of wall that must be ready before. */
  key: number;
}

/** Numbers that look random and are always the same, so every visit shows the same building. */
export function dice(seed: number) {
  let state = seed * 2654435761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lengths of a side that are wall at this height, between its openings. */
export function spansOf(side: Side, c: number, height: number): [number, number][] {
  const metres = side.metres(c);
  const y = side.height(c);
  let spans: [number, number][] = [side.limits(c)];
  for (const opening of side.openings) {
    const half = Math.max(...[-0.35, 0, 0.35].map((part) => opening.half(y + part * height))) / metres;
    if (half <= 0) continue;
    spans = spans.flatMap(([a, b]): [number, number][] => [[a, Math.min(b, opening.s - half)], [Math.max(a, opening.s + half), b]]);
  }
  return spans.filter(([a, b]) => (b - a) * metres > 0.04);
}

/** Lays the pieces one course over the other, with the joints of each course over the middle of the pieces below. */
export function layCourses(wall: Wall, piece: Piece, seed = 7): Placed[] {
  const random = dice(seed);
  const placed: Placed[] = [];
  const turn = new Quaternion();
  const axis = new Vector3();
  const courses = Math.floor(wall.top / piece.height);
  for (let course = 0; course < courses; course++) {
    const c = (course + 0.5) * piece.height;
    wall.sides.forEach((side, index) => {
      const metres = side.metres(c);
      // A dome stays open at the top, for the round window.
      if (c < (side.low ?? 0) || c > (side.top ?? wall.top) || (side.round && metres < piece.length * 0.42)) return;
      for (const [a, b] of spansOf(side, c, piece.height)) {
        const count = Math.max(1, Math.round(((b - a) * metres) / piece.length));
        const cuts = course % 2 && count > 1 ? [0, ...Array.from({ length: count }, (_, i) => (i + 0.5) / count), 1] : Array.from({ length: count + 1 }, (_, i) => i / count);
        // Hands do not cut every piece to the same length.
        for (let i = 1; i < cuts.length - 1; i++) cuts[i]! += ((random() - 0.5) * 0.5 * Math.min(1, piece.loose)) / count;
        for (let i = 1; i < cuts.length; i++) {
          const middle = a + (b - a) * ((cuts[i]! + cuts[i - 1]!) / 2);
          const length = (cuts[i]! - cuts[i - 1]!) * (b - a) * metres;
          axis.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
          turn.setFromAxisAngle(axis, (random() - 0.5) * 0.16 * piece.loose);
          const matrix = side.frame(middle, c)
            .multiply(new Matrix4().makeTranslation(0, 0, -piece.depth / 2 + (random() - 0.5) * 0.05 * piece.loose))
            .multiply(new Matrix4().makeRotationFromQuaternion(turn))
            .scale(new Vector3((length / piece.length) * 1.02, 1 + (random() - 0.5) * 0.12 * piece.loose, 1));
          const around = (index + (middle - side.limits(c)[0]) / Math.max(1e-3, side.limits(c)[1] - side.limits(c)[0])) / wall.sides.length;
          if (wall.within && wall.within(new Vector3().setFromMatrixPosition(matrix)) < 0) continue;
          placed.push({ matrix, key: c + around * piece.height });
        }
      }
    });
  }
  return placed;
}

/** Distance from a point of the wall to the nearest opening of its side. */
export const toOpening = (side: Side, s: number, c: number) =>
  Math.min(9, ...side.openings.map((opening) => opening.distance((s - opening.s) * side.metres(c), side.height(c))));
