/**
 * Places without an end, from Moodoo: a drawing that repeats smaller and smaller, and the page flies into it.
 * Each one is a function `endless(p)`: the light at the point `p`, where 0 is the middle. Nothing flashes: it only moves.
 */
const VISION_TOOLS = /* glsl */ `
  const float PI = 3.14159265;
  // About the size of one pixel of the picture.
  const float PIXEL = 0.0026;
  // The same light with its colour moved around the circle of colours.
  vec3 shifted(vec3 c, float angle) {
    vec3 grey = vec3(0.57735);
    return max(c * cos(angle) + cross(grey, c) * sin(angle) + grey * dot(grey, c) * (1.0 - cos(angle)), 0.0);
  }
  // The colours of the video and their neighbours, in a circle.
  vec3 hue(float t) {
    vec3 a = pure(uKey), b = pure(uCool);
    vec3 warm = shifted(a, 0.95), cold = shifted(b, 0.85);
    t = fract(t) * 4.0;
    float f = smoothstep(0.0, 1.0, fract(t));
    return t < 1.0 ? mix(a, warm, f) : t < 2.0 ? mix(warm, b, f) : t < 3.0 ? mix(b, cold, f) : mix(cold, a, f);
  }
  // Fine lines that turn into an even tone where they are too small to draw.
  float lines(float x, float size) {
    return 0.5 + 0.5 * cos(x) * smoothstep(2.6, 0.6, size);
  }
  float stroke(float d, float wide, float size) {
    return smoothstep(wide + size, max(wide - size, 0.0), abs(d));
  }
  // Fine drawings add up to a grey haze. This keeps the lines and drops the haze.
  vec3 deep(vec3 c) {
    float most = max(max(c.r, c.g), max(c.b, 0.0001)), grey = min(min(c.r, c.g), c.b);
    c = max(c - grey * 0.55, 0.0);
    return c * most * most / (most * most + 0.16);
  }
  // Slow waves that run outwards, so that the whole page breathes.
  vec2 breathing(vec2 p) {
    float far = max(length(p), 0.02);
    p *= 1.0 + 0.045 * sin(log(far) * 3.4 - uTime * 0.55);
    return turned(p, 0.07 * sin(log(far) * 2.1 - uTime * 0.34));
  }
`;

const MANDALA = /* glsl */ `
  // A flower that opens for ever: inner petals lie on the outer ones.
  vec3 endless(vec2 p) {
    float many = uMirrors * 2.0;
    float far = max(length(p), 0.0001);
    float u = log(far) * 2.3 - uTime * 0.13 - uTurn * 1.1;
    float round = atan(p.y, p.x) / (2.0 * PI) * many;
    float size = PIXEL * many / (PI * far) * 1.4;
    float row = floor(u), light = 1.0, free = 1.0;
    vec3 c = vec3(0.0);
    for (int i = 4; i >= -2; i--) {
      float ring = row - float(i);
      float along = (u - ring) / 4.0;
      float x = (fract(round + 0.5 * mod(ring, 2.0)) - 0.5) * 2.0;
      float wide = 1.22 * pow(max(1.0 - along, 0.0), 0.62) * smoothstep(-0.5, 0.3, along);
      float inside = wide - abs(x);
      float tip = along;
      float on = smoothstep(-size, size, inside) * smoothstep(1.0, 0.985, tip) * free;
      float seed = mod(ring, 64.0) * 0.19;
      vec3 skin = hue(seed + inside * 0.55 - uTime * 0.02);
      float grooves = lines(inside * 34.0, size * 34.0);
      float fold = 0.35 + 0.65 * (1.0 - x * x);
      along = clamp(along, 0.0, 1.0);
      vec3 petal = skin * (0.03 + 0.75 * along * along) * fold * (0.35 + 0.65 * grooves);
      // Feathers beside the middle of the petal.
      float feather = lines((along * 30.0 - abs(x) * 9.0), size * 14.0);
      petal += hue(seed + 0.3) * feather * feather * smoothstep(0.5, 0.0, abs(x)) * along * 0.4;
      // A stone near the tip.
      vec2 at = vec2(x, (along - 0.7) * 3.1);
      float stone = length(at) - 0.21;
      petal = mix(petal, hue(seed + 0.52) * (0.12 + 0.9 * smoothstep(0.2, -0.25, at.y + at.x * 0.4)), smoothstep(size, -size, stone));
      petal += mix(skin, vec3(1.0), 0.75) * smoothstep(0.07, 0.0, length(at - vec2(-0.06, 0.08))) * 1.2;
      petal += hue(seed + 0.1) * (stroke(stone, 0.02, size) * 0.9 + stroke(inside - 0.05, 0.024, size) * 1.3);
      c += petal * on * light;
      free -= on;
      light *= 1.0 - 0.84 * smoothstep(-0.42, 0.0, inside) * smoothstep(1.25, 0.95, tip);
      if (free < 0.01) break;
    }
    return c * 1.25;
  }`;

