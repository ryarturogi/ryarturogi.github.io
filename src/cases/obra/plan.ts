import { Vector3 } from "three";
import { isModern, type Design } from "./design";
import { LIFT, shapeOf } from "./view";
import { awayFrom, blocksOf, domesOf, LINING, partsOf, patioOf, terraceOf, VAULT, wallOf, type Side } from "./wall";

/** A round thing that nobody walks through, while their feet are between two heights. */
export interface Post {
  x: number;
  z: number;
  r: number;
  low: number;
  high: number;
}

/** A way through a wall. `out` is where its outer face looks, and `half` is half of the free width. */
export interface Door {
  x: number;
  z: number;
  out: [number, number];
  half: number;
  floor: number;
}

export type Use = "sleep" | "live" | "cook";
type WallName = "back" | "left" | "right";

/** A room, or a part of a large one. `w` and `d` are half of what is free between its walls. */
export interface Room {
  x: number;
  z: number;
  w: number;
  d: number;
  floor: number;
  /** Height of the ceiling over the floor. */
  high: number;
  use: Use;
  /** The sides that have a wall, where things can stand. */
  walls: WallName[];
}

export interface Plan {
  posts: Post[];
  doors: Door[];
  /** Points of the glass that comes down to the floor. */
  panes: [x: number, z: number, floor: number][];
  /** Points of every window, at the height of the eyes. */
  windows: [x: number, z: number, floor: number][];
  rooms: Room[];
  /** The heights where one can stand at a point, besides the land outside. */
  floorsAt: (x: number, z: number) => number[];
  isInside: (x: number, z: number) => boolean;
  /** Where one arrives upstairs, and where one looks. */
  upstairs: { x: number; z: number; yaw: number } | null;
}

const GROUND = 0.1;
export const UPPER = LIFT + 0.07;
/** Heights of a body that must fit through a door. */
const BODY = [0.35, 1, 1.5];
/** Where the eyes are, with a bit more. Away from a door they do not touch a wall that leans over the room. */
const HEAD = 1.72;
/** Free space around the head: less in a very small house. */
const roomyIn = ({ size }: Design) => (size < 15 ? 0.05 : 0.15);
/** Metres at each side of the middle of a door that stay free. */
const WAY = 0.42;
/** Half of a wall, of its edge over a low door, and metres between two points of it. */
const [THICK, OVERHEAD, STEP] = [0.2, 0.1, 0.12];

const split = (room: Omit<Room, "use" | "walls">, uses: Use[]): Room[] => {
  const w = room.w / uses.length;
  return uses.map((use, i) => ({
    ...room, use, w: w - (uses.length > 1 ? 0.1 : 0), x: room.x - room.w + w * (2 * i + 1),
    walls: ["back", ...(i ? [] : ["left" as const]), ...(i === uses.length - 1 ? ["right" as const] : [])],
  }));
};

function roomsOf(design: Design): Room[] {
  const [a, b, high] = shapeOf(design);
  const ground = { floor: GROUND, z: 0, x: 0 };
  const whole = { ...ground, w: a - 0.5, d: b - 0.5 };
  const halves = (uses: Use[]) => (a > 2.6 ? uses : uses.slice(-1));
  switch (design.kind) {
    case "dome": {
      const q = (a - 0.45) * 0.7;
      return [{ ...ground, w: q, d: q, high: 2.5, use: "sleep", walls: ["back", "left", "right"] }];
    }
    case "domes":
      return domesOf(design).map(({ centre: [x, z], radius }, i) => {
        const q = (radius - 0.45) * 0.7;
        return { ...ground, x, z, w: q, d: q, high: 2.3, use: i ? "sleep" : "live", walls: i ? ["back", i === 1 ? "right" : "left"] : ["back"] };
      });
    case "flat": {
      const { tower } = blocksOf(design);
      const from = tower.x + tower.half + 0.15;
      return [
        { ...ground, x: tower.x, z: tower.z, w: tower.half - 0.5, d: tower.deep - 0.5, high: tower.high, use: "sleep", walls: ["back", "left"] },
        ...split({ ...whole, x: (from + a - 0.5) / 2, w: (a - 0.5 - from) / 2, high }, ["live", "cook"]),
      ];
    }
    case "curve":
      return split({ ...ground, z: -b * 0.08, w: a * 0.72 - 0.4, d: b * 0.6 - 0.4, high }, a > 4 ? ["sleep", "live", "cook"] : ["sleep", "cook"]);
    case "loft":
      return [
        ...split({ ...whole, high: LIFT - 0.15 }, ["cook", "live"]),
        ...split({ ...whole, floor: UPPER, high: 2.6 }, ["sleep", "sleep"]),
      ];
    case "patio": {
      const { half, back } = patioOf(design);
      const wing = { ...ground, w: (a - half) / 2 - 0.5, d: b - 0.5, high };
      return [
        { ...wing, x: -(a + half) / 2, use: "sleep", walls: ["back", "left"] },
        { ...wing, x: (a + half) / 2, use: "sleep", walls: ["back", "right"] },
        ...split({ ...ground, w: half - 0.2, z: (back - b) / 2, d: (b + back) / 2 - 0.5, high }, ["live", "cook"]).map((room) => ({ ...room, walls: ["back" as const] })),
      ];
    }
    case "terrace": {
      const { upper } = terraceOf(design);
      return [
        ...split({ ...whole, high: LIFT - 0.15 }, ["cook", "live"]),
        { x: upper.x, z: upper.z, w: upper.half - 0.5, d: upper.deep - 0.5, floor: UPPER, high: 2.6, use: "sleep", walls: ["back", "left"] },
      ];
    }
    case "cabin":
      return split({ ...whole, high: high - 0.1 }, halves(["cook", "sleep"]));
    default:
      return [];
  }
}

