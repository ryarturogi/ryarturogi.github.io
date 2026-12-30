import { LatheGeometry, Matrix4, MeshStandardMaterial, Vector2, Vector3, type IUniform } from "three";
import type { Design } from "./design";
import { patch, type Drawing } from "./kit";
import { blocksOf, dice, floorsOf, ovalOf, patioOf, SILL, terraceOf, toOpening, type Placed, type Side, type Wall } from "./wall";

/** Beer, wine, medicine, soda and jam: the colours that a bottle has when it is thrown away. */
export const BOTTLES = ["#1f9d55", "#c46a16", "#2558d8", "#9fdccb", "#1fa8a4", "#d9a62b", "#6f8f2a", "#1b6f3a", "#b5651d"];

/** The bottom of a bottle that lies across the wall, with its hollow in the middle. */
export const bottleGeometry = () =>
  new LatheGeometry([[0, -0.012], [0.026, -0.008], [0.04, 0.012], [0.047, 0.014], [0.052, 0.004], [0.052, -0.05]].map(([x, y]) => new Vector2(x, y)).reverse(), 14).rotateX(Math.PI / 2);

/** Glass that holds a little of the day, and at night takes its colour from the lamp inside. */
export const bottleMaterial = (glow: IUniform<number>) =>
  patch(new MeshStandardMaterial({ roughness: 0.12, metalness: 0.1 }), "bottle", {
    uniforms: { glow },
    vertexHead: "varying float vHollow;",
    vertex: "vHollow = 1.0 - smoothstep(0.0, 0.05, length(position.xy));",
    fragmentHead: "uniform float glow; varying float vHollow;",
    light: "totalEmissiveRadiance += vColor.rgb * (0.14 + 0.3 * vHollow + glow * (0.9 + 1.7 * vHollow));",
  });

/** Where the bottles go: `s` along the side and `c` up the wall, as in every wall. */
type Spot = [side: Side, s: number, c: number, size?: number];

/** Rings of bottles around a point, such as a flower. */
const flower = (side: Side, s: number, c: number, rings: readonly number[], turn = 0): Spot[] =>
  rings.flatMap((radius, ring) => {
    const count = radius ? Math.round((radius * 2 * Math.PI) / 0.17) : 1;
    return Array.from({ length: count }, (_, i): Spot => {
      const angle = ((i + (ring % 2) / 2) / count) * Math.PI * 2 + turn;
      return [side, s + (Math.cos(angle) * radius) / side.metres(c), c + Math.sin(angle) * radius, radius ? 1 : 1.5];
    });
  });

/** Two rows over the drawing, and lines that climb and turn to the light at the top. */
function dome(side: Side, top: number, from: number): Spot[] {
  const row = (c: number, shift: number): Spot[] => {
    const count = Math.round((2 * Math.PI * side.metres(c)) / 0.26);
    return Array.from({ length: count }, (_, i): Spot => [side, ((i + shift) / count) * Math.PI * 2 - Math.PI, c]);
  };
  const arms = 7;
  const climbing = Array.from({ length: arms }, (_, arm) => {
    const spots: Spot[] = [];
    for (let c = from + 0.42; side.metres(c) > 0.75 && c < top; c += 0.19) spots.push([side, (((arm / arms) * 2 + 0.17 * (c - from)) * Math.PI) % (Math.PI * 2) - Math.PI, c, 1.25 - 0.45 * (c / top)]);
    return spots;
  }).flat();
  return [...row(from + 0.12, 0), ...row(from + 0.27, 0.5), ...climbing];
}

/** One bottle in the heart of each diamond of the "weave" drawing. */
function weave(side: Side, { from, to, wide }: Drawing): Spot[] {
  const [a, b] = side.limits(from);
  const spots: Spot[] = [];
  for (let row = 0; row < 5; row++) {
    const c = from + (1 - (96 + row * 80) / 512) * (to - from);
    for (let i = Math.floor((a / wide) * 8) - 1; i <= Math.ceil((b / wide) * 8); i++) {
      const s = ((i + (row % 2) / 2) / 8) * wide;
      if (s > a + 0.12 && s < b - 0.12) spots.push([side, s, c, 1.35]);
    }
  }
  return spots;
}

