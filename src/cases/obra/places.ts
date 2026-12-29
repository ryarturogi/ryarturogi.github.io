/** The landscapes where a building can stand, each one after a place of the Dominican Republic. */
export const PLACES = ["valle-nuevo", "constanza", "rancho-arriba", "mata-grande", "tetero", "samana"] as const;
export type Place = (typeof PLACES)[number];

/** A river, or the sea. `side` is where it lies, as an angle from the front of the house, and `away` the metres to its middle, or to the beach. */
export interface Water {
  kind: "river" | "sea";
  side: number;
  away: number;
  /** Half of the width of a river. */
  wide: number;
  /** Metres of stones, or of sand, on the bank. */
  shoal: number;
}

export interface Scenery {
  /** The mountains far away, in src/assets/oconuco/obra. */
  horizon: string;
  /** Tint of the bare earth. */
  soil: string;
  /** Hue, saturation and light of the grass, how tall it is in metres, and how much of the ground it covers. */
  grass: { hue: number; strong: number; light: number; tall: number; cover: number; tussock?: boolean };
  /** The hills around: how high, how far from the clear ground they start, and in how many metres they rise. */
  relief: { high: number; from: number; deep: number };
  /** The forest on the hills: how much of them it covers, how tall it is, and its colour. */
  woods: { kind: "pine" | "broad" | "palm"; cover: number; tall: number; tint: [hue: number, strong: number, light: number]; floor: string };
  /** The blue of the sky, and how many clouds there are, from -1 to 1. */
  sky: { blue: [number, number, number]; clouds: number };
  /** How tall the mountains far away look. */
  peaks: number;
  /** How many of each plant. */
  pines: number;
  /** Pines that are not grown yet, with branches down to the ground. */
  young: number;
  broad: number;
  bananas: number;
  palms: number;
  boulders: number;
  /** Colours of the stones. */
  stones: string[];
  water?: Water;
  crops?: boolean;
  /** Mist that is always between the trees, from 0 to 1. */
  haze: number;
}

const GREY = ["#8d8a85", "#a8a49b", "#73716f", "#989187"];
const HIGHLAND: [number, number, number] = [0.1, 0.27, 0.72];

export const SCENERY: Record<Place, Scenery> = {
  // High savanna: thick straw-coloured pajón up to a low, dark wall of pines, under a deep blue sky.
  "valle-nuevo": {
    horizon: "valle-nuevo", soil: "#dcc4ac", grass: { hue: 0.118, strong: 0.44, light: 0.21, tall: 0.62, cover: 1.1, tussock: true },
    relief: { high: 9, from: 24, deep: 20 }, woods: { kind: "pine", cover: 1, tall: 8, tint: [0.17, 0.2, 0.33], floor: "#2c3320" }, sky: { blue: HIGHLAND, clouds: -0.75 }, peaks: 1,
    pines: 11, young: 16, broad: 0, bananas: 0, palms: 0, boulders: 8, stones: GREY, haze: 0.16,
  },
  // The farmed valley: rows of vegetables, white greenhouses, and large blue mountains with clouds on top.
  constanza: {
    horizon: "constanza", soil: "#a88a72", grass: { hue: 0.24, strong: 0.55, light: 0.12, tall: 0.18, cover: 0.85 },
    relief: { high: 11, from: 32, deep: 40 }, woods: { kind: "broad", cover: 0.7, tall: 3.6, tint: [0.2, 0.2, 0.36], floor: "#4a5630" }, sky: { blue: [0.18, 0.36, 0.7], clouds: 0.3 }, peaks: 1.75,
    pines: 3, young: 0, broad: 5, bananas: 0, palms: 0, boulders: 0, stones: GREY, crops: true, haze: 0.1,
  },
  // A deep valley of Ocoa: steep green slopes on both sides, and a wide bed of pale stones.
  "rancho-arriba": {
    horizon: "rancho-arriba", soil: "#f4dcc4", grass: { hue: 0.235, strong: 0.62, light: 0.14, tall: 0.26, cover: 1 },
    relief: { high: 27, from: 6, deep: 56 }, woods: { kind: "broad", cover: 1, tall: 5, tint: [0.19, 0.24, 0.42], floor: "#33431f" }, sky: { blue: [0.18, 0.38, 0.76], clouds: 0.05 }, peaks: 1.5,
    pines: 2, young: 0, broad: 16, bananas: 9, palms: 0, boulders: 190, stones: ["#c9c2b4", "#b5afa3", "#d8d1c3", "#a39c90"],
    water: { kind: "river", side: 0.42, away: 7, wide: 1.5, shoal: 4.6 }, haze: 0.06,
  },
  // The river Bao between large boulders, with forest on both banks, where the path to Pico Duarte starts.
  "mata-grande": {
    horizon: "mata-grande", soil: "#e6d3bd", grass: { hue: 0.245, strong: 0.55, light: 0.12, tall: 0.3, cover: 0.95 },
    relief: { high: 25, from: 0, deep: 48 }, woods: { kind: "broad", cover: 1.2, tall: 5.6, tint: [0.2, 0.24, 0.33], floor: "#26351a" }, sky: { blue: [0.16, 0.35, 0.74], clouds: 0.05 }, peaks: 1.2,
    pines: 9, young: 0, broad: 24, bananas: 4, palms: 0, boulders: 260, stones: ["#b49c90", "#a59a92", "#8c8580", "#c2aca0"],
    water: { kind: "river", side: 0.18, away: 6.2, wide: 3.1, shoal: 2.4 }, haze: 0.08,
  },
  // Valle del Tetero: a flat meadow of short dry grass, closed by a wall of tall pines.
  tetero: {
    horizon: "valle-nuevo", soil: "#e2cfb4", grass: { hue: 0.165, strong: 0.42, light: 0.19, tall: 0.15, cover: 1.1 },
    relief: { high: 17, from: 12, deep: 50 }, woods: { kind: "pine", cover: 1.2, tall: 9.5, tint: [0.17, 0.2, 0.36], floor: "#2b341d" }, sky: { blue: HIGHLAND, clouds: -0.5 }, peaks: 1.4,
    pines: 30, young: 9, broad: 0, bananas: 0, palms: 0, boulders: 16, stones: GREY,
    water: { kind: "river", side: -0.45, away: 6.5, wide: 1.15, shoal: 1.3 }, haze: 0.08,
  },
  // Playa Rincón: turquoise water, golden sand, a thick grove of coconut palms, and green hills behind.
  samana: {
    horizon: "samana", soil: "#ffffff", grass: { hue: 0.24, strong: 0.5, light: 0.14, tall: 0.24, cover: 0.55 },
    relief: { high: 20, from: 6, deep: 44 }, woods: { kind: "palm", cover: 1.1, tall: 8, tint: [0.19, 0.26, 0.44], floor: "#2f441f" }, sky: { blue: [0.13, 0.36, 0.8], clouds: -0.1 }, peaks: 1.1,
    pines: 0, young: 0, broad: 8, bananas: 0, palms: 60, boulders: 14, stones: ["#6f6458", "#83786a", "#5d554c", "#75695b"],
    water: { kind: "sea", side: -0.9, away: 3.8, wide: 0, shoal: 5 }, haze: 0.03,
  },
};

