import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, LatheGeometry, Matrix4, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { plankGeometry } from "./kit";
import { CLOTHS, type Cloth } from "./textiles";

/** What the things of a room are made of. Each one is a single drawing for the graphics card. */
export type Stuff = "wood" | "clay" | "cloth" | "woven" | "tile" | "cane" | "leaf" | "net" | "fire" | "lamp" | "shade";
export type Parts = Record<Stuff, BufferGeometry[]>;
export const noParts = (): Parts => ({ wood: [], clay: [], cloth: [], woven: [], tile: [], cane: [], leaf: [], net: [], fire: [], lamp: [], shade: [] });

export type Outline = number[][];
export const JUG: Outline = [[0, 0], [0.07, 0], [0.12, 0.09], [0.11, 0.17], [0.05, 0.24], [0.065, 0.28], [0.05, 0.28], [0.04, 0.24], [0, 0.22]];
export const BOWL: Outline = [[0, 0], [0.05, 0], [0.12, 0.07], [0.13, 0.09], [0.11, 0.08], [0, 0.02]];
export const POT: Outline = [[0, 0], [0.12, 0], [0.16, 0.05], [0.16, 0.16], [0.14, 0.16], [0.13, 0.05], [0, 0.03]];
export const VASE: Outline = [[0, 0], [0.09, 0], [0.13, 0.16], [0.11, 0.36], [0.045, 0.5], [0.05, 0.56], [0.035, 0.56], [0.03, 0.48], [0, 0.4]];
export const BOTTLE: Outline = [[0, 0], [0.04, 0], [0.042, 0.17], [0.015, 0.23], [0.017, 0.29], [0, 0.29]];
export const URN: Outline = [[0, 0], [0.14, 0], [0.21, 0.14], [0.22, 0.26], [0.17, 0.36], [0.19, 0.4], [0.15, 0.4], [0.14, 0.34], [0, 0.32]];
export const sized = (points: Outline, size: number): Outline => points.map(([r, y]) => [r! * size, y! * size]);

export const paint = (geometry: BufferGeometry, colour: string) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new Color(colour);
  const count = flat.getAttribute("position").count;
  flat.setAttribute("color", new BufferAttribute(new Float32Array(count * 3).map((_, i) => [r, g, b][i % 3]!), 3));
  return flat;
};
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string) => paint(new BoxGeometry(w, h, d).translate(x, y, z), colour);
export const turned = (points: Outline, x: number, y: number, z: number, colour: string) => paint(new LatheGeometry(points.map(([r, h]) => new Vector2(r, h)), 22).translate(x, y, z), colour);
export const disc = (r: number, high: number, x: number, y: number, z: number, colour: string, foot = r) => paint(new CylinderGeometry(r, foot, high, 32).translate(x, y, z), colour);
/** A board that lies flat, with its grain along `w`. */
export const board = (w: number, d: number, high: number, x: number, y: number, z: number, colour: string) => paint(plankGeometry(w, d, high).rotateX(-Math.PI / 2).translate(x, y, z), colour);

/** A round stick between two points. */
export function stick(from: [number, number, number], to: [number, number, number], r: number, colour: string, thin = r) {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const along = b.clone().sub(a);
  const long = along.length();
  const up = along.normalize();
  const side = Math.abs(up.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(up.z, 0, -up.x).normalize();
  return paint(new CylinderGeometry(thin, r, long, 10).applyMatrix4(new Matrix4().makeBasis(side, up, new Vector3().crossVectors(side, up)).setPosition(a.add(b).multiplyScalar(0.5))), colour);
}

/** A soft thing: a box without edges. */
export function soft(w: number, h: number, d: number, x: number, y: number, z: number, colour: string, power = 5) {
  const geometry = new SphereGeometry(1, 28, 18);
  const at = geometry.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [px, py, pz] = [at.getX(i), at.getY(i), at.getZ(i)];
    const size = (Math.abs(px) ** power + Math.abs(py) ** power + Math.abs(pz) ** power) ** (-1 / power);
    at.setXYZ(i, (px * size * w) / 2, (py * size * h) / 2, (pz * size * d) / 2);
  }
  geometry.computeVertexNormals();
  return paint(geometry.translate(x, y, z), colour);
}

/** The skin of a sheep: an uneven edge, and curls that catch the light. */
export function fleece(w: number, d: number, x: number, y: number, z: number, colour: string) {
  const geometry = new SphereGeometry(1, 96, 48);
  const at = geometry.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [px, py, pz] = [at.getX(i), at.getY(i), at.getZ(i)];
    const angle = Math.atan2(pz, px);
    const edge = 1 + 0.07 * Math.cos(angle * 4 + 0.4) + 0.04 * Math.sin(angle * 7);
    const [flatX, flatZ] = [(px * edge * w) / 2, (pz * edge * d) / 2];
    const curl = Math.sin(flatX * 88 + 2.2 * Math.sin(flatZ * 31)) * Math.sin(flatZ * 82 + 2.2 * Math.sin(flatX * 27));
    at.setXYZ(i, flatX, (py < 0 ? -0.02 : 0.035 * Math.min(1, py * 2.2)) + 0.009 * curl, flatZ);
  }
  geometry.computeVertexNormals();
  return paint(geometry.translate(x, y, z), colour);
}

/**
 * Lays one of the woven cloths over a shape. A `flat` one is seen from above and falls over the edges;
 * the others are seen from the front.
 */