function spotsOf(design: Design, walls: { wall: Wall; drawing?: Drawing }[]): Spot[] {
  const { wall, drawing } = walls[0]!;
  const [front, right, , left] = wall.sides as [Side, Side, Side, Side];
  switch (design.kind) {
    case "dome":
    case "domes":
      return walls.flatMap((part) => dome(part.wall.sides[0]!, part.wall.top, part.drawing?.to ?? 1));
    case "flat": {
      const { a, glass } = blocksOf(design);
      const end = walls[1]!.wall.sides[1];
      return [...wall.sides.flatMap((side) => weave(side, drawing!)), ...flower(end!, -glass.half * 0.1 - 1.9, 1.7, [0, 0.17, 0.34]), ...flower(walls[1]!.wall.sides[2]!, a * 0.4, 1.6, [0, 0.17, 0.34, 0.51, 0.68]), ...flower(walls[1]!.wall.sides[2]!, -a * 0.35, 1.6, [0, 0.17, 0.34, 0.51, 0.68])];
    }
    case "curve": {
      const { portholes, long } = ovalOf(design);
      const rim = Array.from({ length: Math.round(long! / 0.24) }, (_, i): Spot => [front, i * 0.24 - long! / 2, 2.44 + 0.07 * Math.sin(i * 0.55)]);
      return [...portholes.flatMap((s) => flower(front, s, SILL, [0.58, 0.74])), ...flower(front, long! / 2 - 1.4, SILL, [0, 0.17, 0.34, 0.51]), ...rim];
    }
    case "patio": {
      const { a, half } = patioOf(design);
      const [, , back] = wall.sides;
      return [...[-1, 1].flatMap((sign) => flower(front, (sign * (a + half)) / 2, 2.05, [0, 0.17, 0.34, 0.51])), ...flower(back!, 0, 2, [0, 0.17, 0.34, 0.51]), ...[right, left].flatMap((side) => [-1, 1].flatMap((sign) => flower(side, sign * 2.1, 2, [0, 0.17, 0.34])))];
    }
    case "terrace": {
      const { glass, door } = terraceOf(design);
      const above = walls[1];
      const between = (door.x + door.half + glass.x - glass.half) / 2;
      return [...flower(front, between, 1.95, [0, 0.17, 0.34, 0.51]), ...flower(front, door.x - 1.35, 1.95, [0, 0.17, 0.34, 0.51]), ...[right, left].flatMap((side) => flower(side, 1.7, 1.95, [0, 0.17, 0.34])), ...above!.wall.sides.flatMap((side) => weave(side, above!.drawing!))];
    }
    case "loft": {
      const { a, door, glass } = floorsOf(design);
      const between = (door.x + door.half + glass.x - glass.half) / 2;
      const corner = (door.x - door.half - a) / 2;
      return [...flower(front, between, 1.92, [0, 0.17, 0.34, 0.51]), ...flower(front, corner, 1.92, [0, 0.17, 0.34, 0.51]), ...[right, left].flatMap((side) => [-1, 1].flatMap((sign) => flower(side, sign * 1.45, 1.92, [0, 0.17, 0.34])))];
    }
    default: {
      // The cabin: a line under the roof, and a flower in each end.
      const line = wall.sides.flatMap((side) => { const [a, b] = side.limits(2); return Array.from({ length: Math.floor((b - a - 0.4) / 0.24) }, (_, i): Spot => [side, a + 0.3 + i * 0.24, 2.4]); });
      return [...line, ...[right, left].flatMap((side) => flower(side, 0, 2.95, [0, 0.17, 0.34]))];
    }
  }
}

/** The bottles of a house, laid with the course of the wall that holds them. */
export function layBottles(design: Design, walls: { wall: Wall; drawing?: Drawing }[], face: number): Placed[] {
  const random = dice(77);
  return spotsOf(design, walls).flatMap(([side, s, c, size = 1]) => {
    const holder = walls.find(({ wall }) => wall.sides.includes(side))!.wall;
    const [a, b] = side.limits(c);
    const inside = side.round || (s > a + 0.12 && s < b - 0.12);
    // Around a door or a window there is wood or a rim of plaster.
    if (!inside || toOpening(side, s, c) < 0.2) return [];
    const matrix = side.frame(s, c);
    if (holder.within && holder.within(new Vector3().setFromMatrixPosition(matrix)) < 0) return [];
    const scale = size * (0.9 + random() * 0.25);
    return [{ matrix: matrix.multiply(new Matrix4().makeTranslation(0, 0, face)).scale(new Vector3(scale, scale, 1)), key: side.height(c) }];
  });
}
