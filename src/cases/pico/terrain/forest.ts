import { type Frustum, InstancedBufferAttribute, type InstancedBufferGeometry, type Vector3 } from 'three';
import { InView, tileOf } from './culling';
import { LAND, LAND_LIGHT, NOISE, PROJECT, SHADOW } from './glsl';
import type { Terrain } from './load';
import { ASPECT, KINDS, LEAFY, PINES, TWIG_NORMAL, UNBLEED } from './plants';
import type { Clearing } from './trail';

/** A tile of trees; the shader decides where each one stands. */
export function forestGeometry(cells: number): InstancedBufferGeometry {
  // An upright picture and one lying in the crown, for when you look down on it.
  const corners = [0, 1].flatMap((flat) => [[-0.5, 0, flat], [0.5, 0, flat], [0.5, 1, flat], [-0.5, 1, flat]]).flat();
  return tileOf({ index: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7], attributes: { position: [corners, 3] } }, cells);
}

/** Which tree grows in a cell of the grid. The same rules in JavaScript live in NearTrees below. */
const TREE = /* glsl */ `
uniform sampler2D uCover, uClearing;
uniform float uTall;
struct Tree { float height; float chance; float stand; float kind; };
Tree treeAt(vec2 id, vec2 where, vec2 ground, float base) {
  Tree tree = Tree(0.0, hash(id + 17.0), 0.0, 0.0);
  vec2 cover = textureLod(uCover, ground, 0.0).rg;
  // Stands of different age: taller here, thinner there.
  tree.stand = noise(where * 2.6) * 0.6 + noise(where * 7.0) * 0.4;
  float density = 0.012 + smoothstep(0.12, 0.8, cover.r) * (0.4 + tree.stand * 0.75);
  if (hash(id + 71.0) > density || texture(uClearing, ground).r > 0.8) return tree;
  float pick = hash(id + 29.0), leafy = smoothstep(0.1, 0.75, cover.g) * smoothstep(2.15, 1.65, base) * 0.9 + smoothstep(1.9, 1.3, base) * 0.3;
  float share = hash(id + 97.0);
  bool pine = share > leafy;
  bool palm = !pine && share < leafy * 0.14;
  tree.kind = pine ? floor(pick * ${PINES}.0) : palm ? ${PINES + LEAFY}.0 : ${PINES}.0 + floor(pick * ${LEAFY}.0);
  float grown = mix(0.5, 1.0, sqrt(hash(id + 53.0))) * mix(0.72, 1.12, tree.stand);
  // Wind keeps them low near the top.
  tree.height = uTall * grown * (pine ? mix(1.0, 0.55, smoothstep(2.85, 3.05, base)) : palm ? 0.5 : 0.74);
  return tree;
}
// No two trees share a green: some bluish, some yellowed.
vec3 greenOf(Tree tree) {
  float own = fract(tree.chance * 7.31);
  if (tree.kind < ${PINES}.0) return mix(vec3(0.024, 0.043, 0.018), vec3(0.052, 0.068, 0.021), tree.chance * tree.chance * 0.7 + tree.stand * 0.3) * mix(0.8, 1.25, own);
  if (tree.kind > ${PINES + LEAFY}.0 - 0.5) return vec3(0.042, 0.075, 0.025) * mix(0.85, 1.2, own);
  return mix(vec3(0.024, 0.044, 0.015), vec3(0.043, 0.06, 0.02), own * own) * mix(0.8, 1.2, tree.stand);
}`;

/** Trees between the camera and what it looks at step aside, so a camp is never hidden by its own forest. */
const IN_THE_WAY = /* glsl */ `
uniform vec4 uGaze;
float unobstructed(vec3 root, float height) {
  if (uGaze.w <= 0.0) return 1.0;
  vec2 line = uGaze.xz - uCamera.xz;
  float along = clamp(dot(root.xz - uCamera.xz, line) / max(dot(line, line), 1e-9), 0.0, 1.0);
  float sight = mix(uCamera.y, uGaze.y, along);
  float overhead = smoothstep(0.002, 0.007, sight - root.y - height);
  float room = 0.0045 + uGaze.w * along;
  float aside = smoothstep(room * 0.86, room * 1.12, distance(root.xz, uCamera.xz + line * along));
  return max(max(aside, overhead), smoothstep(0.9, 1.0, along));
}`;

