import { BoxGeometry, BufferGeometry, Float32BufferAttribute, CircleGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Matrix4, MeshStandardMaterial, Shape, ShapeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Design, Wall as WallName } from "./design";
import { flush, LIME, type House, type Spread } from "./house";
import type { Steps } from "./steps";
import { plankGeometry, type Drawing } from "./kit";
import { archedPane, block, deck, flatRoof, move, plain, pole, posts, railing, shows, spin, stairs } from "./carpentry";
import { finishPatio, finishTerrace } from "./gardens";
import { patternPicture, type Pattern } from "./patterns";
import { coatOf, LIFT, shapeOf, type View } from "./view";
import { blocksOf, dice, domesOf, floorsOf, LINING, ovalAt, OVAL_GLASS, ovalOf, partsOf, passage, SILL, terraceOf, VAULT, type Dome, type Placed, type Wall } from "./wall";

interface Part {
  wall: Wall;
  made: WallName;
  /** Height where it starts. */
  low: number;
  drawing?: Drawing;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The drawing fits the wall a whole number of times, so that a round one has no seam. */
const drawn = (pattern: Pattern, from: number, to: number, around: number): Drawing => {
  const wide = (to - from) * 2;
  return { map: patternPicture(pattern), from, to, wide: around / Math.max(1, Math.round(around / wide)) };
};

/** The drawing of a house of one piece, under its windows. */
export function drawingOf(design: Design): Drawing | undefined {
  if (!coatOf(design)) return undefined;
  const [a, b] = shapeOf(design);
  if (design.kind === "dome") return drawn("suns", 0.3, 1.02, 2 * Math.PI * a);
  if (design.kind === "cabin") return drawn("diamonds", 0.28, 0.92, 2 * Math.max(a, b));
  return undefined;
}

/** The picture of the glass covers this part of it, from 0 to 1. */
export function fitGlass(geometry: BufferGeometry, from = 0, to = 1): BufferGeometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const [at, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
  for (let i = 0; i < at.count; i++) uv.setXY(i, from + ((at.getX(i) - min.x) / (max.x - min.x)) * (to - from), (at.getY(i) - min.y) / (max.y - min.y));
  return geometry;
}

/** The parts of the house, what each is made of, and what is drawn on it. */
export function planOf({ design }: House): Part[] {
  const walls = partsOf(design);
  const { wall: made } = design;
  if (design.kind === "domes") return domesOf(design).map(({ radius }, i) => {
    const high = i ? 0.95 : 1.3;
    return { wall: walls[i]!, made, low: 0, drawing: drawn(i ? "diamonds" : "suns", 0.42, 0.42 + high, 2 * Math.PI * radius) };
  });
  if (design.kind === "flat") {
    const { tower } = blocksOf(design);
    return [
      { wall: walls[0]!, made, low: 0, drawing: drawn("weave", 0.5, 3.45, tower.half * 2) },
      { wall: walls[1]!, made, low: 0 },
    ];
  }
  if (design.kind === "curve") return [{ wall: walls[0]!, made, low: 0, drawing: drawn("waves", 0.5, 2.25, ovalOf(design).long!) }];
  if (design.kind === "patio") return [{ wall: walls[0]!, made, low: 0, drawing: drawn("suns", 0.4, 1.5, shapeOf(design)[0]) }];
  if (design.kind === "terrace") {
    const { a, upper } = terraceOf(design);
    return [
      { wall: walls[0]!, made, low: 0, drawing: drawn("diamonds", 0.35, 1.2, a * 2) },
      { wall: walls[1]!, made, low: LIFT, drawing: drawn("weave", LIFT + 0.25, LIFT + 2.45, upper.half * 2) },
    ];
  }
  return [
    { wall: walls[0]!, made, low: 0, drawing: drawn("diamonds", 0.35, 1.25, floorsOf(design).a * 2) },
    { wall: walls[1]!, made: "madera", low: LIFT },
  ];
}

export function* finishModern(house: House): Steps {
  yield* ({ domes: finishDomes, flat: finishFlat, curve: finishCurve, loft: finishLoft, patio: finishPatio, terrace: finishTerrace } as Record<string, (house: House) => Steps>)[house.design.kind]!(house);
}

const limeOf = (house: House) => new MeshStandardMaterial({ map: house.fabrics.plaster, bumpMap: house.fabrics.plaster, bumpScale: 0.8, color: "#f4e2c4", roughness: 0.95 });

/** Doors and windows of glass under an arch, between thin bars of wood. */
function glazedArch(house: House, where: Matrix4, { half, straight, leaves }: Dome, from: number) {
  const outline = (size: number) => {
    const shape = new Shape();
    shape.moveTo(-size, 0);
    shape.lineTo(-size, straight);
    shape.absarc(0, straight, size, Math.PI, 0, true);
    shape.lineTo(size, 0);
    return shape;
  };
  const rim = outline(half);
  rim.lineTo(half - 0.08, 0);
  rim.lineTo(half - 0.08, straight);
  rim.absarc(0, straight, half - 0.08, 0, Math.PI, false);
  rim.lineTo(-half + 0.08, 0);
  const parts: BufferGeometry[] = [new ExtrudeGeometry(rim, { depth: 0.14, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, -0.07)];
  const [inner, free] = [half - 0.06, Math.min(half - 0.06, passage(half, leaves))];
  const across = (x: number) => (x / inner + 1) / 2;
  for (const side of [-1, 1]) {
    const pane = (x1: number, x2: number) => {
      const [a, b] = side < 0 ? [-x2, -x1] : [x1, x2];
      const { bars, glass } = archedPane(inner, straight, a, b);
      return { bars, glass: fitGlass(glass, across(a), across(b)) };
    };
    // The two leaves in the middle open, and the panes beside them do not.
    if (inner - free > 0.05) {
      const { bars, glass } = pane(free, inner);
      parts.push(...bars);
      house.frame(glass, where, from, house.glass).castShadow = false;
    }
    const { bars, glass } = pane(0.004, free);
    bars.push(new CylinderGeometry(0.013, 0.013, 0.42, 8).toNonIndexed().translate(side * 0.11, 1, 0.09));
    house.leaf(bars, glass, where, side * free, -side, from);
  }
  house.frame(mergeGeometries(parts), where, from, house.plainWood);
}

function* finishDomes(house: House): Steps {
  const domes = domesOf(house.design);
  const walls = partsOf(house.design);
  const lime = limeOf(house);
  domes.forEach((dome, i) => {
    const { radius, turn, half, straight, centre } = dome;
    const place = new Matrix4().makeRotationY(turn).setPosition(centre[0], 0, centre[1]);
    house.layBase(walls[i]!);
    house.floor(new CircleGeometry(radius - 0.2, 40).translate(centre[0], -centre[1], 0));
    house.portal(radius, dome, 1.5, walls[i]!, place);
    // A line of lime around the arch.
    const shape = new Shape();
    const [outer, inner] = [half + 0.33, half + 0.17];
    shape.moveTo(-outer, 0.02);
    shape.lineTo(-outer, straight);
    shape.absarc(0, straight, outer, Math.PI, 0, true);
    shape.lineTo(outer, 0.02);
    shape.lineTo(inner, 0.02);
    shape.lineTo(inner, straight);
    shape.absarc(0, straight, inner, 0, Math.PI, false);
    shape.lineTo(-inner, 0.02);
    const trim = house.add(new ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false, curveSegments: 32 }).translate(0, 0, radius + 0.38), lime, place);
    shows(house, [trim], (view) => view.coat > 0.75);
    glazedArch(house, place.clone().multiply(move(0, 0.04, radius - 0.08)), dome, straight + half);
    house.halo(new Vector3(0, 1.2, radius + 0.3).applyMatrix4(place), half * 4);
    const [side] = walls[i]!.sides;
    house.crown(move(centre[0], side!.height(side!.top!) - 0.13, centre[1]));
    if (turn) {
      let level = 0;
      while (side!.height(level) < SILL) level += 0.02;
      house.porthole(side!.frame(Math.sign(turn) * 1.35, level));
    }
  });
  const { radius, half } = domes[0]!;
  // A short vault joins the rooms, where the domes meet.
  const inside = LINING[house.design.wall] + 0.01;
  const passages = limeOf(house);
  passages.color.set(LIME).multiplyScalar(1.3);
  house.painted.push(passages);
  for (const { centre: [x, z], radius: side } of domes.slice(1)) {
    const profile = new Shape();
    const thick = VAULT.half + 0.2;
    profile.moveTo(-thick, 0);
    profile.lineTo(-thick, VAULT.straight);
    profile.absarc(0, VAULT.straight, thick, Math.PI, 0, true);
    profile.lineTo(thick, 0);
    profile.lineTo(VAULT.half, 0);
    profile.lineTo(VAULT.half, VAULT.straight);
    profile.absarc(0, VAULT.straight, VAULT.half, 0, Math.PI, false);
    profile.lineTo(-VAULT.half, 0);
    const long = Math.hypot(x, z);
    const vault = new ExtrudeGeometry(profile, { depth: long, bevelEnabled: false, curveSegments: 24 });
    const [here, there] = [walls[0]!.skin!, walls[domes.findIndex(({ radius: one, centre }) => one === side && centre[0] === x)]!.skin!];
    flush(vault, (px, py, pz) => (pz < long / 2 ? Math.min(here(px, py, inside), long - there(px, py, 0)) : Math.max(long - there(px, py, inside), here(px, py, 0))));
    // It is only seen from the rooms, and has their colour.
    shows(house, [house.add(vault, passages, new Matrix4().makeRotationY(Math.atan2(x, z)))], (view) => view.coat > 0.42);
  }
  house.lamp.position.set(0, 1.6, radius + 0.6);
  house.lamp.distance = 8;
  yield;
  // A round terrace of stone in front of the big arch.
  const terrace = house.add(new CylinderGeometry(half + 1.5, half + 1.6, 0.12, 48).scale(1, 1, 0.75).translate(0, 0.02, radius + 0.9), new MeshStandardMaterial({ map: house.fabrics.rock, bumpMap: house.fabrics.rock, bumpScale: 2.5, color: "#d9c3a8", roughness: 0.95 }));
  shows(house, [terrace], (view) => view.footing > 0.9);
  house.props(radius + 0.75, half + 0.42, 0.06);
  house.ladder(radius + 1, 0.62, 3.4);
}

