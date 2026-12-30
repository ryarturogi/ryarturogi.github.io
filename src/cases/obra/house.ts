import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry, Matrix4,
  Mesh, MeshStandardMaterial, PointLight, Quaternion, RepeatWrapping, Shape, SphereGeometry, Sprite, SpriteMaterial, Texture, TorusGeometry, Vector2, Vector3, Vector4, type IUniform, type Material, type Object3D,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canHaveGlass, isModern, type Decor, type Design, type Wall as WallName } from "./design";
import {
  bagGeometry, brickGeometry, bunch, caneGeometry, lumpGeometry, patch, pieceMaterial, Pieces, plankGeometry, shellMaterial, shellOf, stoneGeometry,
  type Drawing, type Fabric, type Fabrics,
} from "./kit";
import { panePicture } from "./plants";
import { BOTTLES, bottleGeometry, bottleMaterial, layBottles } from "./bottles";
import { drawingOf, finishModern, fitGlass, planOf } from "./modern";
import type { Steps } from "./steps";
import { archedPane, block } from "./carpentry";
import { clear, furniture, type Interior } from "./furniture";
import { coatOf, LIFT, shapeOf, type View } from "./view";
import { LINING, CABIN_DOOR, dice, DOOR, type Dome, layCourses, OVEN_BASE, passage, ROUND, roundWindows, SILL, SLOPE, wallOf, WINDOW, windowHalf, windowPlace, type Piece, type Placed, type Wall } from "./wall";

type Tint = (random: () => number, colour: Color) => void;
const shades = (colours: string[], spread = 0.12): Tint => (random, colour) => {
  colour.set(colours[Math.floor(random() * colours.length)]!).multiplyScalar(1 - spread / 2 + random() * spread);
};
const STONES = shades(["#a39c90", "#8b8983", "#b3a48c", "#77787a", "#94866f", "#6b6660", "#c0b5a2"], 0.24);
const WOOD = shades(["#f0d3ae", "#e2c096", "#f6deba"], 0.14);

interface Masonry {
  piece: Piece;
  shape: (length: number, height: number, depth: number) => BufferGeometry;
  fabric: Fabric;
  bump: number;
  tint: Tint;
  /** Earth between the pieces, this far behind their face. */
  mortar?: number;
}

const MASONRY: Record<WallName, Masonry> = {
  superadobe: { piece: { length: 0.95, height: 0.2, depth: 0.4, loose: 0.5 }, shape: bagGeometry, fabric: "bag", bump: 0.9, tint: shades(["#f3f0ea", "#e9e5dc", "#f6f4ef", "#e0d9cb"], 0.08), mortar: 0.12 },
  coB: { piece: { length: 0.44, height: 0.2, depth: 0.36, loose: 1 }, shape: lumpGeometry, fabric: "clay", bump: 2.4, tint: shades(["#e2cdb6", "#d3b99d", "#c9ae93"]), mortar: 0.08 },
  adobe: { piece: { length: 0.4, height: 0.14, depth: 0.24, loose: 0.35 }, shape: brickGeometry, fabric: "clay", bump: 2, tint: shades(["#e8d6c2", "#d8c0a8", "#c9a98d", "#dec7b0"], 0.14), mortar: 0.022 },
  piedra: { piece: { length: 0.38, height: 0.25, depth: 0.32, loose: 1.3 }, shape: stoneGeometry, fabric: "rock", bump: 3, tint: STONES, mortar: 0.07 },
  madera: { piece: { length: 2.4, height: 0.2, depth: 0.06, loose: 0.12 }, shape: plankGeometry, fabric: "wood", bump: 1.6, tint: WOOD, mortar: 0.05 },
  quincha: { piece: { length: 1.2, height: 0.075, depth: 0.07, loose: 0.5 }, shape: (length, height) => caneGeometry(length, height), fabric: "cane", bump: 1, tint: shades(["#d8c49a", "#bfa678", "#a98f63", "#cbb488"], 0.2), mortar: 0.16 },
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const glowTexture = () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d")!;
  const light = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, "rgb(255 190 110 / 0.55)");
  light.addColorStop(0.3, "rgb(255 150 70 / 0.2)");
  light.addColorStop(1, "rgb(255 120 40 / 0)");
  context.fillStyle = light;
  context.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
};

export type Spread = (across: number, up: number, away: number, from?: number, loose?: number) => Placed[];

/** The colour of the rooms. */
export const LIME = "#f1dfc6";

/** Moves the end of a vault to the surface of a wall, so that nothing of it stands out in the room. */
export function flush(geometry: BufferGeometry, end: (x: number, y: number, z: number) => number) {
  const at = geometry.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setZ(i, end(at.getX(i), at.getY(i), at.getZ(i)));
  geometry.computeVertexNormals();
}

/** One building, piece by piece. `update` puts it at any point of the work. */
export class House {
  group = new Group();
  wall: Wall;
  private pieces: { set: Pieces; part: (view: View) => number }[] = [];
  private level: IUniform<number> = { value: 0 };
  private coat: IUniform<number> = { value: 0 };
  private wet: IUniform<number> = { value: 0 };
  private glow: IUniform<number> = { value: 0 };
  private dry: IUniform<number> = { value: 0 };
  fades: { objects: Object3D[]; part: (view: View) => number }[] = [];
  private windows: Object3D[] = [];
  glass: MeshStandardMaterial;
  /** From inside, or with a visitor at the door, one sees through the glass. */
  private clear = new MeshStandardMaterial({ color: "#dcebea", roughness: 0.06, transparent: true, opacity: 0.14, depthWrite: false });
  private leaves: { mesh: Mesh; shut: Quaternion; side: number }[] = [];
  private opened = 0;
  /** The things of the rooms, which are made when somebody visits them. */
  private interior: Interior | null = null;
  isEmpty = false;
  private isVisited = false;
  /** The plaster of the rooms. */
  private linings: MeshStandardMaterial[] = [];
  /** The plaster that turns from a room into its door, which only a visitor sees. */
  private jambs: Mesh[] = [];
  /** Other plaster that has the paint of the rooms. */
  painted: MeshStandardMaterial[] = [];
  /** The band at the foot of the walls of a room: its colour, and on how many floors it is. */
  private band = { value: new Vector4(1, 1, 1, 0) };
  private warm = new Color("#ffc07a");
  private pane = panePicture();
  private wood: Material;
  private halos: Sprite[] = [];
  /** Sun that comes back from the walls of a garden, where only the lamp could light it. */
  daylight = 0;
  lamp = new PointLight("#ff9a45", 0, 5, 1.6);
  /** Where the lamp hangs when nobody visits the house. */
  private home: { position: Vector3; distance: number } | null = null;
  private roofSlabs: Mesh[] = [];
  private last = "";
  /** The pieces of the walls, which nobody sees under a finished coat. */
  private hidden: Object3D[] = [];
  private coats: Mesh[] = [];
  /** Pictures made for this house alone. */
  drawings: Texture[] = [];
  private finishedCoat: number;