export const forestVertex = /* glsl */ `
in vec2 slot, tile;
out vec2 vSprite;
out vec3 vGreen;
out vec3 vWorld;
out vec4 vInfo;
out float vUp;
out float vFade;
flat out float vFlat;
uniform vec2 uTreesCenter;
uniform sampler2D uInfo;
uniform vec3 uFace;
uniform float uSpacing, uTreesReach, uNearTrees;
${NOISE}
${LAND}
${LAND_LIGHT}
${PROJECT}
${TREE}
${IN_THE_WAY}
void main() {
  vec2 cell = tile + slot;
  vec2 id = mod(cell, 4096.0);
  vec2 where = (cell + 0.12 + 0.76 * vec2(hash(id), hash(id + 41.0))) * uSpacing;
  vec2 ground = where / uExtent + 0.5;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vFlat = position.z;
  if (any(lessThan(ground, vec2(0.002))) || any(greaterThan(ground, vec2(0.998)))) return;
  float base = land(where);
  vec4 clip = project(vec3(where.x, base, where.y));
#ifndef SHADOW_PASS
  if (clip.w < -0.03 || abs(clip.x) > abs(clip.w) * 1.1 + 0.06) return;
#endif
  Tree tree = treeAt(id, where, ground, base);
  vec2 edge = abs(where - uTreesCenter) / uTreesReach;
  float height = tree.height * smoothstep(1.0, 0.86, max(edge.x, edge.y));
  if (height < 0.002) return;

  vec3 root = vec3(where.x, base, where.y);
  vec3 eyeward = uFace == vec3(0) ? uCamera - root - vec3(0.0, height * 0.5, 0.0) : uFace;
  float away = length(uCamera - root);
  // Close trees are real models: hand over in a dithered band.
  vFade = smoothstep(uNearTrees * 0.86, uNearTrees, away);
  if (vFade <= 0.0) return;
#ifndef SHADOW_PASS
  vFade *= unobstructed(root, height);
  if (vFade <= 0.0) return;
#endif
  float above = smoothstep(0.42, 0.78, normalize(eyeward).y);
  if (vFlat > 0.5) { if (above <= 0.0) return; vFade = min(vFade, above * 1.02); }
  else { if (above >= 1.0) return; vFade = min(vFade, 1.02 - above * 0.75); }

  vec2 facing = normalize(eyeward.xz + 1e-6);
  float mirror = tree.chance > 0.5 ? 1.0 : -1.0;
  if (vFlat > 0.5) {
    float a = tree.chance * 40.0;
    // Neighbouring crowns touch.
    vec2 q = vec2(position.x, position.y - 0.5) * vec2(${ASPECT.toFixed(2)}, 1.0) * mix(1.0, 1.3, smoothstep(0.1, 0.5, away));
    q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q;
    vWorld = root + vec3(q.x, 0.62, q.y) * height;
    vSprite = vec2((tree.kind + 0.5 + position.x) / ${KINDS}.0, 0.5 + (1.0 - position.y) * 0.5 / 1.03);
    vUp = 0.85;
    vInfo = textureLod(uInfo, ground, 0.0);
  } else {
    vWorld = root + vec3(facing.y, 0.0, -facing.x) * position.x * height * ${ASPECT.toFixed(2)} + vec3(0.0, position.y * height - 0.0006, 0.0);
    vSprite = vec2((tree.kind + 0.5 + position.x * mirror) / ${KINDS}.0, position.y * 0.5 / 1.03);
    vUp = position.y;
    vInfo = textureLod(uInfo, ground, 0.0);
    // Mirrored pictures need mirrored slopes; the sign travels with the shade.
    vInfo.w *= mirror;
  }
  vGreen = greenOf(tree);
  gl_Position = project(vWorld);
}`;

