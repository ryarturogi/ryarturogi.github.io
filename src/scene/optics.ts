import * as THREE from 'three';
import { CHIPS } from '../live/palette';
import { DEPTH } from './parts';

/**
 * Polished glass, traced instead of approximated. Each piece is a flat outline
 * with thickness, so its exact shape fits in one small distance texture. The
 * shader bends the view ray into the solid, follows it from wall to wall, and
 * asks where it leaves: the photo studio, or the paper behind.
 */

/** The pieces are cut like crystal: a flat facet along every edge this wide, in logo units, and its ridges polished to this radius. */
export const CUT = 9;
export const RIDGE = 3;
export const MAX_STOPS = 28;
export const MAX_SPOTS = 6;
/** How many colors can be on their way over the table of the RG at once. */
export const WAVES = 4;

/** The backdrop as every shader sees it, so glass shows the same paper the page does. */
export interface Backdrop {
  uColors: { value: THREE.Color[] };
  uTops: { value: number[] };
  uSize: { value: THREE.Vector2 };
  uPaperZ: { value: number };
  /** Lamps aimed at dark paper behind a piece: x, y and radius in CSS pixels. */
  uSpots: { value: THREE.Vector3[] };
  uSpotColors: { value: THREE.Color[] };
  /** The table of the RG: its color, its lamp (x, y, radius) and where the table begins. */
  uTable: { value: THREE.Color };
  uLamp: { value: THREE.Vector4 };
  uLampColor: { value: THREE.Color };
  /** Colors poured over it, each one a circle (x, y, radius) over the ones before. */
  uWaves: { value: THREE.Vector3[] };
  uWaveGrounds: { value: THREE.Color[] };
  uWaveLamps: { value: THREE.Color[] };
  /** The kaleidoscope behind the piece under the pointer: x, y and radius in CSS pixels, and its power. */
  uPrism: { value: THREE.Vector4 };
  /** The box it stays in, so it never lies behind text: left, top, right, bottom. */
  uPrismBox: { value: THREE.Vector4 };
  /** Where the hand has taken it: across turns the mirrors, up and down tumbles the chips. */
  uPrismTurn: { value: THREE.Vector2 };
  uPrismColors: { value: THREE.Color[] };
}

export const createBackdrop = (): Backdrop => ({
  uColors: { value: Array.from({ length: MAX_STOPS }, () => new THREE.Color()) },
  uTops: { value: new Array<number>(MAX_STOPS).fill(1e6) },
  uSize: { value: new THREE.Vector2(1, 1) },
  uPaperZ: { value: -120 },
  uSpots: { value: Array.from({ length: MAX_SPOTS }, () => new THREE.Vector3(0, 1e6, 1)) },
  uSpotColors: { value: Array.from({ length: MAX_SPOTS }, () => new THREE.Color()) },
  uTable: { value: new THREE.Color() },
  uLamp: { value: new THREE.Vector4(0, 0, 1, -1e6) },
  uLampColor: { value: new THREE.Color() },
  uWaves: { value: Array.from({ length: WAVES }, () => new THREE.Vector3()) },
  uWaveGrounds: { value: Array.from({ length: WAVES }, () => new THREE.Color()) },
  uWaveLamps: { value: Array.from({ length: WAVES }, () => new THREE.Color()) },
  uPrism: { value: new THREE.Vector4(0, 0, 1, 0) },
  uPrismBox: { value: new THREE.Vector4() },
  uPrismTurn: { value: new THREE.Vector2() },
  uPrismColors: { value: Array.from({ length: CHIPS }, () => new THREE.Color()) },
});

