import { BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Matrix4, MeshStandardMaterial, Shape, ShapeGeometry, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { House, Spread } from "./house";
import { plankGeometry } from "./kit";
import { LIFT, type View } from "./view";
import { dice, type Placed } from "./wall";

export const move = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);
export const spin = (turn: number, x: number, y: number, z: number) => new Matrix4().makeRotationY(turn).multiply(move(x, y, z));
export const block = (w: number, h: number, d: number, x: number, y: number, z: number): BufferGeometry => new BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
export const pole = (radius: number, long: number) => new CylinderGeometry(radius, radius, long, 12);
export const plain = (parts: BufferGeometry[]) => mergeGeometries(parts.map((part) => {
  const flat = part.index ? part.toNonIndexed() : part;
  flat.deleteAttribute("color");
  return flat;
}));

/** Shows something from one point of the work on. */
export const shows = (house: House, meshes: { visible: boolean }[], when: (view: View) => boolean) =>
  house.fades.push({ objects: [], part: (view) => { for (const mesh of meshes) mesh.visible = when(view); return 1; } });

/** A door leaf under an arch, or the pane beside it: from `x1` to `x2`, with thin bars of wood. */
export function archedPane(half: number, straight: number, x1: number, x2: number, solid = 0.12): { bars: BufferGeometry[]; glass: BufferGeometry } {
  const topAt = (x: number) => straight + Math.sqrt(Math.max(0, half * half - x * x));
  const steps = Array.from({ length: 13 }, (_, i) => x1 + ((x2 - x1) * i) / 12);
  const under = (away: number) => steps.map((x) => new Vector2(x, topAt(x) - away));
  const [wide, middle] = [x2 - x1, (x1 + x2) / 2];
  const curve = new ExtrudeGeometry(new Shape([...under(0.02), ...under(0.09).reverse()]), { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04);
  const bars = [curve.index ? curve.toNonIndexed() : curve, block(wide, solid, 0.07, middle, solid / 2 + 0.02, 0), block(wide, 0.05, 0.08, middle, straight, 0)];
  for (const [x, side] of [[x1, 1], [x2, -1]]) bars.push(block(0.055, topAt(x! + side! * 0.03) - 0.04, 0.085, x! + side! * 0.028, topAt(x! + side! * 0.03) / 2, 0));
  return { bars, glass: new ShapeGeometry(new Shape([new Vector2(x1, solid), ...under(0.05), new Vector2(x2, solid)])) };
}

/** Boards side by side, along x. */
export function deck(house: House, wide: number, deep: number, where: Matrix4, when: (view: View) => boolean) {
  const count = Math.round(deep / 0.145);
  const board = plankGeometry(wide, deep / count, 0.05).rotateX(-Math.PI / 2);
  const parts = Array.from({ length: count }, (_, i) => board.clone().translate(0, 0, ((i + 0.5) * deep) / count));
  parts.push(plankGeometry(wide + 0.04, 0.16, 0.05).translate(0, -0.05, deep + 0.02));
  const material = new MeshStandardMaterial({ map: house.fabrics.wood, bumpMap: house.fabrics.wood, bumpScale: 1, color: "#e6cfae", roughness: 0.72 });
  shows(house, [house.add(mergeGeometries(parts), material, where)], when);
}

/** Slim posts of wood from the ground to a height. */
export const posts = (house: House, places: [number, number][], high: number, when: (view: View) => boolean) =>
  shows(house, [house.add(mergeGeometries(places.map(([x, z]) => new CylinderGeometry(0.07, 0.08, high, 12).translate(x, high / 2, z))), house.beam)], when);

/** A rail of slim posts and thin rods that follows a line on the floor. */
export function railing(house: House, path: [number, number][], floor: number, when: (view: View) => boolean) {
  const parts: BufferGeometry[] = [];
  for (let k = 1; k < path.length; k++) {
    const [[x1, z1], [x2, z2]] = [path[k - 1]!, path[k]!];
    const long = Math.hypot(x2 - x1, z2 - z1);
    const place = new Matrix4().makeRotationY(-Math.atan2(z2 - z1, x2 - x1)).setPosition((x1 + x2) / 2, floor, (z1 + z2) / 2);
    const count = Math.max(1, Math.round(long / 1.1));
    const side = [block(long + 0.1, 0.06, 0.1, 0, 1.02, 0), ...Array.from({ length: count + 1 }, (_, i) => block(0.06, 1, 0.06, (i / count - 0.5) * long, 0.5, 0))];
    for (let y = 0.2; y < 0.95; y += 0.15) side.push(block(long, 0.018, 0.018, 0, y, 0));
    parts.push(...side.map((part) => part.applyMatrix4(place)));
  }
  shows(house, [house.add(mergeGeometries(parts), house.plainWood)], when);
}

/** Stairs along the right side of a house, up to a landing at `head` that ends at `front`. */
export function stairs(house: House, a: number, head: number, front: number, when: (view: View) => boolean) {
  const [treads, run, floor] = [15, 0.27, LIFT + 0.04];
  const heightOf = (i: number) => (i / (treads + 1)) * LIFT;
  const depthOf = (i: number) => head - (treads - i) * run;
  const parts: BufferGeometry[] = Array.from({ length: treads }, (_, i) => block(1, 0.055, 0.31, a + 0.75, heightOf(i + 1), depthOf(i + 1)));
  const foot = head - treads * run;
  const slope = Math.atan2(LIFT, head - foot);
  const long = Math.hypot(LIFT, head - foot);
  const slanted = (w: number, h: number, x: number, y: number) => new BoxGeometry(w, h, long).toNonIndexed().rotateX(-slope).translate(x, LIFT / 2 + y, (foot + head) / 2);
  parts.push(slanted(0.07, 0.24, a + 0.24, -0.03), slanted(0.07, 0.24, a + 1.26, -0.03), slanted(0.06, 0.06, a + 1.26, 0.95));
  for (let i = 1; i <= treads; i += 3) parts.push(block(0.045, 0.95, 0.045, a + 1.26, heightOf(i) + 0.47, depthOf(i)));
  // A small landing joins the stairs and the floor.
  parts.push(block(1.15, 0.07, 0.75, a + 0.72, LIFT, head + 0.1), block(0.045, 1, 0.045, a + 1.26, floor + 0.5, front), block(1.1, 0.06, 0.1, a + 0.75, floor + 1.02, front));
  shows(house, [house.add(mergeGeometries(parts), house.plainWood)], when);
}

/** A flat roof with a border of wood, plants on top, and boards below. */
export function flatRoof(house: House, [x, z]: [number, number], halfWidth: number, halfDepth: number, y: number) {
  const thick = 0.26;
  const [w, d] = [halfWidth * 2, halfDepth * 2];
  const rim = [plankGeometry(w, thick, 0.07).translate(0, 0, halfDepth), plankGeometry(w, thick, 0.07).translate(0, 0, -halfDepth), plankGeometry(d, thick, 0.07).rotateY(Math.PI / 2).translate(halfWidth, 0, 0), plankGeometry(d, thick, 0.07).rotateY(Math.PI / 2).translate(-halfWidth, 0, 0)];
  const count = Math.round(w / 0.16);
  const below = Array.from({ length: count }, (_, i) => plankGeometry(d, w / count, 0.04).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(((i + 0.5) / count - 0.5) * w, -thick / 2 + 0.05, 0));
  const place = move(x, y + thick / 2, z);
  const wood = house.add(mergeGeometries([...rim, ...below]), house.beam, place);
  const soil = house.add(new BoxGeometry(w - 0.1, 0.06, d - 0.1), new MeshStandardMaterial({ map: house.fabrics.soil, color: "#a5805f", roughness: 1 }), place.clone().multiply(move(0, thick / 2 - 0.06, 0)));
  shows(house, [wood], (view) => view.roof > 0.1);
  shows(house, [soil], (view) => view.roof > 0.3);
  const random = dice(17 + Math.round(x * 3));
  const flat = new Matrix4().makeRotationX(-Math.PI / 2);
  const spread: Spread = (across, up) => {
    const [columns, rows] = [Math.floor((w - 0.2) / across), Math.floor((d - 0.2) / up)];
    return Array.from({ length: columns * rows }, (_, i): Placed => ({
      matrix: move(x + (((i % columns) + 0.5 + (random() - 0.5) * 0.9) / columns - 0.5) * (w - 0.2), y + thick - 0.05, z + ((Math.floor(i / columns) + 0.5 + (random() - 0.5) * 0.9) / rows - 0.5) * (d - 0.2)).multiply(flat).multiply(new Matrix4().makeRotationZ(random() * 6)),
      key: random() * 3,
    }));
  };
  house.cover(spread, "living");
}