/** Leaves let light through: a tree against the sun gets a bright rim. */
const LEAF_LIGHT = /* glsl */ `
vec3 leafLight(vec3 normal, vec3 world, vec4 info, float open, float bark, float lit) {
  vec3 toCamera = normalize(uCamera - world);
  float sunlit = sunReach(info, world.y) * mix(0.25, 1.0, open) * lit;
  float front = clamp(dot(normal, uSunDirection) * 0.75 + 0.25, 0.0, 1.0);
  float against = pow(max(dot(-toCamera, uSunDirection), 0.0), 5.0) * (1.0 - bark) * 0.85 * (0.4 + 0.6 * open);
  vec3 light = uSunLight * sunlit * (front + against * vec3(0.75, 1.0, 0.35));
  // Leaves keep little of the sky's blue.
  light += uSkyLight * vec3(0.95, 0.92, 0.68) * abs(info.w) * (0.25 + 0.75 * open) * (0.9 + 0.5 * normal.y);
  light += uMoonLight * abs(info.w) * open * clamp(dot(normal, MOON) * 0.7 + 0.3, 0.0, 1.0);
  return light + lampLight(world) * 0.8;
}
float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
// Needles thinner than a pixel must let the sky through, not close up into a leaf.
float airy(float a, float edge, float shrink) {
  float sharp = uSoftEdges > 0.5 ? clamp((a - edge) / max(fwidth(a), 0.08) + 0.5, 0.0, 1.0) : step(edge, a);
  float grain = fract(dither() * 7.13 + fract(dot(gl_FragCoord.xy, vec2(0.7548777, 0.5698403))));
  float thin = uSoftEdges > 0.5 ? clamp(a * 1.25 + (grain - 0.5) * 0.3, 0.0, 1.0) : step(grain, a * 1.25);
  return mix(sharp, thin, smoothstep(0.2, 1.6, shrink));
}`;

export const forestFragment = /* glsl */ `
precision highp float;
in vec2 vSprite;
in vec3 vGreen;
in vec3 vWorld;
in vec4 vInfo;
in float vUp;
in float vFade;
flat in float vFlat;
layout(location = 0) out vec4 outColor;
#ifndef SHADOW_PASS
layout(location = 1) out vec4 outRange;
#endif
uniform sampler2D uTrees;
uniform float uSoftEdges;
${UNBLEED}
${LAND_LIGHT}
${SHADOW}
${LEAF_LIGHT}
void main() {
  vec4 tree = texture(uTrees, vSprite);
#ifdef SHADOW_PASS
  if (tree.a < 0.15 + 0.6 * dither()) discard;
  outColor = vec4(1);
#else
  if (vFade < 1.0 && dither() > vFade) discard;
  // Small copies lose their thin needles; make up for it.
  vec2 texels = vec2(textureSize(uTrees, 0));
  float shrink = log2(max(1.0, length(max(abs(dFdy(vSprite)), abs(dFdx(vSprite))) * texels)));
  float cover = airy(tree.a, 0.42, shrink);
  if (cover < 0.05) discard;

  // The clear colour bleeds into the smaller copies: undo it.
  vec3 shape = unbleed(tree);
  vec3 toCamera = normalize(uCamera - vWorld);
  vec3 right = normalize(vec3(toCamera.z, 0.0, -toCamera.x) + vec3(1e-5, 0, 0));
  vec2 slope = (shape.rg * 2.0 - 1.0) * vec2(sign(vInfo.w), 1.0);
  float rest = sqrt(max(0.05, 1.0 - dot(slope, slope)));
  vec3 normal = vFlat > 0.5 ? normalize(vec3(slope.x * 0.6, rest + 0.25, -slope.y * 0.6)) : normalize(right * slope.x + vec3(0, 1, 0) * slope.y + toCamera * rest);

  // Bark only counts up close; in small copies it blends into the needles around it.
  float bark = smoothstep(0.24, 0.17, shape.b) * smoothstep(3.2, 1.2, shrink);
  float open = mix(clamp((shape.b - 0.22) / 0.62, 0.12, 1.0), 0.45, bark);
  // Neighbours shade the lower half of each tree.
  open *= mix(0.34, 1.0, smoothstep(0.1, 0.85, vUp));
  vec3 albedo = mix(vGreen * 1.42, vec3(0.1, 0.077, 0.06), bark);
  float lit = mix(0.35, 1.0, shadowAt(vWorld + toCamera * 0.002, uSunDirection * 3.0));
  // Seen from far above, crowns are all sunlit tops.
  float far = smoothstep(0.4, 2.0, distance(uCamera, vWorld));
  outColor = vec4(albedo * (1.0 - far * 0.12) * leafLight(normal, vWorld, vInfo, mix(open, 0.72, far * 0.7), bark, lit), cover);
  outRange = vec4(distance(uCamera, vWorld), 1.0, 0.0, 1.0);
#endif
}`;

