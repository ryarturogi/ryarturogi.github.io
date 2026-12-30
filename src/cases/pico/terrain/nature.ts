// What lies and grows between the trees: scanned rocks, stumps, fallen trunks, branches, shrubs and ferns.
// Each has its place on the map, worked out from the same survey as the forest.
import { BufferAttribute, type Frustum, InstancedBufferAttribute, InstancedBufferGeometry, type Vector3 } from 'three';
import { SURFACE } from './builder';
import { InView } from './culling';
import { hash, noise, sampler, smooth } from './forest';
import { PROJECT } from './glsl';
import type { Terrain } from './load';
import { type Model, modelGeometry, type ModelName, type ScanName } from './models';
import { randomFrom } from './plants';
import { type Clearing, subdivide } from './trail';

type Kind = ScanName | 'fern';
const ROCKS: Kind[] = ['moss0', 'moss1', 'moss2', 'moss3', 'moss4', 'moss5', 'slab', 'boulder'];
const WOOD: Kind[] = ['stump', 'trunk', 'branch0', 'branch1', 'branch2'];
const SHRUBS: Kind[] = ['shrub0', 'shrub1', 'shrub2', 'shrub3'];
const KINDS: Kind[] = [...ROCKS, 'stone', ...WOOD, ...SHRUBS, 'fern'];
/** Only what lies along the ground follows its slope. */
const LYING = new Set<Kind>(['trunk', 'branch0', 'branch1', 'branch2', 'stone', 'fern']);

/** km between chances for something to be there. */
const CELL = 0.0027;
const MOST = 260;

/** A fern: arching fronds around a middle, each a photographed one. */
function fernGeometry(): InstancedBufferGeometry {
  const random = randomFrom(97);
  const [position, normal, uv, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  const fronds = 11;
  for (let f = 0; f < fronds; f++) {
    const angle = f * 2.4 + random() * 0.5;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const long = 0.55 + random() * 0.35;
    const rise = 0.35 + random() * 0.45;
    const cell = 5 + (f % 3);
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const [out, up] = [long * (0.04 + k * 0.96 - k * k * 0.12), long * (rise * 1.7 * k - rise * 1.5 * k * k) + 0.02];
      for (const side of [-1, 1]) {
        const wide = side * long * 0.21;
        position.push(c * out - s * wide, up - Math.abs(wide) * 0.25, s * out + c * wide);
        normal.push(c * (k - 0.4) * 0.6 - s * side * 0.3, 0.85, s * (k - 0.4) * 0.6 + c * side * 0.3);
        uv.push(((cell % 4) + 0.02 + k * 0.96) / 4, (Math.floor(cell / 4) + 0.5 + side * 0.48) / 4);
      }
      if (i) {
        const at = position.length / 3 - 4;
        index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
      }
    }
  }
  const geometry = new InstancedBufferGeometry();
  for (const [name, values, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]] as const) geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  geometry.setAttribute('layer', new BufferAttribute(new Float32Array(position.length / 3).fill(SURFACE.leaf - SURFACE.scan), 1));
  geometry.setIndex(index);
  return geometry;
}