  /** The house has no walls until `raise` ends. */
  constructor(readonly design: Design, readonly fabrics: Fabrics) {
    this.wall = wallOf(design);
    this.finishedCoat = coatOf(design);
    this.wood = pieceMaterial(fabrics.wood, 1.4, { color: "#c9b49a" });
    this.glass = new MeshStandardMaterial({ map: this.pane, emissiveMap: this.pane, roughness: 0.14, metalness: 0.2, emissive: "#ffb765", emissiveIntensity: 0 });
    this.pane.wrapS = this.pane.wrapT = RepeatWrapping;
  }

  /** Makes every piece of the house, in short steps. */
  *raise(): Steps {
    const { design } = this;
    if (isModern(design.kind)) yield* this.raiseModern();
    else {
      const drawing = drawingOf(design);
      this.setBottles([{ wall: this.wall, drawing }]);
      yield* this.raiseWalls(this.wall, design.wall, (view) => view.rise, this.finishedCoat > 0, drawing);
    }
    yield;
    if (isModern(design.kind)) yield* finishModern(this);
    else if (design.kind === "dome") yield* this.finishDome();
    else if (design.kind === "cabin") yield* this.finishCabin();
    else yield* this.finishOven();
    this.home = { position: this.lamp.position.clone(), distance: this.lamp.distance };
    this.group.add(this.lamp);
  }