/** How far up the wall a height is. */
function along(side: Side, top: number, y: number) {
  let c = side.low ?? 0;
  while (side.height(c) < y && c < top) c += 0.02;
  return c;
}

/** The deck and the stairs of the houses with two floors. */
function deckOf(design: Design) {
  if (design.kind !== "loft" && design.kind !== "terrace") return null;
  const [a, b] = shapeOf(design);
  const front = design.kind === "loft" ? b + 1.52 : b + 1.15;
  const head = design.kind === "loft" ? b + 1.1 : front - 0.5;
  return { a, b, front, head, foot: head - 15 * 0.27 };
}

/** Both ends of the two vaults between the domes. */
function passagesOf(design: Design): Door[] {
  const [first, ...others] = domesOf(design);
  const { radius } = first!;
  return others.flatMap(({ centre: [x, z], radius: side }) => {
    const long = Math.hypot(x, z);
    const out: Door["out"] = [x / long, z / long];
    return [radius - 0.2, long - side + 0.2].map((q) => ({ x: out[0] * q, z: out[1] * q, out, half: VAULT.half, floor: 0 }));
  });
}

/** Everything that somebody who walks through a house has to know about it. */
export function planOfHouse(design: Design): Plan {
  const [a, b] = shapeOf(design);
  const away = awayFrom(design);
  const rooms = roomsOf(design);
  const deck = deckOf(design);
  const plan: Plan = { posts: [], doors: [], panes: [], windows: [], rooms, floorsAt: () => [], isInside: (x, z) => away(x, z) < 0, upstairs: null };
  const { posts, doors, panes, windows } = plan;
  if (design.kind === "oven") {
    posts.push({ x: 0, z: 0, r: a + 0.3, low: -1, high: 2 });
    return plan;
  }

  const passages = design.kind === "domes" ? passagesOf(design) : [];
  for (const wall of isModern(design.kind) ? partsOf(design) : [wallOf(design)]) for (const side of wall.sides) for (const floor of deck ? [0, LIFT] : [0]) {
    const top = side.top ?? wall.top;
    if ((side.low ?? 0) > floor + 0.1 || side.height(top) < floor + 1) continue;
    const range = { low: floor ? floor - 0.7 : -1, high: floor ? floor + 3 : deck ? LIFT - 0.7 : 9 };
    const levels = BODY.map((y) => along(side, top, floor + y));
    const isOpen = (s: number, c: number, y: number, only: boolean) => side.openings.some((opening) => {
      const metres = Math.abs(s - opening.s) * side.metres(c);
      return opening.half(floor + y) > metres && (!only || (opening.door ?? 0) > metres);
    });
    const head = along(side, top, floor + HEAD);
    // How far the plaster of the room is behind the outside, at the height of the head.
    const deep = wall.skin ? wall.skin(0, HEAD, 0) - wall.skin(0, HEAD, LINING[design.wall]) : 0;
    const [from, to] = side.limits(levels[1]!);
    const count = Math.ceil(((to - from) * side.metres(levels[1]!)) / STEP);
    for (let i = 0; i <= count; i++) {
      const s = from + ((to - from) * i) / count;
      const middle = new Vector3(0, 0, -THICK).applyMatrix4(side.frame(s, levels[1]!));
      if (wall.within && wall.within(middle) < 0) continue;
      // A dome leans in, also over the sides of its doors. Nobody stands between the plaster and the outside.
      if (deep > THICK && !isOpen(s, head, HEAD, true)) {
        const matrix = side.frame(s, head);
        const inwards = new Vector3().setFromMatrixColumn(matrix, 2).setY(0).normalize().negate();
        for (let q = deep; q > THICK; q -= 0.2) {
          const { x, z } = new Vector3().setFromMatrixPosition(matrix).addScaledVector(inwards, q);
          // The way through a door stays free, and the margin grows from there.
          const ways = [
            ...side.openings.filter(({ door }) => door).map((opening) => Math.abs(s - opening.s) * side.metres(levels[1]!)),
            ...passages.filter((end) => Math.hypot(x - end.x, z - end.z) < 1.5).map((end) => Math.abs((x - end.x) * end.out[1] - (z - end.z) * end.out[0])),
          ];
          const r = Math.min(roomyIn(design), ...ways.map((across) => across - WAY));
          if (r > 0) posts.push({ x, z, r, ...range });
        }
      }
      if (levels.every((c, k) => isOpen(s, c, BODY[k]!, true))) continue;
      if (levels.every((c, k) => isOpen(s, c, BODY[k]!, false))) panes.push([middle.x, middle.z, floor]);
      if (isOpen(s, levels[2]!, BODY[2]!, false)) windows.push([middle.x, middle.z, floor]);
      // A dome leans in, so the head finds it before the feet.
      const points = levels.map((c) => new Vector3(0, 0, -THICK).applyMatrix4(side.frame(s, c)));
      points.forEach((at, k) => { if (!k || at.distanceTo(new Vector3(points[0]!.x, at.y, points[0]!.z)) > 0.05) posts.push({ x: at.x, z: at.z, r: k === 2 ? OVERHEAD : THICK, ...range }); });
    }
    for (const opening of side.openings) {
      // An opening without a top is where the garden meets the land, and not a door.
      if (!opening.door || opening.half(floor + 1) <= 0 || opening.half(20) > 0) continue;
      const matrix = side.frame(opening.s, levels[1]!);
      const [at, out] = [new Vector3().setFromMatrixPosition(matrix), new Vector3().setFromMatrixColumn(matrix, 2).setY(0).normalize()];
      doors.push({ x: at.x, z: at.z, out: [out.x, out.z], half: opening.door, floor });
    }
  }

  if (design.kind === "domes") {
    doors.push(...passages);
    for (const [one, other] of [passages.slice(0, 2), passages.slice(2)]) {
      const [u, v] = one!.out;
      const ends = [one!, other!].map(({ x, z }) => x * u + z * v);
      for (let q = Math.min(...ends) - 0.2; q < Math.max(...ends) + 0.2; q += STEP) for (const sign of [1, -1]) {
        const across = sign * (VAULT.half + 0.15);
        posts.push({ x: u * q + v * across, z: v * q - u * across, r: 0.1, low: -1, high: 9 });
      }
    }
  }
  if (design.kind === "patio") {
    const { half, back } = patioOf(design);
    const middle = (b + back) / 2;
    // The tree of the garden. The garden itself has no roof.
    posts.push({ x: -half * 0.36, z: middle - (b - back) * 0.075, r: 0.25, low: -1, high: 9 });
    plan.isInside = (x, z) => away(x, z) < 0 && !(Math.abs(x) < half && z > back);
  }

  if (deck) {
    const { front, head, foot } = deck;
    const edge = a + 0.12;
    const stairAt = (z: number) => (LIFT * (z - foot)) / (head - foot);
    const rail = (x1: number, z1: number, x2: number, z2: number, range = { low: LIFT - 0.7, high: LIFT + 3 }) => {
      const count = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / STEP));
      for (let i = 0; i <= count; i++) posts.push({ x: x1 + ((x2 - x1) * i) / count, z: z1 + ((z2 - z1) * i) / count, r: 0.06, ...range });
    };
    rail(-edge, design.kind === "loft" ? b : -b, -edge, front);
    rail(-edge, front, a + 1.3, front);
    // Between the wall and the landing the floor ends over the stairs.
    if (design.kind === "loft") rail(edge, b, edge, head - 0.45);
    else {
      rail(edge, -b, edge, front - 1.1);
      rail(-edge, -b, edge, -b);
    }
    rail(a + 1.3, head - 0.2, a + 1.3, front);
    for (let z = foot; z < head; z += STEP) {
      posts.push({ x: a + 1.3, z, r: 0.06, low: -1, high: stairAt(z) + 0.6 });
      // Nobody walks under the stairs.
      if (stairAt(z) > 0.7) for (const x of [a + 0.45, a + 1]) posts.push({ x, z, r: 0.2, low: -1, high: stairAt(z) - 0.6 });
    }
    plan.floorsAt = (x, z) => {
      const floors = [];
      const isDeck = Math.abs(x) < edge && z < front && z > -b;
      const isLanding = x >= a && x < a + 1.35 && z >= head - 0.1 && z < front;
      if (isDeck || isLanding) floors.push(UPPER);
      if (x > a + 0.15 && x < a + 1.35 && z > foot - 0.3 && z < head) floors.push(Math.max(0, stairAt(z)));
      return away(x, z) < 1 ? [GROUND, ...floors] : floors;
    };
    const { upper } = design.kind === "loft" ? { upper: { x: 0, z: 0 } } : terraceOf(design);
    plan.upstairs = design.kind === "loft" ? { x: 0, z: b - 0.9, yaw: 0 } : { x: upper.x + terraceOf(design).upper.half - 0.9, z: upper.z, yaw: Math.PI / 2 };
  } else plan.floorsAt = (x, z) => (away(x, z) < 1 ? [GROUND] : []);
  return plan;
}

/** The door where a visit starts, or null when there is nothing to enter. */
export function entranceOf({ doors }: Plan): Door | null {
  const front = doors.filter(({ floor, out }) => !floor && out[1] > 0.99);
  return front.toSorted((one, other) => other.half - one.half || Math.abs(one.x) - Math.abs(other.x))[0] ?? null;
}