/** One softbox at the top left lights a sheet of paper; each section is its own sheet, cut clean. */
const BACKDROP = /* glsl */ `
  uniform vec3 uColors[${MAX_STOPS}]; uniform float uTops[${MAX_STOPS}]; uniform vec2 uSize; uniform float uPaperZ;
  uniform vec3 uSpots[${MAX_SPOTS}]; uniform vec3 uSpotColors[${MAX_SPOTS}];
  uniform vec3 uTable; uniform vec4 uLamp; uniform vec3 uLampColor;
  uniform vec3 uWaves[${WAVES}]; uniform vec3 uWaveGrounds[${WAVES}]; uniform vec3 uWaveLamps[${WAVES}];
  uniform vec4 uPrism; uniform vec4 uPrismBox; uniform vec2 uPrismTurn; uniform vec3 uPrismColors[${CHIPS}];
  // One layer of glass chips: a color for each, thicker toward one corner, and a bright line where it was cut.
  vec3 chips(vec2 p, float layer) {
    vec2 t = vec2(p.x - p.y * .57735, p.y * 1.1547), cell = floor(t), f = t - cell;
    bool upper = f.x + f.y > 1.;
    if (upper) f = 1. - f.yx;
    float edge = min(min(f.x, f.y), 1. - f.x - f.y);
    vec2 seed = cell + (upper ? .37 : 0.) + layer * 7.13;
    float pick = fract(sin(dot(seed, vec2(12.9898, 78.233))) * 43758.5453), thick = fract(pick * 57.31);
    vec3 chip = uPrismColors[int(pick * ${CHIPS}.)] * mix(1.25, .3, thick * (.35 + f.x + f.y * .5));
    return chip + (.12 + .3 * thick) * (1. - smoothstep(.0, .045, edge));
  }
  // Six pairs of mirrors around a heap of chips. The chips tumble as it moves; the mirrors make a rosette of them.
  vec4 prism(vec2 px) {
    vec2 q = (px - uPrism.xy) / uPrism.z;
    float far = length(q);
    if (far > 1.) return vec4(0.);
    float wedge = ${(Math.PI / 6).toFixed(6)};
    float angle = abs(mod(atan(q.y, q.x) + uPrismTurn.x * .12, wedge * 2.) - wedge);
    vec2 p = far * vec2(cos(angle), sin(angle)) * 3.3 + vec2(cos(uPrismTurn.x * .31), sin(uPrismTurn.y * .23)) * .55;
    for (int i = 0; i < 2; i++) {
      p = abs(p) - vec2(.62, .38);
      float turn = .8 + (i == 0 ? uPrismTurn.x * .09 : uPrismTurn.y * -.15);
      p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
    }
    // Two layers, one over the other: where two colors cross, the light has gone through both.
    vec3 over = chips(p * 1.25 + uPrismTurn * .05, 0.), under = chips(p.yx * .8 - uPrismTurn.yx * .07, 1.);
    vec3 light = (over * (.62 + .7 * under) + under * .22) * (1.45 - .45 * far);
    vec2 inner = min(px - uPrismBox.xy, uPrismBox.zw - px);
    // The rosette ends in points, not in a circle.
    float reach = 1. - smoothstep(.5, .78 + .22 * cos(angle * 6.), far);
    return vec4(light, reach * smoothstep(0., 48., min(inner.x, inner.y)) * uPrism.w);
  }
  vec3 backdrop(vec2 px) {
    vec3 col = uColors[0];
    for (int i = 1; i < ${MAX_STOPS}; i++) col = mix(col, uColors[i], clamp(px.y - uTops[i] + .5, 0., 1.));
    float table = clamp(px.y - uLamp.w + .5, 0., 1.);
    vec3 lamp = uLampColor;
    if (table > 0.) {
      vec3 ground = uTable;
      for (int i = 0; i < ${WAVES}; i++) {
        float far = uWaves[i].z;
        if (far == 0.) continue;
        float over = 1. - smoothstep(far * .84, far, length(px - uWaves[i].xy));
        ground = mix(ground, uWaveGrounds[i], over);
        lamp = mix(lamp, uWaveLamps[i], over);
      }
      col = mix(col, ground, table);
    }
    vec2 q = (px / uSize - vec2(.30, .18)) * vec2(uSize.x / uSize.y, 1.);
    float light = exp(-dot(q, q) * .62);
    float dark = 1. - smoothstep(.02, .25, dot(col, vec3(.2126, .7152, .0722)));
    col *= mix(mix(.80, 1.05, light), mix(.55, 1.5, light), dark);
    for (int i = 0; i < ${MAX_SPOTS}; i++) {
      vec2 s = (px - uSpots[i].xy) / uSpots[i].z;
      col += uSpotColors[i] * dark * (1. - table) * exp(-dot(s, s) * 2.6);
    }
    if (table > 0.) {
      vec2 s = (px - uLamp.xy) / uLamp.z;
      col += lamp * table * exp(-dot(s, s) * 2.6);
    }
    if (uPrism.w > 0.) {
      vec4 light = prism(px);
      col = mix(col, col * .08 + light.rgb, light.a);
    }
    return col;
  }`;

