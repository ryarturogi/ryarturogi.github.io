import { BoxGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, LatheGeometry, Matrix4, MeshLambertMaterial, MeshStandardMaterial, SphereGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { block, deck, flatRoof, move, plain, pole, posts, railing, shows, spin, stairs } from "./carpentry";
import type { House } from "./house";
import type { Steps } from "./steps";
import { bunch, patch, plankGeometry } from "./kit";
import { bananaCrown, broadCrown, leafPicture, trunk, veinPicture } from "./plants";
import { LIFT, type View } from "./view";
import { dice, panesOf, partsOf, patioOf, terraceOf, type Placed } from "./wall";

type Spot = [x: number, z: number, size: number];

/** People plant when the walls are finished. */
const isPlanted = (view: View) => view.coat > 0.9 && view.roof > 0.9;
const planted = (view: View) => (isPlanted(view) ? 1 : 0);

const at = ([x, z, size]: Spot, y: number, turn: number): Placed => ({ matrix: new Matrix4().makeRotationY(turn).setPosition(x, y, z).scale(new Vector3(size, size, size)), key: 0 });

/** Bushes of long leaves, and flowers between them. */
function bushes(house: House, spots: Spot[], y: number, seed: number) {
  const random = dice(seed);
  const greens = ["#6f8f3a", "#54763a", "#8a9a45", "#3f6636"];
  house.lay(
    bunch(22, { height: 0.9, width: 0.09, lean: 0.9, spread: 0.14, parts: 4, seed }),
    patch(new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }), "bush", { leaf: true }),
    spots.map((spot) => at(spot, y, random() * 6)),
    (pick, colour) => { colour.set(greens[Math.floor(pick() * greens.length)]!); },
    planted,
  );
  const petals = ["#d9418a", "#e4672f", "#f0c04a", "#f4ece0", "#c93f6d"];
  house.lay(
    new IcosahedronGeometry(0.045, 0),
    new MeshStandardMaterial({ roughness: 0.8 }),
    spots.flatMap(([x, z, size]) => Array.from({ length: 7 }, () => at([x + (random() - 0.5) * 0.7 * size, z + (random() - 0.5) * 0.7 * size, 0.7 + random() * 0.8], y + (0.35 + random() * 0.4) * size, 0))),
    (pick, colour) => { colour.set(petals[Math.floor(pick() * petals.length)]!); },
    planted,
  );
}

/** Lamps on a cord that hangs from point to point. */
function lights(house: House, path: Vector3[]) {
  const bulbs = new MeshStandardMaterial({ color: "#ffe2b0", emissive: "#ffb45a", emissiveIntensity: 0 });
  const parts = path.slice(1).flatMap((to, k) => {
    const count = Math.max(2, Math.round(to.distanceTo(path[k]!) / 0.55));
    return Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count;
      const point = path[k]!.clone().lerp(to, t);
      return new SphereGeometry(0.05, 8, 6).translate(point.x, point.y - 0.55 * t * (1 - t) * 1.6, point.z);
    });
  });
  const mesh = house.add(mergeGeometries(parts), bulbs);
  mesh.castShadow = false;
  house.fades.push({ objects: [], part: (view) => { mesh.visible = isPlanted(view); bulbs.emissiveIntensity = view.glow * 7; return 1; } });
}

/** Beams with thin slats over them, that let the sun through in stripes. */
function pergola(house: House, [x1, x2]: [number, number], [z1, z2]: [number, number], y: number) {
  const [wide, deep, x, z] = [x2 - x1, z2 - z1, (x1 + x2) / 2, (z1 + z2) / 2];
  const parts = [z1 + 0.08, z2 - 0.08].map((side) => block(wide, 0.16, 0.1, x, y, side));
  const count = Math.round(wide / 0.3);
  for (let i = 0; i <= count; i++) parts.push(block(0.055, 0.12, deep + 0.4, x1 + (i / count) * wide, y + 0.13, z));
  shows(house, [house.add(mergeGeometries(parts), house.beam)], (view) => view.roof > 0.5);
}