export function wear(geometry: BufferGeometry, cloth: Cloth, view: "flat" | "front" = "flat", repeat = 1) {
  const shape = paint(geometry, "#ffffff");
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  const size = max.clone().sub(min);
  const [at, uv] = [shape.getAttribute("position"), shape.getAttribute("uv")];
  const [column, row] = [CLOTHS[cloth] % 2, Math.floor(CLOTHS[cloth] / 2)];
  const middle = (min.x + max.x) / 2;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    let [u, v] = [(x - min.x) / size.x, (y - min.y) / size.y];
    if (view === "flat") {
      const falls = max.y - y;
      const wide = size.x + 2 * size.y;
      u = (x + Math.sign(x - middle) * falls - middle) / wide + 0.5;
      v = 1 - (z - min.z + falls) / (size.z + size.y);
    }
    // A cloth that repeats goes back at each end, so that its edges always meet.
    if (repeat !== 1) u = 1 - Math.abs(((u * repeat) % 2) - 1);
    const inside = (t: number) => 0.006 + Math.min(1, Math.max(0, t)) * 0.988;
    uv.setXY(i, (column + inside(u)) / 2, 1 - (row + 1 - inside(v)) / 2);
  }
  return shape;
}

/** Moves what `make` adds, all together. */
export function put(parts: Parts, make: (own: Parts) => void, x: number, y: number, z: number, turn = 0, lean = 0) {
  const own = noParts();
  make(own);
  const place = new Matrix4().makeRotationY(turn).setPosition(x, y, z).multiply(new Matrix4().makeRotationX(lean));
  for (const name of Object.keys(own) as Stuff[]) parts[name].push(...own[name].map((geometry) => geometry.applyMatrix4(place)));
}

/** The painted chair of the Dominican country: a frame of sticks with a seat of palm. It looks to +z from its middle. */
export function chair({ clay, cane }: Parts, colour: string, isRocker = false) {
  const [w, d, seat] = isRocker ? [0.29, 0.27, 0.42] : [0.2, 0.19, 0.45];
  const back = isRocker ? 1.12 : 0.92;
  const lean = isRocker ? 0.2 : 0.07;
  for (const x of [-w, w]) {
    clay.push(stick([x, 0, d], [x, seat + (isRocker ? 0.24 : 0.02), d], 0.02, colour), stick([x, 0, -d], [x * 0.96, seat, -d], 0.021, colour), stick([x * 0.96, seat, -d], [x * 0.94, back, -d - lean], 0.02, colour, 0.015));
    for (const y of [0.16, 0.3]) clay.push(stick([x, y, -d], [x, y, d], 0.011, colour));
    if (isRocker) {
      clay.push(box(0.055, 0.025, 2 * d + 0.12, x, seat + 0.25, 0.02, colour));
      const bow = new TorusGeometry(0.95, 0.019, 6, 18, 0.92).rotateZ(-Math.PI / 2 - 0.46).rotateY(Math.PI / 2);
      clay.push(paint(bow.translate(x, 0.955, 0), colour));
    }
  }
  for (const [y, z] of [[0.2, d], [0.2, -d]]) clay.push(stick([-w, y!, z!], [w, y!, z!], 0.011, colour));
  for (const part of isRocker ? [0.35, 0.68, 0.97] : [0.45, 0.93]) {
    const y = seat + (back - seat) * part;
    clay.push(paint(plankGeometry(w * 1.9, isRocker ? 0.06 : 0.075, 0.018).translate(0, y, -d - lean * part), colour));
  }
  cane.push(soft(w * 2 + 0.02, 0.05, d * 2 + 0.02, 0, seat, 0, "#ffffff", 8));
  if (isRocker) cane.push(paint(new BoxGeometry(w * 1.75, 0.5, 0.014).rotateX(-lean / (back - seat)).translate(0, seat + 0.37, -d - lean * 0.52), "#ffffff"));
}

/** A leaf of palm or of fern: an arc with thin leaves on both sides. */
export function frond(long: number, wide: number, turn: number, rise: number, green: string, count = 15) {
  const leaves: BufferGeometry[] = [];
  const at = (t: number) => new Vector3(0, long * (rise * t - (0.35 + rise * 0.42) * t * t), long * t * (1 - 0.18 * t));
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const from = at(0.18 + 0.82 * t);
    for (const side of [-1, 1]) {
      const reach = wide * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t)) + 0.03;
      const leaf = new PlaneGeometry(0.03 + wide * 0.09, reach, 1, 2).translate(0, reach / 2, 0);
      const point = leaf.getAttribute("position");
      for (let k = 0; k < point.count; k++) {
        const y = point.getY(k) / reach;
        point.setXYZ(k, point.getX(k) * (1 - 0.92 * y * y), point.getY(k), -0.16 * reach * y * y);
      }
      leaves.push(leaf.rotateX(-Math.PI / 2 + 0.25).rotateY(side * -1.05 + Math.PI).translate(from.x, from.y, from.z));
    }
  }
  for (let i = 0; i < 6; i++) {
    const [a, b] = [at(i / 6), at((i + 1) / 6)];
    leaves.push(stick([a.x, a.y, a.z], [b.x, b.y, b.z], 0.007, green, 0.005));
  }
  return leaves.map((leaf) => paint(leaf, green).rotateY(turn));
}