const INFINITE = /* glsl */ `
  // A curved floor of tiles: the whole of an endless plane inside a circle.
  vec3 endless(vec2 p) {
    float sides = uMirrors * 2.0;
    p = turned(p, uTurn * 0.35);
    vec2 z = p * 0.6;
    float scale = 0.6, out2 = dot(z, z);
    if (out2 > 1.0) { z /= out2; scale /= out2; }
    float rim = 1.0 - dot(z, z);
    // One step brings every tile to the place of the next one, so it never ends.
    float open = 0.70710678 / sin(PI / sides);
    float apart = log(open + sqrt(open * open - 1.0));
    float half_ = tanh(apart * 0.5);
    float go = tanh(apart * fract(uTime * 0.045 + uTurn * 0.25));
    vec2 below = vec2(1.0 + go * z.x, go * z.y);
    vec2 above = vec2(z.x + go, z.y);
    float w = dot(below, below);
    z = vec2(dot(above, below), above.y * below.x - above.x * below.y) / w;
    scale *= (1.0 - go * go) / w;
    float middle = (1.0 + half_ * half_) / (2.0 * half_), wide = (1.0 - half_ * half_) / (2.0 * half_);
    float corner = PI / sides, edge = 1.0;
    for (int i = 0; i < 32; i++) {
      float a = abs(mod(atan(z.y, z.x) + corner, 2.0 * corner) - corner);
      z = length(z) * vec2(cos(a), sin(a));
      vec2 off = z - vec2(middle, 0.0);
      float d2 = dot(off, off);
      edge = sqrt(d2) - wide;
      if (edge >= 0.0) break;
      float k = wide * wide / d2;
      z = vec2(middle, 0.0) + off * k;
      scale *= k;
    }
    float size = PIXEL * scale * 1.5;
    float far = length(z) / half_;
    float side = z.x * sin(corner) - z.y * cos(corner);
    side = abs(side);
    // The tile: a star of blades around a stone.
    float t = uTime * 0.05;
    float blade = far - 0.32 * smoothstep(0.0, 1.0, z.y / max(z.x * tan(corner), 0.0001));
    vec3 c = hue(far * 0.8 - t) * (0.04 + 0.5 * pow(lines(blade * 21.0 - uTime * 0.5, size * 21.0 / half_), 2.0)) * smoothstep(0.05, 0.6, far);
    float star = abs(z.y - (half_ * 0.78 - z.x) * 0.42);
    c = mix(c, hue(far * 0.5 + 0.45 + t) * (0.1 + 0.9 * lines(star * 90.0, size * 90.0)) * 0.55, step(z.y, (half_ * 0.78 - z.x) * 0.42));
    float stone = far - 0.2;
    c = mix(c, hue(t + 0.2) * (0.15 + 0.8 * smoothstep(0.2, 0.0, far)), smoothstep(size, -size, stone * half_));
    vec3 metal = mix(vec3(1.0), pure(uKey), 0.55);
    c += metal * (stroke(edge, 0.006, size) * 1.0 + stroke(side, 0.004, size) * 0.45 + stroke(stone * half_, 0.004, size) + stroke(star, 0.0035, size) * 0.8);
    c += hue(0.6 + t) * exp(-edge * 26.0) * 0.35;
    // Far tiles are smaller than a pixel: they become light.
    return c * smoothstep(0.0, 0.12, rim) * 1.1 + pure(uCool) * exp(-rim * 16.0) * 0.22;
  }`;

