// The trees of the cordillera, grown from code after photographs of the park: Hispaniolan pines with bare
// trunks and crowns in flat clouds of long needles, the broadleaf trees of the wet valleys, and the manacla palm.
// Every tree is modelled once; far away the same model is shown as a picture taken from it.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  GLSL3,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

/** Old pines first, then two young ones. */
export const PINES = 6;
const OLD_PINES = 4;
export const LEAFY = 2;
/** Pines, broadleaf trees and one mountain palm, side by side in the atlas. */
export const KINDS = PINES + LEAFY + 1;
/** Width of a tree picture as a share of its height. */
export const ASPECT = 0.66;

/** Cells of the twig atlas. */
const TWIGS = 4;
const CELL = { pine: 0, leaves: 1, frond: 2, tuft: 3 } as const;

const UP = new Vector3(0, 1, 0);

export function randomFrom(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

// ---------------------------------------------------------------- twigs

/** Collects needles and leaves, each with its own slope, for the picture of a twig. */
class Spray {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  /** How pale, how woody, how open to the sky. */
  readonly look: number[] = [];

  /** A narrow leaf from `from` along `way`, curving down by `droop` and widest at `belly`. */
  blade(from: Vector3, way: Vector3, long: number, wide: number, look: [number, number, number], droop = 0, belly = 0.4, base = 0.8, roll = 0) {
    const across = new Vector3().crossVectors(way, new Vector3(0, 0, 1));
    if (across.lengthSq() < 0.01) return;
    across.normalize().applyAxisAngle(way, roll);
    const face = new Vector3().crossVectors(across, way).normalize();
    if (face.z < 0) face.negate();
    const at = (k: number) => from.clone().addScaledVector(way, long * k).add(new Vector3(0, -droop * long * k * k, 0));
    const width = (k: number) => wide * (k <= belly ? base + (1 - base) * (k / belly) : Math.sqrt(Math.max(0, 1 - ((k - belly) / (1 - belly)) ** 2)));
    const steps = [0, belly, belly + (1 - belly) * 0.6, 1];
    for (let i = 0; i < 3; i++) {
      const [a, b] = [at(steps[i]!), at(steps[i + 1]!)];
      const [wa, wb] = [width(steps[i]!), width(steps[i + 1]!)];
      const corners = [a.clone().addScaledVector(across, -wa), a.clone().addScaledVector(across, wa), b.clone().addScaledVector(across, wb), b.clone().addScaledVector(across, -wb)];
      const slopes = [-0.55, 0.55, 0.55, -0.55].map((side) => face.clone().addScaledVector(across, side).normalize());
      for (const k of [0, 1, 2, 0, 2, 3]) {
        this.position.push(...corners[k]!.toArray());
        this.normal.push(...slopes[k]!.toArray());
        this.look.push(...look);
      }
    }
  }
}

function pineTwig(spray: Spray, cell: number, random: () => number, shoots: number) {
  const point = (x: number, y: number, z = 0) => new Vector3(cell + x, y, z);
  const wood = (a: Vector3, b: Vector3, r: number) => spray.blade(a, b.clone().sub(a).normalize(), a.distanceTo(b), r, [0.3, 1, 0.6], 0, 0.5, 1);
  /** A brush of needles around the last stretch of a shoot, as on Pinus occidentalis: three to a sheath, 15 to 20 cm. */
  const brush = (end: Vector3, way: Vector3, size: number, bundles: number) => {
    const side = new Vector3().crossVectors(way, new Vector3(0.1, 0.2, 1)).normalize();
    for (let i = 0; i < bundles; i++) {
      const back = random() ** 1.5;
      const turn = random() * Math.PI * 2;
      const lean = 0.3 + back * 0.75 + random() * 0.35;
      const round = side.clone().applyAxisAngle(way, turn);
      const root = end.clone().addScaledVector(way, -back * size * 0.8);
      const out = way.clone().multiplyScalar(Math.cos(lean)).addScaledVector(round, Math.sin(lean)).normalize();
      const open = 0.42 + 0.34 * (round.z * Math.sin(lean) * 0.5 + 0.5) + 0.24 * (1 - back);
      const dead = random() < 0.035 * (1 + back * 2);
      const pale = 0.25 + random() * 0.6;
      for (let n = 0; n < 3; n++) {
        const needle = out.clone().add(new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.24)).normalize();
        spray.blade(root, needle, size * (0.8 + random() * 0.35), 0.00155, [pale, dead ? 0.75 : 0, open], 0.1 + random() * 0.12, 0.3, 0.85);
      }
    }
  };
  const axis = (k: number) => point(0.01 + k * 0.76, 0.5 + Math.sin(k * 3.4) * 0.018);
  for (let i = 0; i < 6; i++) wood(axis(i / 6), axis((i + 1) / 6), 0.0085 - i * 0.0009);
  for (let s = 0; s < shoots; s++) {
    const k = 0.3 + (0.62 * s) / shoots + random() * 0.05;
    const from = axis(k);
    const sign = s % 2 ? 1 : -1;
    const angle = sign * (0.75 + random() * 0.35);
    const way = new Vector3(Math.cos(angle), Math.sin(angle), (random() - 0.5) * 0.5).normalize();
    const end = from.clone().addScaledVector(way, 0.17 + random() * 0.08);
    wood(from, end, 0.0045);
    brush(end, way, 0.165 + random() * 0.03, 62);
  }
  brush(axis(1), new Vector3(1, 0.05, 0.1).normalize(), 0.19, 90);
}