export const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export const soft = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((f) => f * f * (3 - 2 * f));
  return (hash(i, j) * (1 - u!) + hash(i + 1, j) * u!) * (1 - v!) + (hash(i, j + 1) * (1 - u!) + hash(i + 1, j + 1) * u!) * v!;
};
export const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** The height of still water, under the ground of the house. */
export const WATER = -0.34;

/** The ground of a landscape, around a house that needs `room` metres free. The camera stays inside `clear`. */
export interface Lie {
  water?: Water;
  relief: Scenery["relief"];
  room: number;
  clear: number;
}

/** What the drawing code of the water has to know: where it lies, where its middle is, and half of its width (0: the sea). */
export const flowOf = ({ water, room }: Pick<Lie, "water" | "room">): [number, number, number, number] =>
  water ? [Math.sin(water.side), Math.cos(water.side), room + water.away, water.wide] : [0, 1, 999, 0];

/** Metres to the water, negative inside it. The same sums are in the drawing code. */
export function toWater(lie: Pick<Lie, "water" | "room">, x: number, z: number) {
  if (!lie.water) return 99;
  const [sin, cos, middle, wide] = flowOf(lie);
  const along = x * cos - z * sin;
  const bank = middle - 1.5 * Math.sin(along * 0.17 + 0.6) - 0.6 * Math.sin(along * 0.43);
  const across = x * sin + z * cos;
  return wide ? Math.abs(across - bank) - wide : bank - across;
}
export const TO_WATER = /* glsl */ `
uniform vec4 flow;
vec2 onBank(vec2 p) { return vec2(p.x * flow.y - p.y * flow.x, dot(p, flow.xy)); }
float toWater(vec2 p) {
  vec2 q = onBank(p);
  float bank = flow.z - 1.5 * sin(q.x * 0.17 + 0.6) - 0.6 * sin(q.x * 0.43);
  return flow.w > 0.0 ? abs(q.y - bank) - flow.w : bank - q.y;
}`;

/** The ground is flat around the house, rolls a little away from it, rises to the hills, and goes down into the water. */
export function heightAt(lie: Lie, x: number, z: number) {
  const { water, relief, room, clear } = lie;
  const q = Math.hypot(x, z);
  const shore = toWater(lie, x, z);
  const sea = water?.kind === "sea";
  const dry = step(sea ? 4 : 2.2, sea ? -4 : -1.6, shore);
  const rolls = step(room, room + 9, q) * (0.5 * (soft(x * 0.16 + 5, z * 0.16) - 0.35) + 0.12 * (soft(x * 0.7, z * 0.7) - 0.5));
  // Ridges go down to the valley, and the water opens its own way between them.
  const from = clear + relief.from + (soft(x * 0.045 + 3, z * 0.045) - 0.5) * 14;
  const ridge = 1 - Math.abs(2 * soft(x * 0.03 + 7, z * 0.03 + 2) - 1);
  const rise = step(from, from + relief.deep, q) * (0.42 + 0.58 * ridge) + 0.12 * step(from, from + 12, q) * (soft(x * 0.11, z * 0.11) - 0.3);
  const hills = relief.high * Math.min(1.15, 0.45 + clear / 75) * Math.max(0, rise) * step(sea ? 4 : 3, sea ? 34 : 21, shore);
  return 0.03 * (soft(x * 1.3, z * 1.3) - 0.5) + rolls * step(0, 7, shore) + hills - dry * (sea ? 1.5 : 1.05);
}