const SOLID = /* glsl */ `
  #ifdef BLOCK
    uniform vec4 uBlock; // half width, half height, corner radius, half depth
    #define HALF uBlock.w
    float flatDistance(vec2 p) {
      vec2 q = abs(p) - uBlock.xy + uBlock.z;
      return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - uBlock.z;
    }
  #else
    uniform sampler2D uOutline; uniform vec4 uFrame;
    #define HALF ${(DEPTH / 2).toFixed(1)}
    float flatDistance(vec2 p) { return textureLod(uOutline, (p - uFrame.xy) / uFrame.zw, 0.).r; }
  #endif
  // The section through an edge: x is the distance to the outline, y to the nearer flat face. Gives the distance to the solid, and which way it faces.
  #ifdef BLOCK
    uniform float uPolish;
    vec3 section(vec2 q) {
      q += uPolish;
      vec2 out2 = max(q, 0.);
      float far = length(out2);
      return far > 0. ? vec3(far - uPolish, out2 / far) : q.x > q.y ? vec3(q.x - uPolish, 1., 0.) : vec3(q.y - uPolish, 0., 1.);
    }
  #else
    #define RIDGE ${RIDGE.toFixed(2)}
    #define CUT ${(CUT - RIDGE * (2 - Math.SQRT2)).toFixed(4)}
    vec3 section(vec2 q) {
      q += RIDGE;
      bool turned = q.y > q.x;
      if (turned) q = q.yx;
      float facet = (q.x + q.y + CUT) * .70711, along = (q.y + CUT - q.x) * .70711;
      vec3 s;
      if (max(q.x, facet) <= 0.) s = q.x > facet ? vec3(q.x, 1., 0.) : vec3(facet, .70711, .70711);
      else if (along >= 0.) s = vec3(facet, .70711, .70711);
      else if (q.y <= -CUT) s = vec3(q.x, 1., 0.);
      else { vec2 ridge = q + vec2(0., CUT); float far = length(ridge); s = vec3(far, ridge / max(far, 1e-5)); }
      return vec3(s.x - RIDGE, turned ? s.zy : s.yz);
    }
  #endif
  float solid(vec3 p) { return section(vec2(flatDistance(p.xy), abs(p.z) - HALF)).x; }
  // How far a point is from the lit edge of the piece toward the opposite one, from -1 to 1. Glass gathers there the light that enters here.
  float lee(vec2 at, vec3 sun) {
    vec2 toward = normalize(sun.xy) * 15.;
    return (flatDistance(at - toward) - flatDistance(at + toward)) / 30.;
  }
  // Taken over two texels of the outline, the direction turns evenly along a curve. Any closer and every texel would be a small mirror of its own.
  vec3 facing(vec3 p) {
    vec2 e = vec2(1.5, 0.);
    vec2 away = vec2(flatDistance(p.xy + e.xy) - flatDistance(p.xy - e.xy), flatDistance(p.xy + e.yx) - flatDistance(p.xy - e.yx));
    vec3 s = section(vec2(flatDistance(p.xy), abs(p.z) - HALF));
    return normalize(vec3(away / max(length(away), 1e-4) * s.y, (p.z < 0. ? -s.z : s.z) + 1e-5));
  }`;

