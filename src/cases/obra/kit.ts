import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial,
  PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3, type IUniform, type Material, type Texture, type Vector4,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { dice, type Placed, toOpening, type Wall } from "./wall";
import type { Steps } from "./steps";
import { LIFT } from "./view";

/** Layers of materials.webp, in the order of scripts/obra/materials.py. */
const LAYERS = { clay: 0, bag: 1, wood: 2, stone: 3, thatch: 4, soil: 5, grass: 6, cane: 7 } as const;
/** Metres that one picture of each material covers. */
const SPAN: Record<keyof typeof LAYERS, number> = { clay: 1.6, bag: 1.1, wood: 0.9, stone: 1.6, thatch: 1.9, soil: 2.6, grass: 1.5, cane: 1.1 };
/** How much of its colour each picture keeps. The photos were taken in warm light, and the sun of the scene is warm too. */
const COLOUR: Partial<Record<keyof typeof LAYERS, number>> = { clay: 0.62, bag: 0.5, wood: 0.3, soil: 0.62, cane: 0.8 };
export type Fabric = keyof typeof LAYERS | "rock" | "plaster";
export type Fabrics = Record<Fabric, Texture>;

function fade(pixels: Uint8ClampedArray, keep: number) {
  for (let i = 0; i < pixels.length; i += 4) {
    const grey = pixels[i]! * 0.35 + pixels[i + 1]! * 0.5 + pixels[i + 2]! * 0.15;
    for (let c = 0; c < 3; c++) pixels[i + c] = grey + (pixels[i + c]! - grey) * keep;
  }
}

export function* cutFabrics(sheet: HTMLImageElement, sharpness: number): Steps<Fabrics> {
  const side = sheet.naturalWidth;
  const cut = (layer: number, span: number, change?: (pixels: Uint8ClampedArray) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const context = canvas.getContext("2d")!;
    context.drawImage(sheet, 0, layer * side, side, side, 0, 0, side, side);
    if (change) {
      const image = context.getImageData(0, 0, side, side);
      change(image.data);
      context.putImageData(image, 0, 0);
    }
    const texture = new CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = sharpness;
    texture.repeat.setScalar(1 / span);
    return texture;
  };
  const fabrics = {} as Fabrics;
  for (const name of Object.keys(LAYERS) as (keyof typeof LAYERS)[]) {
    const keep = COLOUR[name];
    fabrics[name] = cut(LAYERS[name], SPAN[name], keep ? (pixels) => fade(pixels, keep) : undefined);
    yield;
  }
  // Loose stones have the grain of the soil without its colour.
  fabrics.rock = cut(LAYERS.soil, 0.9, (pixels) => {
    for (let i = 0; i < pixels.length; i += 4) {
      const grey = Math.min(255, 70 + (pixels[i]! * 0.4 + pixels[i + 1]! * 0.4 + pixels[i + 2]! * 0.2) * 0.95);
      pixels[i] = grey * 1.01;
      pixels[i + 1] = grey;
      pixels[i + 2] = grey * 0.96;
    }
  });
  yield;
  // Lime with sand: the clay again, pale and smooth.
  fabrics.plaster = cut(LAYERS.clay, 2.4, (pixels) => {
    for (let i = 0; i < pixels.length; i += 4) {
      const grey = 198 + ((pixels[i]! + pixels[i + 1]! + pixels[i + 2]!) / 3 - 140) * 0.28;
      pixels[i] = grey * 1.03;
      pixels[i + 1] = grey * 0.985;
      pixels[i + 2] = grey * 0.9;
    }
  });
  return fabrics;
}

const NOISE = /* glsl */ `
float obraHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float obraSoft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(obraHash(i), obraHash(i + vec2(1, 0)), f.x), mix(obraHash(i + vec2(0, 1)), obraHash(i + 1.0), f.x), f.y); }`;

interface Patch {
  uniforms?: Record<string, IUniform>;
  vertexHead?: string;
  /** After the position of the vertex is known, as `transformed`. */
  vertex?: string;
  fragmentHead?: string;
  /** After the colour of the material is known, as `diffuseColor`. */
  colour?: string;
  roughness?: string;
  light?: string;
  /** Leaves: both faces take the light of their normal, so none turns black. */
  leaf?: boolean;
}