function* finishFlat(house: House): Steps {
  const { a, b, high, tower, glass, side } = blocksOf(house.design);
  for (const wall of partsOf(house.design)) house.layBase(wall, 0.14);
  house.floor(new BoxGeometry(a * 2 - 0.3, b * 2 - 0.3, 0.04));
  house.opening(move(glass.x, 0, b), glass.half, glass.from, glass.to, glass.panes, 0, false);
  // The way from the long block to the tall one.
  const { door } = tower;
  house.frame(mergeGeometries([block(door.half * 2 + 0.16, 0.08, 0.56, 0, door.to, -0.2), ...[-1, 1].map((side) => block(0.08, door.to, 0.56, side * (door.half + 0.03), door.to / 2, -0.2))]), spin(Math.PI / 2, 0, 0, tower.x + tower.half), door.to, house.plainWood);
  house.opening(spin(Math.PI / 2, 0, 0, a), side, 0.75, glass.to, 2, 0, false);
  house.opening(move(tower.x, 0, tower.z).multiply(spin(-Math.PI / 2, 0, 0, tower.half)), 0.4, 1.1, 3, 1, 0, false);
  const front = 1.75;
  flatRoof(house, [tower.half + 0.15, front / 2 - 0.2], a - tower.half + 0.4, b + front / 2 + 0.25, high - 0.02);
  flatRoof(house, [tower.x, tower.z], tower.half + 0.22, tower.deep + 0.22, tower.high - 0.02);
  const right = a + 0.25;
  const left = tower.x + tower.half + 0.1;
  const edge = b + front - 0.1;
  posts(house, [[right, edge], [(right + left) / 2 + 0.2, edge]], high + 0.05, (view) => view.roof > 0);
  deck(house, right - left + 0.3, front, move((right + left) / 2 + 0.1, 0.13, b + 0.08), (view) => view.roof > 0.02);
  shows(house, [house.add(plankGeometry(2.4, 0.4, 0.07).rotateX(-Math.PI / 2), house.beam, move(glass.x, 0.05, b + front + 0.34))], (view) => view.roof > 0.02);
  house.lamp.position.set(glass.x, 2, b + 0.9);
  house.lamp.distance = 8;
  house.props(b + front - 0.45, Math.min(glass.half, 1.5), 0.15);
  house.ladder(a + 0.9, Math.PI / 2, 3);
}

