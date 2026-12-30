import { NOISE } from './glsl';
import { SKY } from './sky';

/**
 * Shade where things meet: under a rock, in the corner of a porch, at the foot of the grass.
 * Read back from the distances in the picture, at half its size.
 */
export const contactFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uRange;
uniform mat4 uInverseProjection;
uniform float uLens;
float distanceAt(vec2 uv) {
  vec2 seen = textureLod(uRange, uv, 0.0).rg;
  return seen.g < 0.5 ? 1e3 : seen.r / seen.g;
}
vec3 placeAt(vec2 uv, float range) {
  vec4 far = uInverseProjection * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  return normalize(far.xyz / far.w) * range;
}
void main() {
  float range = distanceAt(vUv);
  // Beyond this, trees and slopes carry their own shade.
  if (range > 0.6) { outColor = vec4(1); return; }
  vec2 texel = 1.0 / vec2(textureSize(uRange, 0));
  // Ranges are half floats, good to one part in 2048: slopes need a wide base to be measured.
  vec2 wide = texel * 5.0;
  vec3 here = placeAt(vUv, range);
  vec3 l = here - placeAt(vUv - vec2(wide.x, 0), distanceAt(vUv - vec2(wide.x, 0))), r = placeAt(vUv + vec2(wide.x, 0), distanceAt(vUv + vec2(wide.x, 0))) - here;
  vec3 d = here - placeAt(vUv - vec2(0, wide.y), distanceAt(vUv - vec2(0, wide.y))), u = placeAt(vUv + vec2(0, wide.y), distanceAt(vUv + vec2(0, wide.y))) - here;
  vec3 normal = normalize(cross(dot(l, l) < dot(r, r) ? l : r, dot(d, d) < dot(u, u) ? d : u));
  if (dot(normal, here) > 0.0) normal = -normal;
  // Half a metre up close, more from afar.
  float reach = 0.00045 + range * 0.022, onScreen = reach / range * uLens;
  float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), shade = 0.0;
  vec2 aspect = vec2(texel.x / texel.y, 1.0);
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + 0.5) / 14.0, a = float(i) * 2.4 + turn;
    vec2 at = vUv + vec2(cos(a), sin(a)) * k * k * onScreen * aspect + vec2(cos(a), sin(a)) * texel;
    vec3 to = placeAt(at, distanceAt(at)) - here;
    float away = length(to);
    shade += max((dot(to, normal) - range * 0.0012) / max(away, 1e-7) - 0.12, 0.0) * smoothstep(reach * 1.6, reach * 0.4, away);
  }
  outColor = vec4(vec3(clamp(1.0 - shade / 14.0 * 2.7, 0.0, 1.0)), 1.0);
}`;

/** Puts land, haze, sky and clouds together, still in linear light. */
export const airFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uScene, uRange, uClouds, uContact;
uniform vec2 uCloudSize;
uniform float uHaze, uStars, uTime;
uniform bool uCloudy;
uniform vec3 uSkyLight;
${NOISE}
${SKY}
vec3 stars(vec3 ray) {
  if (ray.y < 0.0 || uStars < 0.01) return vec3(0);
  vec3 sum = vec3(0);
  for (float layer = 0.0; layer < 2.0; layer++) {
    vec2 grid = vec2(atan(ray.z, ray.x) * 0.8, asin(ray.y)) * (150.0 + layer * 170.0);
    vec2 cell = floor(grid);
    vec2 center = vec2(hash(cell + 7.0), hash(cell + 13.0)) * 0.6 + 0.2;
    // Few bright stars, many faint ones.
    float power = pow(hash(cell + 3.0 + layer), 14.0) * 5.0 + 0.16;
    float twinkle = 0.85 + 0.15 * sin(uTime * 3.0 + hash(cell) * 40.0);
    vec3 tint = mix(vec3(1.0, 0.82, 0.66), vec3(0.72, 0.84, 1.0), hash(cell + 21.0));
    vec2 off = fract(grid) - center;
    sum += step(0.93, hash(cell)) * power * twinkle * tint * exp(-dot(off, off) * 130.0);
  }
  // The Milky Way: a faint, broken band across the sky.
  float band = dot(ray, normalize(vec3(0.62, 0.3, 0.72)));
  float dust = noise(ray.xz * 5.0 + ray.y * 3.0) * 0.6 + noise(ray.xz * 13.0 - ray.y * 7.0) * 0.4;
  sum += vec3(0.62, 0.66, 0.85) * exp(-band * band * 26.0) * dust * dust * 0.16;
  return sum * smoothstep(0.0, 0.25, ray.y);
}
// r: distance times share of the pixel covered by land. g: that share.
float reachOf(vec2 seen) { return seen.g < 0.02 ? 1e3 : max(seen.r / seen.g, 1e-4); }
// Clouds are drawn at half size. Mixing only samples at a similar distance keeps ridges sharp.
vec4 cloudsAt(vec2 uv, float range) {
#ifdef LITE
  // The four nearest are enough on a small screen.
  vec2 at = uv * uCloudSize - 0.5, base = floor(at), f = at - base;
  vec4 sum = vec4(0);
  float total = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = vec2(i & 1, i >> 1), where = (base + o + 0.5) / uCloudSize, side = mix(1.0 - f, f, o);
    float w = (side.x * side.y + 0.01) / (0.02 + abs(log(reachOf(textureLod(uRange, where, 0.0).rg) / range)));
    sum += textureLod(uClouds, where, 0.0) * w;
    total += w;
  }
  return sum / total;
#else
  vec2 at = uv * uCloudSize, base = floor(at), f = at - base - 0.5;
  vec4 sum = vec4(0);
  float total = 0.0;
  for (float y = -1.0; y <= 1.0; y++) for (float x = -1.0; x <= 1.0; x++) {
    vec2 o = vec2(x, y), where = (base + o + 0.5) / uCloudSize, d = o - f;
    float w = exp(-dot(d, d) * 1.3) / (0.02 + abs(log(reachOf(textureLod(uRange, where, 0.0).rg) / range)));
    sum += textureLod(uClouds, where, 0.0) * w;
    total += w;
  }
  return sum / total;
#endif
}
#ifdef LITE
const float CONTACT_SIDE = 0.5;
#else
const float CONTACT_SIDE = 1.5;
#endif
float contactAt(vec2 uv, float range) {
  if (range > 0.6) return 1.0;
  vec2 texel = 1.0 / vec2(textureSize(uContact, 0));
  float sum = 0.0, total = 0.0;
  for (float y = -CONTACT_SIDE; y <= CONTACT_SIDE; y++) for (float x = -CONTACT_SIDE; x <= CONTACT_SIDE; x++) {
    vec2 at = uv + vec2(x, y) * texel * (2.0 - CONTACT_SIDE / 1.5);
    float w = 1.0 / (0.03 + abs(log(reachOf(textureLod(uRange, at, 0.0).rg) / range)));
    sum += textureLod(uContact, at, 0.0).r * w;
    total += w;
  }
  return mix(sum / total, 1.0, smoothstep(0.35, 0.6, range));
}
void main() {
  vec3 ray = rayDirection(vUv);
  vec2 seen = texture(uRange, vUv).rg;
  float range = reachOf(seen), covered = seen.g;
  vec3 color = vec3(0);
  if (covered < 0.995) {
    vec3 behind;
    float down = ray.y < -0.0005 ? uCamera.y / -ray.y : 1e5;
    if (down < 900.0) {
      // Sea and lowlands beyond the mapped land, mostly lost in the air.
      vec3 low = vec3(0.03, 0.06, 0.06) * (uSkyLight + uSunLight * max(uSunDirection.y, 0.0));
      vec3 edge = skyAt(vec3(ray.x, 0.0, ray.z));
      behind = mix(low, edge, 1.0 - exp(-down * max(uHaze, 0.012) * vec3(0.95, 1.1, 1.35)));
    } else {
      behind = skyAt(ray) + stars(ray) * uStars;
      float disc = acos(clamp(dot(ray, uSunDirection), -1.0, 1.0)) / 0.0062;
      // The edge of the sun is dimmer than its middle.
      if (disc < 1.0) behind += uSunLight * 14.0 * pow(1.0 - disc * disc, 0.3);
    }
    float near = max(dot(ray, uSunDirection), 0.0);
    behind += uSunLight * (pow(near, 420.0) * 0.28 + pow(near, 5000.0) * 1.2);
    color = behind * (1.0 - covered);
  }
  if (covered > 0.0) {
    // Mist pools in the valleys and thins with altitude.
    float low = uCamera.y + ray.y * range;
    float mist = uHaze * (0.6 + 1.1 * exp(-max(min(low, uCamera.y) - 0.9, 0.0) * 1.3));
    // Blue is scattered first, so far ridges turn blue before they fade.
    vec3 lost = 1.0 - exp(-range * mist * vec3(0.72, 0.98, 1.42));
    vec3 air = skyAt(normalize(vec3(ray.x, 0.045, ray.z))) * 0.7;
    float contact = contactAt(vUv, range);
    // What light does reach a corner has bounced off warm ground.
    vec3 land = texture(uScene, vUv).rgb * pow(vec3(contact), vec3(1.0, 1.08, 1.16));
    color += mix(land, air * covered, lost);
  }
  if (uCloudy) {
    vec4 clouds = cloudsAt(vUv, range);
    color = color * clouds.a + clouds.rgb;
  }
  // One bad pixel would spread through the glare.
  if (any(isnan(color)) || any(isinf(color))) color = vec3(0);
  outColor = vec4(min(color, vec3(60.0)), 1.0);
}`;

