import { YARD_LAND } from './yards';

/** Shared by every shader that needs random texture. */
export const NOISE = /* glsl */ `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`;

export const screenVertex = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** World to screen. Subtracting the eye first keeps millimetres at tens of kilometres. */
export const PROJECT = /* glsl */ `
uniform vec3 uEye;
vec4 project(vec3 world) { return projectionMatrix * vec4(mat3(viewMatrix) * (world - uEye), 1.0); }`;

/** Ground height in a vertex shader. Must agree with heightAt() in load.ts. */
export const LAND = /* glsl */ `
${YARD_LAND}
uniform highp sampler2D uNear, uFar, uBumps;
uniform vec2 uExtent, uFarExtent, uFarCenter;
uniform float uBumpSpan;
vec4 spline(float f) {
  float g = 1.0 - f;
  return vec4(g * g * g, 4.0 - 6.0 * f * f + 3.0 * f * f * f, 4.0 - 6.0 * g * g + 3.0 * g * g * g, f * f * f) / 6.0;
}
float smoothly(highp sampler2D raster, vec2 uv) {
  ivec2 size = textureSize(raster, 0), last = size - 1;
  vec2 at = clamp(uv, 0.0, 1.0) * vec2(last), base = floor(at);
  vec4 wx = spline(at.x - base.x), wy = spline(at.y - base.y);
  ivec2 b = ivec2(base);
  float sum = 0.0;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++)
    sum += texelFetch(raster, clamp(b + ivec2(i - 1, j - 1), ivec2(0), last), 0).r * wx[i] * wy[j];
  return sum;
}
float bump(vec2 p) {
  int n = textureSize(uBumps, 0).x;
  vec2 at = fract(p / uBumpSpan) * float(n), f = fract(at);
  ivec2 a = ivec2(at) % n, b = (a + 1) % n;
  return mix(mix(texelFetch(uBumps, a, 0).r, texelFetch(uBumps, ivec2(b.x, a.y), 0).r, f.x),
             mix(texelFetch(uBumps, ivec2(a.x, b.y), 0).r, texelFetch(uBumps, b, 0).r, f.x), f.y);
}
float slopes(vec2 p) {
  vec2 uv = p / uExtent + 0.5, border = 0.5 - abs(uv - 0.5);
  float inside = clamp(min(border.x, border.y) / 0.03, 0.0, 1.0);
  float fine = inside > 0.0 ? smoothly(uNear, uv) + bump(p) : 0.0;
  if (inside >= 1.0) return fine;
  return mix(smoothly(uFar, (p - uFarCenter) / uFarExtent + 0.5), fine, inside);
}
float land(vec2 p) {
  float y = slopes(p);
  if (uYardCount == 0) return y;
  vec2 yard = levelled(p);
  return mix(y, yard.x, yard.y);
}`;

/** Light on everything outdoors. `info` is the baked raster: normal, horizon towards the sun, sky visibility. */
export const LAND_LIGHT = /* glsl */ `
uniform vec3 uSunDirection, uSunLight, uSkyLight, uMoonLight, uCamera;
uniform float uSunElevation, uMaxHorizon, uCloudShade, uCloudFloor, uDusk;
// Lit windows and fires close by: place and power.
uniform vec4 uLamps[4];
const vec3 MOON = vec3(-0.5970, 0.7598, 0.2573);
float sunReach(vec4 info, float y) {
  float clear = smoothstep(-0.9, 1.4, uSunElevation - info.z * uMaxHorizon);
  // Ground under the cloud sea is in its shade.
  return clear * (1.0 - uCloudShade * smoothstep(uCloudFloor + 0.35, uCloudFloor - 0.1, y));
}
vec3 lampLight(vec3 p) {
  vec3 sum = vec3(0);
  if (uDusk > 0.01) for (int i = 0; i < 4; i++) {
    float away = distance(p, uLamps[i].xyz) * 1000.0;
    sum += vec3(1.0, 0.5, 0.18) * uLamps[i].w * 0.55 * uDusk * smoothstep(26.0, 0.0, away) / (1.0 + away * away * 0.12);
  }
  return sum;
}`;

/** Shadows of trees, buildings and people close to the camera. */
export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow uShadow;
uniform mat4 uShadowMatrix;
uniform vec3 uShadowEye, uShadowCenter;
uniform float uShadowOn, uShadowReach;
float shadowAt(vec3 world, vec3 normal) {
  if (uShadowOn < 0.5) return 1.0;
  vec3 at = (uShadowMatrix * vec4(world - uShadowEye + normal * uShadowReach * 0.0016, 1.0)).xyz * 0.5 + 0.5;
  vec2 edge = abs(at.xy - 0.5) * 2.0;
  float fade = smoothstep(1.0, 0.86, max(edge.x, edge.y));
  if (fade <= 0.0 || at.z > 1.0) return 1.0;
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283;
  mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  float lit = 0.0, soft = 1.6 / float(textureSize(uShadow, 0).x);
  for (int i = 0; i < 6; i++) {
    float r = sqrt((float(i) + 0.5) / 6.0), a = float(i) * 2.4;
    lit += texture(uShadow, vec3(at.xy + spin * vec2(cos(a), sin(a)) * r * soft, at.z - 0.0007));
  }
  return mix(1.0, lit / 6.0, fade);
}`;