const VERTEX = /* glsl */ `
  centroid varying vec3 vSpot; varying vec3 vEye;
  void main() {
    vSpot = position;
    vEye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const FRAGMENT = /* glsl */ `
  centroid varying vec3 vSpot; varying vec3 vEye;
  uniform mat4 modelMatrix; uniform mat4 projectionMatrix;
  uniform samplerCube uStudio; uniform vec3 uTint; uniform float uReach; uniform float uWhite; uniform float uClear; uniform vec3 uSun; uniform int uLooks;
  #ifdef BLOCK
    uniform vec4 uPrint; uniform vec3 uPrintTop; uniform vec3 uPrintBottom; // half width, half height, corner radius, z
  #endif
  ${BACKDROP}
  ${SOLID}
  mat3 toWorld;

  // Light that has bounced inside for a while is spread out, so it reads a softer room.
  float haze;
  bool outside;
  vec3 studio(vec3 dir) { return textureLod(uStudio, dir, haze).rgb; }

  /** Paper of a strong color would stain the glass, so there each piece has a white lamp of its own close behind it. Past the lamp it is dark, and that draws the edges. */
  vec3 lampBehind(vec3 from, vec3 dir, vec3 sun) {
    // A piece that turns over on its way has the lamp behind it all the same.
    float back = toWorld[2].z < 0. ? 1. : -1.;
    if (dir.z * back < .04) return vec3(0.);
    vec2 at = (from + dir * ((back * (HALF + 62.) - from.z) / dir.z)).xy;
    float edge = flatDistance(at);
    float inside = 1. - smoothstep(-16., 26., edge);
    return mix(vec3(1.), uTint * .9 + .1, inside * .6) * mix(1.75, .1, smoothstep(-26., 44., edge)) * (1. + lee(at, sun) * inside * .62);
  }

  /** What a ray sees once it is out in the open. */
  vec3 seen(vec3 from, vec3 dir) {
    if (dir.z > -.04) return studio(dir);
    float size = length(modelMatrix[0].xyz);
    mat3 toPiece = transpose(toWorld);
    vec3 sun = toPiece * uSun, paper = vec3(0.);
    if (uWhite < 1.) {
      vec3 hit = from + dir * ((uPaperZ - from.z) / dir.z);
      vec4 clip = projectionMatrix * viewMatrix * vec4(hit, 1.);
      vec2 px = (vec2(clip.x, -clip.y) / clip.w * .5 + .5) * uSize;
      paper = backdrop(clamp(px, -uSize, uSize * 2.));
      // The piece stands in its own shadow, and the glass shows it.
      vec3 spot = toPiece * (hit - modelMatrix[3].xyz) / size;
      spot += sun * (-spot.z / max(sun.z, .2));
      float shade = 1. - smoothstep(-16., 26., flatDistance(spot.xy));
      paper *= mix(vec3(1.), uTint * .9 + .1, shade * .6) * (1. + lee(spot.xy, sun) * shade * .3);
    }
    // Its light shows through the glass, never on the outside of it.
    if (uWhite > 0.) paper = mix(paper, outside ? vec3(.02) : lampBehind(toPiece * (from - modelMatrix[3].xyz) / size, toPiece * dir, sun), uWhite);
    return mix(paper, studio(dir), smoothstep(-.22, -.04, dir.z));
  }

  float mirror(float cosine) { float m = 1. - cosine; float m2 = m * m; return .043 + .957 * m2 * m2 * m; }

  /** A step off the wall, and off the next one too when they meet close by. */
  vec3 within(vec3 p, vec3 n) {
    p += n * .35;
    float past = solid(p) + .3;
    return past > 0. ? p - facing(p) * past : p;
  }

  vec3 trace(vec3 p) {
    vec3 dir = normalize(p - vEye);
    haze = .6;
    outside = true;
    p -= dir * 2.;
    for (int i = 0; i < 9; i++) p += dir * solid(p);
    vec3 n = facing(p);
    n = normalize(n - dir * max(0., dot(n, dir) + .02));
    float size = length(modelMatrix[0].xyz);
    vec3 origin = modelMatrix[3].xyz;

    float bounce = mirror(-dot(dir, n));
    vec3 color = bounce * seen(origin + toWorld * p * size, toWorld * reflect(dir, n));
    vec3 through = vec3(1. - bounce), density = -log(clamp(uTint, .004, .996)) / uReach;
    outside = false;
    dir = refract(dir, n, 1. / 1.5);
    p = within(p, -n);

    for (int b = 0; b < 4; b++) {
      haze = 1. + float(b) * 1.4;
      float walked = 0.;
      float before = .35, stride = 0.;
      for (int i = 0; i < 40; i++) {
        float room = -solid(p + dir * walked);
        // One step past the wall: the wall is where the two distances cross zero.
        if (room < 0.) { walked -= stride * room / (room - before); break; }
        before = room;
        stride = max(room, .3);
        walked += stride;
      }
      #ifdef BLOCK
        // The printed card is set just under the front face.
        float sheet = (uPrint.w - p.z) / dir.z;
        if (sheet > 0. && sheet < walked) {
          vec3 at = p + dir * sheet;
          vec2 q = abs(at.xy) - uPrint.xy + uPrint.z;
          if (min(max(q.x, q.y), 0.) + length(max(q, 0.)) < uPrint.z) {
            float down = clamp((.5 - at.y / uPrint.y * .5) * 1.15, 0., 1.);
            color += through * exp(-density * sheet) * mix(uPrintTop, uPrintBottom, down) * .8;
            through = vec3(0.);
            break;
          }
        }
      #endif
      p += dir * walked;
      through *= exp(-density * walked);
      n = -facing(p);
      n = normalize(n - dir * max(0., dot(n, dir) + .001));
      vec3 inside = reflect(dir, n);
      vec3 green = refract(dir, n, 1.5);
      if (dot(green, green) > 0.) {
        float keep = mirror(-dot(green, n));
        // Blue bends more than red, so bright edges split a little.
        vec3 red = refract(dir, n, 1.493), blue = refract(dir, n, 1.508);
        if (dot(blue, blue) == 0.) blue = green;
        vec3 at = origin + toWorld * p * size;
        color += through * (1. - keep) * vec3(seen(at, toWorld * red).r, seen(at, toWorld * green).g, seen(at, toWorld * blue).b);
        through *= keep;
        if (keep < .12) break;
      }
      dir = inside;
      p = within(p, n);
    }
    color += through * studio(toWorld * dir) * .6;
    // Tames the brightest glints without shifting their color.
    return color * min(1., 2.5 / max(max(color.r, color.g), max(color.b, 1e-4)));
  }

  void main() {
    toWorld = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));
    // Edges inside the glass are finer than a pixel, so each pixel looks in several places.
    vec3 across = dFdx(vSpot), along = dFdy(vSpot), color = vec3(0.);
    // A piece that opens into the page clears from its middle, and its polished rim goes last.
    float clear = 0.;
    #ifndef BLOCK
      clear = smoothstep(0., 1., uClear * 2. - smoothstep(-26., -1., flatDistance(vSpot.xy)));
      if (clear > .995) { gl_FragColor = vec4(0.); return; }
    #endif
    // The places differ from one pixel to the next, or a thin line would break into dashes.
    vec2 start = fract(vec2(52.9829189, 41.3771) * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    for (int i = 0; i < uLooks; i++) {
      vec2 at = uLooks == 1 ? vec2(0.) : fract(vec2(float(i) * .7548777, float(i) * .5698403) + start) - .5;
      color += trace(vSpot + across * at.x + along * at.y);
    }
    gl_FragColor = vec4(color / float(uLooks), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor *= 1. - clear;
  }`;

export interface GlassUniforms {
  uTint: { value: THREE.Color };
  /** Distance, in the piece's own units, after which light has fully taken the tint. */
  uReach: { value: number };
  /** 1 when a white lamp behind the glass shows the tint as it is; 0 when the paper behind does, in its own color. */
  uWhite: { value: number };
  /** 0 is glass, 1 is an open window onto the page under the canvas. */
  uClear: { value: number };
  uBlock: { value: THREE.Vector4 };
  uPrint: { value: THREE.Vector4 };
  uPrintTop: { value: THREE.Color };
  uPrintBottom: { value: THREE.Color };
  uPolish: { value: number };
  /** Rays per pixel. Shared by all the glass, so it can drop on slower machines. */
  uLooks: { value: number };
}
export type Glass = THREE.ShaderMaterial & { uniforms: GlassUniforms };

/** How strong the color is that the glass of the RG throws on dark paper. */
const GLOW = 0.36;
/** Where the main light stands, seen from the paper. */
export const SUN = new THREE.Vector3(-0.42, 0.56, 1).normalize();

export interface Outline {
  texture: THREE.Texture;
  frame: THREE.Vector4;
  /** The point farthest from every edge, and how far that is: where a reader fits through. */
  heart: { at: THREE.Vector2; room: number };
}

/** Distance to the outline, inside negative, in a texture small enough to build while the page loads. */
export function measureOutline(outline: THREE.Vector2[]): Outline {
  const step = 1.5;
  const pad = 40;
  const box = new THREE.Box2().setFromPoints(outline).expandByScalar(pad);
  const size = box.getSize(new THREE.Vector2());
  const w = Math.ceil(size.x / step);
  const h = Math.ceil(size.y / step);
  const data = new Uint16Array(w * h);
  const heart = { at: new THREE.Vector2(), room: 0 };
  const edges = outline.map((a, k) => {
    const b = outline[(k + 1) % outline.length]!;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    return { ax: a.x, ay: a.y, by: b.y, ex, ey, length: ex * ex + ey * ey };
  });
  type Edge = (typeof edges)[number];
  const toEdge = ({ ax, ay, ex, ey, length }: Edge, x: number, y: number) => {
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / length));
    return (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2;
  };
  const xOf = (i: number) => box.min.x + (i + 0.5) * step;
  const yOf = (j: number) => box.min.y + (j + 0.5) * step;
  // One tile of the texture at a time: only the edges that can be nearest to some point of it are measured there.
  const tile = 12;
  const across = (tile * step) / Math.SQRT2;
  for (let tj = 0; tj < h; tj += tile) {
    for (let ti = 0; ti < w; ti += tile) {
      const far = edges.map((edge) => Math.sqrt(toEdge(edge, xOf(ti + tile / 2), yOf(tj + tile / 2))));
      const limit = Math.min(...far) + across * 2.2;
      const close = edges.filter((_, k) => far[k]! <= limit);
      for (let j = tj; j < Math.min(h, tj + tile); j++) {
        const y = yOf(j);
        const crossings = edges.filter(({ ay, by }) => ay > y !== by > y).map(({ ax, ay, ex, ey }) => ax + (ex * (y - ay)) / ey);
        for (let i = ti; i < Math.min(w, ti + tile); i++) {
          const x = xOf(i);
          let near = Infinity;
          for (const edge of close) near = Math.min(near, toEdge(edge, x, y));
          const inside = crossings.filter((at) => at > x).length % 2 === 1;
          const distance = (inside ? -1 : 1) * Math.sqrt(near);
          if (-distance > heart.room) {
            heart.room = -distance;
            heart.at.set(x, y);
          }
          data[j * w + i] = THREE.DataUtils.toHalfFloat(distance);
        }
      }
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, frame: new THREE.Vector4(box.min.x, box.min.y, w * step, h * step), heart };
}

export const looks = { value: 4 };

export function createGlass(studio: THREE.CubeTexture, backdrop: Backdrop, outline: Outline | null): Glass {
  return new THREE.ShaderMaterial({
    defines: outline ? {} : { BLOCK: 1 },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      ...backdrop,
      uStudio: { value: studio },
      uSun: { value: SUN },
      uOutline: { value: outline?.texture ?? null },
      uFrame: { value: outline?.frame ?? null },
      uTint: { value: new THREE.Color() },
      uReach: { value: DEPTH },
      uWhite: { value: 0 },
      uClear: { value: 0 },
      uBlock: { value: new THREE.Vector4() },
      uPrint: { value: new THREE.Vector4() },
      uPrintTop: { value: new THREE.Color() },
      uPrintBottom: { value: new THREE.Color() },
      uPolish: { value: 1 },
      uLooks: looks,
    },
  }) as unknown as Glass;
}

export function createGround(backdrop: Backdrop): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      uniforms: { ...backdrop },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `varying vec2 vUv; ${BACKDROP}
        float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        void main(){
          gl_FragColor = vec4(backdrop(vec2(vUv.x, 1. - vUv.y) * uSize), 1.);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 128.;
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export interface Shadow {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** Puts the shadow where the body now throws it; `reach` is the body's size on the page. */
  follow(paperZ: number, reach: number): void;
  /** Alone beside its case, traced with care. */
  alone(): void;
  /** Among the seventeen of the RG, where each one takes a shorter way to nearly the same picture. On dark paper (1) it is no shadow but a pool of colored light. */
  among(dark: number, share: number): void;
}

/**
 * The shadow on the paper. Every point looks back at the softbox from
 * fourteen places on it: the farther the glass, the softer the edge, as in a real room.
 * Glass lets its own color through and is darkest where its polished rim throws
 * the light aside.
 */
export function createShadow(body: THREE.Mesh, glass: Glass, opaque = false): Shadow {
  const { uOutline, uFrame, uBlock, uTint, uPolish } = glass.uniforms as unknown as Record<string, THREE.IUniform>;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      defines: { ...glass.defines, OPAQUE: opaque ? 1 : 0 },
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.CustomBlending,
      // Twice source times destination: the glass can also gather light and leave the paper brighter.
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.SrcColorFactor,
      uniforms: { uOutline: uOutline!, uFrame: uFrame!, uBlock: uBlock!, uTint: uTint!, uPolish: uPolish!, uBody: { value: new THREE.Matrix4() }, uReach: { value: 1 }, uCrowd: { value: 0 }, uPower: { value: 1 }, uSun: { value: SUN } },
      vertexShader: `varying vec3 vAt; varying vec2 vUv; void main(){ vUv = uv; vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: `varying vec3 vAt; varying vec2 vUv; uniform mat4 uBody; uniform vec3 uSun; uniform vec3 uTint; uniform float uReach; uniform int uCrowd; uniform float uPower; ${SOLID}
        void main(){
          vec3 side = normalize(cross(uSun, vec3(0., 1., 0.))), up = cross(side, uSun);
          vec3 start = (uBody * vec4(vAt, 1.)).xyz;
          vec3 ahead = normalize((uBody * vec4(uSun, 0.)).xyz);
          vec2 border = smoothstep(0., .14, min(vUv, 1. - vUv));
          if (uCrowd > 0) {
            // The piece cut in five slices, instead of traced from fourteen places.
            float way = -start.z / max(ahead.z, .05);
            // Beyond the line where a tilted piece's plane meets the paper, no light comes through it.
            if (way < 0.) discard;
            float cover = 0., clear = 0., soft = 8. + way * .17;
            for (int k = -2; k < 3; k++) {
              float d = flatDistance((start + ahead * (way + float(k) * HALF * .42 / max(ahead.z, .05))).xy);
              cover += .2 - .2 * smoothstep(-min(soft, 27.), min(soft, 38.), d);
              clear += .2 - .2 * smoothstep(-26., -4., d);
            }
            if (cover < .002) discard;
            cover *= min(1., 40. / soft) * border.x * border.y;
            if (uCrowd == 2) {
              gl_FragColor = vec4(pow(uTint, vec3(1. / 2.2)) * cover * uPower, 0.);
              return;
            }
            cover *= uPower;
            gl_FragColor = vec4(pow(mix(vec3(1.), uTint * mix(.45, 1., clear) * .74 + .26, cover), vec3(1. / 2.2)) * .5, 1.);
            return;
          }
          float far = max(0., -dot(start, ahead) - uReach), gap = 1e4;
          for (int k = 0; k < 14; k++) {
            float d = solid(start + ahead * far);
            gap = min(gap, d - far * .36 - 6.);
            far += clamp(abs(d), 5., 200.);
          }
          // Most of the sheet is out of reach of every ray from the softbox.
          if (gap > 0.) discard;
          vec3 sum = vec3(0.);
          for (int i = 0; i < 14; i++) {
            float turn = float(i) * 2.39996, wide = sqrt((float(i) + .5) / 14.) * .18;
            vec3 dir = normalize((uBody * vec4(uSun + side * cos(turn) * wide + up * sin(turn) * wide, 0.)).xyz);
            float t = max(0., -dot(start, dir) - uReach), near = 1e4, soft = 6.;
            for (int k = 0; k < 14; k++) {
              float d = solid(start + dir * t);
              if (d < near) { near = d; soft = 5. + t * .16; }
              t += clamp(abs(d), 5., 200.);
            }
            float cover = 1. - smoothstep(-soft, soft, near);
            #if OPAQUE
              sum += vec3(1. - cover * .95);
            #else
              float clear = 1. - smoothstep(-24., -8., near);
              sum += mix(vec3(1.), mix(uTint * mix(.4, 1., clear), vec3(1.), .06), cover);
            #endif
          }
          vec3 light = sum / 14.;
          // Light from the rest of the room still reaches the paper.
          light = mix(light, vec3(1.), ${opaque ? '.34' : '.26'});
          // High above the paper the shadow is wider than its sheet, so it fades before the border.
          light = mix(vec3(1.), light, border.x * border.y);
          gl_FragColor = vec4(pow(light, vec3(1. / 2.2)) * .5, 1.);
        }`,
    }),
  );
  mesh.renderOrder = -1;
  const middle = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const set = (crowd: number, power: number) => {
    mesh.material.uniforms['uCrowd']!.value = crowd;
    mesh.material.uniforms['uPower']!.value = power;
    // Light adds to the paper, and a shadow multiplies it.
    mesh.material.blendSrc = crowd === 2 ? THREE.OneFactor : THREE.DstColorFactor;
    mesh.material.blendDst = crowd === 2 ? THREE.OneFactor : THREE.SrcColorFactor;
  };
  return {
    mesh,
    alone() {
      set(0, 1);
    },
    among(dark, share) {
      // One fades out before the other comes in.
      if (dark > 0.5) set(2, (dark * 2 - 1) * GLOW * share);
      else set(1, 1 - dark * 2);
    },
    follow(paperZ, reach) {
      body.updateMatrixWorld();
      (mesh.material.uniforms['uBody']!.value as THREE.Matrix4).copy(body.matrixWorld).invert();
      middle.setFromMatrixPosition(body.matrixWorld);
      const drop = (middle.z - paperZ) / SUN.z;
      mesh.position.set(middle.x - SUN.x * drop, middle.y - SUN.y * drop, paperZ);
      mesh.scale.setScalar(reach + drop * 0.7);
      mesh.material.uniforms['uReach']!.value = reach * 0.5 / body.getWorldScale(scale).x;
    },
  };
}

/** A dark room with a few large lamps. Sharp enough that their edges can be read in the glass. */
export function createStudio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(40, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        toneMapped: false,
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
        fragmentShader: `varying vec3 vDir; void main(){ float y = normalize(vDir).y;
          vec3 c = mix(vec3(.13,.134,.14), vec3(.30,.31,.33), smoothstep(-.5, .9, y));
          gl_FragColor = vec4(c, 1.); }`,
      }),
    ),
  );
  /** A lamp behind diffusion: bright in the middle, gone at its frame. `feather` is the share of it that fades. */
  const lamp = (power: number, size: [number, number], at: [number, number, number], feather = 0.5, color = '#ffffff') => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: { uPower: { value: new THREE.Color(color).multiplyScalar(power) }, uSoft: { value: new THREE.Vector2(size[0], size[1]).multiplyScalar(2 / (Math.min(...size) * feather)) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
        fragmentShader: `varying vec2 vUv; uniform vec3 uPower; uniform vec2 uSoft; void main(){ vec2 e = smoothstep(0., 1., min(vUv, 1. - vUv) * uSoft); gl_FragColor = vec4(uPower * e.x * e.y, 1.); }`,
      }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  lamp(4.5, [12, 9], [-7, 9, 6], 0.8);
  lamp(12, [1.6, 15], [-11, 0, 1.5], 0.6);
  lamp(8, [2.4, 14], [10, 2, 3], 0.7, '#f1f6ff');
  lamp(4, [14, 1.8], [1, -9, 4], 0.7);
  // A window whose edge falls across the face of the large R.
  lamp(6, [4.6, 7], [6.4, 7.6, 5.6], 0.22);
  const target = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  new THREE.CubeCamera(0.1, 100, target).update(renderer, room);
  // Metal needs the same room at every roughness.
  const generator = new THREE.PMREMGenerator(renderer);
  const blurred = generator.fromScene(room, 0.01).texture;
  generator.dispose();
  return { sharp: target.texture, blurred };
}