/** Adds a few lines of drawing code to a material of Three.js, which keeps its light and shadows. */
export function patch<T extends Material>(material: T, name: string, { uniforms = {}, vertexHead = "", vertex = "", fragmentHead = "", colour = "", roughness = "", light = "", leaf = false }: Patch): T {
  material.customProgramCacheKey = () => name;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `${NOISE}\n${vertexHead}\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertex}`);
    shader.fragmentShader = `${NOISE}\n${fragmentHead}\n${shader.fragmentShader}`
      .replace(/#include <map(_particle)?_fragment>/, (line) => `${line}\n${colour}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${roughness}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${light}`)
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>\n${leaf ? "normal = normalize(vNormal);" : ""}`);
  };
  return material;
}

/** A material for many pieces: each one shows another part of the picture. */
export const pieceMaterial = (map: Texture, bump: number, options: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}, leaf = false) =>
  patch(new MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: 0.95, vertexColors: true, ...options }), leaf ? "piece-leaf" : "piece", {
    leaf,
    vertex: `
    #ifdef USE_INSTANCING
      vec2 other = instanceMatrix[3].xz * 1.37 + instanceMatrix[3].yy * vec2(0.71, 1.13);
      vMapUv += other;
      #ifdef USE_BUMPMAP
        vBumpMapUv += other;
      #endif
    #endif`,
  });

/** Soft bodies: 2 is a ball, and higher numbers come closer to a box. */
function shaped(geometry: BufferGeometry, size: [number, number, number], power: number, change?: (point: Vector3, unit: Vector3) => void, lit = 0): BufferGeometry {
  geometry.deleteAttribute("uv");
  geometry.deleteAttribute("normal");
  const merged = mergeVertices(geometry, 1e-4);
  const at = merged.getAttribute("position");
  const [uv, colours] = [new Float32Array(at.count * 2), new Float32Array(at.count * 3)];
  const point = new Vector3();
  for (let i = 0; i < at.count; i++) {
    point.fromBufferAttribute(at, i);
    point.divideScalar((Math.abs(point.x) ** power + Math.abs(point.y) ** power + Math.abs(point.z) ** power) ** (1 / power));
    const unit = point.clone();
    point.multiply(new Vector3(...size).multiplyScalar(0.5));
    change?.(point, unit);
    at.setXYZ(i, point.x, point.y, point.z);
    uv.set([point.x + point.z * 0.7, point.y + point.z * 0.7], i * 2);
    // Light hardly reaches the joints.
    const open = 0.5 + 0.5 * Math.min(1, Math.max(0, (unit.z + 0.5) / 0.9)) * (1 - 0.35 * Math.max(Math.abs(unit.y) ** 4, Math.abs(unit.x) ** 8));
    colours.fill(Math.max(lit * (0.8 + 0.4 * unit.y), open), i * 3, i * 3 + 3);
  }
  merged.setAttribute("uv", new BufferAttribute(uv, 2));
  merged.setAttribute("color", new BufferAttribute(colours, 3));
  merged.computeVertexNormals();
  return merged;
}

const cube = (x: number, y: number, z: number) => new BoxGeometry(2, 2, 2, x, y, z);

export const bagGeometry = (length: number, height: number, depth: number) =>
  shaped(cube(8, 4, 3), [length, height * 1.12, depth], 3.6, (p, unit) => {
    // Full in the middle, folded at the ends, and pressed down by the bags above.
    p.y *= 1 - 0.1 * Math.abs(unit.x) ** 10;
    p.x *= 1.06;
    p.z += 0.014 * Math.sin(p.x * 17 + 1) + 0.01 * Math.sin(p.x * 31 + p.y * 40);
    p.y += 0.007 * Math.sin(p.x * 21);
  });
export const lumpGeometry = (length: number, height: number, depth: number) =>
  shaped(cube(5, 3, 2), [length * 1.12, height * 1.25, depth], 2.8, (p) => {
    p.z += 0.02 * Math.sin(p.x * 13 + p.y * 19);
  });
export const brickGeometry = (length: number, height: number, depth: number) =>
  shaped(cube(3, 3, 2), [length * 0.95, height * 0.88, depth], 11, (p) => {
    p.z += 0.005 * Math.sin(p.x * 29 + p.y * 37);
  });
