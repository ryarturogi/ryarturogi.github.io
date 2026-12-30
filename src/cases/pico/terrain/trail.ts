import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DataTexture,
  LinearFilter,
  MaxEquation,
  Mesh,
  OneFactor,
  OrthographicCamera,
  RedFormat,
  Scene,
  type ShaderMaterial,
  type ShaderMaterialParameters,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { PROJECT } from './glsl';
import { onGround, type Terrain } from './load';

type Flat = [x: number, z: number];

const total = (points: Vector3[]) => points.slice(1).reduce((sum, p, i) => sum + p.distanceTo(points[i]!), 0);

/** Adds points so no stretch is longer than `step` km. */
export function subdivide(points: Flat[], step: number): Flat[] {
  const out: Flat[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const pieces = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < pieces; k++) out.push([a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces]);
  }
  if (points.length) out.push(points[points.length - 1]!);
  return out;
}

/** The trail as walked: evenly spaced points on the ground. */
export function walk(terrain: Terrain, route: Flat[], step = 0.008): Vector3[] {
  const dense = subdivide(route, step / 2);
  const even: Flat[] = [dense[0]!];
  let left = step;
  for (let i = 1; i < dense.length; i++) {
    const length = Math.hypot(dense[i]![0] - dense[i - 1]![0], dense[i]![1] - dense[i - 1]![1]);
    left -= length;
    if (left <= 0) {
      even.push(dense[i]!);
      left += step;
    }
  }
  even.push(dense[dense.length - 1]!);
  return onGround(terrain, even);
}