// ---------------------------------------------------------------- trees you can walk up to

const f32 = Math.fround;
const fract = (v: number) => f32(v - Math.floor(v));
/** The shader's hash(), in single precision so both agree on every tree. */
export function hash(x: number, y: number): number {
  const a = fract(f32(x * f32(0.1031)));
  const b = fract(f32(y * f32(0.1031)));
  const k = f32(33.33);
  const d = f32(f32(f32(a * f32(b + k)) + f32(b * f32(a + k))) + f32(a * f32(a + k)));
  const [qx, qy, qz] = [f32(a + d), f32(b + d), f32(a + d)];
  return fract(f32(f32(qx + qy) * qz));
}
const smoothStep = (f: number) => f * f * (3 - 2 * f);
export function noise(x: number, y: number): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smoothStep(x - ix), smoothStep(y - iy)];
  const top = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx;
  const bottom = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}
export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function sampler(width: number, height: number, data: ArrayLike<number>, stride: number) {
  return (u: number, v: number, channel = 0) => {
    const x = Math.min(width - 1.001, Math.max(0, u * width - 0.5));
    const y = Math.min(height - 1.001, Math.max(0, v * height - 0.5));
    const [x0, y0] = [x | 0, y | 0];
    const at = (i: number, j: number) => data[((y0 + j) * width + x0 + i) * stride + channel]!;
    return lerp(lerp(at(0, 0), at(1, 0), x - x0), lerp(at(0, 1), at(1, 1), x - x0), y - y0) / 255;
  };
}

const MOST_NEAR = 260;

/** Trees within a stone's throw, as models. Follows the same rules as treeAt() above, so each replaces its own picture. */
export class NearTrees {
  private readonly spots = Array.from({ length: KINDS }, () => new InstancedBufferAttribute(new Float32Array(MOST_NEAR * 4), 4));
  private readonly traits = Array.from({ length: KINDS }, () => new InstancedBufferAttribute(new Float32Array(MOST_NEAR * 4), 4));
  private readonly cover: ReturnType<typeof sampler>;
  private readonly clear: ReturnType<typeof sampler>;
  private lastX = 1e9;
  private lastZ = 1e9;
  readonly seen: InView[];
  /** Goes up whenever trees come or go. */
  version = 0;

  constructor(
    readonly geometries: InstancedBufferGeometry[],
    private readonly terrain: Terrain,
    clearing: Clearing,
    private readonly spacing: number,
    private readonly tall: number,
    readonly reach: number,
  ) {
    const { cover } = terrain;
    this.cover = sampler(cover.width, cover.height, cover.data, 4);
    this.clear = sampler(clearing.width, clearing.height, clearing.data, 1);
    this.geometries.forEach((geometry, i) => {
      geometry.setAttribute('spot', this.spots[i]!);
      geometry.setAttribute('traits', this.traits[i]!);
      geometry.instanceCount = 0;
    });
    this.seen = this.geometries.map((geometry, i) => new InView(geometry, (at) => this.spots[i]!.getW(at)));
  }

  cull(frustum: Frustum) {
    for (const seen of this.seen) seen.update(frustum);
  }

