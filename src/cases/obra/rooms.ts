import type { Plan, Post, Room, Use } from "./plan";

const THINGS = {
  bed: { w: 1.65, d: 2.15, high: 0.6 },
  cot: { w: 1.1, d: 2, high: 0.6 },
  bench: { w: 2.1, d: 0.8, high: 0.8 },
  seat: { w: 1.3, d: 0.75, high: 0.8 },
  kitchen: { w: 2.2, d: 0.68, high: 1.5 },
  stove: { w: 1.3, d: 0.68, high: 1.5 },
  shelf: { w: 1.05, d: 0.36, high: 1.7 },
  chest: { w: 0.95, d: 0.48, high: 0.5 },
  table: { w: 1.7, d: 1.7, high: 0.8 },
  plant: { w: 0.5, d: 0.5, high: 1.2 },
} as const;
export type Thing = keyof typeof THINGS;

/** What each room needs, first the most important. Of two names, the second is for when the first does not fit. */
const NEEDS: Record<Use, Thing[][]> = {
  sleep: [["bed", "cot"], ["chest"], ["shelf"], ["plant"]],
  live: [["bench", "seat"], ["table"], ["shelf"], ["plant"]],
  cook: [["kitchen", "stove"], ["table"], ["shelf"]],
};

/** Something in its place. `turn` is where it looks: 0 to the front of the house. */
export interface Standing {
  thing: Thing;
  x: number;
  z: number;
  turn: number;
  floor: number;
  /** Half of what it takes on each side of the house, once it is turned. */
  w: number;
  d: number;
}

/** In a very small room only a narrow bed at one side leaves floor to walk on. */
const isTiny = ({ w, d }: Room) => Math.max(w, d) < 1.4;

export const gap = (one: { x: number; z: number; w: number; d: number }, x: number, z: number, w = 0, d = 0) =>
  Math.max(Math.abs(one.x - x) - one.w - w, Math.abs(one.z - z) - one.d - d);

/** Puts the things of a house against its walls, away from the doors and from the glass that comes down to the floor. */
export function arrange({ rooms, doors, panes, windows }: Plan): Standing[] {
  const standing: Standing[] = [];
  for (const room of rooms) for (const names of NEEDS[room.use]) {
    const place = names.filter((name) => name !== "bed" || !isTiny(room)).map((name) => placeIn(room, name)).find((found) => found);
    if (place) standing.push(place);
  }
  return standing;

  function placeIn(room: Room, thing: Thing): Standing | undefined {
    const { w: wide, d: deep } = THINGS[thing];
    const level = (floor: number) => Math.abs(floor - room.floor) < 1;
    const spots: Standing[] = [];
    if (thing === "table") {
      for (const [x, z] of [[0, 0.1], [0, -0.35], [0, 0.45], [-0.4, 0], [0.4, 0]]) spots.push({ thing, floor: room.floor, turn: 0, w: wide / 2, d: deep / 2, x: room.x + x! * room.w, z: room.z + z! * room.d });
    } else for (const part of isTiny(room) ? [-1, 1, 0] : [0, -1, 1, -0.5, 0.5]) for (const wall of room.walls) {
      const isBack = wall === "back";
      const [w, d] = isBack ? [wide / 2, deep / 2] : [deep / 2, wide / 2];
      const side = wall === "left" ? -1 : 1;
      spots.push({
        thing, floor: room.floor, w, d, turn: isBack ? 0 : (-side * Math.PI) / 2,
        x: isBack ? room.x + part * (room.w - w) : room.x + side * (room.w - w),
        z: isBack ? room.z - room.d + d : room.z + part * (room.d - d),
      });
    }
    return spots.find((spot) => {
      if (Math.abs(spot.x - room.x) + spot.w > room.w + 0.01 || Math.abs(spot.z - room.z) + spot.d > room.d + 0.01) return false;
      if (standing.some((other) => level(other.floor) && gap(other, spot.x, spot.z, spot.w, spot.d) < (thing === "table" || other.thing === "table" ? 0.5 : 0.12))) return false;
      if (doors.some((door) => level(door.floor) && Math.hypot(...[Math.abs(spot.x - door.x) - spot.w, Math.abs(spot.z - door.z) - spot.d].map((away) => Math.max(0, away))) < Math.max(0.95, door.half + 0.3))) return false;
      // Tall things do not cover a window.
      const glass = THINGS[thing].high > 1.3 ? [...panes, ...windows] : panes;
      return thing === "table" || !glass.some(([x, z, floor]) => level(floor) && gap(spot, x, z) < 0.55);
    });
  }
}

/** Nobody walks through the furniture. */
export function postsOf(standing: Standing[]): Post[] {
  return standing.flatMap(({ thing, x, z, w, d, floor }) => {
    const range = { low: floor - 0.5, high: floor + 1 };
    if (thing === "table" || thing === "plant") return [{ x, z, r: thing === "table" ? 0.62 : 0.2, ...range }];
    const r = Math.min(w, d, 0.3);
    const [columns, rows] = [Math.max(1, Math.ceil((w - r) / 0.15)), Math.max(1, Math.ceil((d - r) / 0.15))];
    return Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => ({
      x: x + ((i % (columns + 1)) / columns - 0.5) * 2 * (w - r), z: z + (Math.floor(i / (columns + 1)) / rows - 0.5) * 2 * (d - r), r, ...range,
    }));
  });
}

/** Height of the lamp of a room over its floor. */
export const lampOf = (high: number) => Math.min(2.15, high - 0.35);