const TEMPLE = /* glsl */ `
  // A hall of pierced walls. Behind every arch stands a larger hall.
  vec3 endless(vec2 p) {
    float corner = PI / uMirrors;
    vec2 u = turned(p, uTurn * 0.16);
    float a = abs(mod(atan(u.y, u.x) + corner, 2.0 * corner) - corner);
    float far = max(length(u), 0.0005);
    // On a wall: how far it is, and the place on it.
    vec2 way = far * vec2(cos(a), sin(a)) / 0.8;
    float half_ = tan(corner), go = uTime * 0.2 + uTurn * 0.65;
    float free = 1.0;
    vec3 c = vec3(0.0);
    for (int i = 0; i < 6; i++) {
      float k = float(i), room = 0.62 * pow(1.5, k);
      float t = room / way.x;
      float wall = room * half_;
      vec2 at = vec2(way.y * t, go + t) / wall;
      float tall = uMirrors > 5.0 ? 3.0 : 1.7;
      float bay = floor(at.y / tall + 0.5);
      at.y -= bay * tall;
      float size = PIXEL * 1.5 * t / wall * max(1.0, 0.7 / way.x);
      float mist = exp(-t * 0.17) * smoothstep(0.9, 0.16, size);
      float seed = k * 0.23 + mod(bay, 32.0) * 0.17 + uTime * 0.012;
      // A pointed arch, high along the hall.
      float bow = tall * 0.62;
      float arch = length(vec2(abs(at.x) + bow - 0.62, at.y)) - bow;
      // Small round windows between the arches.
      vec2 gap = vec2(abs(at.x) - 0.78, abs(at.y) - tall * 0.5);
      float rose = length(gap) - 0.13;
      float hole = min(arch, rose);
      float solid = i == 5 ? 1.0 : smoothstep(-size, size, hole);
      float ribs = lines(arch * 46.0, size * 46.0);
      vec3 stone = hue(seed + arch * 0.5) * (0.05 + 0.5 * ribs * ribs) * smoothstep(1.1, 0.1, arch);
      float beads = length(vec2(arch - 0.16, (fract(atan(at.y, abs(at.x) + bow - 0.62) * bow * 5.0) - 0.5) / 5.0)) - 0.052;
      stone = mix(stone, hue(seed + 0.5) * (0.2 + 0.8 * smoothstep(0.02, -0.05, beads)), smoothstep(size, -size, beads) * smoothstep(0.5, 0.2, size));
      stone += mix(hue(seed + 0.12), vec3(1.0), 0.35) * (stroke(arch - 0.03, 0.022, size) * 1.3 + stroke(rose - 0.03, 0.02, size));
      stone += hue(seed + 0.7) * stroke(abs(at.x) - 0.985, 0.02, size) * 0.9;
      // The wall is darker where the next one stands behind it.
      c += stone * solid * free * mist * (1.25 - k * 0.1);
      free *= 1.0 - solid;
      // Light falls through the arch on its own edge.
      c += hue(seed + 0.3) * exp(-abs(arch) * 16.0) * (1.0 - solid) * free * mist * 0.16;
      if (free < 0.01) break;
    }
    c += mix(pure(uKey), vec3(1.0), 0.35) * exp(-far * 9.0) * 0.9 + pure(uKey) * exp(-far * 3.2) * 0.12;
    return c * 1.35;
  }`;

const FRACTAL = /* glsl */ `
  // Rings that touch rings that touch smaller rings, wound into a tunnel.
  vec3 endless(vec2 p) {
    float many = uMirrors * 2.0, far = max(length(p), 0.0001);
    vec2 z = vec2(atan(p.y, p.x), log(far)) * many / PI;
    float scale = many / (PI * far);
    z.y -= uTime * 0.16 + uTurn * 1.5;
    float bend = 1.17 + 0.07 * sin(uTime * 0.06);
    vec3 c = vec3(0.0);
    float least = 9.0, cross_ = 9.0, depth = 0.0;
    for (int i = 0; i < 7; i++) {
      z = -1.0 + 2.0 * fract(0.5 * z + 0.5);
      float r2 = max(dot(z, z), 0.0001);
      float k = bend / r2, size = PIXEL * scale * 1.6;
      float show = smoothstep(0.55, 0.08, size);
      float r = sqrt(r2), layer = float(i);
      vec3 tint = hue(layer * 0.17 + r * 0.35 - uTime * 0.015);
      c += tint * stroke(r - 0.93, 0.013, size) * show * (1.1 - layer * 0.13);
      c += hue(layer * 0.17 + 0.5) * exp(-abs(r - 0.62) * 26.0) * show * 0.3;
      if (r < least) { least = r; depth = layer; }
      cross_ = min(cross_, min(abs(z.x), abs(z.y)));
      z *= k;
      scale *= k;
    }
    float size = PIXEL * scale * 0.25;
    vec3 skin = hue(least * 1.3 + depth * 0.21 + uTime * 0.01);
    c += skin * pow(clamp(least * 1.25, 0.0, 1.0), 2.4) * 0.42;
    c += mix(skin, vec3(1.0), 0.4) * exp(-cross_ * 38.0) * 0.45 * smoothstep(9.0, 1.0, size);
    return deep(c) * 1.35 * smoothstep(0.0, 0.16, far);
  }`;

export const PLACES = { mandala: MANDALA, infinite: INFINITE, temple: TEMPLE, fractal: FRACTAL } as const;
export type Place = keyof typeof PLACES;
/** Takes the place of the three mirrors: `look(p)` is the light of the whole picture. */
export const endlessLook = (place: Place) => `${VISION_TOOLS}${PLACES[place]}
  vec3 look(vec2 p) { return endless(breathing(p)); }`;
