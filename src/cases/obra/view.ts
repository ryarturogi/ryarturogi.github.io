import { isModern, type Design, type Kind, type Wall } from "./design";
import type { Place } from "./places";

/** Everything that changes from one frame to the next. */
export interface View {
  design: Design;
  place: Place;
  /** Each part of the work, from 0 (nothing) to 1 (finished). */
  footing: number;
  rise: number;
  coat: number;
  roof: number;
  /** The pole, the ladder: what stays only while people work. */
  tools: number;
  /** 0 morning, 0.5 afternoon, 1 sunset, 1.6 night. */
  hour: number;
  /** Light inside, 0 to 1. */
  glow: number;
  /** Camera around the building, in radians. */
  turn: number;
  tilt: number;
  zoom: number;
  /** Where the building stands on the screen, from -1 to 1. */
  shiftX: number;
  shiftY: number;
  /** While the visitor changes the size, how much of the new one is shown. */
  stretch?: number;
  /** The visitor goes around in the scene, with their own eyes. */
  tour?: Eyes;
}

/** What a visitor sees who can go anywhere. */
export interface Eyes {
  eye: Vector;
  /** Where they look, in radians: around, and up. */
  yaw: number;
  pitch: number;
  /** How much closer things look: 1 is with bare eyes. */
  lens: number;
  /** How far the doors are open, and how much of the light of a room there is, from 0 to 1. */
  open: number;
  inside: number;
  /** The lamp of the room. */
  lamp: Vector;
}

/** A house in its landscape. */
export type Scene = Pick<View, "place" | "design">;

export type Vector = [number, number, number];

/** How much clay covers a finished wall. The rest shows how it was made. */
const FINISHED_COAT: Record<Wall, number> = { superadobe: 1, quincha: 1, coB: 1, adobe: 0, madera: 0, piedra: 0 };

/** A house of today is always plastered. */
export const coatOf = ({ kind, wall }: Design) => (isModern(kind) ? 1 : FINISHED_COAT[wall]);

export const LENS = 2.6;

/** Height of the upper floor of a house with two. */
export const LIFT = 2.95;
/** Radius of the middle dome, and of the one at each side. */
export const domeSizes = (size: number): [number, number] => [Math.sqrt((size * 0.5) / Math.PI) + 0.32, Math.sqrt((size * 0.25) / Math.PI) + 0.28];

/** Measures of the building in metres. */
export function shapeOf({ kind, size }: Design): Vector {
  if (kind === "dome") return [Math.sqrt(size / Math.PI) + 0.34, 0, 0];
  if (kind === "oven") return [size / 200, 0, 0];
  if (kind === "domes") {
    const [middle, side] = domeSizes(size);
    return [middle + side * 1.72, middle, 0];
  }
  if (kind === "flat") return [Math.sqrt(size * 1.9) / 2, size / Math.sqrt(size * 1.9) / 2, 2.85];
  // An oval holds less than its box.
  if (kind === "curve") return [Math.sqrt(size * 1.7 * 1.27) / 2 + 0.2, Math.sqrt((size * 1.27) / 1.7) / 2 + 0.2, 2.75];
  // The two floors are the same size.
  if (kind === "loft") return [Math.sqrt((size / 2) * 1.5) / 2 + 0.2, Math.sqrt(size / 2 / 1.5) / 2 + 0.2, LIFT + 2.5];
  // A quarter of the box is the garden, which is not counted.
  if (kind === "patio") { const b = Math.sqrt(size / 3.58); return [b * 1.15, b, 2.8]; }
  // The rooms above take a bit less than half of the floor below.
  if (kind === "terrace") { const b = Math.sqrt(size / (4 * 1.6 * 1.42)); return [b * 1.6, b, LIFT + 2.75]; }
  const width = Math.sqrt(size * 1.45);
  return [width / 2 + 0.3, size / width / 2 + 0.3, 2.75];
}

