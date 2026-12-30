/** What lies between the mirrors. Each picture is a function `chamber(q)`: the light that comes from the point `q`, where 1 is the length of a mirror. */
export const TOOLS = /* glsl */ `
  uniform float uTime;
  uniform vec3 uKey, uCool;
  
  uniform sampler2D uNoise;
  float hash1(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise2(vec2 x) {
    vec2 p = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return textureLod(uNoise, (p + f + 0.5) / 256.0, 0.0).x;
  }
  float fbm2(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) {
      s += a * noise2(p);
      p = mat2(1.6, 1.2, -1.2, 1.6) * p;
      a *= 0.5;
    }
    return s;
  }


  // The colour of the video without its white, so that glass stays deep.
  vec3 pure(vec3 c) { return pow(c / max(max(c.r, c.g), max(c.b, 0.001)), vec3(1.5)); }
  vec3 dye(float n) {
    vec3 a = pure(uKey), b = pure(uCool);
    if (n < 0.34) return a;
    if (n < 0.64) return b;
    if (n < 0.8) return pure(a * 0.7 + b.brg * 0.5 + 0.02);
    if (n < 0.86) return vec3(1.0, 0.72, 0.36);
    return pure(b * 0.6 + a.gbr * 0.6 + 0.02);
  }
  // The lamps of a dark studio, seen in the direction \`d\`.
  float lamps(vec2 d) {
    float tall = smoothstep(0.62, 0.98, sin(d.x * 5.1 + d.y * 2.3 + 0.6));
    float wide = smoothstep(0.8, 0.99, sin(d.y * 6.7 - d.x * 1.9 + 2.0));
    float soft = 0.5 + 0.5 * sin(d.x * 1.3 + d.y * 1.7 + uTime * 0.12);
    return tall * 1.7 + wide * 1.0 + soft * soft * 0.3 + 0.02;
  }
  // Where a piece has its middle. It moves a little.
  vec2 spotIn(vec2 id) {
    vec2 n = textureLod(uNoise, (id + 0.5) / 256.0, 0.0).rg;
    return 0.5 + 0.36 * sin(n * 6.2832 + uTime * 0.16);
  }
  // Pieces that touch each other. Answers how far the edge is.
  float pieces(vec2 p, out vec2 id, out vec2 middle) {
    vec2 n = floor(p), f = fract(p), near = vec2(0.0);
    float least = 8.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 r = g + spotIn(n + g) - f;
      float d = dot(r, r);
      if (d < least) { least = d; middle = r; near = g; }
    }
    least = 8.0;
    for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
      vec2 g = near + vec2(float(x), float(y));
      vec2 r = g + spotIn(n + g) - f;
      vec2 apart = r - middle;
      if (dot(apart, apart) > 0.0001) least = min(least, dot(0.5 * (middle + r), normalize(apart)));
    }
    id = n + near;
    return least;
  }
  vec2 tiltOf(vec2 id) { return vec2(hash1(id + 1.3), hash1(id + 9.1)) - 0.5; }
`;