/** A ribbon the vertex shader widens on screen, so the line keeps its width at any distance. For maps. */
export function lineGeometry(points: Vector3[]): BufferGeometry {
  const count = points.length;
  const position = new Float32Array(count * 6);
  const next = new Float32Array(count * 6);
  const side = new Float32Array(count * 2);
  const along = new Float32Array(count * 2);
  const index: number[] = [];
  const length = total(points);
  let walked = 0;
  points.forEach((point, i) => {
    if (i > 0) walked += point.distanceTo(points[i - 1]!);
    const ahead = points[i + 1] ?? point.clone().add(point.clone().sub(points[i - 1]!));
    for (const k of [0, 1]) {
      point.toArray(position, (i * 2 + k) * 3);
      ahead.toArray(next, (i * 2 + k) * 3);
      side[i * 2 + k] = k ? 1 : -1;
      along[i * 2 + k] = walked / length;
    }
    if (i < count - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('next', new BufferAttribute(next, 3));
  geometry.setAttribute('side', new BufferAttribute(side, 1));
  geometry.setAttribute('along', new BufferAttribute(along, 1));
  geometry.setIndex(index);
  return geometry;
}

export const lineVertex = /* glsl */ `
in vec3 next;
in float side;
in float along;
out float vAlong;
out float vRange;
out float vSide;
uniform vec2 uResolution;
uniform vec3 uCamera;
uniform float uWidth;
${PROJECT}
// Moving a point towards the eye keeps it in place on screen and in front of coarser ground.
// From afar the line rides above the treetops.
vec3 closer(vec3 p) { return mix(p, uCamera, 0.01) + vec3(0.0, 0.0004 + 0.0176 * smoothstep(0.25, 1.2, distance(p, uCamera)), 0.0); }
void main() {
  vec4 a = project(closer(position));
  vec4 b = project(closer(next));
  vec2 direction = (b.xy / b.w - a.xy / a.w) * uResolution;
  direction = length(direction) > 1e-5 ? normalize(direction) : vec2(1.0, 0.0);
  a.xy += vec2(-direction.y, direction.x) * side * uWidth / uResolution * a.w;
  vAlong = along;
  vSide = side;
  vRange = distance(uCamera, position);
  gl_Position = a;
}`;

export const lineFragment = /* glsl */ `
precision highp float;
in float vAlong, vRange, vSide;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRange;
uniform float uProgress, uStrength;
uniform vec3 uTrail;
void main() {
  // Up close the worn path itself shows the way.
  float shown = smoothstep(0.05, 0.2, vRange);
  if (shown <= 0.02) discard;
  float walked = smoothstep(uProgress + 0.002, uProgress - 0.002, vAlong);
  // A dark edge keeps the line readable over pale grass and over pine alike.
  float core = smoothstep(0.78, 0.5, abs(vSide));
  outColor = vec4(uTrail * uStrength * mix(0.05, 0.45 + 0.55 * walked, core), shown);
  outRange = vec4(vRange, 1.0, 0.0, shown);
}`;

/** Camps where people, mules and horses keep the grass short, and how many metres of it. */
const LAWNS: [string, number][] = [['tablones', 24], ['comparticion', 30]];

const FOOTPATH = 0.0013;

/** Trodden ground around something people use, km. */
export interface Spot {
  x: number;
  z: number;
  /** Worn bare within this radius. */
  room: number;
  /** Free of trees within this radius; the same as `room` when left out. */
  open?: number;
}

interface Strip {
  points: Flat[];
  half: number;
  /** 0 worn earth, 1 river stones, 2 short grass. */
  kind: 0 | 1 | 2;
}

function strips(terrain: Terrain, spots: Spot[]): Strip[] {
  return [
    ...LAWNS.flatMap(([id, half]) => terrain.places.filter((place) => place.id === id).map(({ at: [x, z] }) => ({ points: [[(x - half * 0.4) / 1000, z / 1000], [(x + half * 0.4) / 1000, z / 1000]] as Flat[], half: half / 1150, kind: 2 as const }))),
    // And around every house.
    ...terrain.buildings.map(([, , x, z, length]) => ({ points: [[(x - 3) / 1000, z / 1000], [(x + 3) / 1000, z / 1000]] as Flat[], half: (length / 2 + 6) / 1150, kind: 2 as const })),
    ...spots.map(({ x, z, room }) => ({ points: [[x - room * 0.45, z], [x + room * 0.45, z]] as Flat[], half: room * 0.42, kind: 0 as const })),
    { points: terrain.route, half: FOOTPATH, kind: 0 as const },
    ...terrain.rivers.map(({ points, width }) => ({ points, half: width * 0.52, kind: 1 as const })),
    ...terrain.buildings.map(([, , x, z, length, width, angle]) => {
      const reach = Math.max(0.1, (length - width) / 2) / 1000;
      const [dx, dz] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      return { points: [[x / 1000 - dx, z / 1000 - dz], [x / 1000 + dx, z / 1000 + dz]] as Flat[], half: (width / 2 + 0.7) / 1150, kind: 0 as const };
    }),
  ];
}

function decalGeometry(all: Strip[]): BufferGeometry {
  const position: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  const cap: number[] = [];
  for (const { points, half, kind } of all) {
    // One extra row past each end rounds it off.
    for (let row = 0; row < points.length + 2; row++) {
      const i = Math.min(points.length - 1, Math.max(0, row - 1));
      const past = row === 0 ? -1 : row === points.length + 1 ? 1 : 0;
      const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const at = position.length / 3;
      for (const k of [-1, 1]) {
        position.push(points[i]![0], points[i]![1], half);
        side.push(-dz * k + dx * past, dx * k + dz * past, k, kind);
        cap.push(past);
      }
      if (row) index.push(at - 2, at - 1, at, at, at - 1, at + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('side', new BufferAttribute(new Float32Array(side), 4));
  geometry.setAttribute('cap', new BufferAttribute(new Float32Array(cap), 1));
  geometry.setIndex(index);
  return geometry;
}

const decalVertex = /* glsl */ `
in vec4 side;
in float cap;
out vec3 vSide;
uniform vec3 uAt;
uniform float uLeast;
void main() {
  float half_ = max(position.z * 1.7, uLeast);
  vSide = vec3(side.z, side.w, cap);
  gl_Position = vec4((position.xy + side.xy * half_ - uAt.xy) / uAt.z, 0.0, 1.0);
}`;

const decalFragment = /* glsl */ `
precision highp float;
in vec3 vSide;
layout(location = 0) out vec4 outColor;
void main() {
  float strength = smoothstep(1.0, 0.35, length(vSide.xz));
  outColor = vec4(strength * vec3(vSide.y < 0.5, vSide.y > 0.5 && vSide.y < 1.5, vSide.y > 1.5), 1.0);
}`;

/** Paths and river beds, drawn from above into two pictures that follow the camera: a sharp one and a wide one. */
export class Decals {
  readonly nearAt = new Vector3(1e4, 1e4, 0.17);
  readonly farAt = new Vector3(1e4, 1e4, 1.8);
  readonly near: WebGLRenderTarget;
  readonly far: WebGLRenderTarget;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera();
  private readonly material: ShaderMaterial;
  private readonly geometry: BufferGeometry;

  constructor(
    private readonly renderer: WebGLRenderer,
    terrain: Terrain,
    spots: Spot[],
    private readonly size: number,
    make: (vertex: string, fragment: string, uniforms: Record<string, { value: unknown }>, rest: ShaderMaterialParameters) => ShaderMaterial,
  ) {
    const options = { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter };
    this.near = new WebGLRenderTarget(size, size, options);
    this.far = new WebGLRenderTarget(size, size, options);
    this.geometry = decalGeometry(strips(terrain, spots));
    this.material = make(decalVertex, decalFragment, { uAt: { value: new Vector3() }, uLeast: { value: 0 } }, {
      side: 2,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendEquation: MaxEquation,
      blendSrc: OneFactor,
      blendDst: OneFactor,
    });
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  update(focus: Vector3) {
    for (const [target, at, step] of [[this.near, this.nearAt, 0.03], [this.far, this.farAt, 0.4]] as const) {
      if (Math.abs(at.x - focus.x) < step && Math.abs(at.y - focus.z) < step) continue;
      at.set(focus.x, focus.z, at.z);
      (this.material.uniforms['uAt']!.value as Vector3).copy(at);
      this.material.uniforms['uLeast']!.value = (at.z / this.size) * 3;
      this.renderer.setRenderTarget(target);
      this.renderer.setClearColor(0x000000, 1);
      this.renderer.clear(true, false, false);
      this.renderer.render(this.scene, this.camera);
    }
    this.renderer.setRenderTarget(null);
  }

  dispose() {
    this.near.dispose();
    this.far.dispose();
    this.geometry.dispose();
  }
}

/** Where nothing grows: 255 on a path, a river or a yard, fading to 0 at CLEAR_REACH km. */
export interface Clearing {
  width: number;
  height: number;
  data: Uint8Array;
}
export const CLEAR_REACH = 0.028;

export function clearings(terrain: Terrain, spots: Spot[], width: number): Clearing {
  const [wide, tall] = terrain.extent;
  const height = Math.round((width * tall) / wide);
  const data = new Uint8Array(width * height);
  const cell = wide / width;
  const stamp = (x: number, z: number, radius: number) => {
    const reach = Math.ceil((CLEAR_REACH + radius) / cell);
    const [c0, r0] = [(x / wide + 0.5) * width - 0.5, (z / tall + 0.5) * height - 0.5];
    for (let r = Math.max(0, Math.round(r0) - reach); r <= Math.min(height - 1, Math.round(r0) + reach); r++) {
      for (let c = Math.max(0, Math.round(c0) - reach); c <= Math.min(width - 1, Math.round(c0) + reach); c++) {
        const away = Math.max(0, Math.hypot(c - c0, r - r0) * cell - radius);
        const value = Math.max(0, 1 - away / CLEAR_REACH) * 255;
        if (value > data[r * width + c]!) data[r * width + c] = value;
      }
    }
  };
  for (const { points, half, kind } of strips(terrain, spots)) if (kind !== 2) for (const [x, z] of subdivide(points, 0.007)) stamp(x, z, half);
  for (const { x, z, open } of spots) if (open) stamp(x, z, open);
  return { width, height, data };
}

export function clearingTexture({ width, height, data }: Clearing): DataTexture {
  const texture = new DataTexture(data, width, height, RedFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}