/** Twigs seen flat, from real blades: colour and wood in one picture, slopes in the other. */
export function photographTwigs(renderer: WebGLRenderer, tall: number): WebGLRenderTarget {
  const random = randomFrom(23);
  const spray = new Spray();
  pineTwig(spray, CELL.pine, random, 7);
  pineTwig(spray, CELL.tuft, random, 4);

  // Broad leaves, glossy and folded along the middle.
  const start = new Vector3(CELL.leaves, 0.5, 0);
  spray.blade(start, new Vector3(1, 0, 0), 0.86, 0.007, [0.3, 1, 0.7], 0, 0.3, 1);
  for (let n = 0; n < 78; n++) {
    const side = n % 2 ? 1 : -1;
    const k = random();
    const from = new Vector3(CELL.leaves + 0.1 + k * 0.72, 0.5 + side * random() * 0.24 * (1.1 - k * 0.5), (random() - 0.5) * 0.3);
    const angle = side * (0.3 + random() * 0.9);
    const way = new Vector3(Math.cos(angle), Math.sin(angle), (random() - 0.5) * 0.9).normalize();
    spray.blade(from, way, 0.13 + random() * 0.07, 0.026 + random() * 0.012, [0.25 + random() * 0.7, 0, 0.55 + (from.z + 0.15) * 1.4], 0.25, 0.42, 0.1, (random() - 0.5) * 1.3);
  }

  // A palm frond.
  spray.blade(new Vector3(CELL.frond, 0.5, 0), new Vector3(1, 0, 0), 1, 0.008, [0.7, 0.35, 1], 0, 0.3, 1);
  for (let n = 0; n < 74; n++) {
    const k = n / 74;
    for (const s of [-1, 1]) {
      const angle = s * (1.15 - k * 0.55 + (random() - 0.5) * 0.1);
      const way = new Vector3(Math.cos(angle), Math.sin(angle), (random() - 0.5) * 0.35).normalize();
      spray.blade(new Vector3(CELL.frond + 0.03 + k * 0.9, 0.5, 0), way, 0.43 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.16)), 0.0062, [0.4 + random() * 0.5, 0, 0.9], 0, 0.4, 0.6);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(spray.position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(spray.normal), 3));
  geometry.setAttribute('look', new BufferAttribute(new Float32Array(spray.look), 3));
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    side: DoubleSide,
    blending: NoBlending,
    vertexShader: /* glsl */ `
      in vec3 look;
      out vec3 vLook, vNormal;
      void main() { vLook = look; vNormal = normal; gl_Position = projectionMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec3 vLook, vNormal;
      layout(location = 0) out vec4 outLook;
      layout(location = 1) out vec4 outShape;
      void main() { outLook = vec4(clamp(vLook, 0.0, 1.0), 1.0); outShape = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0); }`,
  });
  const target = pictureTarget(tall * TWIGS, tall, 2);
  shoot(renderer, target, geometry, material, new OrthographicCamera(0, TWIGS, 1, 0, -2, 2));
  geometry.dispose();
  material.dispose();
  return target;
}

function pictureTarget(width: number, height: number, count: number): WebGLRenderTarget {
  return new WebGLRenderTarget(width, height, { count, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4 });
}

