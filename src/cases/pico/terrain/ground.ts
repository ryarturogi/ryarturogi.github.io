import { BufferAttribute, type Frustum, InstancedBufferAttribute, InstancedBufferGeometry, Vector3 } from 'three';
import { LAND, LAND_LIGHT, NOISE, PROJECT, SHADOW } from './glsl';
import type { Terrain } from './load';

/** Cells along one side of a patch. */
const CELLS = 32;
const MOST_PATCHES = 900;
/** One square that covers everything, halved until patches are small enough. */
const ROOT = 163.84;
const HIGHEST = 3.12;

/**
 * Ground in square patches that halve in size towards the camera: a cell is about a metre at your feet
 * and kilometres at the horizon. Vertices slide onto the coarser grid before a patch hands over, so nothing pops.
 */
export class Ground {
  readonly geometry = new InstancedBufferGeometry();
  private readonly patches = new InstancedBufferAttribute(new Float32Array(MOST_PATCHES * 3), 3);
  private readonly heights = new Map<number, [number, number]>();
  private readonly corner = new Vector3();
  private count = 0;

  constructor(
    private readonly terrain: Terrain,
    /** A patch splits when the camera is closer than this many times its size. */
    readonly reach: number,
    private readonly smallest: number,
  ) {
    const row = CELLS + 1;
    const position = new Float32Array(row * row * 3);
    const index: number[] = [];
    for (let z = 0; z < row; z++) {
      for (let x = 0; x < row; x++) {
        position.set([x, 0, z], (z * row + x) * 3);
        if (x === CELLS || z === CELLS) continue;
        const at = z * row + x;
        // Alternate the diagonal: a single direction shows as a grain on slopes.
        if ((x + z) % 2) index.push(at, at + row, at + 1, at + 1, at + row, at + row + 1);
        else index.push(at, at + row, at + row + 1, at, at + row + 1, at + 1);
      }
    }
    this.geometry.setAttribute('position', new BufferAttribute(position, 3));
    this.geometry.setIndex(index);
    this.geometry.setAttribute('patch_', this.patches);
  }

  update(eye: Vector3, frustum: Frustum) {
    this.count = 0;
    const [x, z] = this.terrain.farCenter;
    this.visit(x - ROOT / 2, z - ROOT / 2, ROOT, eye, frustum);
    this.patches.needsUpdate = true;
    this.patches.clearUpdateRanges();
    this.patches.addUpdateRange(0, this.count * 3);
    this.geometry.instanceCount = this.count;
  }