export const stoneGeometry = (length: number, height: number, depth: number) =>
  shaped(new IcosahedronGeometry(1, 3), [length * 1.03, height * 1.04, depth], 5, (p, unit) => {
    const bump = 0.05 * Math.sin(unit.x * 5 + 1) * Math.sin(unit.y * 4 + 2) + 0.03 * Math.sin(unit.x * 11 + unit.y * 7);
    p.multiplyScalar(1 + bump);
  });
export const boulderGeometry = () =>
  shaped(new IcosahedronGeometry(1, 4), [1, 0.85, 1], 2.7, (p, unit) => {
    // Broken faces worn round by the river.
    const cut = Math.abs(Math.sin(unit.x * 3.1 + unit.y * 1.7 + 0.4)) * 0.16 + Math.abs(Math.sin(unit.y * 4.3 - unit.z * 2.9)) * 0.13 + Math.abs(Math.sin(unit.z * 6.7 + unit.x * 5.1)) * 0.05;
    p.multiplyScalar(1.12 - cut);
  }, 0.75);
export const plankGeometry = (length: number, height: number, depth: number) => {
  const plank = shaped(cube(2, 2, 1), [length, height * 0.97, depth], 26);
  const uv = plank.getAttribute("uv");
  // The grain of the wood goes along the plank.
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
  return plank;
};
export const caneGeometry = (length: number, height: number) => {
  const cane = shaped(cube(5, 2, 2), [length * 1.03, height * 0.98, height], 2.2, (p) => {
    p.z += 0.02 * Math.cos((p.x / length) * Math.PI * 2);
  });
  const uv = cane.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.4, uv.getX(i) * 0.6);
  return cane;
};

/** Thin leaves in a bunch, for grass, thatch and plants. `x` is the side they lean to. */
export function bunch(blades: number, { height, width, lean, spread, parts = 3, seed = 3, base = 0.3 }: { height: number; width: number; lean: number; spread: number; parts?: number; seed?: number; base?: number }) {
  const random = dice(seed);
  return mergeGeometries(Array.from({ length: blades }, () => {
    const blade = new PlaneGeometry(1, 1, 1, parts).translate(0, 0.5, 0);
    const at = blade.getAttribute("position");
    const colours = new Float32Array(at.count * 3);
    const [tall, bend, turn] = [height * (0.55 + random() * 0.45), lean * (0.3 + random()), random() * Math.PI * 2];
    for (let i = 0; i < at.count; i++) {
      const y = at.getY(i);
      at.setXYZ(i, at.getX(i) * width * (1 - y ** 1.6 * 0.94), y * tall * (1 - 0.25 * bend * y), y * y * bend * tall);
      const light = base + (1 - base) * y;
      colours.fill(light, i * 3, i * 3 + 3);
    }
    blade.setAttribute("color", new BufferAttribute(colours, 3));
    const place = Math.sqrt(random()) * spread;
    const side = random() * Math.PI * 2;
    blade.rotateY(turn).translate(Math.cos(side) * place, 0, Math.sin(side) * place);
    // The light of the ground around, so that the grass and the soil belong together.
    const normals = blade.getAttribute("normal");
    for (let i = 0; i < normals.count; i++) normals.setXYZ(i, normals.getX(i) * 0.25, 1, normals.getZ(i) * 0.25);
    return blade;
  }));
}