function shoot(renderer: WebGLRenderer, target: WebGLRenderTarget, geometry: BufferGeometry, material: ShaderMaterial, camera: OrthographicCamera, clear = true) {
  const scene = new Scene();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const { autoClear } = renderer;
  renderer.autoClear = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor(new Color(0.5, 0.5, 0.5), 0);
  if (clear) renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.autoClear = autoClear;
}

// ---------------------------------------------------------------- trees

/** One tree, a metre tall, of cards: each card is a photographed twig, turned to follow its branch. */
class Tree {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  /** Place in the twig atlas; below zero is bark, wrapped around the wood. */
  readonly uv: number[] = [];
  readonly open: number[] = [];
  readonly index: number[] = [];
  constructor(readonly random: () => number) {}

  private push(p: Vector3, n: Vector3, u: number, v: number, o: number) {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.open.push(o);
    return this.position.length / 3 - 1;
  }

  wood(points: Vector3[], radii: number[], sides: number, open = 0.55) {
    let along = 0;
    points.forEach((point, i) => {
      if (i) along += point.distanceTo(points[i - 1]!);
      const way = new Vector3().subVectors(points[Math.min(points.length - 1, i + 1)]!, points[Math.max(0, i - 1)]!).normalize();
      const a = new Vector3().crossVectors(way, Math.abs(way.y) > 0.9 ? new Vector3(1, 0, 0) : UP).normalize();
      const b = new Vector3().crossVectors(way, a);
      for (let s = 0; s <= sides; s++) {
        const turn = (s / sides) * Math.PI * 2;
        const n = a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn));
        const at = this.push(point.clone().addScaledVector(n, radii[i]!), n, -1 - s / sides, along, open);
        if (i && s) this.index.push(at - sides - 2, at - sides - 1, at - 1, at - 1, at - sides - 1, at);
      }
    });
  }

  card(from: Vector3, way: Vector3, across: Vector3, long: number, wide: number, cell: number, n: Vector3, o: number, droop = 0) {
    const middle = from.clone().addScaledVector(way, long * 0.5).add(new Vector3(0, droop * long * 0.12, 0));
    const end = from.clone().addScaledVector(way, long).add(new Vector3(0, -droop * long * 0.25, 0));
    const at = this.position.length / 3;
    const flat = droop === 0;
    (flat ? [from, end] : [from, middle, end]).forEach((p, i, all) => {
      for (const s of [-0.5, 0.5]) this.push(p.clone().addScaledVector(across, wide * s), n, (cell + 0.004 + (i / (all.length - 1)) * 0.992) / TWIGS, 0.5 + s * 0.99, o);
    });
    this.index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    if (!flat) this.index.push(at + 2, at + 3, at + 4, at + 4, at + 3, at + 5);
  }

  /** Two crossed cards, so a twig has body from every side. */
  twig(from: Vector3, way: Vector3, long: number, cell: number, n: Vector3, o: number) {
    const across = new Vector3().crossVectors(way, new Vector3(this.random() - 0.5, 1, this.random() - 0.5)).normalize().applyAxisAngle(way, (this.random() - 0.5) * 1.1);
    this.card(from, way, across, long, long, cell, n, o);
    this.card(from, way, across.clone().applyAxisAngle(way, 1.45), long, long, cell, n, o);
  }

  geometry(): InstancedBufferGeometry {
    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    geometry.setAttribute('open', new BufferAttribute(new Float32Array(this.open), 1));
    geometry.setIndex(this.index);
    return geometry;
  }
}

const around = (angle: number, rise = 0) => new Vector3(Math.cos(angle), rise, Math.sin(angle)).normalize();