function* finishCurve(house: House): Steps {
  const { design } = house;
  const { shape, frame, glass, panes, portholes, long } = ovalOf(design);
  const [wall] = partsOf(design);
  house.layBase(wall!, 0.14, 0.09);
  const inside = new Shape(Array.from({ length: 80 }, (_, i) => { const [x, z] = ovalAt(shape, (i / 80) * Math.PI * 2); return new Vector2(x * 0.95, -z * 0.95); }));
  house.floor(new ShapeGeometry(inside));

  yield;
  // The glass follows the curve in flat panes, with a post between them.
  const { from, to } = OVAL_GLASS;
  const count = panes;
  const wide = (glass * 2) / count;
  const bars: BufferGeometry[] = [];
  for (let i = 0; i <= count; i++) if (i * 2 !== count) bars.push(block(0.08, to - from, 0.2, 0, (from + to) / 2, -0.12).applyMatrix4(frame(-glass + i * wide, 0)));
  for (let i = 0; i < count; i++) {
    const at = frame(-glass + (i + 0.5) * wide, 0);
    const isLeaf = i === count / 2 - 1 || i === count / 2;
    const rails = (isLeaf ? [from + 0.04, to - 0.45, to - 0.06] : [from + 0.04, to - 0.45]).map((y) => block(isLeaf ? wide - 0.09 : wide + 0.02, 0.08, isLeaf ? 0.07 : 0.18, 0, y, -0.12));
    const glazing = fitGlass(new BoxGeometry(isLeaf ? wide - 0.09 : wide, to - from, 0.02), i / count, (i + 1) / count).translate(0, (from + to) / 2, -0.13);
    bars.push(block(wide + 0.02, 0.08, 0.18, 0, to, -0.12).applyMatrix4(at));
    if (isLeaf) {
      const side = i < count / 2 ? 1 : -1;
      for (const x of [-1, 1]) rails.push(block(0.06, to - from - 0.04, 0.07, x * (wide / 2 - 0.065), (from + to) / 2, -0.12));
      house.leaf(rails, glazing, at, -side * (wide / 2 - 0.05), side, to);
    } else {
      bars.push(...rails.map((rail) => rail.applyMatrix4(at)));
      house.frame(glazing, at, to, house.glass).castShadow = false;
    }
  }
  house.frame(mergeGeometries(bars), new Matrix4(), to, house.plainWood);
  for (const s of [-glass * 0.5, glass * 0.5]) house.halo(new Vector3(0, 1.3, 0.35).applyMatrix4(frame(s, 0)), 2.8);
  for (const s of portholes) house.porthole(frame(s, SILL));

  yield;
  // The roof is a hat that rises and falls as it goes around.
  const [a, b, high] = shape;
  const edge = 1 + 1.25 / Math.sqrt(a * b);
  const roofAt = (q: number, angle: number) => {
    const [x, z] = ovalAt(shape, angle);
    const swell = clamp((q - 0.7) / (edge - 0.7)) ** 2 * 0.34 * Math.sin(angle * 3 + 1.2);
    return new Vector3(x * q, high + 0.1 + 1.95 * (Math.exp(-1.6 * q * q) - Math.exp(-1.6)) + swell, z * q);
  };
  const [rings, parts] = [12, 72];
  const surface = (away: number, inner: number) => {
    const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (let i = 0; i <= rings; i++) for (let k = 0; k <= parts; k++) {
      const q = inner + ((edge - inner) * i) / rings;
      const at = roofAt(q, (k / parts) * Math.PI * 2 - Math.PI);
      position.push(at.x, at.y + away, at.z);
      uv.push((k / parts) * long!, q * 4);
      if (i < rings && k < parts) { const n = i * (parts + 1) + k; index.push(n, n + parts + 1, n + 1, n + 1, n + parts + 1, n + parts + 2); }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  const ceiling = house.add(surface(0, 0.02), new MeshStandardMaterial({ map: house.fabrics.cane, color: design.roof === "living" ? "#7b5a3c" : "#a88a5c", roughness: 1, side: DoubleSide }));
  yield;
  // Rafters come out like the ribs of an umbrella, and a bent beam joins their ends.
  const ribs: BufferGeometry[] = [];
  const beams = Math.round(long! / 0.85);
  const between = (p: Vector3, q: Vector3, radius: number) => {
    const along = q.clone().sub(p);
    const length = along.length();
    const up = along.normalize();
    const side = new Vector3(up.z, 0, -up.x).normalize();
    return pole(radius, length).applyMatrix4(new Matrix4().makeBasis(side, up, new Vector3().crossVectors(side, up)).setPosition(p.clone().add(q).multiplyScalar(0.5)));
  };
  const sink = new Vector3(0, -0.07, 0);
  for (let i = 0; i < beams; i++) {
    const angle = (i / beams) * Math.PI * 2;
    ribs.push(between(roofAt(0.9, angle).add(sink), roofAt(edge - 0.02, angle).add(sink), 0.055));
  }
  for (let i = 0; i < 48; i++) ribs.push(between(roofAt(edge - 0.02, (i / 48) * Math.PI * 2), roofAt(edge - 0.02, ((i + 1) / 48) * Math.PI * 2), 0.06));
  const frames = house.add(mergeGeometries(ribs), house.beam);
  shows(house, [frames], (view) => view.roof > 0.05);
  shows(house, [ceiling], (view) => view.roof > 0.3);
  const spread: Spread = (across, up, away, start = 0, loose = 0) => {
    const random = dice(31);
    const placed: Placed[] = [];
    let q = edge;
    for (let row = 0; q > 0.03; row++) {
      const step = up / roofAt(q, 0).distanceTo(roofAt(q - 0.05, 0)) * 0.05;
      let around = 0;
      for (let k = 1; k <= 24; k++) around += roofAt(q, ((k - 1) / 24) * Math.PI * 2).distanceTo(roofAt(q, (k / 24) * Math.PI * 2));
      const columns = Math.max(5, Math.round(around / across));
      for (let i = 0; i < columns; i++) {
        const angle = ((i + (row % 2) * 0.35 + (random() - 0.5) * loose) / columns) * Math.PI * 2;
        const at = roofAt(Math.max(0.01, q + (random() - 0.5) * loose * step * 0.6), angle);
        const right = roofAt(q, angle + 0.02).sub(roofAt(q, angle - 0.02)).normalize();
        const inward = roofAt(q - 0.03, angle).sub(roofAt(q, angle)).normalize();
        const out = new Vector3().crossVectors(right, inward).normalize();
        const rise = new Vector3().crossVectors(out, right);
        placed.push({
          matrix: new Matrix4().makeBasis(right, rise, out).setPosition(at.addScaledVector(out, away - 0.08).addScaledVector(rise, start * 0.75)).multiply(new Matrix4().makeRotationZ((random() - 0.5) * 0.14 * loose)),
          key: row * up + random() * 0.05,
        });
      }
      q -= step;
    }
    return placed;
  };
  house.cover(spread);
  const tip = house.add(new CylinderGeometry(0.12, 0.34, 0.26, 20), new MeshStandardMaterial({ map: design.roof === "thatch" ? house.fabrics.thatch : house.fabrics.wood, color: design.roof === "living" ? "#5f6f35" : "#b3a287", roughness: 1 }), new Matrix4().setPosition(roofAt(0.01, 0).add(new Vector3(0, 0.2, 0))));
  shows(house, [tip], (view) => view.roof > 0.97);

  yield;
  const front = b * 1.18;
  const columns = Array.from({ length: 6 }, (_, i) => ((i + 0.5) / 6 - 0.5) * 2.1).map((angle) => roofAt(edge - 0.12, angle));
  for (const at of columns) posts(house, [[at.x, at.z]], at.y, (view) => view.roof > 0.05);
  const terrace = house.add(new CylinderGeometry(1, 1, 0.12, 64).scale(glass + 1.1, 1, 1.75).translate(0, 0.03, front - 0.35), new MeshStandardMaterial({ map: house.fabrics.rock, bumpMap: house.fabrics.rock, bumpScale: 2.5, color: "#d9c3a8", roughness: 0.95 }));
  shows(house, [terrace], (view) => view.footing > 0.9);
  house.lamp.position.set(0, 1.9, front + 0.6);
  house.lamp.distance = 7;
  house.props(front + 0.45, 1.4, 0.08);
  house.ladder(a + 0.7, Math.PI / 2, 2.9);
}

function* finishLoft(house: House): Steps {
  const { a, b, eaves, glass, door, upper } = floorsOf(house.design);
  const [ground] = partsOf(house.design);
  house.layBase(ground!, 0.14);
  house.floor(new BoxGeometry(a * 2 - 0.3, b * 2 - 0.3, 0.04));
  house.opening(move(glass.x, 0, b), glass.half, glass.from, glass.to, 4, 0, false);
  house.opening(move(door.x, 0, b), door.half, 0.08, door.to, 1, 0.9);
  house.opening(move(0, 0, b), upper.half, upper.from, upper.to, 4, 0, false);
  for (const sign of [1, -1]) {
    house.opening(spin((sign * Math.PI) / 2, 0, 0, a), 0.7, 0.8, 2.2, 2, 0);
    house.opening(spin((sign * Math.PI) / 2, 0, 0, a), 0.6, LIFT + 0.8, LIFT + 2, 2, 0, false);
  }
  yield;
  // Heavy beams carry the upper floor and come out under the balcony.
  const deep = 1.5;
  const count = Math.round((a * 2) / 0.9);
  const carried = Array.from({ length: count + 1 }, (_, i) => block(0.14, 0.2, b * 2 + deep + 0.25, ((i / count) * 2 - 1) * (a - 0.08), LIFT - 0.13, deep / 2));
  for (const z of [b, -b]) carried.push(block(a * 2 + 0.3, 0.2, 0.2, 0, LIFT + 0.02, z));
  for (const x of [a, -a]) carried.push(block(0.2, 0.2, b * 2 + 0.3, x, LIFT + 0.02, 0));
  house.frame(plain(carried), new Matrix4(), LIFT - 0.7, house.beam);
  const isUp = (view: View) => view.rise * (house.wall.top + 0.6) > LIFT + 0.4;
  deck(house, a * 2 + 0.3, deep, move(0, LIFT + 0.02, b + 0.08), isUp);
  // The floor of the rooms above is the ceiling of those below.
  deck(house, a * 2 - 0.3, b * 2 - 0.1, move(0, LIFT + 0.02, -b + 0.1), isUp);
  posts(house, [-1, -0.34, 0.34, 1].map((x) => [x * (a - 0.05), b + deep - 0.05]), LIFT - 0.05, isUp);

  yield;
  // The rail leaves a way in from the stairs at the right.
  const front = b + deep + 0.02;
  railing(house, [[-a - 0.08, b], [-a - 0.08, front], [a + 0.08, front]], LIFT + 0.04, isUp);
  stairs(house, a, b + deep - 0.4, front, isUp);

  yield;
  house.roof(a, b, eaves, deep + 0.25, false);
  const top = eaves - (deep + 0.05) * 0.62 + 0.06;
  const high = [-1, -0.34, 0.34, 1].map((x) => new CylinderGeometry(0.06, 0.07, top - LIFT, 12).translate(x * (a - 0.05), (top + LIFT) / 2, b + deep - 0.05));
  high.push(pole(0.07, a * 2 + 1).rotateZ(Math.PI / 2).translate(0, top, b + deep - 0.05));
  shows(house, [house.add(mergeGeometries(high), house.beam)], (view) => view.roof > 0);
  house.lamp.position.set(glass.x * 0.4, 1.9, b + 0.7);
  house.lamp.distance = 8;
  house.props(b + 0.75, 1.15, 0);
  house.ladder(a + 0.8, -Math.PI / 2, 3.2);
}
