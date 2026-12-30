import { LAND_LIGHT, PROJECT, SHADOW, NOISE } from './glsl';
import { SURFACE } from './builder';
import { MATERIAL } from './ground';

/** How many scans share scans.webp; their slopes follow in the same order. */
export const SCANS = 31;

const SURFACE_SLOPE = /* glsl */ `
const int SCANS = ${SCANS};
// Tilts a surface by the slope in its photograph, whichever way the picture lies on it.
vec3 slopeFrom(vec3 normal, vec3 slope, vec3 at, vec2 uv) {
  vec3 dx = dFdx(at), dy = dFdy(at), r1 = cross(dy, normal), r2 = cross(normal, dx);
  vec2 du = dFdx(uv), dv = dFdy(uv);
  vec3 along = r1 * du.x + r2 * dv.x, across = r1 * du.y + r2 * dv.y;
  float size = max(dot(along, along), dot(across, across));
  if (size <= 0.0) return normal;
  float k = inversesqrt(size) * sign(dot(dx, r1));
  return normalize(normal * max(slope.z, 0.2) + (along * slope.x - across * slope.y) * k);
}`;

/** Buildings and objects: metres around an origin, so centimetres survive far from the middle of the map. */
export const siteVertex = /* glsl */ `
in vec3 tint;
in vec2 look;
out vec3 vWorld;
out vec3 vLocal;
out vec3 vNormal;
out vec3 vTint;
out vec2 vUv;
out float vGlow;
flat out int vLayer;
uniform vec3 uOrigin, uOffset;
uniform float uTime;
void main() {
  vec3 p = position, n = normal;
  vLayer = int(look.x + 0.5);
  vGlow = look.y;
  if (vLayer == 23) {
    // Cloth in the wind: the free edge moves most. The flag fills the first of the four print columns.
    float k = clamp(uv.x * 4.0, 0.0, 1.0), wave = k * 7.0 - uTime * 6.5;
    p.z += sin(wave) * 0.17 * k + sin(wave * 1.7 + p.y * 2.0) * 0.06 * k;
    p.y -= k * k * 0.16;
    n = normalize(vec3(-cos(wave) * 0.75 * (0.3 + k), 0.12, sign(n.z)));
    vGlow = 0.0;
  }
  vLocal = p * 0.001 + uOffset;
  vWorld = p * 0.001 + uOrigin;
  vNormal = n;
  vTint = tint;
  vUv = uv;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * vLocal, 1.0);
}`;