/** Where one looks at a building from. A garden is seen from higher, and from the front. */
export const restOf = (kind: Kind) => (kind === "patio" ? { turn: 0.24, tilt: 0.36 } : { turn: 0.5, tilt: 0.12 });

/** Half of the space that the building takes on each side, and its height. */
export function boundsOf(design: Design): { wide: number; high: number } {
  const [a, b, h] = shapeOf(design);
  if (design.kind === "dome") return { wide: a + 0.9, high: a * 1.42 };
  if (design.kind === "oven") return { wide: a + 0.5, high: 0.85 + a * 1.5 };
  if (design.kind === "domes") return { wide: a + 0.3, high: b * 1.14 + 0.4 };
  if (design.kind === "flat") return { wide: Math.hypot(a, b) * 0.9 + 0.5, high: 4 };
  if (design.kind === "patio") return { wide: Math.hypot(a, b) * 0.86 + 0.5, high: 4.9 };
  if (design.kind === "terrace") return { wide: Math.hypot(a, b) * 0.86 + 1, high: 6.2 };
  if (design.kind === "curve") return { wide: a + 1.7, high: 4.6 };
  return { wide: Math.hypot(a, b) * 0.86 + 0.9, high: h + b * 0.62 + 0.4 };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Vector, b: Vector, t: number): Vector => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const unit = ([x, y, z]: Vector): Vector => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

const HOURS: { at: number; sun: Vector; colour: Vector; sky: Vector; night: number }[] = [
  { at: 0, sun: [-0.75, 0.5, 0.62], colour: [2.9, 2.35, 1.75], sky: [0.62, 0.74, 0.92], night: 0 },
  { at: 0.5, sun: [-0.5, 0.85, 0.6], colour: [3.1, 2.75, 2.25], sky: [0.66, 0.82, 1.05], night: 0 },
  { at: 1, sun: [-0.92, 0.26, 0.42], colour: [3.2, 1.72, 0.85], sky: [0.56, 0.5, 0.62], night: 0.12 },
  { at: 1.6, sun: [-0.5, 0.7, 0.5], colour: [0.8, 1.05, 1.6], sky: [0.2, 0.28, 0.5], night: 1 },
];

export function lightAt(hour: number) {
  const next = Math.max(1, HOURS.findIndex(({ at }) => at >= hour));
  const [a, b] = [HOURS[next - 1], HOURS[next]];
  const t = Math.min(1, Math.max(0, (hour - a!.at) / (b!.at - a!.at)));
  return { sun: unit(blend(a!.sun, b!.sun, t)), colour: blend(a!.colour, b!.colour, t), sky: blend(a!.sky, b!.sky, t), night: mix(a!.night, b!.night, t) };
}

/** Metres from the camera to a building that is seen whole. */
export const distanceTo = (design: Design) => cameraAt({ design, turn: 0, tilt: 0, zoom: 1 }, 1, 1).distance;

/** Half of the height that bare eyes see one metre away. A phone held upright shows more of it. */
export const sightOf = (width: number, height: number) => (height > width ? 0.95 : 0.62);

/** Where the camera stands, for a canvas of this size. */
export function cameraAt({ design, turn, tilt, zoom }: Pick<View, "design" | "turn" | "tilt" | "zoom">, width: number, height: number) {
  const { wide, high } = boundsOf(design);
  const short = Math.min(width, height);
  const middle = high * 0.46;
  // Far enough to fit the building in the narrow side, leaving some land around it.
  // A house with a roof is seen from lower down, so that the porch shows.
  const lift = design.kind === "dome" || design.kind === "oven" ? tilt : tilt * 0.45;
  const distance = (LENS * Math.max((wide * short) / width, (high * 0.62 * short) / height) * 1.28 + wide * 0.6) / zoom;
  const eye: Vector = [
    Math.sin(turn) * Math.cos(lift) * distance,
    Math.max(0.35, middle + Math.sin(lift) * distance),
    Math.cos(turn) * Math.cos(lift) * distance,
  ];
  return { eye, aim: [0, middle, 0] as Vector, distance };
}