/** The surface of a wall, moved in or out: mortar, clay or the plaster inside. `wall` says where each point is. */
export function* shellOf(wall: Wall, away: number, step = 0.13, rough = 0): Steps<BufferGeometry> {
  const parts: BufferGeometry[] = [];
  for (const side of wall.sides) {
    const [low, top] = [side.low ?? 0, side.top ?? wall.top];
    const rows = Math.ceil((top - low) / step);
    const widest = (side.limits(low)[1] - side.limits(low)[0]) * side.metres(low);
    const columns = Math.ceil(widest / step);
    const [position, uv, where, index]: [number[], number[], number[], number[]] = [[], [], [], []];
    for (let row = 0; row <= rows; row++) {
      yield;
      const c = low + (row / rows) * (top - low);
      const [a, b] = side.limits(c);
      // Two walls cross a little in the corner of a room, so that no light comes in between them.
      const extra = !side.round && b > a ? (away < -0.2 ? away + 0.12 : away) / side.metres(c) : 0;
      for (let column = 0; column <= columns; column++) {
        const s = a - extra + ((b - a + 2 * extra) * column) / columns;
        const swell = rough * (Math.sin(s * side.metres(c) * 2.3 + c * 1.7) * Math.sin(c * 2.9 + 1) + 0.4 * Math.sin(s * side.metres(c) * 6.1) * Math.sin(c * 7.3));
        const at = new Vector3(0, 0, away + swell).applyMatrix4(side.frame(s, c));
        position.push(at.x, at.y, at.z);
        uv.push((s * widest) / (side.limits(low)[1] - side.limits(low)[0]), c);
        where.push(column / columns, c, Math.min(toOpening(side, s, c), wall.within?.(at) ?? 9));
        if (row < rows && column < columns) {
          const i = row * (columns + 1) + column;
          index.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1);
        }
      }
    }
    parts.push(shellGeometry(position, uv, where, index));
  }
  yield;
  return mergeGeometries(parts);
}

export function shellGeometry(position: number[], uv: number[], where: number[], index: number[]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute("wall", new BufferAttribute(new Float32Array(where), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** How far a shell has grown, in metres of wall. */
export interface Growth {
  level: IUniform<number>;
  /** 1 while hands are still working on it: the edge is wet. */
  wet: IUniform<number>;
  glow: IUniform<number>;
  /** The paint at the foot of the walls of a room: its colour, and on how many floors it is. */
  foot?: IUniform<Vector4>;
}

/** A drawing on the plaster, in a band that goes around the wall. */
export interface Drawing {
  map: Texture;
  /** Metres of wall where the band starts and ends. */
  from: number;
  to: number;
  /** Metres that one repeat takes. */
  wide: number;
}

const DRAWING = `
      vec2 obraCell = vec2(vAlong / band.z, (vWall.y - band.x) / (band.y - band.x));
      // The clay of the wall has layers, as the earth has.
      diffuseColor.rgb *= 0.93 + 0.14 * obraSoft(vec2(vAlong * 0.35, vWall.y * 7.0)) - 0.05 * smoothstep(0.62, 0.9, obraSoft(vec2(vAlong * 0.8 + 9.0, vWall.y * 23.0)));
      if (obraCell.y > 0.0 && obraCell.y < 1.0) {
        vec3 motif = texture2D(drawing, obraCell).rgb;
        vec3 lower = texture2D(drawing, obraCell + vec2(-0.0035, 0.007)).rgb;
        float worn = 0.8 + 0.2 * smoothstep(0.25, 0.55, obraSoft(obraAt * 14.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.76, 0.56) * (0.9 + 0.16 * obraSoft(obraAt * 6.0)), smoothstep(0.35, 0.65, motif.r) * worn);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.075, 0.04) * (0.9 + 0.3 * obraSoft(obraAt * 6.0)), smoothstep(0.35, 0.65, motif.g) * worn);
        diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.3, 0.7, motif.b);
        // Each mark has an edge that takes the light, and one in the shade.
        float body = max(motif.r, motif.g) - motif.b, under = max(lower.r, lower.g) - lower.b;
        diffuseColor.rgb *= 1.0 + 0.3 * clamp(body - under, -1.0, 1.0);
      }`;

// Each floor has its band, with a thin white line over it.
const FOOT = `
      float obraRise = foot.w > 1.5 && vPlace.y > ${(LIFT + 0.05).toFixed(2)} ? vPlace.y - ${LIFT.toFixed(2)} : vPlace.y;
      float obraHand = (obraSoft(obraAt * 5.0) - 0.5) * 0.012;
      float obraFoot = min(foot.w, 1.0) * (1.0 - smoothstep(0.985, 0.992, obraRise + obraHand));
      float obraLine = min(foot.w, 1.0) * smoothstep(0.985, 0.992, obraRise + obraHand) * (1.0 - smoothstep(1.02, 1.027, obraRise + obraHand));
      diffuseColor.rgb = mix(diffuseColor.rgb, foot.rgb * (0.95 + 0.08 * obraSoft(obraAt * 1.3)), obraFoot * (0.94 + 0.06 * obraSoft(obraAt * 16.0)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.98, 0.95, 0.88), obraLine);`;

/** A layer of earth that grows up the wall with an uneven edge. Openings stay open. */
export const shellMaterial = (map: Texture, bump: number, { level, wet, glow, foot }: Growth, options: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}, drawing?: Drawing) =>
  patch(new MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: 0.96, ...options }), `shell-${options.side ?? 0}-${drawing ? "drawn" : ""}${foot ? "foot" : ""}`, {
    uniforms: { level, wet, glow, ...(foot && { foot }), ...(drawing && { drawing: { value: drawing.map }, band: { value: new Vector3(drawing.from, drawing.to, drawing.wide) } }) },
    vertexHead: "attribute vec3 wall; varying vec3 vWall; varying vec3 vPlace; varying float vAlong;",
    vertex: "vWall = wall; vPlace = position; vAlong = uv.x;",
    fragmentHead: `uniform float level, wet, glow; varying vec3 vWall; varying vec3 vPlace; varying float vAlong; float obraWet;${drawing ? " uniform sampler2D drawing; uniform vec3 band;" : ""}${foot ? " uniform vec4 foot;" : ""}`,
    colour: `
      vec2 obraAt = vMapUv * 1.6;
      float obraEdge = vWall.y - level + (obraSoft(obraAt * 2.6) - 0.5) * 0.7 + (obraSoft(obraAt * 9.0) - 0.5) * 0.2 + 1.2 * (vWall.x - 0.5) * wet;
      if (vWall.z < 0.0 || obraEdge > 0.0) discard;
      obraWet = wet * smoothstep(-1.6, -0.05, obraEdge);
      diffuseColor.rgb *= (0.84 + 0.3 * obraSoft(obraAt * 0.7 + 3.0)) * (1.0 - 0.5 * obraWet);
      diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 0.6, vWall.y + obraSoft(obraAt * 3.0) * 0.4);${drawing ? DRAWING : ""}${foot ? FOOT : ""}`,
    roughness: "roughnessFactor = mix(roughnessFactor, 0.38, obraWet);",
    light: options.side === undefined ? "" : "float obraLamp = distance(vPlace, vec3(0.0, 1.5, 0.0)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.5, 0.17) * glow * 9.0 / (1.2 + obraLamp * obraLamp);",
  });