/** A pine that has had decades of wind and fire: tall bare trunk, a few heavy limbs, needles held in clouds. */
function growOldPine(random: () => number): Tree {
  const tree = new Tree(random);
  const lean = (random() - 0.5) * 0.09;
  const phase = random() * 6;
  const trunk = (y: number) => new Vector3(lean * y * y + Math.sin(y * 5 + phase) * 0.006, y, Math.cos(y * 4 + phase) * 0.005);
  const heights = [-0.02, 0.012, 0.05, 0.16, 0.3, 0.45, 0.6, 0.72, 0.84, 0.95];
  tree.wood(heights.map(trunk), [0.0175, 0.0138, 0.012, 0.0112, 0.0102, 0.0092, 0.0078, 0.006, 0.004, 0.0014], 9);

  const crown = 0.5 + random() * 0.17;
  const spread = 0.15 + random() * 0.05;
  const limbs = 13 + Math.floor(random() * 4);
  /** Needles gather on the upper side of a limb's end: flat below, domed above. */
  const cloud = (center: Vector3, radius: number, twigs: number, shade: number, out: Vector3) => {
    for (let t = 0; t < twigs; t++) {
      const a = t * 2.4 + random();
      const r = Math.sqrt((t + 0.4) / twigs) * radius;
      const flat = around(a);
      const height = (1 - (r / radius) ** 2) * radius * 0.42 + (random() - 0.4) * radius * 0.22;
      const from = center.clone().addScaledVector(flat, r * 0.72).add(new Vector3(0, height * 0.55 - radius * 0.1, 0));
      const way = flat.clone().multiplyScalar(0.35 + r / radius).addScaledVector(out, 0.3).add(new Vector3(0, 0.45 + random() * 0.75, 0)).normalize();
      const n = flat.clone().multiplyScalar((r / radius) * 0.85).add(new Vector3(0, 0.62, 0)).normalize();
      tree.twig(from, way, 0.041 + random() * 0.013, random() < 0.6 ? CELL.pine : CELL.tuft, n, Math.min(1, shade * (0.55 + 0.3 * (height / (radius * 0.42)) + 0.25 * (r / radius))));
    }
  };
  for (let i = 0; i < limbs; i++) {
    const up = (i + random() * 0.8) / limbs;
    const from = trunk(crown + (0.955 - crown) * up);
    const reach = spread * (1 - 0.62 * up ** 1.6) * (0.55 + random() * 0.6);
    const out = around(i * 2.4 + random() * 1.1);
    const rise = 0.05 + up * 0.6 + random() * 0.2;
    const at = (k: number) => from.clone().addScaledVector(out, reach * k).add(new Vector3(Math.sin(k * 5 + i) * reach * 0.05, reach * (rise * k + 0.3 * k * k - 0.03), Math.cos(k * 4 + i) * reach * 0.05));
    tree.wood([at(0), at(0.35), at(0.7), at(0.98)], [0.0042 * (1 - up * 0.5), 0.0031, 0.002, 0.0008], 4);
    const shade = 0.72 + 0.28 * up;
    cloud(at(0.94), 0.034 + reach * 0.13, 11, shade, out);
    for (const side of [-1, 1]) {
      const k = 0.45 + random() * 0.3;
      const way = out.clone().applyAxisAngle(UP, side * (0.6 + random() * 0.5)).add(new Vector3(0, 0.3 + random() * 0.3, 0)).normalize();
      const end = at(k).addScaledVector(way, reach * (0.3 + random() * 0.25));
      tree.wood([at(k), end], [0.0018, 0.0007], 3);
      cloud(end, 0.027 + reach * 0.09, 7, shade * 0.94, way);
    }
  }
  cloud(trunk(0.965), 0.038, 11, 1, new Vector3(0, 0.6, 0));
  // Dead limbs stay on for years below the crown.
  for (let i = 0; i < 6; i++) {
    const from = trunk(crown * (0.62 + random() * 0.4));
    const out = around(random() * 6.3, 0.1 + random() * 0.3);
    const long = 0.02 + random() * 0.055;
    tree.wood([from, from.clone().addScaledVector(out, long * 0.6), from.clone().addScaledVector(out, long).add(new Vector3(0, -long * 0.15, 0))], [0.002, 0.0013, 0.0004], 3);
  }
  return tree;
}