/** The house around a garden without a roof. */
export function* finishPatio(house: House): Steps {
  const { fabrics, design } = house;
  const { a, b, high, half, back, from, to } = patioOf(design);
  const [wall] = partsOf(design);
  house.layBase(wall!, 0.14);
  house.floor(new BoxGeometry(a * 2 - 0.3, b * 2 - 0.3, 0.04));

  yield;
  const deep = (b - back) / 2;
  const middle = (b + back) / 2;
  const wing = spin(Math.PI / 2, 0, 0, 0);
  house.opening(move(-half, 0, middle).multiply(wing), deep - 0.75, from, to, panesOf(deep), 0, false);
  house.opening(move(half, 0, middle).multiply(spin(-Math.PI / 2, 0, 0, 0)), deep - 0.75, from, to, panesOf(deep), 0, false);
  house.opening(move(0, 0, back), half - 0.75, from, to, panesOf(half), 0, false);
  for (const sign of [1, -1]) house.opening(spin((sign * Math.PI) / 2, 0, 0, a), 0.8, 0.8, 2.2, 2, 0);

  yield;
  // Three roofs leave the middle open.
  const over = 0.45;
  const side = (a - half) / 2;
  for (const sign of [1, -1]) flatRoof(house, [sign * (half + side + 0.1), 0], side + 0.35, b + over, high - 0.02);
  flatRoof(house, [0, (back - b) / 2 - 0.1], half - 0.16, (b + back) / 2 + 0.35, high - 0.03);
  yield;
  // The front is only a beam and slats, so one walks into the garden under stripes of sun.
  pergola(house, [-half, half], [b - 1.1, b + 0.1], high + 0.05);

  yield;
  // The garden: earth, a path of stones, a pond, a tree that comes out over the roof.
  const soil = house.add(new BoxGeometry(half * 2 - 0.16, 0.06, deep * 2 - 0.1).translate(0, 0.09, middle), new MeshStandardMaterial({ map: fabrics.soil, color: "#dcae84", roughness: 1 }));
  const steps = Array.from({ length: Math.floor((deep * 2 + 1) / 0.72) }, (_, i) => new CylinderGeometry(0.33, 0.36, 0.08, 9).rotateY(i).scale(1.15, 1, 0.85).translate(half * 0.42 + 0.12 * Math.sin(i * 1.7), 0.15, b + 0.9 - i * 0.72));
  const path = house.add(mergeGeometries(steps), new MeshStandardMaterial({ map: fabrics.rock, bumpMap: fabrics.rock, bumpScale: 2.5, color: "#dcc9ae", roughness: 0.95 }));
  shows(house, [soil, path], (view) => view.footing > 0.9 && view.rise >= 1);

  yield;
  const tree = move(-half * 0.36, 0.05, middle - deep * 0.15);
  const picture = leafPicture();
  const vein = veinPicture();
  house.drawings.push(picture, vein);
  const size = Math.min(0.8, half * 0.34);
  const stem = house.add(trunk(3.9, 0.17, 0.08, 0.2).scale(size, size * 1.05, size), new MeshLambertMaterial({ map: fabrics.wood, color: "#c3b5a2" }), tree);
  const crown = house.add(broadCrown(2).scale(size, size, size), patch(new MeshLambertMaterial({ map: picture, side: DoubleSide, vertexColors: true, alphaTest: 0.4 }), "garden-tree", { leaf: true }), tree);
  const banana = house.add(bananaCrown(6).scale(0.72, 0.72, 0.72), patch(new MeshStandardMaterial({ map: vein, side: DoubleSide, vertexColors: true, color: "#6f9438", roughness: 0.62 }), "garden-banana", { leaf: true }), move(half * 0.72, 0.1, back + 0.75));
  shows(house, [stem, crown, banana], isPlanted);

  yield;
  const random = dice(52);
  const spots: Spot[] = [];
  for (let z = back + 0.45; z < b - 0.5; z += 0.5) spots.push([-half + 0.42 + random() * 0.2, z, 0.75 + random() * 0.35], [half - 0.32 - random() * 0.1, z, 0.55 + random() * 0.3]);
  for (let x = -half + 1; x < half - 1; x += 0.55) spots.push([x, back + 0.4 + random() * 0.15, 0.7 + random() * 0.4]);
  for (let i = 0; i < 7; i++) spots.push([-half * 0.36 + Math.sin(i * 0.9) * 0.75, middle - deep * 0.15 + Math.cos(i * 0.9) * 0.75, 0.5 + random() * 0.25]);
  bushes(house, spots, 0.1, 21);

  yield;
  house.halo(new Vector3(0, 1.4, middle), 5);
  house.lamp.position.set(0, 2.1, middle + 0.4);
  house.lamp.distance = 9;
  house.daylight = 26;
  lights(house, [new Vector3(-half, high, b - 1.2), new Vector3(half, high, middle), new Vector3(-half, high, back + 0.4)]);
  house.props(b + 0.6, half + 0.75, 0);
  house.ladder(a + 0.8, Math.PI / 2, 3);
}