const DROP = 0.55;

/** Pieces that arrive one by one: each falls a little and settles on the ones below. */
export class Pieces {
  mesh: InstancedMesh;
  private keys: Float32Array;
  private last = -1;
  private falling: [number, number] = [0, 0];

  constructor(geometry: BufferGeometry, material: Material, private placed: Placed[], tint: (random: () => number, colour: Color) => void, private from = 0.5) {
    placed.sort((a, b) => a.key - b.key);
    this.keys = Float32Array.from(placed, ({ key }) => key);
    this.mesh = new InstancedMesh(geometry, material, placed.length);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    const random = dice(11);
    const colour = new Color();
    placed.forEach(({ matrix }, i) => {
      tint(random, colour);
      this.mesh.setMatrixAt(i, matrix);
      this.mesh.setColorAt(i, colour);
    });
  }

  private countTo(key: number) {
    let [low, high] = [0, this.keys.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.keys[middle]! < key) low = middle + 1;
      else high = middle;
    }
    return low;
  }

  /** From 0, nothing, to 1, all of them in place. */
  grow(part: number) {
    if (part === this.last || !this.keys.length) return false;
    this.last = part;
    const first = this.keys[0];
    const level = first! + part * (this.keys[this.keys.length - 1]! - first! + DROP + 0.001);
    const [from, to] = [this.countTo(level - DROP), part <= 0 ? 0 : this.countTo(level)];
    const lifted = new Matrix4();
    for (let i = this.falling[0]; i < this.falling[1]; i++) this.mesh.setMatrixAt(i, this.placed[i]!.matrix);
    for (let i = from; i < to; i++) {
      const air = 1 - (level - this.keys[i]!) / DROP;
      lifted.copy(this.placed[i]!.matrix);
      lifted.elements[13] += air * air * this.from;
      this.mesh.setMatrixAt(i, lifted);
    }
    this.falling = [from, to];
    this.mesh.count = to;
    this.mesh.visible = to > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    return true;
  }
}