/** A young pine: green almost to the ground, narrowing to a leader. */
function growYoungPine(random: () => number): Tree {
  const tree = new Tree(random);
  const lean = (random() - 0.5) * 0.05;
  const trunk = (y: number) => new Vector3(lean * y * y, y, 0);
  tree.wood([-0.02, 0.05, 0.3, 0.6, 0.85, 0.97].map(trunk), [0.017, 0.0135, 0.0115, 0.008, 0.004, 0.0015], 7);
  const crown = 0.1 + random() * 0.14;
  const whorls = 13;
  for (let w = 0; w < whorls; w++) {
    const up = w / whorls;
    const y = crown + (0.95 - crown) * up;
    const limbs = 4 + Math.floor(random() * 2);
    for (let i = 0; i < limbs; i++) {
      const reach = (0.2 * (1 - up) ** 0.75 + 0.03) * (0.65 + random() * 0.5);
      const out = around((i / limbs) * 6.283 + w * 1.1 + random() * 0.6);
      const from = trunk(y + (random() - 0.5) * 0.02);
      const rise = 0.2 + up * 0.6;
      const at = (k: number) => from.clone().addScaledVector(out, reach * k).add(new Vector3(0, reach * (rise * k + 0.3 * k * k), 0));
      tree.wood([at(0), at(0.5), at(0.95)], [0.0028, 0.0018, 0.0006], 3);
      const twigs = 3 + Math.round(reach * 22);
      for (let t = 0; t < twigs; t++) {
        const k = 0.25 + (0.75 * (t + random())) / twigs;
        const side = t === twigs - 1 ? 0 : (t % 2 ? 1 : -1) * (0.4 + random() * 0.7);
        const way = out.clone().applyAxisAngle(UP, side).add(new Vector3(0, 0.5 + random() * 0.5, 0)).normalize();
        const n = out.clone().multiplyScalar(0.8).add(new Vector3(0, 0.5, 0)).normalize();
        tree.twig(at(k), way, 0.05 + random() * 0.014, random() < 0.5 ? CELL.pine : CELL.tuft, n, 0.4 + 0.45 * k + 0.15 * up);
      }
    }
  }
  for (let i = 0; i < 5; i++) tree.twig(trunk(0.93), around(i * 1.3, 2 + i * 0.4), 0.055, CELL.tuft, around(i * 1.3, 1), 1);
  return tree;
}

function growLeafy(random: () => number): Tree {
  const tree = new Tree(random);
  const fork = new Vector3((random() - 0.5) * 0.06, 0.34 + random() * 0.06, (random() - 0.5) * 0.05);
  tree.wood([new Vector3(0, -0.02, 0), new Vector3(0, 0.03, 0), new Vector3(fork.x * 0.4, 0.2, fork.z * 0.4), fork], [0.026, 0.018, 0.0145, 0.0125], 8);
  const heads = 17;
  for (let h = 0; h < heads; h++) {
    const up = random();
    const reach = 0.25 * Math.sqrt(1 - (up - 0.25) ** 2 * 1.1) * (0.35 + random() * 0.65);
    const center = around(h * 2.4 + random()).multiplyScalar(reach).setY(0.48 + up * 0.38);
    tree.wood([fork, fork.clone().lerp(center, 0.55).add(new Vector3(0, 0.02, 0)), center], [0.0085, 0.0048, 0.0015], 4);
    for (let i = 0; i < 24; i++) {
      const out = new Vector3(random() - 0.5, random() - 0.3, random() - 0.5).normalize();
      const start = center.clone().addScaledVector(out, 0.03 + random() * 0.05);
      const way = out.clone().add(new Vector3(random() - 0.5, random() - 0.55, random() - 0.5)).normalize();
      tree.twig(start, way, 0.062 + random() * 0.03, CELL.leaves, out.clone().add(new Vector3(0, 0.35, 0)).normalize(), Math.min(1, 0.34 + 0.4 * (out.y * 0.5 + 0.5) + 0.3 * up));
    }
  }
  return tree;
}

function growPalm(random: () => number): Tree {
  const tree = new Tree(random);
  const top = new Vector3(0.02, 0.72, 0.01);
  tree.wood([new Vector3(0, -0.02, 0), new Vector3(0, 0.03, 0), new Vector3(0.008, 0.4, 0), top], [0.02, 0.012, 0.0095, 0.0085], 8);
  for (let f = 0; f < 17; f++) {
    const angle = f * 2.4;
    const way = around(angle, 0.95 - (f / 17) * 1.35);
    const across = new Vector3(-Math.sin(angle), 0, Math.cos(angle));
    tree.card(top, way, across, 0.34, 0.2, CELL.frond, new Vector3(way.x * 0.4, 0.9, way.z * 0.4).normalize(), 0.55 + 0.4 * (1 - f / 17), 1.5);
  }
  return tree;
}

/** One model for every kind, in the order of the atlas. */
export function growTrees(): InstancedBufferGeometry[] {
  const seeds = [5, 77, 131, 211, 9, 41, 19, 63, 3];
  return seeds.map((seed, kind) => {
    const random = randomFrom(seed * 7919);
    return (kind < OLD_PINES ? growOldPine(random) : kind < PINES ? growYoungPine(random) : kind < PINES + LEAFY ? growLeafy(random) : growPalm(random)).geometry();
  });
}