export const PATTERNS = {
  glass: /* glsl */ `
  // Three layers of coloured glass in front of a lamp.
  vec3 chamber(vec2 q) {
    vec3 shine = vec3(0.0), through = vec3(1.0);
    vec2 at = q * 2.0;
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      vec2 u = turned(at, k * 1.3 + uTime * 0.03 * (k - 1.0)) * (1.0 + k * 0.7) + k * 7.3;
      vec2 id, middle;
      float edge = pieces(u, id, middle);
      if (i > 0 && hash1(id + k * 5.0 + 3.0) > 0.62) continue;
      float rim = smoothstep(0.11, 0.0, edge);
      vec2 tilt = tiltOf(id) * 1.6 - normalize(middle + 0.0001) * rim * 1.5;
      float waves = noise2(u * 5.0 + 9.0);
      float thick = 0.45 + 0.8 * hash1(id + 4.4) + waves * 0.35;
      float glint = lamps(tilt * 1.4 + u * 0.22 + waves * 0.15);
      shine += through * glint * glint * (0.03 + rim * 0.12);
      through *= pow(dye(hash1(id + k * 17.0)) + 0.012, vec3(thick));
      through *= 1.0 - 0.85 * smoothstep(0.022, 0.006, edge);
      at += tilt * 0.14 / (1.0 + k);
    }
    return shine + through * (0.1 + 1.15 * lamps(at * 0.6));
  }`,
  shards: /* glsl */ `
  // A dark room with smoke and three lamps, as a broken mirror shows it.
  vec3 room(vec2 d) {
    float smoke = fbm2(d * 1.9 + vec2(uTime * 0.05, 0.0));
    vec3 c = mix(pure(uCool), pure(uKey), 0.5 + 0.5 * sin(d.x * 2.1 + d.y)) * 0.07;
    c += pure(uKey) * pow(smoke, 2.6) * 2.4 + pure(uCool) * pow(1.0 - smoke, 3.0) * 1.1;
    float bar = abs(sin(d.x * 1.7 + d.y * 0.9 + uTime * 0.03));
    c += pure(uKey) * exp(-bar * 5.0) * 0.9 + mix(uKey, vec3(1.0), 0.7) * smoothstep(0.05, 0.015, bar) * 2.6;
    return c + uCool * smoothstep(0.03, 0.01, abs(sin(d.y * 2.3 - d.x * 1.1))) * 0.8;
  }
  vec3 chamber(vec2 q) {
    vec2 id, middle;
    vec2 u = q * vec2(2.5, 3.6) + q.yx * 0.7 + 3.0;
    float edge = pieces(u, id, middle);
    vec2 tilt = tiltOf(id) * 2.8;
    if (hash1(id + 6.1) > 0.4) {
      vec2 small, other;
      float cut = pieces(turned(u, 0.7) * vec2(1.6, 3.4) + 11.0, small, other) / 2.6;
      edge = min(edge, cut);
      tilt += tiltOf(small) * 1.8;
    }
    vec3 c = room(q * 1.5 + tilt);
    // Broken glass is bright along the cut, with a black gap.
    float bevel = smoothstep(0.03, 0.017, edge) * smoothstep(0.007, 0.013, edge);
    c = mix(c, vec3(0.7, 0.85, 0.95) * lamps(tilt * 3.0 + q * 2.0) * 0.75, bevel);
    return c * smoothstep(0.004, 0.012, edge);
  }`,
  crystal: /* glsl */ `
  // Light that turns at every facet, and red less than blue.
  vec3 chamber(vec2 q) {
    vec2 u = q * 2.2, way = vec2(0.0);
    float lines = 0.0;
    for (int i = 0; i < 4; i++) {
      float k = float(i);
      vec2 id, middle;
      float edge = pieces(u * (1.0 + k * 0.45) + k * 5.7, id, middle);
      vec2 tilt = tiltOf(id) + middle * 0.22;
      way += tilt * (1.0 - k * 0.12);
      u += tilt * 0.5;
      lines += smoothstep(0.03, 0.0, edge) * lamps(way * 2.0) * (0.5 - k * 0.1);
    }
    vec3 split = vec3(lamps(way * 1.5), lamps(way * 1.57), lamps(way * 1.65));
    vec3 c = split * split * 0.42 * mix(vec3(1.0), uKey, 0.5);
    float depth = 0.5 + 0.5 * sin(way.x * 2.7 + way.y * 1.9);
    c += mix(pure(uCool), pure(uKey), depth) * (0.012 + 0.3 * depth * depth * depth);
    return c + lines * mix(vec3(1.0), uCool, 0.4) * 0.3;
  }`,
  petals: /* glsl */ `
  // Flowers on top of each other, with light behind the petals.
  vec3 chamber(vec2 q) {
    vec3 c = vec3(0.004, 0.012, 0.006);
    for (int i = 0; i < 9; i++) {
      float k = float(i);
      vec2 seed = vec2(k * 5.3, 7.1);
      vec2 at = vec2(hash1(seed), hash1(seed + 3.0)) * 1.5 - vec2(0.8, 0.75) + 0.03 * vec2(sin(uTime * 0.3 + k), cos(uTime * 0.23 + k * 2.0));
      vec2 u = turned(q - at, k * 2.1 + 0.06 * sin(uTime * 0.2 + k));
      float size = 0.62 - k * 0.042, far = length(u) / size;
      if (far > 1.35) continue;
      float many = 5.0 + floor(hash1(seed + 9.0) * 4.0);
      vec3 skin = dye(hash1(seed + 1.0) * 0.8);
      for (int ring = 0; ring < 3; ring++) {
        float inner = float(ring);
        float angle = atan(u.y, u.x) + inner * 0.55;
        float leaf = abs(fract(angle * many / 6.2832) - 0.5) * 2.0;
        float reach = (1.0 - inner * 0.27) * (0.62 + 0.38 * sqrt(max(1.0 - leaf * leaf, 0.0)));
        c *= 1.0 - 0.6 * smoothstep(reach + 0.16, reach - 0.02, far);
        float on = smoothstep(reach + 0.012, reach - 0.012, far);
        float along = far / reach;
        float veins = noise2(vec2(leaf * 16.0 + inner * 9.0, along * 2.2 + k * 4.0)) * 0.7 + noise2(vec2(leaf * 41.0, along * 5.0 + k)) * 0.4;
        float fold = 1.0 - pow(leaf, 3.0);
        float light = (0.05 + 0.95 * along * along * along) * (0.22 + 0.78 * fold) * (0.7 + 0.5 * veins);
        vec3 petal = mix(skin * skin, skin, along) * light;
        petal += mix(skin, vec3(1.0), 0.5) * pow(max(along, 0.0), 9.0) * 0.28 * fold;
        c = mix(c, petal, on);
      }
      float dust = noise2(u * 90.0);
      vec3 heart = vec3(1.0, 0.6, 0.12) * (0.15 + dust * 1.1);
      c = mix(c, heart, smoothstep(0.2, 0.15, far + dust * 0.04));
    }
    return c * 1.1;
  }`,
  ink: /* glsl */ `
  float cloud(vec2 p, out vec2 bend) {
    bend = vec2(fbm2(p + uTime * 0.045), fbm2(p + vec2(5.2, 1.3) - uTime * 0.035));
    vec2 more = vec2(fbm2(p + 3.4 * bend + vec2(1.7, 9.2)), fbm2(p + 3.4 * bend + vec2(8.3, 2.8)));
    bend = more;
    return fbm2(p + 3.2 * more);
  }
  // Two inks that meet in dark water.
  vec3 chamber(vec2 q) {
    vec2 p = q * 1.7 + 4.0, bend, unused;
    float ink = cloud(p, bend);
    float above = cloud(p + vec2(0.05, 0.07), unused);
    float light = clamp(0.5 + (ink - above) * 6.5, 0.0, 1.6);
    vec3 a = pure(uKey), b = pure(uCool);
    float share = smoothstep(0.36, 0.6, bend.x);
    vec3 c = mix(b, a, share) * smoothstep(0.3, 0.72, ink) * (0.12 + light * 0.95);
    c += mix(a, vec3(1.0), 0.55) * pow(light, 3.0) * smoothstep(0.5, 0.75, ink) * 0.35;
    c += dye(0.7) * smoothstep(0.55, 0.7, bend.y) * light * 0.35;
    return c * 1.35;
  }`,
  embers: /* glsl */ `
  vec3 hot(float k) {
    k = max(k, 0.0);
    vec3 fire = vec3(1.0, 0.17, 0.025) * pow(k, 1.35) * 1.4 + vec3(0.9, 0.42, 0.08) * pow(k, 3.0) * 2.2 + vec3(0.7, 0.65, 0.5) * pow(k, 7.0) * 2.6;
    return mix(fire, pure(uKey) * dot(fire, vec3(0.6, 0.5, 0.2)), 0.3);
  }
  // Burnt crust with fire in the cracks, and sparks above it.
  vec3 chamber(vec2 q) {
    vec2 bent = q + (vec2(fbm2(q * 4.0), fbm2(q * 4.0 + 19.0)) - 0.5) * 0.35;
    vec2 id, middle, small, other;
    float big = pieces(bent * 2.6, id, middle);
    float fine = pieces(bent * 7.0 + 5.0, small, other) / 2.7;
    float breath = 0.55 + 0.45 * noise2(q * 2.4 + vec2(0.0, uTime * 0.25));
    float rough = fbm2(q * 24.0);
    float heat = exp(-big * 19.0) * 1.1 + exp(-fine * 30.0) * 0.5 * noise2(q * 3.0 + 7.0);
    vec3 crust = vec3(0.022, 0.018, 0.02) * (0.3 + rough * 1.7) + pure(uCool) * 0.02 * rough;
    vec3 c = crust + hot(heat * breath * (0.6 + rough * 0.55)) * 0.75;
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      vec2 u = q * (5.0 + k * 4.0) - vec2(sin(uTime * 0.4 + k) * 0.4, uTime * (0.5 + k * 0.15));
      vec2 cell = floor(u), f = fract(u) - 0.5;
      float n = hash1(cell + k * 31.0);
      float d = length(f - (vec2(hash1(cell + 2.7), hash1(cell + 8.3)) - 0.5) * 0.7);
      c += hot(0.9) * step(0.8, n) * (smoothstep(0.05, 0.01, d) * 2.0 + 0.02 / (1.0 + d * d * 220.0));
    }
    return c;
  }`,
} as const;
export type Pattern = keyof typeof PATTERNS;