/** The picture at a quarter of its size, for the glare: four samples that each average four pixels. */
export const quarterFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uLinear;
void main() {
  vec2 texel = 1.0 / vec2(textureSize(uLinear, 0));
  outColor = (texture(uLinear, vUv + texel) + texture(uLinear, vUv - texel) + texture(uLinear, vUv + texel * vec2(1, -1)) + texture(uLinear, vUv + texel * vec2(-1, 1))) * 0.25;
}`;

/** Lens and film: glare, vignette, tone curve and grain. */
export const printFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uLinear, uGlare;
uniform float uExposure, uFrame, uGrain, uAspect;
${NOISE}
// The ACES film curve, as fitted by Stephen Hill: deep shade, soft highlights, colours that pale in strong light.
vec3 film(vec3 color) {
  color = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * color;
  color = (color * (color + 0.0245786) - 0.000090537) / (color * (0.983729 * color + 0.4329510) + 0.238081);
  return mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * color;
}
vec3 glare(vec2 uv) {
  vec3 sum = vec3(0);
  float total = 0.0, weight = 1.0;
  for (float level = 0.0; level <= 5.0; level++) {
    vec2 texel = 0.75 / vec2(textureSize(uGlare, int(level)));
    vec3 blur = textureLod(uGlare, uv + texel * vec2(1, 1), level).rgb + textureLod(uGlare, uv + texel * vec2(-1, 1), level).rgb
              + textureLod(uGlare, uv + texel * vec2(1, -1), level).rgb + textureLod(uGlare, uv + texel * vec2(-1, -1), level).rgb;
    sum += blur * 0.25 * weight;
    total += weight;
    weight *= 0.86;
  }
  return sum / total;
}
void main() {
  vec3 color = mix(textureLod(uLinear, vUv, 0.0).rgb, glare(vUv), 0.12);
  vec2 fromCenter = (vUv - 0.5) * vec2(min(uAspect, 1.6), 1.0);
  color *= 1.0 - dot(fromCenter, fromCenter) * 0.42;
  color = film(color * uExposure * 0.86);
  color = pow(clamp(color, 0.0, 1.0), vec3(1.0 / 2.2));
  color = clamp(mix(vec3(dot(color, vec3(0.3, 0.6, 0.1))), color, 1.0), 0.0, 1.0);
  // Grain is strongest in the midtones, as on negative film.
  float luma = dot(color, vec3(0.3, 0.6, 0.1));
  float grain = hash(gl_FragCoord.xy + uFrame * vec2(17.0, 59.0)) + hash(gl_FragCoord.xy * 0.5 + uFrame * vec2(31.0, 11.0)) - 1.0;
  color += grain * uGrain * (0.35 + 2.6 * luma * (1.0 - luma));
  outColor = vec4(color, 1.0);
}`;