  private range(x: number, z: number, size: number): [number, number] {
    if (size > 2.6) return [-0.05, HIGHEST];
    const key = Math.round((x + 200) / this.smallest) * 65536 * 16 + Math.round((z + 200) / this.smallest) * 16 + Math.round(Math.log2(size / this.smallest));
    const known = this.heights.get(key);
    if (known) return known;
    let [low, high] = [Infinity, -Infinity];
    for (let j = 0; j <= 4; j++) {
      for (let i = 0; i <= 4; i++) {
        const y = this.terrain.heightAt(x + (i * size) / 4, z + (j * size) / 4);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    const slack = size * 0.14 + 0.002;
    const found: [number, number] = [low - slack, high + slack];
    if (this.heights.size > 40_000) this.heights.clear();
    this.heights.set(key, found);
    return found;
  }

  private visit(x: number, z: number, size: number, eye: Vector3, frustum: Frustum) {
    const [low, high] = this.range(x, z, size);
    for (const plane of frustum.planes) {
      const { normal } = plane;
      this.corner.set(normal.x > 0 ? x + size : x, normal.y > 0 ? high : low, normal.z > 0 ? z + size : z);
      if (plane.distanceToPoint(this.corner) < 0) return;
    }
    const away = Math.hypot(
      Math.max(x - eye.x, 0, eye.x - x - size),
      Math.max(low - eye.y, 0, eye.y - high),
      Math.max(z - eye.z, 0, eye.z - z - size),
    );
    if (away < size * this.reach && size > this.smallest * 1.01) {
      const half = size / 2;
      this.visit(x, z, half, eye, frustum);
      this.visit(x + half, z, half, eye, frustum);
      this.visit(x, z + half, half, eye, frustum);
      this.visit(x + half, z + half, half, eye, frustum);
      return;
    }
    if (this.count < MOST_PATCHES) this.patches.setXYZ(this.count++, x, z, size);
  }
}

export const groundVertex = /* glsl */ `
in vec3 patch_;
out vec3 vWorld;
// Beside a terrace: how the bank tilts the ground, and how much of the slope is left.
out vec3 vBank;
uniform vec3 uCamera;
uniform float uPatchReach;
${LAND}
${PROJECT}
void main() {
  vec2 cell = position.xz;
  vec2 at = patch_.xy + cell / ${CELLS}.0 * patch_.z;
  float away = distance(uCamera, vec3(at.x, land(at), at.y));
  float slide = clamp((away / (patch_.z * uPatchReach) - 1.5) / 0.46, 0.0, 1.0);
  at = patch_.xy + (cell - fract(cell * 0.5) * 2.0 * slide) / ${CELLS}.0 * patch_.z;
  vWorld = vec3(at.x, land(at), at.y);
  vBank = vec3(0, 0, 1);
  if (uYardCount > 0) {
    vec2 yard = levelled(at);
    if (yard.y > 0.0) {
      float e = 0.0006, y = slopes(at);
      vec2 x1 = levelled(at + vec2(e, 0)), z1 = levelled(at + vec2(0, e));
      vBank = vec3((x1.x - y) * x1.y - (yard.x - y) * yard.y, (z1.x - y) * z1.y - (yard.x - y) * yard.y, (1.0 - yard.y) * e) / e;
    }
  }
  gl_Position = project(vWorld);
}`;

/** Names for the layers of materials.webp. */
export const MATERIALS = { needles: 0, grass: 1, straw: 2, rock: 3, path: 4, planks: 5, zinc: 6, stone: 7, bark: 8, boards: 9, rust: 10, soil: 11 } as const;

/** Average colour of each material, so it can add grain to a colour that comes from elsewhere. */
const MEAN = /* glsl */ `
const vec3 MEAN[12] = vec3[12](
  vec3(0.356, 0.231, 0.142), vec3(0.079, 0.046, 0.005), vec3(0.433, 0.310, 0.204), vec3(0.567, 0.348, 0.193),
  vec3(0.304, 0.227, 0.152), vec3(0.121, 0.072, 0.041), vec3(0.196, 0.190, 0.184), vec3(0.380, 0.302, 0.207),
  vec3(0.139, 0.087, 0.051), vec3(0.395, 0.230, 0.097), vec3(0.099, 0.021, 0.007), vec3(0.103, 0.056, 0.025));`;

export const MATERIAL = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uMaterials;
${MEAN}
// rgb: colour, linear. a: how high that point stands.
vec4 material(int layer, vec2 uv) {
  vec4 t = texture(uMaterials, vec3(uv, float(layer)));
  return vec4(pow(t.rgb, vec3(2.2)), t.a);
}
vec3 grain(int layer, vec2 uv, out float height) {
  vec4 t = material(layer, uv);
  height = t.a;
  return clamp(t.rgb / MEAN[layer], 0.0, 3.2);
}`;

/** Side of the picture of random numbers that small screens look noise up in. */
export const CHANCES = 256;

export const groundFragment = /* glsl */ `
precision highp float;
in vec3 vWorld;
in vec3 vBank;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRange;
uniform sampler2D uColor, uFarColor, uInfo, uCover, uDecalNear, uDecalFar;
uniform float uTreesReach, uClose;
uniform vec2 uTreesCenter, uExtent, uFarExtent, uFarCenter;
uniform vec3 uDecalNearAt, uDecalFarAt;
${NOISE}
#ifdef LITE
// The same kind of noise, looked up instead of worked out: phones fetch faster than they multiply.
uniform sampler2D uChance;
float looked(vec2 p) {
  vec2 i = floor(p), f = p - i;
  return textureLod(uChance, (mod(i, ${CHANCES}.0) + f * f * (3.0 - 2.0 * f) + 0.5) / ${CHANCES}.0, 0.0).r;
}
#define noise looked
vec4 chanceAt(vec2 cell) { return texelFetch(uChance, ivec2(mod(cell, ${CHANCES}.0)), 0); }
#else
vec4 chanceAt(vec2 cell) { return vec4(0.0, hash(cell), hash(cell + 41.0), hash(cell + 5.0)); }
#endif
${LAND_LIGHT}
${SHADOW}
${MATERIAL}
// The survey has one sample every 30 m; a cubic blend hides the seams between them.
vec4 softInfo(vec2 uv) {
  vec2 size = vec2(textureSize(uInfo, 0)), at = uv * size - 0.5, f = fract(at), base = at - f;
  vec2 g = 1.0 - f, w0 = g * g * g / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, p = (base + 0.5 - 1.0 + w1 / a) / size, q = (base + 0.5 + 1.0 + w3 / b) / size;
  return (textureLod(uInfo, vec2(p.x, p.y), 0.0) * a.x + textureLod(uInfo, vec2(q.x, p.y), 0.0) * b.x) * a.y
       + (textureLod(uInfo, vec2(p.x, q.y), 0.0) * a.x + textureLod(uInfo, vec2(q.x, q.y), 0.0) * b.x) * b.y;
}
vec3 stored(sampler2D picture, vec2 uv) { return pow(texture(picture, uv).rgb, vec3(2.2)) / 2.6; }
// Gullies and spurs smaller than the 30 m survey grid.
float relief(vec2 p) { return noise(p * 7.0) * 0.55 + noise(p * 17.0 + 9.0) * 0.28 + noise(p * 41.0 + 31.0) * 0.17; }
void main() {
  vec2 p = vWorld.xz;
  float range = distance(uCamera, vWorld);
  vec2 uv = p / uExtent + 0.5, border = 0.5 - abs(uv - 0.5);
  float inside = clamp(min(border.x, border.y) / 0.03, 0.0, 1.0);
  // Kilometres covered by one pixel: detail finer than this would only shimmer.
  float pixel = max(length(dFdx(p)), length(dFdy(p)));

  vec4 info = pixel < 0.02 ? softInfo(uv) : texture(uInfo, uv);
  vec3 flatNormal = normalize(cross(dFdy(vWorld), dFdx(vWorld)));
  if (flatNormal.y < 0.0) flatNormal = -flatNormal;
  vec3 normal;
  normal.xz = info.xy * 2.0 - 1.0;
  normal.y = sqrt(max(0.02, 1.0 - dot(normal.xz, normal.xz)));
  info = mix(vec4(0.5, 0.5, 0.0, 0.85), info, inside);
  normal = normalize(mix(flatNormal, normal, inside));
  normal = normalize(vec3(normal.x / normal.y * vBank.z - vBank.x, 1.0, normal.z / normal.y * vBank.z - vBank.y));
  float steep = 1.0 - normal.y;

  float rough = smoothstep(0.06, 0.012, pixel) * inside;
  if (rough > 0.0 && range > 0.35) {
    float e = max(0.008, pixel), here = relief(p);
    vec2 slope = vec2(relief(p + vec2(e, 0)) - here, relief(p + vec2(0, e)) - here) / e;
    normal = normalize(normal - vec3(slope.x, 0.0, slope.y) * 0.05 * rough * smoothstep(0.35, 1.1, range));
  }

  // One satellite pixel covers 12 m; scattering the lookup turns its edges into the texture of grass.
  vec2 scatter = (vec2(noise(p * 420.0), noise(p * 420.0 + 17.0)) + vec2(hash(floor(p * 2600.0)), hash(floor(p * 2600.0) + 5.0)) * 0.6 - 0.8) * smoothstep(1.4, 0.3, range);
  vec3 satellite = stored(uColor, uv + scatter * 0.00028);
  vec4 cover = texture(uCover, uv);
  vec3 farther = stored(uFarColor, (p - uFarCenter) / uFarExtent + 0.5);
  float luma = dot(satellite, vec3(0.2126, 0.7152, 0.0722));
  float forest = cover.r;
  float open = 1.0 - forest;
  if (inside < 1.0) {
    satellite = mix(farther, satellite, inside);
    forest = mix(smoothstep(0.05, 0.02, farther.r), forest, inside);
    open = 1.0 - forest;
  }

  // Pine from the air: the satellite sees it through haze, so give the green back.
  vec3 canopy = satellite * vec3(1.02, 1.3, 0.8) + vec3(0.003, 0.005, 0.001);
  vec3 meadow = satellite * vec3(1.08, 1.17, 0.86);
  vec3 albedo = mix(meadow, canopy, forest);

  // Tussocks, scrub and bare patches, down to a few metres across.
  float speckle = noise(p * 130.0) * 0.5 + noise(p * 410.0) * 0.5;
  albedo *= mix(1.0, 0.62 + 0.76 * speckle, open * inside * smoothstep(0.006, 0.0015, pixel) * smoothstep(0.1, 0.5, range));

  // --- what you see on foot
  float close = uClose * smoothstep(0.55, 0.09, range) * inside;
  float bare = smoothstep(0.24, 0.4, steep + (noise(p * 23.0) - 0.5) * 0.16) * (1.0 - forest * 0.6);
  vec3 bumpNormal = normal;
  vec3 path = vec3(0);
  vec2 nearUv = (p - uDecalNearAt.xy) / uDecalNearAt.z * 0.5 + 0.5, farUv = (p - uDecalFarAt.xy) / uDecalFarAt.z * 0.5 + 0.5;
  bool inNear = all(lessThan(abs(nearUv - 0.5), vec2(0.495))), inFar = all(lessThan(abs(farUv - 0.5), vec2(0.495)));
  if (inNear) path = texture(uDecalNear, nearUv).rgb;
  else if (inFar) path = texture(uDecalFar, farUv).rgb;
  if (close > 0.0) {
    vec2 m = p * 1000.0;
    float patches = noise(m * 0.21) * 0.6 + noise(m * 0.71 + 7.0) * 0.4;
    float h0, h1, h2, h3, far0;
    vec2 q = m / 2.3 + noise(m * 0.09) * 0.4;
    vec3 floorGrain = grain(${MATERIALS.needles}, q, h0);
    vec3 grassGrain = grain(${MATERIALS.grass}, q * 0.83 + 0.37, h1);
    vec3 strawGrain = grain(${MATERIALS.straw}, q * 0.71 + 0.11, h2);
    // A second, larger repeat hides the first.
    floorGrain *= mix(vec3(1), grain(${MATERIALS.needles}, m / 11.7, far0), 0.45);
    vec3 needles = floorGrain * mix(vec3(0.112, 0.077, 0.047), vec3(0.082, 0.072, 0.036), patches);
    vec3 green = grassGrain * mix(vec3(0.075, 0.11, 0.03), vec3(0.125, 0.13, 0.045), patches);
    vec3 straw = strawGrain * mix(vec3(0.2, 0.165, 0.085), vec3(0.15, 0.142, 0.064), patches);
    float dry = smoothstep(0.018, 0.065, luma) * 0.95 + (patches - 0.5) * 0.5 + 0.5 * smoothstep(2.95, 3.06, vWorld.y);
    vec3 field = mix(green, straw, clamp(dry, 0.0, 1.0));
    // Grass finds its way under open pine forest too.
    vec3 shade = mix(needles, mix(green * 0.85, straw * 0.7, smoothstep(2.95, 3.06, vWorld.y)), smoothstep(0.5, 0.72, noise(m * 0.047) * 0.7 + patches * 0.3));
    vec3 foot = mix(field, shade, forest);
    float height = mix(mix(h1, h2, clamp(dry, 0.0, 1.0)), h0, forest);
    vec3 side = abs(normal);
    vec2 wall = side.x > side.z ? vWorld.zy : vWorld.xy;
    vec3 rock = grain(${MATERIALS.rock}, wall * 1000.0 / 5.5, h3) * mix(vec3(0.15, 0.12, 0.095), vec3(0.2, 0.125, 0.08), patches);
    foot = mix(foot, rock, bare);
    height = mix(height, h3 * 1.6, bare);
    // Keep the satellite's own light and dark, so near and far agree.
    foot *= clamp(0.55 + 0.45 * luma / mix(0.09, 0.025, forest), 0.6, 1.5);
    albedo = mix(albedo, foot, close * 0.92);
    vec3 dx = dFdx(vWorld), dy = dFdy(vWorld);
    vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
    float det = dot(dx, r1);
    float lift = 0.00006 * smoothstep(0.0016, 0.0002, pixel);
    vec3 surface = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2) * lift;
    bumpNormal = normalize(max(abs(det), 1e-12) * normal - surface);
    bumpNormal = normalize(mix(normal, bumpNormal, close));
  } else {
    vec3 rock = mix(vec3(0.09, 0.075, 0.062), vec3(0.19, 0.15, 0.115), noise(vec2(vWorld.y * 95.0, noise(p * 9.0) * 6.0)));
    albedo = mix(albedo, rock, bare * 0.6 * open);
  }

  // Grass kept short around a camp: greener than the wild tussocks, thin in places.
  float lawn = path.b * smoothstep(0.75, 0.35, steep * 2.0);
  if (lawn > 0.01) {
    float h;
    vec2 m = p * 1000.0;
    // Bent and doubled, so the repeats never line up.
    vec3 turf = grain(${MATERIALS.grass}, m / 1.3 + noise(m * 0.23) * 0.9, h) * mix(vec3(1), grain(${MATERIALS.grass}, mat2(0.8, 0.6, -0.6, 0.8) * m / 4.7, h), 0.5);
    turf = mix(vec3(1), turf, smoothstep(0.0022, 0.0005, pixel)) * mix(vec3(0.062, 0.084, 0.022), vec3(0.108, 0.108, 0.038), noise(m * 0.17) * 0.5 + noise(m * 0.9) * 0.5);
    albedo = mix(albedo, turf, smoothstep(0.2, 0.6, lawn + (noise(p * 420.0) - 0.5) * 0.5 + (noise(p * 110.0) - 0.5) * 0.4) * 0.85);
  }
  // Worn earth where people and mules pass.
  float worn = path.r;
  if (worn > 0.01) {
    float h;
    vec3 earth = grain(${MATERIALS.path}, p * 1000.0 / 1.9, h);
    earth = mix(vec3(1), earth, smoothstep(0.004, 0.0008, pixel)) * mix(vec3(0.135, 0.09, 0.056), vec3(0.225, 0.162, 0.105), noise(p * 90.0) * 0.6 + noise(p * 600.0) * 0.4);
    // The clay of the ridges between Los Tablones and El Cruce is orange.
    earth *= mix(vec3(1), vec3(1.22, 0.92, 0.62), smoothstep(1.5, 1.68, vWorld.y) * smoothstep(2.4, 2.22, vWorld.y) * smoothstep(12.0, 15.0, p.x));
    // And red as brick on the pass of Alto de la Rosa.
    earth *= mix(vec3(1), vec3(1.35, 0.72, 0.45), smoothstep(0.7, 0.2, distance(p, vec2(-15.908, 1.751))));
    float edge = inNear ? smoothstep(0.32, 0.62, worn + (noise(p * 1700.0) - 0.5) * 0.3 + (noise(p * 640.0) - 0.5) * 0.5 + (noise(p * 330.0) - 0.5) * 0.7 * (1.0 - worn)) : worn;
    albedo = mix(albedo, earth, edge * 0.92);
  }
  // River beds: washed stones.
  float bed = path.g;
  if (bed > 0.01) {
    float h;
    vec3 stones = grain(${MATERIALS.path}, p * 1000.0 / 2.6, h) * vec3(0.17, 0.155, 0.13);
    albedo = mix(albedo, stones, smoothstep(0.25, 0.6, bed + (noise(p * 260.0) - 0.5) * 0.5));
  }

  float planted = smoothstep(uTreesReach, uTreesReach * 0.8, max(abs(p.x - uTreesCenter.x), abs(p.y - uTreesCenter.y)));
  float under = forest * planted;
  // Beyond the modelled trees the canopy is drawn as rounded crowns.
  float crownsVisible = forest * smoothstep(0.016, 0.005, pixel) * (1.0 - planted) * inside;
  if (crownsVisible > 0.0) {
    vec2 q = p * 105.0, cell = floor(q);
    float nearest = 9.0;
    vec2 off = vec2(0);
    float tone = 0.0;
    for (float y = -1.0; y <= 1.0; y++) for (float x = -1.0; x <= 1.0; x++) {
      vec2 c = cell + vec2(x, y);
      vec4 chance = chanceAt(c);
      vec2 d = c + chance.gb - q;
      float l = dot(d, d);
      if (l < nearest) { nearest = l; off = d; tone = chance.a; }
    }
    float dome = clamp(1.0 - nearest * 1.25, 0.0, 1.0);
    bumpNormal = normalize(bumpNormal - vec3(off.x, 0.0, off.y) * 0.9 * crownsVisible);
    albedo *= mix(1.0, (0.22 + dome * 1.05) * mix(0.7, 1.35, tone), crownsVisible);
  }

  float shadow = shadowAt(vWorld, normal);
  float reach = sunReach(info, vWorld.y);
  float sun = max(dot(bumpNormal, uSunDirection), 0.0) * smoothstep(-0.05, 0.12, dot(normal, uSunDirection)) * reach * shadow;
  float sky = info.w * (0.5 + 0.5 * bumpNormal.y);
  // Past the reach of real shadows, trees still darken the ground between them.
  float beyondShadows = uShadowOn > 0.5 ? smoothstep(uShadowReach * 0.6, uShadowReach, distance(vWorld, uShadowCenter)) : 1.0;
  // From high up the gaps are filled by shrubs and lower branches.
  float beneath = under * smoothstep(0.15, 0.6, range);
  albedo = mix(albedo, vec3(0.026, 0.044, 0.018) * (0.7 + 0.6 * speckle), beneath * 0.75);
  sun *= mix(1.0, 0.55, under * beyondShadows);
  sky *= mix(1.0, 0.8, under);
  float moon = max(dot(bumpNormal, MOON), 0.0);
  vec3 light = uSunLight * sun + uSkyLight * sky + uMoonLight * moon * info.w + lampLight(vWorld);
  // Sunlit ground lights what faces it.
  light += uSunLight * reach * vec3(0.05, 0.045, 0.03) * info.w;
  outColor = vec4(albedo * light, 1.0);
  outRange = vec4(range, 1.0, 0.0, 1.0);
}`;