  update(eye: Vector3) {
    if (Math.hypot(eye.x - this.lastX, eye.z - this.lastZ) < 0.006) return;
    [this.lastX, this.lastZ] = [eye.x, eye.z];
    this.version++;
    const counts = this.geometries.map(() => 0);
    const { spacing, terrain } = this;
    const radius = this.reach + 0.008;
    const [wide, high] = terrain.extent;
    if (eye.y - terrain.heightAt(eye.x, eye.z) < radius) {
      for (let cz = Math.floor((eye.z - radius) / spacing); cz <= (eye.z + radius) / spacing; cz++) {
        for (let cx = Math.floor((eye.x - radius) / spacing); cx <= (eye.x + radius) / spacing; cx++) {
          const [ix, iz] = [((cx % 4096) + 4096) % 4096, ((cz % 4096) + 4096) % 4096];
          const x = (cx + 0.12 + 0.76 * hash(ix, iz)) * spacing;
          const z = (cz + 0.12 + 0.76 * hash(ix + 41, iz + 41)) * spacing;
          if (Math.hypot(x - eye.x, z - eye.z) > radius) continue;
          const [u, v] = [x / wide + 0.5, z / high + 0.5];
          if (u < 0.002 || v < 0.002 || u > 0.998 || v > 0.998) continue;
          const stand = noise(x * 2.6, z * 2.6) * 0.6 + noise(x * 7, z * 7) * 0.4;
          const density = 0.012 + smooth(0.12, 0.8, this.cover(u, v, 0)) * (0.4 + stand * 0.75);
          if (hash(ix + 71, iz + 71) > density || this.clear(u, v) > 0.8) continue;
          const y = terrain.heightAt(x, z);
          const leafy = smooth(0.1, 0.75, this.cover(u, v, 1)) * (1 - smooth(1.65, 2.15, y)) * 0.9 + (1 - smooth(1.3, 1.9, y)) * 0.3;
          const share = hash(ix + 97, iz + 97);
          const pick = hash(ix + 29, iz + 29);
          const chance = hash(ix + 17, iz + 17);
          const pine = share > leafy;
          const palm = !pine && share < leafy * 0.14;
          const kind = pine ? Math.floor(pick * PINES) : palm ? PINES + LEAFY : PINES + Math.floor(pick * LEAFY);
          const grown = lerp(0.5, 1, Math.sqrt(hash(ix + 53, iz + 53))) * lerp(0.72, 1.12, stand);
          const height = this.tall * grown * (pine ? lerp(1, 0.55, smooth(2.85, 3.05, y)) : palm ? 0.5 : 0.74);
          if (counts[kind]! >= MOST_NEAR) continue;
          this.spots[kind]!.setXYZW(counts[kind]!, x, y, z, height);
          this.traits[kind]!.setXYZW(counts[kind]!++, chance, stand, kind, chance * 40);
        }
      }
    }
    counts.forEach((count, i) => {
      this.geometries[i]!.instanceCount = count;
      this.spots[i]!.needsUpdate = this.traits[i]!.needsUpdate = true;
    });
  }

  dispose() {
    for (const geometry of [...this.geometries, ...this.seen.map((seen) => seen.geometry)]) geometry.dispose();
  }
}

export const nearTreeVertex = /* glsl */ `
in float open;
in vec4 spot;
in vec4 traits;
out vec3 vNormal;
out vec3 vWorld;
out vec3 vAt;
out vec3 vGreen;
out vec4 vInfo;
out vec2 vUv;
out float vOpen;
out float vFade;
uniform sampler2D uInfo;
uniform float uNearTrees, uTime;
${NOISE}
${LAND}
${LAND_LIGHT}
${PROJECT}
${TREE}
${IN_THE_WAY}
void main() {
  float c = cos(traits.w), s = sin(traits.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec3 p = turn * position * spot.w;
  // The breeze moves twigs, not trunks.
  float loose = uv.x < 0.0 ? 0.0 : 1.0;
  p.xz += vec2(sin(uTime * 1.1 + spot.x * 900.0 + position.y * 9.0), cos(uTime * 0.9 + spot.z * 700.0)) * 0.0004 * position.y * position.y * (0.4 + loose * (0.6 + 0.5 * sin(uTime * 3.1 + position.x * 60.0)));
  vWorld = spot.xyz + p;
  vAt = p;
  vNormal = turn * normal;
  vUv = uv;
  vOpen = open;
  vGreen = greenOf(Tree(spot.w, traits.x, traits.y, traits.z));
  vInfo = textureLod(uInfo, spot.xz / uExtent + 0.5, 0.0);
  vFade = 1.0 - smoothstep(uNearTrees * 0.86, uNearTrees, distance(uCamera, spot.xyz));
#ifndef SHADOW_PASS
  vFade *= unobstructed(spot.xyz, spot.w);
#endif
  gl_Position = project(vWorld);
}`;

