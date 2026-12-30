import { NOISE } from './glsl';
import { SKY } from './sky';

/** One slice of tileable cloud texture: r broad billows, g lumps, b fine wisps. */
export const cloudNoiseFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uSlice;
vec3 hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float cells(vec3 p, float size) {
  p *= size;
  vec3 i = floor(p), f = fract(p);
  float nearest = 1.0;
  for (float z = -1.0; z <= 1.0; z++) for (float y = -1.0; y <= 1.0; y++) for (float x = -1.0; x <= 1.0; x++) {
    vec3 o = vec3(x, y, z);
    vec3 d = o + hash3(mod(i + o, size) + size * 7.0) - f;
    nearest = min(nearest, dot(d, d));
  }
  return 1.0 - sqrt(nearest);
}
float gradient(vec3 p, float size) {
  p *= size;
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float sum = 0.0;
  for (float z = 0.0; z <= 1.0; z++) for (float y = 0.0; y <= 1.0; y++) for (float x = 0.0; x <= 1.0; x++) {
    vec3 o = vec3(x, y, z), w = mix(1.0 - u, u, o);
    sum += dot(normalize(hash3(mod(i + o, size) + size) * 2.0 - 1.0), f - o) * w.x * w.y * w.z;
  }
  return sum;
}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float billow = 0.5 + 0.5 * (gradient(p, 4.0) + gradient(p, 8.0) * 0.5 + gradient(p, 16.0) * 0.25) * 1.5;
  float coarse = cells(p, 4.0) * 0.625 + cells(p, 8.0) * 0.25 + cells(p, 16.0) * 0.125;
  float middle = cells(p, 8.0) * 0.625 + cells(p, 16.0) * 0.25 + cells(p, 24.0) * 0.125;
  float fine = cells(p, 16.0) * 0.65 + cells(p, 28.0) * 0.35;
  // Round lumps carved into soft billows: the cauliflower edge of a real cloud.
  outColor = vec4(clamp((billow + coarse) / (1.0 + coarse) , 0.0, 1.0), middle, fine, 1.0);
}`;

export const cloudFragment = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uRange, uHeight;
uniform sampler3D uNoise;
uniform vec2 uExtent;
uniform float uTime, uBase, uTop, uCoverage, uSteps, uLightSteps;
uniform vec3 uSkyLight, uMoonLight;
${NOISE}
${SKY}
float squeeze(float v, float low, float high) { return clamp((v - low) / (high - low), 0.0, 1.0); }

float density(vec3 p, float detail) {
  vec2 drift = vec2(uTime * 0.006, uTime * 0.0025);
  // Slow swells: the cloud sea is neither flat nor even.
  float swell = texture(uNoise, vec3(p.xz * 0.021 + drift * 0.3, 0.37)).r;
  float ceiling = mix(0.5, 1.0, squeeze(swell, 0.35, 0.8));
  float h = (p.y - uBase) / ((uTop - uBase) * ceiling);
  if (h <= 0.0 || h >= 1.0) return 0.0;
  vec3 q = vec3(p.x + drift.x * 9.0, p.y * 1.5, p.z + drift.y * 9.0);
  vec4 wide = texture(uNoise, q * 0.095);
  float shape = squeeze(wide.r, (1.0 - wide.g) * 0.45, 1.0);
  float profile = squeeze(h, 0.0, 0.12) * (1.0 - h * h * h);
  float cover = clamp(uCoverage * 1.28 + (swell - 0.55) * 0.5, 0.0, 1.0);
  float body = squeeze(shape * profile, 1.0 - cover, 1.0) * cover;
  if (body <= 0.0) return 0.0;
  if (detail > 0.0) {
    vec4 close = texture(uNoise, q * 0.5 + vec3(0.0, -uTime * 0.004, 0.0));
    float lumps = close.g * 0.65 + texture(uNoise, q * 1.6).b * 0.35;
    // Wisps at the bottom, cauliflower at the top.
    body = squeeze(body, mix(1.0 - lumps, lumps, 1.0 - squeeze(h, 0.0, 0.3)) * 0.55 * detail, 1.0);
  }
  // Clouds thin out where they touch a slope, instead of being cut by it.
  vec2 beyond = max(abs(p.xz) - uExtent * 0.5, 0.0);
  float ground = texture(uHeight, p.xz / uExtent + 0.5).r * exp(-(beyond.x + beyond.y) * 1.5);
  body = smoothstep(0.0, 0.42, body);
  return body * smoothstep(-0.02, 0.16, p.y - ground);
}
float lobe(float mu, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5); }

void main() {
  if (uCoverage <= 0.01) { outColor = vec4(0, 0, 0, 1); return; }
  vec3 ray = rayDirection(vUv);
  vec2 seen = texture(uRange, vUv).rg;
  float limit = seen.g < 0.5 ? 1e3 : seen.r / seen.g;
  float a = (uBase - uCamera.y) / ray.y, b = (uTop - uCamera.y) / ray.y;
  float start = max(0.0, min(a, b)), end = min(max(a, b), min(limit, 160.0));
  if (abs(ray.y) < 1e-4) { start = 0.0; end = uCamera.y > uBase && uCamera.y < uTop ? min(limit, 160.0) : 0.0; }
  start = max(start, 0.9);
  if (end <= start) { outColor = vec4(0, 0, 0, 1); return; }

  bool night = uSunLight.r < 0.02;
  vec3 toLight = night ? vec3(-0.5970, 0.7598, 0.2573) : normalize(vec3(uSunDirection.x, max(uSunDirection.y, 0.03), uSunDirection.z));
  vec3 key = night ? uMoonLight * 0.55 : uSunLight;
  float mu = dot(ray, toLight);
  vec3 above = skyAt(vec3(0, 1, 0)), beside = skyAt(normalize(vec3(ray.x, 0.12, ray.z)));
  vec3 ambientTop = uSkyLight * 0.55 + above * 0.45 + beside * 0.25, ambientFloor = uSkyLight * 0.22;
  vec3 far = skyAt(vec3(ray.x, max(ray.y, 0.015), ray.z));

  vec3 sum = vec3(0);
  float through = 1.0;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (float i = 0.0; i < uSteps; i++) {
    // Equal ratios: short steps near the camera, long ones far away.
    float t0 = start * pow(end / start, i / uSteps), t1 = start * pow(end / start, (i + 1.0) / uSteps);
    float t = mix(t0, t1, jitter);
    vec3 p = uCamera + ray * t;
    float d = density(p, smoothstep(26.0, 8.0, t)) * smoothstep(0.9, 2.6, t);
    if (d < 0.003) continue;
    float h = clamp((p.y - uBase) / (uTop - uBase), 0.0, 1.0);
    float thick = 0.0, reach = 0.05;
    for (float j = 0.0; j < uLightSteps; j++) {
      thick += density(p + toLight * reach, 0.0) * reach;
      reach *= 2.1;
    }
    // Three octaves of ever softer, ever less directed light stand in for multiple scattering.
    float glow = 0.0, weight = 1.0, soft = 1.0;
    for (int k = 0; k < 3; k++) {
      float phase = mix(lobe(mu, -0.18 * soft), lobe(mu, 0.72 * soft), 0.6);
      glow += weight * phase * exp(-thick * 13.0 * soft * soft);
      weight *= 0.52;
      soft *= 0.5;
    }
    vec3 lit = key * glow * 0.155 + mix(ambientFloor, ambientTop, h);
    lit = mix(far, lit, exp(-t * 0.024));
    float kept = exp(-d * (t1 - t0) * 11.0);
    sum += lit * (1.0 - kept) * through;
    through *= kept;
    if (through < 0.01) { through = 0.0; break; }
  }
  outColor = vec4(sum, through);
}`;