/** Undoes the clear colour that bleeds into the smaller copies of a picture. */
export const UNBLEED = /* glsl */ `
vec3 unbleed(vec4 t) { return clamp((t.rgb - 0.5 * (1.0 - t.a)) / max(t.a, 0.08), 0.0, 1.0); }`;

/**
 * Pictures of the same trees for the forest beyond, from the side (lower half) and from above (upper half).
 * Red and green hold the slope; blue is bark below 0.25, and how bright the needles are above it.
 */
export function photographTrees(renderer: WebGLRenderer, trees: BufferGeometry[], twigs: WebGLRenderTarget, tall: number): WebGLRenderTarget {
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    side: DoubleSide,
    blending: NoBlending,
    uniforms: { uAbove: { value: 0 }, uSlot: { value: 0 }, uTwigs: { value: twigs.textures[0]! }, uTwigShape: { value: twigs.textures[1]! } },
    vertexShader: /* glsl */ `
      in float open;
      out vec3 vNormal, vAt;
      out vec2 vUv;
      out float vOpen;
      uniform float uAbove, uSlot;
      vec3 turned(vec3 v) { return uAbove > 0.5 ? vec3(v.x, -v.z, v.y) : v; }
      void main() {
        vOpen = open;
        vUv = uv;
        vNormal = turned(normal);
        vec3 p = turned(position) + (uAbove > 0.5 ? vec3(0.0, 0.5, -1.0) : vec3(0));
        vAt = p;
        gl_Position = projectionMatrix * vec4(p.x + (uSlot + 0.5) * ${ASPECT.toFixed(2)}, p.y + (uAbove > 0.5 ? 1.03 : 0.0), p.z, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec3 vNormal, vAt;
      in vec2 vUv;
      in float vOpen;
      out vec4 outColor;
      uniform sampler2D uTwigs, uTwigShape;
      ${UNBLEED}
      ${TWIG_NORMAL()}
      void main() {
        vec3 normal = normalize(vNormal);
        if (vUv.x < 0.0) { outColor = vec4(normal.xy * 0.5 + 0.5, 0.14, 1.0); return; }
        vec4 seen = texture(uTwigs, vUv);
        if (seen.a < 0.28) discard;
        vec3 look = unbleed(seen);
        normal = twigNormal(normal, unbleed(texture(uTwigShape, vUv)) * 2.0 - 1.0, vAt, vUv);
        if (normal.z < 0.0) normal.z = -normal.z;
        outColor = vec4(normal.xy * 0.5 + 0.5, mix(0.3 + 0.7 * vOpen * mix(0.45, 1.0, look.b) * mix(0.75, 1.1, look.r), 0.2, step(0.85, look.g)), 1.0);
      }`,
  });
  const width = Math.round(tall * ASPECT);
  const target = pictureTarget(width * KINDS, tall * 2, 1);
  const camera = new OrthographicCamera(0, KINDS * ASPECT, 2.06, 0, -2, 2);
  trees.forEach((geometry, kind) => {
    for (const above of [0, 1]) {
      material.uniforms['uAbove']!.value = above;
      material.uniforms['uSlot']!.value = kind;
      // The trees are instanced where they stand; for the portrait one is enough.
      (geometry as InstancedBufferGeometry).instanceCount = 1;
      shoot(renderer, target, geometry, material, camera, kind === 0 && above === 0);
    }
  });
  material.dispose();
  return target;
}

/** Tilts the slope of a card by the slope of the needle seen in it. */
export function TWIG_NORMAL() {
  return /* glsl */ `
vec3 twigNormal(vec3 normal, vec3 shape, vec3 at, vec2 uv) {
  vec3 dx = dFdx(at), dy = dFdy(at);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  float det = du.x * dv.y - du.y * dv.x;
  if (abs(det) < 1e-14) return normal;
  vec3 along = normalize((dx * dv.y - dy * du.y) / det), across = normalize((dy * du.x - dx * dv.x) / det);
  vec3 face = normalize(cross(along, across));
  if (dot(face, normal) < 0.0) face = -face;
  return normalize(normal * 0.75 + along * shape.x * 0.8 + across * shape.y * 0.8 + face * max(shape.z, 0.0) * 0.35);
}`;
}