export const nearTreeFragment = /* glsl */ `
precision highp float;
in vec3 vNormal;
in vec3 vWorld;
in vec3 vAt;
in vec3 vGreen;
in vec4 vInfo;
in vec2 vUv;
in float vOpen;
in float vFade;
layout(location = 0) out vec4 outColor;
#ifndef SHADOW_PASS
layout(location = 1) out vec4 outRange;
#endif
uniform sampler2D uTwigs, uTwigShape;
uniform float uSoftEdges;
uniform highp sampler2DArray uMaterials;
${UNBLEED}
${TWIG_NORMAL()}
${LAND_LIGHT}
${SHADOW}
${LEAF_LIGHT}
void main() {
  bool bark = vUv.x < 0.0;
  vec4 twig = bark ? vec4(1) : texture(uTwigs, vUv);
#ifdef SHADOW_PASS
  // Needles cast a loose, feathered shade.
  if (vFade <= 0.0 || twig.a < 0.12 + 0.6 * dither()) discard;
  outColor = vec4(1);
#else
  if (vFade <= 0.0 || (vFade < 1.0 && 1.0 - dither() > vFade)) discard;
  // A branch across the lens would hide everything: let it dissolve.
  if (dither() > smoothstep(0.0015, 0.007, distance(uCamera, vWorld))) discard;
  float cover = 1.0;
  if (!bark) {
    vec2 step_ = max(abs(dFdx(vUv)), abs(dFdy(vUv))) * vec2(textureSize(uTwigs, 0));
    float shrink = log2(max(1.0, max(step_.x, step_.y)));
    cover = airy(twig.a, 0.4, shrink);
    if (cover < 0.05) discard;
  }
  vec3 normal = normalize(vNormal), albedo;
  float open = vOpen, wood = 1.0;
  if (bark) {
    vec4 plates = texture(uMaterials, vec3((-1.0 - vUv.x) * 2.0, vUv.y * 9.0, ${8}.0));
    albedo = pow(plates.rgb, vec3(2.2)) * vec3(0.78, 0.84, 0.92) * mix(0.5, 1.2, plates.a);
    open = 0.7;
  } else {
    // How pale, how woody, how open to the sky.
    vec3 look = unbleed(twig);
    wood = look.g;
    albedo = mix(vGreen * mix(0.85, 2.15, look.r), vec3(0.15, 0.092, 0.05), wood);
    open *= mix(0.42, 1.1, look.b);
    normal = twigNormal(normal, unbleed(texture(uTwigShape, vUv)) * 2.0 - 1.0, vAt, vUv);
  }
  // Needles are thin: shade among them is soft, never black.
  float lit = bark ? shadowAt(vWorld, normal) : mix(0.22, 1.0, shadowAt(vWorld + uSunDirection * 0.0009, uSunDirection));
  vec3 color = albedo * leafLight(normal, vWorld, vInfo, open, bark ? 1.0 : wood, lit);
  // Wax on the needles catches the sun.
  vec3 halfway = normalize(uSunDirection + normalize(uCamera - vWorld));
  color += uSunLight * lit * sunReach(vInfo, vWorld.y) * open * (1.0 - wood) * pow(max(dot(normal, halfway), 0.0), 18.0) * 0.035;
  outColor = vec4(color, cover);
  outRange = vec4(distance(uCamera, vWorld), 1.0, 0.0, 1.0);
#endif
}`;