export const thingFragment = /* glsl */ `
precision highp float;
in vec3 vWorld;
in vec3 vLocal;
in vec3 vNormal;
in vec3 vTint;
in vec2 vUv;
in float vGlow;
flat in int vLayer;
layout(location = 0) out vec4 outColor;
#ifndef SHADOW_PASS
layout(location = 1) out vec4 outRange;
#endif
uniform sampler2D uInfo, uPrint, uFlora;
uniform sampler2DArray uScans;
uniform vec2 uExtent;
uniform float uTime;
${NOISE}
${LAND_LIGHT}
${SHADOW}
${MATERIAL}
${SURFACE_SLOPE}
#ifndef SHADOW_PASS
// The last scan is the skin of bare rock: grey pictures of its cracks and pits, and their slopes, laid on from three sides.
void skinFrom(vec2 at, float weight, vec3 right, vec3 up, float deep, inout vec3 shade, inout vec3 lean) {
  vec2 dx = dFdx(at), dy = dFdy(at);
  if (weight < 0.06) return;
  shade += weight * textureGrad(uScans, vec3(at, float(SCANS - 1)), dx, dy).rgb * 2.0;
  vec2 slope = textureGrad(uScans, vec3(at, float(2 * SCANS - 1)), dx, dy).rg * 2.0 - 1.0;
  lean += weight * deep * (right * slope.x - up * slope.y);
}
void skinOver(vec3 at, vec3 weight, float deep, inout vec3 shade, inout vec3 lean) {
  skinFrom(at.zy, weight.x, vec3(0, 0, 1), vec3(0, 1, 0), deep, shade, lean);
  skinFrom(at.xz, weight.y, vec3(1, 0, 0), vec3(0, 0, 1), deep, shade, lean);
  skinFrom(at.xy, weight.z, vec3(1, 0, 0), vec3(0, 1, 0), deep, shade, lean);
}
void skin(inout vec3 albedo, inout vec3 normal, float range) {
  vec3 weight = pow(abs(normalize(vNormal)), vec3(5.0));
  weight /= weight.x + weight.y + weight.z;
  vec3 at = vWorld * 1000.0, coarse = vec3(0), fine = vec3(0), lean = vec3(0);
  skinOver(at / 2.4, weight, 2.2, coarse, lean);
  // Closer still, the same again at a third of the size.
  float near = smoothstep(0.024, 0.007, range);
  albedo *= pow(coarse, vec3(1.25));
  if (near > 0.0) {
    skinOver(at / 0.79 + 0.37, weight, 1.3 * near, fine, lean);
    albedo *= mix(vec3(1), pow(fine, vec3(1.3)), near);
  }
  normal = normalize(normal + lean);
}
#endif
void main() {
#ifdef SHADOW_PASS
  if (vLayer == ${SURFACE.leaf} && texture(uFlora, vUv).a < 0.4) discard;
  outColor = vec4(1);
#else
  float range = length(vLocal);
  vec3 toCamera = -vLocal / range, normal = normalize(vNormal);
  if (dot(normal, toCamera) < 0.0 && vLayer == 23) normal = -normal;
  vec3 albedo = vTint;
  float shine = 0.0, sharp = 20.0;
  float through = 0.0;
  if (vLayer >= ${SURFACE.scan}) {
    int scan = vLayer - ${SURFACE.scan};
    vec3 photo = texture(uScans, vec3(vUv, float(scan))).rgb;
    // Blocks blown up to the size of a van: nearby their own picture only gives the broad colours, and the skin the rest.
    if (scan > 17) photo = mix(photo, texture(uScans, vec3(vUv, float(scan)), 3.5).rgb, 0.75 * smoothstep(0.022, 0.006, range));
    albedo *= pow(photo, vec3(2.2));
    normal = slopeFrom(normal, texture(uScans, vec3(vUv, float(scan + SCANS))).rgb * 2.0 - 1.0, vLocal, vUv);
    // Mountain rock, not sandstone: take the yellow out of the mossy ones.
    if (scan < 2) albedo = mix(vec3(dot(albedo, vec3(0.3, 0.6, 0.1))), albedo, 0.5);
    if (scan == 2) albedo = mix(vec3(dot(albedo, vec3(0.3, 0.6, 0.1))), albedo, 0.35) * vec3(1.5, 1.45, 1.42);
    if (scan > 12) albedo = mix(vec3(dot(albedo, vec3(0.3, 0.6, 0.1))), albedo, scan > 17 ? 0.5 : 0.7);
    if (scan < 4 || scan > 12) skin(albedo, normal, range);
    // Leaves of shrubs.
    if (scan == 7) through = 0.5;
  } else if (vLayer == ${SURFACE.leaf}) {
    vec4 leaf = texture(uFlora, vUv);
    if (leaf.a < 0.4) discard;
    albedo *= pow(leaf.rgb, vec3(2.2));
    through = 0.7;
    if (dot(normal, toCamera) < 0.0) normal = -normal;
  } else if (vLayer < 12) {
    float h;
    vec3 detail = grain(vLayer, vUv, h);
    albedo *= vLayer == 3 ? mix(vec3(dot(detail, vec3(0.33))), detail, 0.45) : detail;
    if (vLayer == 6) {
      shine = 0.35; sharp = 34.0;
      // Sheets dull, stain and rust from their edges down.
      vec2 sheet = vec2(vWorld.x + vWorld.z, vWorld.y + vWorld.x - vWorld.z) * 1000.0;
      float stain = noise(sheet * 0.8) * 0.55 + noise(sheet * 3.1) * 0.3 + noise(sheet * vec2(11.0, 1.2)) * 0.15;
      albedo *= 0.62 + 0.62 * stain;
      albedo = mix(albedo, vec3(0.16, 0.085, 0.045), smoothstep(0.6, 0.82, stain) * 0.55);
    }
    // The height in the photographs doubles as relief.
    vec3 dx = dFdx(vLocal), dy = dFdy(vLocal), r1 = cross(dy, normal), r2 = cross(normal, dx);
    float det = dot(dx, r1), pixel = max(length(dx), length(dy));
    vec3 surface = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * 0.000018 * smoothstep(0.00003, 0.000006, pixel);
    normal = normalize(max(abs(det), 1e-16) * normal - surface);
  } else if (vLayer == 21 || vLayer == 23) {
    albedo *= pow(texture(uPrint, vUv).rgb, vec3(2.2));
  } else if (vLayer == 20) {
    // Paint chalks, streaks under the rain and takes mud near the ground.
    vec2 wall = vec2(dot(vWorld.xz, vec2(-normal.z, normal.x)) + vWorld.y * normal.y, vWorld.y) * 1000.0;
    float blotch = noise(wall * 1.3) * 0.6 + noise(wall * 4.7) * 0.4, run = noise(vec2(wall.x * 7.0, wall.y * 0.45));
    albedo *= mix(1.0, 0.62 + 0.42 * blotch + 0.22 * run, abs(normal.y) < 0.5 ? 1.0 : 0.4);
    albedo = mix(albedo, vec3(dot(albedo, vec3(0.33))) * vec3(1.02, 0.96, 0.86), 0.28 * smoothstep(0.35, 0.8, blotch));
  } else if (vLayer == 25) {
    // Taut nylon: long soft creases and a dull gleam.
    vec3 at = vWorld * 1000.0;
    vec2 creases = vec2(noise(vec2(at.x * 1.7 + at.z, at.y * 5.0)), noise(vec2(at.z * 1.9 - at.x, at.y * 4.0 + 9.0))) - 0.5;
    normal = normalize(normal + vec3(creases.x, 0.0, creases.y) * 0.5);
    albedo *= 0.86 + 0.24 * noise(at.xz * 2.3 + at.y);
    through = 0.35; shine = 0.3; sharp = 10.0;
  } else if (vLayer == 22) { shine = 0.8; sharp = 14.0; }
  vec4 info = texture(uInfo, vWorld.xz / uExtent + 0.5);
  float sun = sunReach(info, vWorld.y) * shadowAt(vWorld, normal);
  float facing = dot(normal, uSunDirection);
  // Cloth lets the sun through.
  float front = vLayer == 23 ? abs(facing) * 0.8 + 0.2 : mix(max(facing, 0.0), abs(facing) * 0.7 + 0.15, through);
  vec3 light = uSunLight * (sun * front + 0.05 * sunReach(info, vWorld.y));
  light += uSkyLight * info.w * (0.62 + 0.38 * normal.y) + uMoonLight * info.w * max(dot(normal, MOON), 0.0) + lampLight(vWorld) * (0.55 + 0.45 * max(normal.y, 0.2));
  vec3 color = albedo * light;
  if (shine > 0.0) {
    vec3 halfway = normalize(uSunDirection + toCamera);
    vec3 metal = vLayer == 22 ? vec3(0.5, 0.36, 0.2) : vec3(0.5);
    color += metal * shine * (uSunLight * sun * pow(max(dot(normal, halfway), 0.0), sharp) * 0.35 + uSkyLight * info.w * pow(1.0 - clamp(dot(normal, toCamera), 0.0, 1.0), 3.0) * 0.25);
  }
  if (vGlow > 0.0) color += vec3(1.0, 0.5, 0.17) * vGlow * 0.42 * uDusk * (0.8 + 0.12 * sin(uTime * 9.0 + vWorld.x * 4000.0) + 0.08 * sin(uTime * 23.0 + vWorld.z * 3000.0));
  outColor = vec4(color, 1.0);
  outRange = vec4(range, 1.0, 0.0, 1.0);
#endif
}`;