  add(geometry: BufferGeometry, material: Material, where?: Matrix4) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    if (where) mesh.applyMatrix4(where);
    this.group.add(mesh);
    return mesh;
  }

  lay(geometry: BufferGeometry, material: Material, placed: Placed[], tint: Tint, part: (view: View) => number, fall?: number) {
    const set = new Pieces(geometry, material, placed, tint, fall);
    this.pieces.push({ set, part });
    this.group.add(set.mesh);
    return set;
  }

  /** Bottles lie across the wall, so their ends show on both faces of it. */
  private setBottles(walls: { wall: Wall; drawing?: Drawing }[]) {
    if (!this.design.glass || !canHaveGlass(this.design)) return;
    const placed = layBottles(this.design, walls, this.finishedCoat ? 0.085 : 0.02);
    if (!placed.length) return;
    const heights = placed.map(({ key }) => key);
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    const top = this.wall.top + 0.6;
    this.lay(bottleGeometry(), bottleMaterial(this.glow), placed, shades(BOTTLES, 0.2), (view) => clamp((view.rise * top - low - 0.2) / (high - low + 0.01)), 0.2);
  }

  /** The walls of a house of today: each part has its own material and drawings. */
  private *raiseModern(): Steps {
    const all = this.wall.top + 0.6;
    const plan = planOf(this);
    this.setBottles(plan);
    for (const { wall, made, low, drawing } of plan) {
      // Every part grows at the same height, so an upper floor waits for the one below.
      yield;
      yield* this.raiseWalls(wall, made, (view) => clamp((view.rise * all - low) / (wall.top - low + 0.1)), made !== "madera", drawing);
    }
  }

  private *raiseWalls(wall: Wall, name: WallName, part: (view: View) => number, coated: boolean, drawing?: Drawing): Steps {
    const { design, fabrics } = this;
    const made = MASONRY[name];
    const scale = design.kind === "oven" ? 0.42 : 1;
    // A house of today has narrow boards.
    const slim = name === "madera" && isModern(design.kind) ? 0.55 : 1;
    const piece = { length: made.piece.length * scale, height: made.piece.height * scale * slim, depth: made.piece.depth * scale, loose: made.piece.loose };
    const placed = layCourses(wall, piece);
    if (design.kind === "dome") placed.push(...this.archPieces(piece));
    if (wall.dome) placed.push(...this.archPieces(piece, wall.dome));
    const { mesh } = this.lay(made.shape(piece.length, piece.height, piece.depth), pieceMaterial(fabrics[made.fabric], made.bump * scale, isModern(design.kind) && name === "madera" ? { color: new Color(1.7, 1.55, 1.4) } : {}), placed, made.tint, part);
    if (coated) this.hidden.push(mesh);
    if (drawing) this.drawings.push(drawing.map);

    yield;
    const step = design.kind === "oven" ? 0.05 : 0.13;
    const still = { value: 0 };
    if (made.mortar) {
      const mortar = this.add(yield* shellOf(wall, -made.mortar * scale, step), shellMaterial(fabrics.clay, 1.5, { level: this.level, wet: still, glow: still }, { color: "#b39a80" }));
      mortar.castShadow = false;
    }
    yield;
    // The plaster inside holds the light of the lamp.
    const inside = yield* shellOf(wall, -(design.kind === "oven" ? 0.15 : LINING[name]), step);
    const lining = this.add(inside, shellMaterial(fabrics.clay, 1.5, { level: this.level, wet: still, glow: this.glow, foot: this.band }, { side: DoubleSide, color: name === "madera" ? "#a98b6b" : "#cdb296" }));
    this.linings.push(lining.material as MeshStandardMaterial);
    if (coated) {
      yield;
      const parts = [yield* shellOf(wall, 0.07 * scale, step * 0.8, 0.012 * scale)];
      const clay = this.add(mergeGeometries(parts), shellMaterial(fabrics.plaster, 0.8, { level: this.coat, wet: this.wet, glow: still }, { color: this.finish }, drawing));
      clay.castShadow = false;
      this.coats.push(clay);
    }
  }

  /** The path of the arch over the door: out on the ground at both sides, and round over the head. */
  private archPath(count: number, radius: number, half: number, straight: number) {
    const bend = (Math.PI * half) / 2;
    const long = straight + bend + 0.12;
    const at = (d: number) => {
      const s = Math.abs(d);
      const y = s > bend ? straight - (s - bend) : straight + half * Math.cos(s / half);
      const x = s > bend ? half : half * Math.sin(s / half);
      return new Vector3(Math.sign(d) * x, y, radius - 0.18);
    };
    return Array.from({ length: count + 1 }, (_, i) => {
      const d = -long + (2 * long * i) / count;
      const point = at(d);
      const along = at(Math.min(long, d + 0.02)).sub(at(Math.max(-long, d - 0.02))).normalize();
      const across = new Vector3().crossVectors(new Vector3(0, 0, 1), along).normalize();
      return { point, along, across, front: new Vector3().crossVectors(along, across), radius };
    });
  }

  private archPieces(piece: Piece, { radius, half: opening, straight, centre, turn }: Omit<Dome, "leaves"> = { radius: shapeOf(this.design)[0], half: DOOR.half, straight: DOOR.straight, centre: [0, 0], turn: 0 }): Placed[] {
    const random = dice(23);
    const half = opening + 0.19;
    const [path, long] = [this.archPath(200, radius, half, straight), 2 * (straight + (Math.PI * half) / 2)];
    const place = new Matrix4().makeRotationY(turn).setPosition(centre[0], 0, centre[1]);
    // Each piece lies across the arch, so its thin side follows the path.
    const count = Math.round(long / (piece.height * 1.02));
    return Array.from({ length: count }, (_, i) => {
      const { point, along, across, front } = path[Math.round(((i + 0.5) / count) * 200)]!;
      const matrix = place.clone().multiply(new Matrix4().makeBasis(across.clone().negate(), along, front).setPosition(point))
        .multiply(new Matrix4().makeRotationZ((random() - 0.5) * 0.1 * piece.loose))
        .scale(new Vector3(0.4 / piece.length, 1, 0.95 / piece.depth));
      return { matrix, key: Math.max(piece.height / 2, point.y) + 0.02 };
    });
  }

  /** The smooth entrance of a dome, as deep as the wall leans back. */
  portal(radius: number, { half: opening, straight }: { half: number; straight: number }, deep: number, { skin }: Wall, where?: Matrix4) {
    const outline = (half: number, wide: number) => {
      const path = new Shape();
      path.moveTo(-half, -0.1);
      path.lineTo(-half, straight);
      path.absarc(0, straight, half, Math.PI, 0, true);
      path.lineTo(half, -0.1);
      const inner = half - wide;
      path.lineTo(inner, -0.1);
      path.lineTo(inner, straight);
      path.absarc(0, straight, inner, 0, Math.PI, false);
      path.lineTo(-inner, -0.1);
      return path;
    };
    const geometry = new ExtrudeGeometry(outline(opening + 0.42, 0.4), { depth: deep, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 5, curveSegments: 28 }).translate(0, 0, radius + 0.32 - deep);
    flush(geometry, (x, y, z) => (z < radius + 0.32 - deep / 2 ? skin!(x, y, 0.18) : z));
    this.plaster(geometry, where);
    const jamb = new ExtrudeGeometry(outline(opening + 0.05, 0.05), { depth: 1, bevelEnabled: false, curveSegments: 28 });
    const inside = LINING[this.design.wall] + 0.01;
    flush(jamb, (x, y, z) => skin!(x, y, z < 0.5 ? inside : 0.12));
    const mesh = this.add(jamb, new MeshStandardMaterial({ map: this.fabrics.plaster, bumpMap: this.fabrics.plaster, bumpScale: 1.1, color: new Color(LIME).multiplyScalar(1.3), roughness: 0.95 }), where);
    mesh.visible = false;
    this.painted.push(mesh.material as MeshStandardMaterial);
    this.jambs.push(mesh);
  }

  /** The earth of each wall has its own shade of terracotta. */
  private get finish() {
    if (this.design.kind === "oven") return "#edc9a0";
    return { superadobe: "#c27a5b", coB: "#c98f63", quincha: "#b36a4e", adobe: "#bd7050", madera: "#c27a5b", piedra: "#c27a5b" }[this.design.wall];
  }

  /** A finished piece of plaster, that appears when the clay reaches it. */
  plaster(geometry: BufferGeometry, where?: Matrix4, from = 1) {
    const mesh = this.add(geometry, this.smooth, where);
    this.fades.push({ objects: [], part: (view) => { mesh.visible = this.finishedCoat ? view.coat > 0.42 * from : view.rise >= 1; return 1; } });
    return mesh;
  }

  get smooth() {
    const material = new MeshStandardMaterial({ map: this.fabrics.plaster, bumpMap: this.fabrics.plaster, bumpScale: 0.8, color: this.finishedCoat ? this.finish : "#e9d8c0", roughness: 0.95 });
    Object.defineProperty(this, "smooth", { value: material });
    return material;
  }

  /** Stones on the ground, under and in front of the wall. */
  layBase(wall: Wall, beside = 0.39, out = 0) {
    const base: Wall = {
      ...wall,
      within: wall.within && ((at) => wall.within!(at) - 0.35),
      top: 0.36,
      sides: wall.sides.map((side) => ({
        ...side,
        limits: () => { const [a, b] = side.limits(0); const extra = side.round ? 0 : 0.16; return [a - extra, b + extra]; },
        height: (c) => c - 0.1,
        top: 0.36,
        // The stones leave the doors free.
        openings: side.openings.filter((opening) => opening.half(0.12) > 0).map((opening) => ({ s: opening.s, half: () => (opening.half(0.12) + beside), distance: () => 9 })),
        frame: (s, c) => {
          const matrix = side.frame(s, 0);
          return new Matrix4().makeBasis(new Vector3().setFromMatrixColumn(matrix, 0), new Vector3(0, 1, 0), new Vector3().setFromMatrixColumn(matrix, 2).setY(0).normalize())
            .setPosition(new Vector3().setFromMatrixPosition(matrix).setY(c - 0.1))
            .multiply(new Matrix4().makeTranslation(0, 0, 0.2 + out - c * 0.12));
        },
      })),
    };
    const piece = { length: 0.42, height: 0.18, depth: 0.56, loose: 1.4 };
    const placed = layCourses(base, piece, 5).map(({ matrix, key }) => ({ matrix, key: key * 4 }));
    this.lay(stoneGeometry(piece.length, piece.height * 1.1, piece.depth), pieceMaterial(this.fabrics.rock, 3), placed, STONES, (view) => view.footing, 0.3);
  }

  floor(geometry: BufferGeometry) {
    const material = new MeshStandardMaterial({ map: this.fabrics.clay, color: "#c4a788", roughness: 0.9, emissive: "#ff8f3a", emissiveMap: this.fabrics.clay, emissiveIntensity: 0 });
    const floor = this.add(geometry.rotateX(-Math.PI / 2).translate(0, 0.07, 0), material);
    floor.castShadow = false;
    this.fades.push({ objects: [], part: (view) => { material.emissiveIntensity = view.glow * 0.9; floor.visible = view.footing > 0.5; return 1; } });
  }

  frame(geometry: BufferGeometry, where: Matrix4, from: number, material: Material = this.wood) {
    const mesh = this.add(geometry, material, where);
    mesh.userData.from = from;
    this.windows.push(mesh);
    return mesh;
  }

  /** A door leaf that turns on its left edge (`side` 1) or its right one (-1), `hinge` metres from the middle of the door. */
  leaf(bars: BufferGeometry[], glass: BufferGeometry, where: Matrix4, hinge: number, side: number, from: number) {
    const place = where.clone().multiply(new Matrix4().makeTranslation(hinge, 0, 0));
    for (const [geometry, material] of [[mergeGeometries(bars), this.plainWood], [glass, this.glass]] as const) {
      const mesh = this.frame(geometry.translate(-hinge, 0, 0), place, from, material);
      mesh.castShadow = material !== this.glass;
      this.leaves.push({ mesh, shut: mesh.quaternion.clone(), side });
    }
  }

  halo(at: Vector3, size: number) {
    const halo = new Sprite(new SpriteMaterial({ map: glowTexture(), blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    halo.position.copy(at);
    halo.scale.setScalar(size);
    this.halos.push(halo);
    this.group.add(halo);
  }

  /** A round-headed door of wood and glass, in two leaves. */
  private archedDoor(where: Matrix4) {
    const { half, straight } = DOOR;
    const bars: BufferGeometry[] = [];
    const rim = new Shape();
    rim.moveTo(-half, 0); rim.lineTo(-half, straight); rim.absarc(0, straight, half, Math.PI, 0, true); rim.lineTo(half, 0); rim.lineTo(half - 0.08, 0); rim.lineTo(half - 0.08, straight);
    rim.absarc(0, straight, half - 0.08, 0, Math.PI, false); rim.lineTo(-half + 0.08, 0);
    bars.push(new ExtrudeGeometry(rim, { depth: 0.12, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -0.06));
    const top = this.wall.top * 0.98;
    this.frame(mergeGeometries(bars), where, top, this.plainWood);
    for (const side of [-1, 1]) {
      const { bars: parts, glass } = archedPane(half - 0.06, straight, side < 0 ? 0.06 - half : 0.004, side < 0 ? -0.004 : half - 0.06, 0.5);
      parts.push(block(half - 0.08, 0.05, 0.075, (side * half) / 2, 1.05, 0), new CylinderGeometry(0.012, 0.012, 0.34, 8).toNonIndexed().translate(side * 0.045, 1.02, 0.09));
      this.leaf(parts, fitGlass(glass, side < 0 ? 0 : 0.5, side < 0 ? 0.5 : 1), where, side * (half - 0.06), -side, top);
    }
  }

  /** A round window in its ring of wood. */
  porthole(at: Matrix4) {
    const ring = new LatheGeometry([[ROUND - 0.07, -0.4], [ROUND, -0.4], [ROUND, 0.06], [ROUND - 0.05, 0.08], [ROUND - 0.07, 0.05], [ROUND - 0.07, -0.4]].map(([x, y]) => new Vector2(x, y)), 44).rotateX(Math.PI / 2);
    this.frame(ring, at, SILL + ROUND, this.plainWood);
    // A lip of plaster keeps the rain away from the glass.
    this.plaster(new TorusGeometry(ROUND + 0.075, 0.1, 14, 48), at.clone().multiply(new Matrix4().makeTranslation(0, 0, 0.09)));
    const bars = mergeGeometries([new BoxGeometry(ROUND * 2, 0.03, 0.04), new BoxGeometry(0.03, ROUND * 2, 0.04)]);
    this.frame(bars, at.clone().multiply(new Matrix4().makeTranslation(0, 0, -0.04)), SILL + ROUND, this.plainWood);
    this.frame(new CircleGeometry(ROUND, 36), at.clone().multiply(new Matrix4().makeTranslation(0, 0, -0.06)), SILL + ROUND, this.glass).castShadow = false;
    this.halo(new Vector3(0, 0, 0.3).applyMatrix4(at), 1.5);
  }

  /** The round window at the top of a dome. */
  crown(where: Matrix4) {
    this.plaster(new LatheGeometry([[0.36, -0.2], [0.62, -0.2], [0.55, 0.04], [0.47, 0.13], [0.4, 0.12], [0.36, 0]].map(([x, y]) => new Vector2(x, y)), 40), where, 2.2);
    const lens = this.add(new SphereGeometry(0.42, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), this.glass, where.clone().multiply(new Matrix4().makeTranslation(0, 0.06, 0)));
    this.fades.push({ objects: [], part: (view) => { lens.visible = view.rise >= 1 && (view.coat > 0.92 || !this.finishedCoat); return 1; } });
  }

  private *finishDome(): Steps {
    const [radius] = shapeOf(this.design);
    const [side] = this.wall.sides;
    this.layBase(this.wall);
    this.floor(new CircleGeometry(radius - 0.2, 40));
    this.portal(radius, DOOR, 1.15, this.wall);
    let level = 0;
    while (side!.height(level) < SILL && level < this.wall.top) level += 0.02;
    for (const angle of roundWindows(this.design.windows)) {
      const at = side!.frame(angle, level);
      this.porthole(at);
    }
    yield;
    // Light comes in through a round window at the top.
    this.crown(new Matrix4().makeTranslation(0, side!.height(this.wall.top) - 0.13, 0));
    this.archedDoor(new Matrix4().makeTranslation(0, 0.04, radius - 0.12));
    this.halo(new Vector3(0, 1.1, radius + 0.25), 3);
    this.lamp.position.set(0, 1.5, radius + 0.45);
    this.props(radius + 0.35, 1.55);
    this.ladder(radius + 0.95, 1.05, 3.2);
    const pole = new Mesh(new CylinderGeometry(0.035, 0.035, 4.2, 10).translate(0, 2.1, 0), new MeshStandardMaterial({ map: this.fabrics.wood, color: "#d8c3a0", alphaHash: true }));
    pole.castShadow = true;
    this.group.add(pole);
    this.fades.push({ objects: [pole], part: (view) => (view.rise < 0.9 ? clamp(view.tools) : 0) });
  }

  get plainWood() {
    const material = new MeshStandardMaterial({ map: this.fabrics.wood, bumpMap: this.fabrics.wood, bumpScale: 1.4, color: isModern(this.design.kind) ? "#f0cfa2" : "#d2b08a", roughness: 0.6 });
    Object.defineProperty(this, "plainWood", { value: material });
    return material;
  }

  /** A window or a door: a deep frame of wood, thin bars, and glass. The panes in the middle of a door open. */
  opening(where: Matrix4, half: number, from: number, to: number, panes: number, solid: number, beam = this.design.wall !== "madera") {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new BoxGeometry(w, h, d).translate(x, y, z);
    const [w, h, t] = [half * 2 + 0.06, to - from, 0.08];
    const middle = (from + to) / 2;
    const isDoor = from % LIFT < 0.2;
    const free = isDoor ? passage(half, panes) : 0;
    const bars = [box(w + 0.1, t, 0.46, 0, to, -0.12), box(t, h, 0.44, w / 2, middle, -0.12), box(t, h, 0.44, -w / 2, middle, -0.12)];
    // What does not open: everything in a window, and both sides of a wide door.
    for (const [x1, x2] of free ? [[-half, -free], [free, half]] : [[-half, half]]) {
      if (x2! - x1! < 0.05) continue;
      bars.push(box(x2! - x1!, 0.045, 0.06, (x1! + x2!) / 2, to - 0.42, -0.1));
      this.frame(fitGlass(box(x2! - x1!, h, 0.02, (x1! + x2!) / 2, middle, -0.13), (x1! / half + 1) / 2, (x2! / half + 1) / 2), where, to, this.glass).castShadow = false;
    }
    for (let i = 1; i < panes; i++) {
      const x = ((i / panes) * 2 - 1) * half;
      if (Math.abs(x) > free - 0.01) bars.push(box(i * 2 === panes ? 0.09 : 0.045, h, 0.06, x, middle, -0.1));
    }
    if (!solid) bars.push(box(w + 0.24, 0.07, 0.6, 0, from - 0.02, -0.02));
    this.frame(mergeGeometries(bars), where, to, this.plainWood);
    if (free) for (const [x1, x2, side] of panes === 1 ? [[-free, free, 1]] : [[-free, 0, 1], [0, free, -1]]) {
      const [wide, x] = [x2! - x1! - 0.008, (x1! + x2!) / 2];
      const parts: BufferGeometry[] = [x1! + 0.03, x2! - 0.03].map((at) => box(0.055, h - 0.05, 0.065, at, middle, -0.1));
      parts.push(box(wide, 0.045, 0.06, x, to - 0.42, -0.1), box(wide, 0.06, 0.065, x, to - 0.06, -0.1), box(wide, 0.08, 0.065, x, from + 0.05, -0.1));
      if (solid) parts.push(box(wide, solid, 0.05, x, from + solid / 2, -0.1));
      parts.push(new CylinderGeometry(0.012, 0.012, 0.34, 8).translate(side! > 0 ? x2! - 0.07 : x1! + 0.07, from + 1, -0.05));
      this.leaf(parts, fitGlass(box(wide, h, 0.02, x, middle, -0.13), (x1! / half + 1) / 2, (x2! / half + 1) / 2), where, side! > 0 ? x1! : x2!, side!, to);
    }
    this.halo(new Vector3(0, middle, 0.35).applyMatrix4(where), 2.2);
    // A strong beam over the opening carries the wall.
    if (beam) this.frame(plankGeometry(w + 0.5, 0.17, 0.2), where.clone().multiply(new Matrix4().makeTranslation(0, to + 0.12, 0.02)), to, this.beam);
  }

  private *finishCabin(): Steps {
    const [halfWidth, halfDepth, eaves] = shapeOf(this.design);
    const { design, fabrics } = this;
    this.layBase(this.wall, 0.14);
    this.floor(new BoxGeometry(halfWidth * 2 - 0.3, halfDepth * 2 - 0.3, 0.04));
    const spin = (turn: number, x: number, y: number, away: number) => new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeTranslation(x, y, away));
    const { windows } = design;
    const x = windowPlace(halfWidth);
    if (windows >= 2) for (const sign of [1, -1]) this.opening(spin(0, sign * x, 0, halfDepth), windowHalf(halfWidth), WINDOW.from, WINDOW.to, 3, 0);
    if (windows >= 4) for (const sign of [1, -1]) this.opening(spin((sign * Math.PI) / 2, 0, 0, halfWidth), 0.55, WINDOW.from, WINDOW.to, 2, 0);
    this.opening(spin(0, 0, 0, halfDepth), CABIN_DOOR.half, 0.08, CABIN_DOOR.top, 2, 0.6);
    yield;
    // Quincha keeps its frame of round wood in sight.
    if (design.wall === "quincha") {
      const posts = [-1, 1].flatMap((sign) => [spin(0, sign * (halfWidth - 0.06), 0, halfDepth), spin(Math.PI, sign * (halfWidth - 0.06), 0, halfDepth), spin((sign * Math.PI) / 2, halfDepth * 0.62, 0, halfWidth), spin((sign * Math.PI) / 2, -halfDepth * 0.62, 0, halfWidth)]);
      for (const where of posts) this.frame(new CylinderGeometry(0.09, 0.1, eaves - 0.1, 12).translate(0, eaves / 2, 0.06), where, eaves - 0.6, this.beam);
    }
    for (const turn of [0, Math.PI]) this.frame(plankGeometry(halfWidth * 2 + 0.3, 0.18, 0.16), spin(turn, 0, eaves - 0.12, halfDepth + 0.04), eaves - 0.6, this.beam);

    yield;
    // The porch: boards on a low base of stone, and one step.
    const deep = 1.45;
    const count = Math.round(deep / 0.145);
    const board = plankGeometry(halfWidth * 2 + 0.7, deep / count, 0.05).rotateX(-Math.PI / 2);
    const deck = Array.from({ length: count }, (_, i) => board.clone().translate(0, 0.13, halfDepth + 0.08 + ((i + 0.5) * deep) / count));
    deck.push(plankGeometry(halfWidth * 2 + 0.74, 0.14, 0.05).translate(0, 0.07, halfDepth + deep + 0.1), plankGeometry(2.2, 0.36, 0.07).rotateX(-Math.PI / 2).translate(0, 0.05, halfDepth + deep + 0.34));
    const floor = this.add(mergeGeometries(deck), new MeshStandardMaterial({ map: fabrics.wood, bumpMap: fabrics.wood, bumpScale: 1, color: "#e6cfae", roughness: 0.72 }));
    this.fades.push({ objects: [], part: (view) => { floor.visible = view.roof > 0.02 || view.rise >= 1; return 1; } });
    this.lamp.position.set(0, 1.9, halfDepth + 0.6);
    this.roof(halfWidth, halfDepth, eaves);
    this.props(halfDepth + 0.55, 1.25, 0.15);
    this.ladder(halfWidth + 1.1, Math.PI / 2, 2.9);
  }

  /** Round or squared timber that carries weight. */
  get beam() {
    const material = new MeshStandardMaterial({ map: this.fabrics.wood, bumpMap: this.fabrics.wood, bumpScale: 1.6, color: isModern(this.design.kind) ? "#f2d3a8" : "#cfae88", roughness: 0.7 });
    Object.defineProperty(this, "beam", { value: material });
    return material;
  }

  roof(halfWidth: number, halfDepth: number, eaves: number, over = 1.2, hasPosts = true) {
    const { fabrics, design } = this;
    const lean = Math.atan(SLOPE);
    const [half, reach] = [halfWidth + 0.7, halfDepth + over];
    const long = reach / Math.cos(lean);
    // From the edge of the roof, x along it, y up the slope and z out.
    const slopes = [0, Math.PI].map((turn) => new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeTranslation(0, eaves - over * SLOPE + 0.12, reach)).multiply(new Matrix4().makeRotationX(lean - Math.PI / 2)));
    const count = Math.floor((half * 2) / 0.8);
    const rafters: Placed[] = slopes.flatMap((slope, k) => Array.from({ length: count + 1 }, (_, i) => ({
      matrix: slope.clone().multiply(new Matrix4().makeTranslation((i / count - 0.5) * 2 * (half - 0.12), long / 2, -0.02)),
      key: i + k * 0.5,
    })));
    this.lay(new CylinderGeometry(0.06, 0.07, long, 8), this.plainPiece, rafters, WOOD, (view) => clamp(view.roof / 0.35), 0.6);
    for (const slope of slopes) {
      const slab = this.add(new BoxGeometry(half * 2 - 0.06, 1, 0.07).translate(0, 0.5, 0.09), new MeshStandardMaterial({ map: fabrics.cane, color: design.roof === "living" ? "#6b4d33" : "#a88a5c", roughness: 1 }), slope);
      slab.userData.long = long;
      this.roofSlabs.push(slab);
    }
    const random = dice(31);
    const spread = (across: number, up: number, away: number, from = 0, loose = 0): Placed[] =>
      slopes.flatMap((slope) => Array.from({ length: Math.ceil((long - from) / up) }, (_, row) => {
        const columns = Math.round((half * 2) / across);
        return Array.from({ length: columns }, (_, i) => ({
          matrix: slope.clone()
            .multiply(new Matrix4().makeTranslation(((i + 0.5 + (row % 2) * 0.35 + (random() - 0.5) * loose) / columns - 0.5) * half * 2, from + row * up + (random() - 0.5) * loose * up * 0.6, away))
            .multiply(new Matrix4().makeRotationZ((random() - 0.5) * 0.14 * loose)),
          key: row * up + random() * 0.05,
        }));
      }).flat());
    this.cover(spread);
    const ridge = eaves + halfDepth * SLOPE + 0.12;
    const cap = this.add(new CylinderGeometry(0.15, 0.15, half * 2 + 0.04, 10).rotateZ(Math.PI / 2).scale(1, 0.75, 1.2), new MeshStandardMaterial({ map: design.roof === "thatch" ? fabrics.thatch : fabrics.wood, color: design.roof === "living" ? "#5f6f35" : "#b3a287", roughness: 1 }), new Matrix4().makeTranslation(0, ridge + 0.14, 0));
    // Posts under the edge of the roof, with a brace at the head of each one.
    const [away, top] = [halfDepth + over - 0.22, eaves - (over - 0.22) * SLOPE + 0.04];
    const places = design.size > 45 ? [-1, -0.34, 0.34, 1] : [-1, -0.38, 0.38, 1];
    const wood = [1, -1].flatMap((front) => [
      ...places.map((x) => new CylinderGeometry(0.075, 0.085, top, 12).translate(x * (halfWidth + 0.15), top / 2, front * away)),
      ...places.flatMap((x) => [-1, 1].map((lean) => new CylinderGeometry(0.04, 0.04, 0.62, 8).rotateZ(lean * 0.8).translate(x * (halfWidth + 0.15) - lean * 0.2, top - 0.24, front * away))),
      new CylinderGeometry(0.075, 0.075, half * 2 - 0.1, 12).rotateZ(Math.PI / 2).translate(0, top, front * away),
    ]);
    const posts = hasPosts ? [this.add(mergeGeometries(wood), this.beam)] : [];
    this.fades.push({ objects: [], part: (view) => { cap.visible = view.roof > 0.97; for (const post of posts) post.visible = view.roof > 0; return 1; } });
  }

  /** Thatch, shingles or plants, laid wherever `spread` says: metres across, metres up the slope, and metres out of it. */
  cover(spread: Spread, roof = this.design.roof) {
    const { fabrics } = this;
    const cover = (view: View) => clamp((view.roof - 0.35) / 0.65);
    if (roof === "shingle") {
      this.lay(plankGeometry(0.46, 0.2, 0.028).rotateZ(Math.PI / 2).translate(0, 0.17, 0).rotateX(0.06), pieceMaterial(fabrics.wood, 1.6), spread(0.205, 0.26, 0.15, 0, 0.25), shades(["#e2cbab", "#d0b591", "#ecd8bb", "#c2a583", "#d9bd98"], 0.16), cover, 0.35);
    } else if (roof === "thatch") {
      const straw = bunch(26, { height: 0.95, width: 0.022, lean: 0.1, spread: 0.2, parts: 2, seed: 9 }).rotateX(Math.PI);
      const normals = straw.getAttribute("normal");
      for (let i = 0; i < normals.count; i++) normals.setXYZ(i, normals.getX(i) * 1.6, 0.2, 1);
      const material = pieceMaterial(fabrics.thatch, 0, { side: DoubleSide, bumpMap: null }, true);
      // Each bundle hangs down the slope over the one below.
      this.lay(straw, material, spread(0.24, 0.24, 0.2, 0.5, 1), shades(["#e6d8b4", "#d8c698", "#cdb98c", "#dfd0a8", "#c4b083"], 0.16), cover, 0.35);
    } else {
      const leaves = bunch(14, { height: 0.3, width: 0.022, lean: 0.55, spread: 0.2, seed: 4 }).rotateX(Math.PI / 2);
      this.lay(leaves, patch(new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.9 }), "roof-leaf", { leaf: true }), spread(0.19, 0.19, 0.12, 0.05, 1), shades(["#7d9a3c", "#61822f", "#94a84a", "#4d6e2a", "#b0ad58"], 0.3), cover, 0.2);
    }
  }

  get plainPiece() {
    const material = pieceMaterial(this.fabrics.wood, 1.4, { vertexColors: false });
    Object.defineProperty(this, "plainPiece", { value: material });
    return material;
  }

  private *finishOven(): Steps {
    const [radius] = shapeOf(this.design);
    const wide = radius + 0.24;
    const niche = { s: 0, half: (y: number) => (y < 0.3 ? 0.3 : Math.sqrt(Math.max(0, 0.09 - (y - 0.3) ** 2))), distance: (x: number, y: number) => Math.hypot(x, Math.max(0, y - 0.3)) - 0.3 };
    const base: Wall = {
      from: 0, top: OVEN_BASE,
      sides: [{
        openings: [niche], limits: () => [-Math.PI, Math.PI], metres: () => wide, height: (c) => c,
        frame: (s, c) => new Matrix4().makeRotationY(s).multiply(new Matrix4().makeTranslation(0, c, wide)),
      }],
    };
    const piece = { length: 0.27, height: 0.163, depth: 0.24, loose: 1.3 };
    this.lay(stoneGeometry(piece.length, piece.height, piece.depth), pieceMaterial(this.fabrics.rock, 2), layCourses(base, piece, 3), STONES, (view) => view.footing, 0.3);
    const still = { value: 0 };
    this.add(yield* shellOf(base, -0.06, 0.1), shellMaterial(this.fabrics.clay, 1.5, { level: this.dry, wet: still, glow: still }, { color: "#a88d72", side: DoubleSide })).castShadow = false;
    const slab = this.add(new CylinderGeometry(wide + 0.04, wide + 0.02, 0.07, 40).translate(0, OVEN_BASE - 0.02, 0), new MeshStandardMaterial({ map: this.fabrics.clay, color: "#d2b698", roughness: 0.95 }));
    yield;
    // Bricks set on edge make the two arches: the mouth, and the place for the wood.
    const voussoirs = (around: number, straight: number, size: [number, number, number], where: Matrix4, from: number) => {
      const count = Math.round((Math.PI * (around + size[1] / 2)) / (size[0] * 1.12));
      const brick = brickGeometry(...size);
      const ring: BufferGeometry[] = Array.from({ length: count }, (_, i) => {
        const angle = ((i + 0.5) / count) * Math.PI;
        return brick.clone().rotateZ(angle - Math.PI / 2).translate(Math.cos(angle) * (around + size[1] / 2), straight + Math.sin(angle) * (around + size[1] / 2), 0);
      });
      for (let y = straight - size[0] / 2; y > -0.02; y -= size[0] * 1.12) for (const side of [-1, 1]) ring.push(brick.clone().rotateZ(Math.PI / 2).translate(side * (around + size[1] / 2), y, 0));
      return this.frame(mergeGeometries(ring), where, from, this.bricks);
    };
    const lintel = voussoirs(0.3, 0.3, [0.075, 0.13, 0.2], new Matrix4().makeTranslation(0, 0, wide - 0.05), -9);
    const clay = new MeshStandardMaterial({ map: this.fabrics.clay, bumpMap: this.fabrics.clay, bumpScale: 2, color: "#e9d5bb", roughness: 0.95, side: DoubleSide });
    voussoirs(radius * 0.46, 0.05, [0.07, 0.125, 0.24], new Matrix4().makeTranslation(0, OVEN_BASE + 0.015, radius * 0.92), OVEN_BASE + radius * 0.6);
    yield;
    // A smooth neck joins the bricks to the dome.
    this.plaster(new TorusGeometry(radius * 0.46 + 0.12, 0.085, 12, 40, Math.PI), new Matrix4().makeTranslation(0, OVEN_BASE + 0.05, radius * 0.8), 0.6);
    const flue = new LatheGeometry([[0.07, 0], [0.13, 0], [0.12, 0.3], [0.14, 0.34], [0.08, 0.34], [0.07, 0]].map(([x, y]) => new Vector2(x, y)), 20);
    this.frame(flue, new Matrix4().makeTranslation(0, OVEN_BASE + radius * 0.86, radius * 0.32), OVEN_BASE + radius, clay);
    const random = dice(4);
    const logs: Placed[] = Array.from({ length: 7 }, (_, i) => ({ matrix: new Matrix4().makeTranslation((i < 4 ? i - 1.5 : i - 5) * 0.125, i < 4 ? 0.07 : 0.18, radius * 0.7 + random() * 0.12).multiply(new Matrix4().makeRotationX(Math.PI / 2)), key: i }));
    this.lay(new CylinderGeometry(0.058, 0.062, radius * 1.1, 9), this.plainPiece, logs, shades(["#8a7159", "#6f5a47", "#9d8367"], 0.2), (view) => clamp((view.footing - 0.8) / 0.2), 0.2);
    const embers = new MeshStandardMaterial({ map: this.fabrics.soil, color: "#2a1812", emissive: "#ff5a14", emissiveMap: this.fabrics.soil, emissiveIntensity: 0 });
    const fire = this.add(new CylinderGeometry(radius * 0.62, radius * 0.7, 0.07, 24).translate(0, OVEN_BASE + 0.03, radius * 0.1), embers);
    this.halo(new Vector3(0, OVEN_BASE + radius * 0.24, radius * 0.62), radius * 1.9);
    this.lamp.position.set(0, OVEN_BASE + radius * 0.35, radius * 0.7);
    this.lamp.distance = 1.5;
    this.fades.push({ objects: [], part: (view) => {
      slab.visible = lintel.visible = view.footing > 0.97;
      fire.visible = view.glow > 0;
      embers.emissiveIntensity = view.glow * 9;
      return 1;
    } });
  }

  private get bricks() {
    const material = pieceMaterial(this.fabrics.clay, 1.5, { color: "#d99a76" });
    Object.defineProperty(this, "bricks", { value: material });
    return material;
  }

  ladder(away: number, angle: number, long: number) {
    const parts: BufferGeometry[] = [-0.24, 0.24].map((x) => new CylinderGeometry(0.03, 0.036, long, 8).translate(x, long / 2, 0));
    for (let y = 0.3; y < long - 0.1; y += 0.32) parts.push(new CylinderGeometry(0.02, 0.02, 0.5, 6).rotateZ(Math.PI / 2).translate(0, y, 0));
    const ladder = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ map: this.fabrics.wood, color: "#c9bfb0", roughness: 0.9, alphaHash: true }));
    ladder.applyMatrix4(new Matrix4().makeRotationY(angle).multiply(new Matrix4().makeTranslation(0, 0, away)).multiply(new Matrix4().makeRotationX(-0.27)));
    ladder.castShadow = true;
    this.group.add(ladder);
    this.fades.push({ objects: [ladder], part: (view) => (view.rise > 0.35 ? clamp(view.tools) : 0) });
  }

  /** What is there while people live in the house: pots with plants, a bench, and a lantern. */
  props(away: number, side: number, up = 0) {
    const clay = new MeshStandardMaterial({ map: this.fabrics.clay, color: "#b5683f", roughness: 0.8, alphaHash: true });
    const green = new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, color: "#5f8a3a", roughness: 0.7, alphaHash: true });
    const wood = new MeshStandardMaterial({ map: this.fabrics.wood, color: "#cfae8a", roughness: 0.7, alphaHash: true });
    const objects: Mesh[] = [];
    const put = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number) => {
      const mesh = this.add(geometry, material, new Matrix4().makeTranslation(x, y + up, z));
      objects.push(mesh);
      return mesh;
    };
    for (const [x, z, scale] of [[-side - 0.1, away + 0.15, 1], [-side - 0.62, away - 0.18, 0.72], [side + 0.35, away + 0.05, 0.85]]) {
      const pot = new LatheGeometry([[0, 0], [0.15, 0], [0.23, 0.14], [0.24, 0.26], [0.19, 0.38], [0.21, 0.42], [0.17, 0.42], [0.16, 0.36], [0, 0.34]].map(([r, y]) => new Vector2(r! * scale!, y! * scale!)), 24);
      put(pot, clay, x!, 0, z!);
      put(bunch(20, { height: 0.62 * scale!, width: 0.075 * scale!, lean: 0.75, spread: 0.08, parts: 4, seed: 40 + Math.round(z! * 10) }), green, x!, 0.34 * scale!, z!);
    }
    const bench = mergeGeometries([plankGeometry(1.35, 0.34, 0.07).rotateX(Math.PI / 2).translate(0, 0.42, 0), new CylinderGeometry(0.11, 0.12, 0.4, 10).translate(-0.48, 0.2, 0), new CylinderGeometry(0.11, 0.12, 0.4, 10).translate(0.48, 0.2, 0)].map((part) => { part.deleteAttribute("color"); return part.index ? part.toNonIndexed() : part; }));
    put(bench, wood, side + 1.45, 0, away - 0.25).rotateY(0.35);
    this.fades.push({ objects, part: (view) => (view.rise < 1 ? 0 : clamp(1 - view.tools)) });
  }

  /** Makes the furniture, hidden. `settle` shows it, once the graphics card has it. */
  *furnish(decor: Decor): Steps<Interior> {
    const interior = yield* furniture(this.design, decor, this.fabrics);
    for (const mesh of interior.meshes) {
      mesh.visible = false;
      this.group.add(mesh);
    }
    return interior;
  }

  /** The glass of a visited house, on a pane that is never seen, to make it ready. */
  makeGlass() {
    const pane = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), this.clear);
    pane.visible = false;
    this.group.add(pane);
    return pane;
  }

  /** Puts an interior in the place of the one before. Without one the house stays empty. */
  settle(interior: Interior | null) {
    if (this.interior) clear(this.interior);
    this.interior = interior;
    this.isEmpty = !interior;
    if (!interior) return;
    for (const mesh of interior.meshes) mesh.visible = this.isVisited;
    if (this.isVisited) this.paintRooms();
  }

  get decor() {
    return this.interior?.decor;
  }

  get isFurnished() {
    return !!this.interior || this.isEmpty;
  }

  /** The rooms have a coat of lime, which keeps the light of the windows. */
  private paintRooms() {
    const { wall = new Color(LIME), band = null } = this.interior ?? {};
    for (const plaster of [...this.linings, ...this.painted]) plaster.color.copy(wall).multiplyScalar(1.3);
    this.band.value.set(...(band ? band.toArray() : [1, 1, 1]) as [number, number, number], band ? (["loft", "terrace"].includes(this.design.kind) ? 2 : 1) : 0);
  }

  /** Opens the house for a visitor, or closes it again. */
  private receive({ tour, glow }: View): boolean {
    const isVisited = !!tour && this.isFurnished;
    if (isVisited !== this.isVisited) {
      this.isVisited = isVisited;
      const [from, to] = isVisited ? [this.glass, this.clear] : [this.clear, this.glass];
      this.group.traverse((object) => { if ((object as Mesh).material === from) (object as Mesh).material = to; });
      for (const mesh of [...(this.interior?.meshes ?? []), ...this.jambs]) mesh.visible = isVisited;
      for (const plaster of this.linings) {
        plaster.userData.bare ??= plaster.color.clone();
        plaster.map = plaster.bumpMap = isVisited ? this.fabrics.plaster : this.fabrics.clay;
        plaster.bumpScale = isVisited ? 1.1 : 1.5;
        if (!isVisited) plaster.color.copy(plaster.userData.bare);
      }
      if (isVisited) this.paintRooms();
      else this.band.value.w = 0;
    }
    if (tour) {
      this.lamp.position.set(...tour.lamp);
      this.lamp.distance = 9;
      this.lamp.color.set("#ffe0b8").lerp(this.warm, glow);
      this.lamp.intensity = (9 + 4 * glow) * Math.max(tour.inside, glow);
      if (this.interior) this.interior.bulb.emissiveIntensity = 0.5 + 1.6 * glow;
    } else if (this.home) {
      this.lamp.position.copy(this.home.position);
      this.lamp.distance = this.home.distance;
    }
    const open = tour?.open ?? 0;
    if (open === this.opened) return false;
    this.opened = open;
    for (const { mesh, shut, side } of this.leaves) mesh.quaternion.copy(shut).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), side * open * 1.7));
    return true;
  }

  /** Returns whether the shadows changed. */
  update(view: View): boolean {
    const { wall } = this;
    let moved = false;
    for (const { set, part } of this.pieces) moved = set.grow(part(view)) || moved;
    for (const mesh of this.hidden) mesh.visible = view.coat < 1 && (mesh as InstancedMesh).count > 0;
    for (const coat of this.coats) coat.castShadow = view.coat >= 1;
    const built = view.rise * (wall.top + 0.6);
    this.level.value = view.rise >= 1 ? wall.top + 2 : built - 0.75;
    this.dry.value = view.footing >= 1 ? 9 : view.footing * OVEN_BASE - 0.2;
    const coat = clamp(view.coat) * this.finishedCoat;
    this.coat.value = coat >= 1 ? wall.top + 3 : coat <= 0 ? -9 : coat * (wall.top + 1) - 0.4;
    this.wet.value = coat > 0 && view.coat < 1 ? 1 : 0;
    this.glow.value = view.glow;
    this.glass.emissiveIntensity = view.glow * 4;
    const sun = this.daylight * clamp(1 - view.hour * 0.9) * (view.rise >= 1 ? 1 : 0);
    this.lamp.color.set(sun > view.glow * 5 ? "#fff0d2" : "#ff9a45");
    this.lamp.intensity = Math.max(sun, view.glow * (this.design.kind === "oven" ? 2 : 5));
    for (const frame of this.windows) frame.visible = wall.from + built > frame.userData.from + 0.5;
    for (const halo of this.halos) halo.material.opacity = view.glow * clamp((view.hour - 0.8) / 0.6 + (this.design.kind === "oven" ? 0.5 : 0));
    for (const slab of this.roofSlabs) {
      const climb = clamp((view.roof - 0.3) / 0.65);
      slab.visible = climb > 0;
      slab.scale.y = Math.max(0.01, climb) * slab.userData.long;
    }
    for (const { objects, part } of this.fades) {
      const opacity = part(view);
      for (const object of objects) {
        object.visible = opacity > 0.01;
        ((object as Mesh).material as MeshStandardMaterial).opacity = opacity;
      }
    }
    moved = this.receive(view) || moved;
    const now = [view.rise, view.footing, view.roof, view.tools > 0.5, view.glow > 0].join();
    moved ||= now !== this.last;
    this.last = now;
    return moved;
  }

  destroy() {
    if (this.interior) clear(this.interior);
    this.group.traverse((object) => {
      const { geometry, material } = object as Mesh;
      geometry?.dispose();
      for (const one of Array.isArray(material) ? material : [material]) one?.dispose();
    });
    for (const { set } of this.pieces) set.mesh.dispose();
    this.pane.dispose();
    this.clear.dispose();
    this.glass.dispose();
    for (const map of this.drawings) map.dispose();
  }
}