// ---------------------------------------------------------------- grass

/** Tussocks of highland grass: three photographed tufts crossing at the root. */
export function grassGeometry(cells: number): InstancedBufferGeometry {
  const position: number[] = [];
  /** x across the picture, y up it, and which of the three it is. */
  const card: number[] = [];
  const index: number[] = [];
  for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * Math.PI + 0.3;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const lean = (k - 1) * 0.16;
    const at = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      const [x, out] = [u - 0.5, v * lean];
      position.push(c * x - s * out, v * 0.5, s * x + c * out);
      card.push(u, v, k);
    }
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  return tileOf({ index, attributes: { position: [position, 3], card: [card, 3] } }, cells);
}

export const grassVertex = /* glsl */ `
in vec2 slot, tile;
in vec3 card;
out vec3 vWorld;
out vec3 vColor;
out vec4 vInfo;
out vec2 vUv;
out float vTip;
out float vDry;
uniform sampler2D uInfo, uColor, uCover, uClearing, uDecalNear;
uniform vec3 uDecalNearAt;
uniform vec2 uGrassCenter;
uniform float uGrassSide, uGrassSpacing, uGrassSize, uGrassInner, uTime, uGrassThere;
${NOISE}
${LAND}
${LAND_LIGHT}
${PROJECT}
void main() {
  vec2 cell = tile + slot, id = mod(cell, 4096.0);
  vec2 where = (cell + vec2(hash(id), hash(id + 41.0))) * uGrassSpacing;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  float reach = uGrassSide * uGrassSpacing * 0.5, away = distance(where, uGrassCenter) / reach;
  float walked = distance(where, uCamera.xz);
  vec2 uv = where / uExtent + 0.5;
  if (away > 1.0 || walked < uGrassInner || any(lessThan(uv, vec2(0.03))) || any(greaterThan(uv, vec2(0.97)))) return;
  vec3 worn = texture(uDecalNear, (where - uDecalNearAt.xy) / uDecalNearAt.z * 0.5 + 0.5).rgb;
  if (max(abs(where.x - uDecalNearAt.x), abs(where.y - uDecalNearAt.y)) > uDecalNearAt.z) worn = vec3(0);
  // Mules keep the grass around a camp short and green.
  float lawn = smoothstep(0.2, 0.6, worn.b);
  vInfo = textureLod(uInfo, uv, 0.0);
  vec2 slope = vInfo.xy * 2.0 - 1.0;
  float forest = smoothstep(0.15, 0.75, textureLod(uCover, uv, 0.0).r), chance = hash(id + 17.0);
  float base = land(where), high = smoothstep(2.95, 3.06, base);
  // The last pines stand far enough apart for tussocks to grow between them.
  forest *= 1.0 - 0.8 * high;
  float gathered = noise(where * 90.0) * 0.55 + noise(where * 330.0) * 0.45;
  // Open ground is all tussocks; under pines they stand in the light between the trees.
  float thick = mix(1.0, smoothstep(0.42, 0.72, gathered) * 0.55, forest) * smoothstep(0.66, 0.5, length(slope));
  thick *= mix(1.0, smoothstep(0.2, 0.42, gathered), 0.45);
  // The far edge frays tussock by tussock, or a drone would see where the grass stops.
  if (uGrassInner > 0.0) thick *= smoothstep(1.0, 0.2, away);
  thick *= uGrassThere;
  float path = max(worn.r, worn.g);
  if (chance > thick * (1.0 - lawn * 0.2) || path > 0.22 + 0.25 * hash(id + 91.0)) return;
  float size = uGrassSize * mix(0.55, 1.45, pow(hash(id + 53.0), 1.6)) * mix(1.0, 0.62, forest) * smoothstep(1.0, 0.8, away) * mix(1.0, 0.5, smoothstep(0.02, 0.2, path));
  size *= 1.0 - lawn * 0.55;
  size *= smoothstep(uGrassInner, uGrassInner * 1.25 + 1e-6, walked);
  float a = hash(id + 7.0) * 6.283;
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xz * size;
  float k = card.y, tall = position.y * size * mix(0.75, 1.35, hash(id + 77.0));
  q += vec2(sin(uTime * 1.7 + where.x * 260.0), cos(uTime * 1.3 + where.y * 210.0)) * 0.045 * size * k * k;
  // The foot of the card follows the slope.
  vec2 fall = -slope / sqrt(max(0.1, 1.0 - dot(slope, slope)));
  vWorld = vec3(where.x + q.x, base + dot(q, fall) + tall - 0.00002, where.y + q.y);
  vec3 satellite = pow(textureLod(uColor, uv, 0.0).rgb, vec3(2.2)) / 2.6;
  float dry = clamp(smoothstep(0.018, 0.065, dot(satellite, vec3(0.2126, 0.7152, 0.0722))) * 0.95 + (hash(id + 3.0) - 0.5) * 0.55 + (noise(where * 60.0) - 0.5) * 0.5, 0.0, 1.0) * (1.0 - forest * 0.6);
  dry *= 1.0 - lawn * 0.7;
  // Near the top the tussocks are straw all year.
  dry = mix(dry, max(dry, 0.45 + 0.5 * hash(id + 3.0)), high);
  vDry = smoothstep(0.3, 0.7, dry);
  vColor = mix(vec3(0.088, 0.1, 0.036), vec3(0.235, 0.2, 0.108), dry) * mix(0.72, 1.28, hash(id + 5.0));
  float tuft = mod(floor(hash(id + 9.0) * 5.0) + card.z * 2.0, 5.0);
  vUv = vec2((mod(tuft, 4.0) + 0.012 + card.x * 0.976) / 4.0, (floor(tuft / 4.0) + 0.988 - card.y * 0.95) / 4.0);
  vTip = k;
  gl_Position = project(vWorld);
}`;