/** Smoke from kitchens and fires: soft puffs that rise, swell and thin out. */
export const smokeVertex = /* glsl */ `
in vec3 source;
in vec2 puff;
out vec2 vCorner;
out vec3 vWorld;
out float vAge;
out float vSeed;
uniform float uTime;
uniform vec3 uCamera;
${PROJECT}
void main() {
  float age = fract(uTime * 0.075 + puff.x);
  vSeed = puff.y;
  vAge = age;
  vCorner = position.xy;
  float size = 0.00022 + age * 0.0021, drift = age * age;
  vec3 center = source + vec3(drift * 0.0065 + sin(age * 9.0 + puff.y * 30.0) * 0.0003, age * 0.0115, drift * 0.003 + cos(age * 7.0 + puff.y * 20.0) * 0.0003);
  vec3 toEye = normalize(uCamera - center), right = normalize(cross(vec3(0, 1, 0), toEye)), up = cross(toEye, right);
  float a = puff.y * 6.283 + age * (puff.y - 0.5) * 3.0;
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size;
  vWorld = center + right * q.x + up * q.y;
  gl_Position = project(vWorld);
}`;

export const smokeFragment = /* glsl */ `
precision highp float;
in vec2 vCorner;
in vec3 vWorld;
in float vAge;
in float vSeed;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRange;
uniform sampler2D uInfo;
uniform vec2 uExtent;
${LAND_LIGHT}
float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float r = length(vCorner);
  float body = soft(vCorner * 2.6 + vSeed * 50.0) * 0.6 + soft(vCorner * 6.0 + vSeed * 90.0) * 0.4;
  float alpha = smoothstep(1.0, 0.15, r + (0.5 - body) * 0.7) * smoothstep(0.0, 0.08, vAge) * (1.0 - vAge) * (1.0 - vAge) * 0.42;
  if (alpha < 0.004) discard;
  vec4 info = texture(uInfo, vWorld.xz / uExtent + 0.5);
  vec3 light = uSunLight * sunReach(info, vWorld.y) * 0.32 + uSkyLight * 0.8 + uMoonLight * 0.5 + lampLight(vWorld - vec3(0.0, 0.002, 0.0));
  outColor = vec4(vec3(0.6, 0.62, 0.65) * light * alpha, alpha);
  outRange = vec4(0.0);
}`;