/** The house with two floors, whose lower roof is a terrace with plants, shade and seats. */
export function* finishTerrace(house: House): Steps {
  const { fabrics, design } = house;
  const { a, b, top, glass, door, upper, high } = terraceOf(design);
  const [ground] = partsOf(design);
  house.layBase(ground!, 0.14);
  house.floor(new BoxGeometry(a * 2 - 0.3, b * 2 - 0.3, 0.04));
  house.opening(move(glass.x, 0, b), glass.half, glass.from, glass.to, glass.panes, 0, false);
  house.opening(move(door.x, 0, b), door.half, 0.08, door.to, 1, 0.9);
  for (const sign of [1, -1]) house.opening(spin((sign * Math.PI) / 2, 0, 0, a), 0.7, 0.8, 2.2, 2, 0);
  const rooms = move(upper.x, 0, upper.z);
  house.opening(rooms.clone().multiply(move(upper.half * 0.42, 0, upper.deep)), 0.62, LIFT + 0.75, high.to, 2, 0, false);
  house.opening(rooms.clone().multiply(spin(Math.PI / 2, 0, 0, upper.half)), upper.deep * 0.55, high.from, high.to, 4, 0, false);
  house.opening(rooms.clone().multiply(spin(-Math.PI / 2, 0, 0, upper.half)), 0.6, LIFT + 0.8, LIFT + 2, 2, 0, false);

  yield;
  const isUp = (view: View) => view.rise * (house.wall.top + 0.6) > LIFT + 0.4;
  yield;
  // The floor of the terrace comes forward and shades the glass below.
  const front = b + 1.15;
  const edge = a + 0.12;
  const spans = Math.round((a * 2) / 0.9);
  const beams = Array.from({ length: spans + 1 }, (_, i) => block(0.14, 0.2, front + b + 0.1, ((i / spans) * 2 - 1) * (a - 0.08), LIFT - 0.13, (front - b) / 2));
  house.frame(plain(beams), new Matrix4(), LIFT - 0.7, house.beam);
  deck(house, a * 2 + 0.3, front + b + 0.1, move(0, LIFT + 0.02, -b - 0.1), isUp);
  posts(house, [-1, -0.33, 0.33, 1].map((x) => [x * (a - 0.05), front - 0.08]), LIFT - 0.05, isUp);
  railing(house, [[-edge, upper.z + upper.deep], [-edge, front], [edge, front]], LIFT + 0.04, isUp);
  railing(house, [[edge, front - 1.1], [edge, -b], [upper.x + upper.half, -b]], LIFT + 0.04, isUp);
  stairs(house, a, front - 0.5, front, isUp);

  yield;
  flatRoof(house, [upper.x, upper.z], upper.half + 0.4, upper.deep + 0.45, top - 0.02);
  yield;
  // Shade beside the rooms, over a table with its benches.
  const start = upper.x + upper.half + 0.1;
  const [shadeEnd, shadeTop] = [Math.min(a - 0.1, start + 3.1), LIFT + 2.45];
  const [z1, z2] = [-b + 0.2, b * 0.55];
  pergola(house, [start, shadeEnd], [z1, z2], shadeTop);
  shows(house, [house.add(mergeGeometries([z1 + 0.08, z2 - 0.08].map((z) => pole(0.06, shadeTop - LIFT).translate(shadeEnd - 0.08, (shadeTop + LIFT) / 2, z))), house.beam)], (view) => view.roof > 0.4);
  const [x, z, floor] = [(start + shadeEnd) / 2 + 0.35, (z1 + z2) / 2, LIFT + 0.05];
  const table = [plankGeometry(0.85, 1.9, 0.06).rotateX(Math.PI / 2).translate(x, floor + 0.74, z), block(0.09, 0.72, 0.6, x, floor + 0.36, z - 0.6), block(0.09, 0.72, 0.6, x, floor + 0.36, z + 0.6)];
  for (const side of [-1, 1]) table.push(plankGeometry(0.32, 1.8, 0.05).rotateX(Math.PI / 2).translate(x + side * 0.72, floor + 0.44, z), block(0.07, 0.42, 0.28, x + side * 0.72, floor + 0.21, z - 0.6), block(0.07, 0.42, 0.28, x + side * 0.72, floor + 0.21, z + 0.6));
  shows(house, [house.add(plain(table), house.plainWood)], isPlanted);

  yield;
  // Long boxes of clay with plants, along the edge.
  const clay = new MeshStandardMaterial({ map: fabrics.clay, color: "#a85f3d", roughness: 0.85 });
  const boxes: [number, number, number][] = [];
  for (let k = -a + 0.9; k < a - 1; k += 1.75) boxes.push([k, front - 0.3, 1.4]);
  const pots = boxes.map(([px, pz, long]) => block(long, 0.36, 0.32, px, floor + 0.18, pz));
  const big = new LatheGeometry([[0, 0], [0.2, 0], [0.31, 0.2], [0.32, 0.36], [0.25, 0.52], [0.28, 0.58], [0.22, 0.58], [0.21, 0.5], [0, 0.48]].map(([r, y]) => new Vector2(r, y)), 22).toNonIndexed();
  const corner: Spot = [start + 0.35, b * 0.75, 1];
  pots.push(big.translate(corner[0], floor, corner[1]));
  shows(house, [house.add(plain(pots), clay)], isPlanted);
  const vein = veinPicture();
  house.drawings.push(vein);
  shows(house, [house.add(bananaCrown(6).scale(0.5, 0.5, 0.5), patch(new MeshStandardMaterial({ map: vein, side: DoubleSide, vertexColors: true, color: "#6f9438", roughness: 0.62 }), "garden-banana", { leaf: true }), move(corner[0], floor - 0.05, corner[1]))], isPlanted);
  const random = dice(83);
  bushes(house, boxes.flatMap(([px, pz, long]): Spot[] => [-0.36, -0.12, 0.12, 0.36].map((part) => [px + part * long, pz, 0.5 + random() * 0.22])), floor + 0.33, 33);

  yield;
  lights(house, [new Vector3(start, shadeTop + 0.1, b * 0.5), new Vector3(a - 0.05, LIFT + 1.9, front - 0.1), new Vector3(start, shadeTop + 0.1, -b * 0.4)]);
  shows(house, [house.add(pole(0.035, 1.95).translate(a - 0.05, LIFT + 0.97, front - 0.1), house.beam)], isPlanted);
  house.lamp.position.set(glass.x * 0.4, 1.9, b + 0.7);
  house.lamp.distance = 8;
  house.props(b + 0.75, 1.15, 0);
  house.ladder(a + 0.8, -Math.PI / 2, 3.2);
}