export const grassFragment = /* glsl */ `
precision highp float;
in vec3 vWorld;
in vec3 vColor;
in vec4 vInfo;
in vec2 vUv;
in float vTip;
in float vDry;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRange;
uniform sampler2D uFlora;
uniform float uSoftEdges;
${LAND_LIGHT}
${SHADOW}
${LEAF_LIGHT}
void main() {
  vec2 at = vUv + vec2(0.0, vDry > 0.5 ? 0.5 : 0.0);
  vec4 tuft = texture(uFlora, at);
  vec2 texels = max(abs(dFdx(vUv)), abs(dFdy(vUv))) * vec2(textureSize(uFlora, 0));
  float cover = airy(tuft.a, 0.45, log2(max(1.0, max(texels.x, texels.y))));
  if (cover < 0.05) discard;
  // The photograph gives light and dark; the place gives the colour.
  vec3 blade = pow(tuft.rgb, vec3(2.2)) / (vDry > 0.5 ? vec3(0.24, 0.155, 0.051) : vec3(0.093, 0.108, 0.0164));
  blade = mix(vec3(dot(blade, vec3(0.3, 0.6, 0.1))), blade, 0.45);
  vec3 toCamera = normalize(uCamera - vWorld), up = normalize(vec3(vInfo.x * 2.0 - 1.0, 1.0, vInfo.y * 2.0 - 1.0));
  float sun = sunReach(vInfo, vWorld.y) * mix(0.15, 1.0, shadowAt(vWorld, up));
  float through = pow(max(dot(-toCamera, uSunDirection), 0.0), 3.0) * vTip;
  // Down in the tussock it is dark.
  float open = mix(0.3, 1.0, smoothstep(0.0, 0.55, vTip));
  vec3 light = uSunLight * sun * (0.16 + max(dot(up, uSunDirection), 0.0) * 0.75 + through * 0.9) * open;
  light += uSkyLight * vInfo.w * open + uMoonLight * 0.6 * vInfo.w * open + lampLight(vWorld);
  outColor = vec4(vColor * blade * light, cover);
  outRange = vec4(distance(uCamera, vWorld), 1.0, 0.0, 1.0);
}`;
