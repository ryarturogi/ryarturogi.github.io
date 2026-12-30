// Level ground under buildings. People cut a terrace before they build; the survey, one height every 30 m, cannot show it.

/** A levelled rectangle, km: middle, direction of its long side, half sizes and altitude. */
export interface Yard {
  x: number;
  z: number;
  cos: number;
  sin: number;
  long: number;
  wide: number;
  level: number;
}

/** The terrace reaches this far past the walls, then a bank this wide joins it to the slope. */
const APRON = 0.0014;
export const BANK = 0.005;
/** How many yards the graphics card looks at: the ones closest to the camera. */
export const YARDS = 24;

export interface Footprint {
  /** Metres from the middle of the map. */
  x: number;
  z: number;
  length: number;
  width: number;
  angle: number;
}

/** Cuts each terrace at the average height of the ground it covers. */
export function levelYards(footprints: Footprint[], raw: (x: number, z: number) => number): Yard[] {
  return footprints.map(({ x: mx, z: mz, length, width, angle }) => {
    const [x, z, cos, sin] = [mx / 1000, mz / 1000, Math.cos(angle), Math.sin(angle)];
    const [long, wide] = [length / 2000 + APRON, width / 2000 + APRON];
    const under = ([[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => raw(x + cos * i * long - sin * j * wide, z + sin * i * long + cos * j * wide));
    return { x, z, cos, sin, long, wide, level: under.reduce((sum, y) => sum + y, 0) / under.length };
  });
}

/** Puts yards on a height. Neighbours share the ground between them. Must agree with levelled() below. */
export function levelled(yards: Yard[], x: number, z: number, y: number): number {
  let [sum, weight, most] = [0, 0, 0];
  for (const yard of yards) {
    const [dx, dz] = [x - yard.x, z - yard.z];
    const away = Math.hypot(Math.max(0, Math.abs(dx * yard.cos + dz * yard.sin) - yard.long), Math.max(0, Math.abs(dz * yard.cos - dx * yard.sin) - yard.wide));
    if (away >= BANK) continue;
    const t = 1 - away / BANK;
    const k = t * t * (3 - 2 * t);
    // Whoever stands closest decides nearly alone, so floors stay level next to a neighbour.
    sum += yard.level * k ** 8;
    weight += k ** 8;
    most = Math.max(most, k);
  }
  return most > 0.01 ? y + (sum / weight - y) * most : y;
}

/** The same in a shader: x is the level, y how much of it counts. */
export const YARD_LAND = /* glsl */ `
uniform vec4 uYards[${YARDS}];
uniform vec3 uYardSizes[${YARDS}];
uniform int uYardCount;
vec2 levelled(vec2 p) {
  float sum = 0.0, weight = 0.0, most = 0.0;
  for (int i = 0; i < uYardCount; i++) {
    vec2 d = p - uYards[i].xy, turn = uYards[i].zw;
    if (dot(d, d) > 0.0012) continue;
    vec2 out_ = max(abs(vec2(dot(d, turn), d.y * turn.x - d.x * turn.y)) - uYardSizes[i].xy, 0.0);
    float t = 1.0 - length(out_) / ${BANK};
    if (t <= 0.0) continue;
    float k = t * t * (3.0 - 2.0 * t);
    float w = k * k;
    w *= w;
    w *= w;
    sum += uYardSizes[i].z * w;
    weight += w;
    most = max(most, k);
  }
  return most > 0.01 ? vec2(sum / weight, most) : vec2(0);
}`;
