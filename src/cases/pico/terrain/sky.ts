/**
 * The sky is computed, not painted: sunlight scattered by air, dust and ozone along each ray.
 * It is baked once per frame into a small texture that the haze and the clouds read too,
 * so everything in the picture agrees on the colour of the light.
 */
const MAPPING = /* glsl */ `
const vec2 SKY_SIZE = vec2(160.0, 96.0);
const float PI = 3.14159265;
`;

export const SKY_WIDTH = 160;
export const SKY_HEIGHT = 96;

// x: angle away from the sun around the horizon. y: height above it. Both finer near the sunrise.
export const skyFragment = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uSunElevation, uSkyGain;
uniform vec3 uNight;
${MAPPING}
const float GROUND = 6360.0, TOP = 6460.0;
const vec3 RAYLEIGH = vec3(5.802e-3, 13.558e-3, 33.1e-3);
const vec3 OZONE = vec3(0.65e-3, 1.881e-3, 0.085e-3);
const float DUST = 3.2e-3;

float leave(vec3 p, vec3 d) {
  float b = dot(p, d);
  return -b + sqrt(max(b * b - dot(p, p) + TOP * TOP, 0.0));
}
vec3 air(float h) { return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
vec3 thickness(vec3 a) { return RAYLEIGH * a.x + DUST * 1.11 * a.y + OZONE * a.z; }
vec3 sunAt(vec3 p, vec3 sun) {
  float b = dot(p, sun);
  float closest = sqrt(max(dot(p, p) - b * b, 0.0)) - GROUND;
  float lit = b < 0.0 ? smoothstep(-12.0, 12.0, closest) : 1.0;
  if (lit <= 0.0) return vec3(0);
  float reach = leave(p, sun), step = reach / 8.0;
  vec3 depth = vec3(0);
  for (float i = 0.5; i < 8.0; i++) depth += thickness(air(max(0.0, length(p + sun * i * step) - GROUND))) * step;
  return exp(-depth) * lit;
}
void main() {
  vec2 at = (vUv * SKY_SIZE - 0.5) / (SKY_SIZE - 1.0);
  float azimuth = at.x * at.x * PI, height = at.y * at.y * PI * 0.5 + 0.004;
  vec3 ray = vec3(cos(azimuth) * cos(height), sin(height), sin(azimuth) * cos(height));
  float elevation = radians(uSunElevation);
  vec3 sun = vec3(cos(elevation), sin(elevation), 0.0);
  vec3 eye = vec3(0.0, GROUND + 2.4, 0.0);
  float mu = dot(ray, sun);
  float phaseAir = 0.0597 * (1.0 + mu * mu);
  float g = 0.78;
  float phaseDust = 0.1194 * (1.0 - g * g) * (1.0 + mu * mu) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
  float reach = leave(eye, ray);
  vec3 sum = vec3(0), depth = vec3(0);
  float before = 0.0;
  for (float i = 1.0; i <= 28.0; i++) {
    float t = i / 28.0;
    t = t * t * reach;
    float width = t - before;
    vec3 p = eye + ray * (before + width * 0.5);
    before = t;
    vec3 a = air(max(0.0, length(p) - GROUND));
    depth += thickness(a) * width;
    vec3 light = sunAt(p, sun);
    // Light bounced more than once has no direction left.
    vec3 bounced = light * 0.085 + 0.03 * vec3(0.42, 0.66, 1.0) * smoothstep(-0.16, 0.25, dot(normalize(p), sun));
    vec3 scattered = RAYLEIGH * a.x * (light * phaseAir + bounced) + DUST * a.y * (light * phaseDust + bounced);
    sum += exp(-depth) * scattered * width;
  }
  // By day the horizon bleaches: light there has bounced through more air than this single pass follows.
  float bleach = 0.5 * smoothstep(2.0, 9.0, uSunElevation) * exp(-height * 5.0);
  sum = mix(sum, vec3(dot(sum, vec3(0.25, 0.6, 0.15))) * vec3(0.97, 1.0, 1.06), bleach);
  // Starlight and airglow, slightly brighter near the horizon.
  vec3 night = uNight * (1.0 + 1.6 * exp(-height * 5.0));
  outColor = vec4(sum * uSkyGain + night, 1.0);
}`;

/** Reads the baked sky. */
export const SKY = /* glsl */ `
${MAPPING}
uniform sampler2D uSky;
uniform vec3 uSunDirection, uSunLight, uCamera;
uniform mat4 uInverseView, uInverseProjection;
vec3 rayDirection(vec2 uv) {
  vec4 view = uInverseProjection * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
  return normalize((uInverseView * vec4(view.xyz / view.w, 0.0)).xyz);
}
vec3 skyAt(vec3 ray) {
  float around = acos(clamp(dot(normalize(ray.xz + 1e-6), normalize(uSunDirection.xz)), -1.0, 1.0));
  float height = asin(clamp(ray.y, 0.0, 1.0));
  vec2 at = sqrt(vec2(around / PI, height / (PI * 0.5)));
  return textureLod(uSky, (at * (SKY_SIZE - 1.0) + 0.5) / SKY_SIZE, 0.0).rgb;
}`;