export class Litter {
  readonly geometries: InstancedBufferGeometry[];
  private readonly spots = KINDS.map(() => new InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
  private readonly shapes = KINDS.map(() => new InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
  private readonly cover: ReturnType<typeof sampler>;
  private readonly clear: ReturnType<typeof sampler>;
  /** Boulders the rivers have left in their beds. */
  private readonly washed: { x: number; z: number; kind: number; scale: number; yaw: number }[] = [];
  private lastX = 1e9;
  private lastZ = 1e9;
  readonly seen: InView[];
  /** Goes up whenever things come or go. */
  version = 0;

  constructor(models: Record<ModelName, Model>, private readonly terrain: Terrain, clearing: Clearing, private readonly reach: number) {
    this.cover = sampler(terrain.cover.width, terrain.cover.height, terrain.cover.data, 4);
    this.clear = sampler(clearing.width, clearing.height, clearing.data, 1);
    this.geometries = KINDS.map((kind, i) => {
      const geometry = kind === 'fern' ? fernGeometry() : modelGeometry(models[kind]);
      geometry.setAttribute('spot', this.spots[i]!);
      geometry.setAttribute('shape', this.shapes[i]!);
      geometry.instanceCount = 0;
      return geometry;
    });
    // On a slope a long trunk is sheared, which makes it longer still.
    this.seen = this.geometries.map((geometry, i) => new InView(geometry, (at) => this.shapes[i]!.getX(at) * 0.001 * (1 + Math.abs(this.shapes[i]!.getY(at)) + Math.abs(this.shapes[i]!.getZ(at)))));
    const random = randomFrom(4711);
    for (const { points, width } of terrain.rivers) {
      const line = subdivide(points, 0.0022);
      for (let i = 1; i < line.length; i++) {
        if (random() > 0.55) continue;
        const [a, b] = [line[i - 1]!, line[i]!];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        // More of them along the banks than in the current.
        const across = (random() < 0.5 ? -1 : 1) * width * (0.18 + 0.5 * random() ** 0.6);
        this.washed.push({ x: b[0] - ((b[1] - a[1]) / length) * across, z: b[1] + ((b[0] - a[0]) / length) * across, kind: Math.floor(random() * 6), scale: 0.12 + 0.5 * random() ** 2.4, yaw: random() * 97 });
      }
    }
  }

  cull(frustum: Frustum) {
    for (const seen of this.seen) seen.update(frustum);
  }

  update(eye: Vector3) {
    if (Math.hypot(eye.x - this.lastX, eye.z - this.lastZ) < 0.004) return;
    [this.lastX, this.lastZ] = [eye.x, eye.z];
    this.version++;
    const counts = KINDS.map(() => 0);
    const { terrain, reach } = this;
    const [wide, high] = terrain.extent;
    if (eye.y - terrain.heightAt(eye.x, eye.z) < reach) {
      for (let cz = Math.floor((eye.z - reach) / CELL); cz <= (eye.z + reach) / CELL; cz++) {
        for (let cx = Math.floor((eye.x - reach) / CELL); cx <= (eye.x + reach) / CELL; cx++) {
          const [ix, iz] = [((cx % 4096) + 4096) % 4096, ((cz % 4096) + 4096) % 4096];
          const chance = hash(ix + 211, iz + 211);
          if (chance > 0.62) continue;
          const x = (cx + hash(ix + 5, iz + 5)) * CELL;
          const z = (cz + hash(ix + 61, iz + 61)) * CELL;
          const away = Math.hypot(x - eye.x, z - eye.z);
          if (away > reach) continue;
          const [u, v] = [x / wide + 0.5, z / high + 0.5];
          if (u < 0.03 || v < 0.03 || u > 0.97 || v > 0.97 || this.clear(u, v) > 0.55) continue;
          const y = terrain.heightAt(x, z);
          const e = 0.0012;
          const [sx, sz] = [(terrain.heightAt(x + e, z) - terrain.heightAt(x - e, z)) / (2 * e), (terrain.heightAt(x, z + e) - terrain.heightAt(x, z - e)) / (2 * e)];
          const steep = Math.hypot(sx, sz);
          const forest = smooth(0.15, 0.7, this.cover(u, v, 0));
          const wet = Math.max(smooth(0.1, 0.6, this.cover(u, v, 1)), smooth(2.35, 1.7, y)) * forest;
          // Things gather: a rocky patch here, a thicket there.
          const [rocky, bushy] = [noise(x * 31, z * 31), noise(x * 23 + 40, z * 23)];
          const share = {
            rock: 0.03 + 0.16 * smooth(0.52, 0.8, rocky) + 0.3 * smooth(0.45, 0.9, steep) + 0.16 * smooth(2.82, 3, y),
            stone: 0.1 + 0.25 * smooth(0.45, 0.8, rocky),
            wood: 0.19 * forest,
            shrub: (0.05 + 0.4 * smooth(0.5, 0.75, bushy)) * (1 - 0.35 * forest),
            fern: 0.06 * forest + 0.55 * wet,
          };
          let pick = chance / 0.62;
          const which = (Object.keys(share) as (keyof typeof share)[]).find((name) => (pick -= share[name]) < 0);
          if (!which) continue;
          const roll = hash(ix + 131, iz + 131);
          const size = hash(ix + 173, iz + 173);
          const one = (list: Kind[]) => list[Math.floor(roll * list.length * 0.9999)]!;
          const kind = which === 'rock' ? one(ROCKS) : which === 'wood' ? one(WOOD) : which === 'shrub' ? one(SHRUBS) : which;
          const scale = which === 'rock' ? 0.16 + 0.75 * size ** 2.4 : which === 'stone' ? 0.4 + 1.5 * size * size : which === 'wood' ? (kind === 'stump' ? 0.55 : 0.8) + 0.6 * size : which === 'shrub' ? 0.45 + 0.6 * size : 0.65 + 0.7 * size;
          const i = KINDS.indexOf(kind);
          if (counts[i]! >= MOST || away > reach * (which === 'rock' ? 1 : which === 'stone' ? 0.35 : 0.7)) continue;
          const lying = LYING.has(kind);
          const sink = which === 'rock' ? 0.22 + steep * 0.6 : kind === 'stump' ? 0.08 + steep * 0.5 : 0.02;
          this.spots[i]!.setXYZW(counts[i]!, x, y - sink * scale * 0.001, z, roll * 97);
          this.shapes[i]!.setXYZW(counts[i]!++, scale, lying ? sx : sx * 0.25, lying ? sz : sz * 0.25, size);
        }
      }
    }
    for (const { x, z, kind, scale, yaw } of this.washed) {
      if (Math.abs(x - eye.x) > reach || Math.abs(z - eye.z) > reach || counts[kind]! >= MOST) continue;
      this.spots[kind]!.setXYZW(counts[kind]!, x, terrain.heightAt(x, z) - 0.00035 * scale, z, yaw);
      this.shapes[kind]!.setXYZW(counts[kind]!++, scale, 0, 0, (yaw * 0.31) % 1);
    }
    counts.forEach((count, i) => {
      this.geometries[i]!.instanceCount = count;
      this.spots[i]!.needsUpdate = this.shapes[i]!.needsUpdate = true;
    });
  }

  dispose() {
    for (const geometry of [...this.geometries, ...this.seen.map((seen) => seen.geometry)]) geometry.dispose();
  }
}

/** Feeds thingFragment, like the buildings. */
export const natureVertex = /* glsl */ `
in float layer;
in vec4 spot;
in vec4 shape;
out vec3 vWorld;
out vec3 vLocal;
out vec3 vNormal;
out vec3 vTint;
out vec2 vUv;
out float vGlow;
flat out int vLayer;
${PROJECT}
void main() {
  float c = cos(spot.w), s = sin(spot.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 p = turn * position * shape.x * 0.001;
  p.y += dot(p.xz, shape.yz);
  vec3 n = turn * normal;
  n.xz -= shape.yz * n.y;
  vNormal = normalize(n);
  vWorld = spot.xyz + p;
  vLocal = vWorld - uEye;
  vTint = vec3(mix(0.78, 1.2, fract(shape.w * 9.7)));
  vUv = uv;
  vGlow = 0.0;
  vLayer = ${SURFACE.scan} + int(floor(layer + 0.5));
  gl_Position = project(vWorld);
}`;
