import * as THREE from 'three';
import { DEPTH } from './parts';

/**
 * Polished glass, traced instead of approximated. Each piece is a flat outline
 * with thickness, so its exact shape fits in one small distance texture. The
 * shader bends the view ray into the solid, follows it from wall to wall, and
 * asks where it leaves: the photo studio, or the paper behind.
 */

/** Radius of the polished edge, in logo units. It has to stay below the radius of the corners, or the extruded face tears. */
export const POLISH = 6.5;
export const MAX_STOPS = 14;
export const MAX_SPOTS = 3;

/** The backdrop as every shader sees it, so glass shows the same paper the page does. */
export interface Backdrop {
  uColors: { value: THREE.Color[] };
  uTops: { value: number[] };
  uSize: { value: THREE.Vector2 };
  uPaperZ: { value: number };
  /** Lamps aimed at dark paper behind a piece: x, y, radius in CSS pixels. */
  uSpots: { value: THREE.Vector3[] };
  uSpotColors: { value: THREE.Color[] };
  /** The lamp of the last section, which the corner R shares. */
  uSpotColor: { value: THREE.Color };
}

export const createBackdrop = (): Backdrop => ({
  uColors: { value: Array.from({ length: MAX_STOPS }, () => new THREE.Color()) },
  uTops: { value: new Array<number>(MAX_STOPS).fill(1e6) },
  uSize: { value: new THREE.Vector2(1, 1) },
  uPaperZ: { value: -120 },
  uSpots: { value: Array.from({ length: MAX_SPOTS }, () => new THREE.Vector3(0, 1e6, 1)) },
  uSpotColors: { value: Array.from({ length: MAX_SPOTS }, () => new THREE.Color()) },
  uSpotColor: { value: new THREE.Color() },
});

/** One softbox at the top left lights a sheet of paper; each section is its own sheet, cut clean. */
const BACKDROP = /* glsl */ `
  uniform vec3 uColors[${MAX_STOPS}]; uniform float uTops[${MAX_STOPS}]; uniform vec2 uSize; uniform float uPaperZ;
  uniform vec3 uSpots[${MAX_SPOTS}]; uniform vec3 uSpotColors[${MAX_SPOTS}]; uniform vec3 uSpotColor;
  vec3 backdrop(vec2 px) {
    vec3 col = uColors[0];
    for (int i = 1; i < ${MAX_STOPS}; i++) col = mix(col, uColors[i], clamp(px.y - uTops[i] + .5, 0., 1.));
    vec2 q = (px / uSize - vec2(.30, .18)) * vec2(uSize.x / uSize.y, 1.);
    float light = exp(-dot(q, q) * .62);
    float dark = 1. - smoothstep(.02, .25, dot(col, vec3(.2126, .7152, .0722)));
    col *= mix(mix(.80, 1.05, light), mix(.55, 1.5, light), dark);
    for (int i = 0; i < ${MAX_SPOTS}; i++) {
      vec2 s = (px - uSpots[i].xy) / uSpots[i].z;
      col += uSpotColors[i] * dark * exp(-dot(s, s) * 2.6);
    }
    return col;
  }`;

/**
 * A small dark sheet with one lamp in the middle: the last section, at the size
 * of a stamp. The glass gets more of the lamp than the sheet does, or the R
 * would sink into its own background at this size.
 */
const TILE = /* glsl */ `
  uniform vec4 uPlain;
  vec3 tile(vec2 at, float lamp) { at /= 480.; return uPlain.rgb + uSpotColor * lamp * exp(-dot(at, at) * 2.6); }`;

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
  uniform float uPolish;
  float solid(vec3 p) {
    vec2 q = vec2(flatDistance(p.xy), abs(p.z) - HALF) + uPolish;
    return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - uPolish;
  }
  vec3 facing(vec3 p) {
    vec2 e = vec2(1.1, -1.1);
    return normalize(e.xyy * solid(p + e.xyy) + e.yyx * solid(p + e.yyx) + e.yxy * solid(p + e.yxy) + e.xxx * solid(p + e.xxx));
  }`;

const VERTEX = /* glsl */ `
  varying vec3 vSpot; varying vec3 vEye;
  void main() {
    vSpot = position;
    vEye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

const FRAGMENT = /* glsl */ `
  varying vec3 vSpot; varying vec3 vEye;
  uniform mat4 modelMatrix; uniform mat4 projectionMatrix;
  uniform samplerCube uStudio; uniform vec3 uTint; uniform float uReach; uniform float uWhite; uniform float uClear; uniform vec3 uSun; uniform int uLooks;
  #ifdef BLOCK
    uniform vec4 uPrint; uniform vec3 uPrintTop; uniform vec3 uPrintBottom; // half width, half height, corner radius, z
  #endif
  ${BACKDROP}
  ${TILE}
  ${SOLID}
  mat3 toWorld;

  // Light that has bounced inside for a while is spread out, so it reads a softer room.
  float haze;
  vec3 studio(vec3 dir) { return textureLod(uStudio, dir, haze).rgb; }

  /** What a ray sees once it is out in the open. */
  vec3 seen(vec3 from, vec3 dir) {
    if (dir.z > -.04) return studio(dir);
    vec3 hit = from + dir * ((uPaperZ - from.z) / dir.z);
    vec3 paper;
    if (uPlain.a > .5) {
      paper = tile(hit.xy, 1.7);
    } else {
      vec4 clip = projectionMatrix * viewMatrix * vec4(hit, 1.);
      vec2 px = (vec2(clip.x, -clip.y) / clip.w * .5 + .5) * uSize;
      paper = backdrop(clamp(px, -uSize, uSize * 2.));
    }
    // A green lamp would turn yellow glass green, so the finished R is lit from behind in white.
    paper = mix(paper, vec3(min(dot(paper, vec3(.2126, .7152, .0722)) * 5., 1.35)), uWhite);
    // The piece stands in its own shadow, and the glass shows it.
    float size = length(modelMatrix[0].xyz);
    vec3 spot = transpose(toWorld) * (hit - modelMatrix[3].xyz) / size;
    vec3 sun = transpose(toWorld) * uSun;
    spot += sun * (-spot.z / max(sun.z, .2));
    float shade = 1. - smoothstep(-16., 26., flatDistance(spot.xy));
    paper *= mix(vec3(1.), uTint * .5 + .22, shade * .8);
    return mix(paper, studio(dir), smoothstep(-.22, -.04, dir.z));
  }

  float mirror(float cosine) { float m = 1. - cosine; float m2 = m * m; return .043 + .957 * m2 * m2 * m; }

  vec3 trace(vec3 p) {
    vec3 dir = normalize(p - vEye);
    haze = .6;
    p -= dir * 2.;
    for (int i = 0; i < 9; i++) p += dir * solid(p);
    vec3 n = facing(p);
    n = normalize(n - dir * max(0., dot(n, dir) + .02));
    float size = length(modelMatrix[0].xyz);
    vec3 origin = modelMatrix[3].xyz;

    float bounce = mirror(-dot(dir, n));
    vec3 color = bounce * seen(origin + toWorld * p * size, toWorld * reflect(dir, n));
    vec3 through = vec3(1. - bounce), density = -log(clamp(uTint, .004, .996)) / uReach;
    dir = refract(dir, n, 1. / 1.5);
    p -= n * .35;

    for (int b = 0; b < 4; b++) {
      haze = 1. + float(b) * 1.4;
      float walked = 0.;
      for (int i = 0; i < 32; i++) {
        float room = -solid(p + dir * walked);
        walked += max(room, .06);
        if (room < .05) break;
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
      p += n * .35;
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
    for (int i = 0; i < uLooks; i++) {
      vec2 at = uLooks == 1 ? vec2(0.) : fract(vec2(float(i) * .7548777 + .37, float(i) * .5698403 + .16)) - .5;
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
  /** 1 when the paper behind lights the glass in white, which shows the tint as it is; 0 when in the paper's own color. */
  uWhite: { value: number };
  /** 0 is glass, 1 is an open window onto the page under the canvas. */
  uClear: { value: number };
  /** A small sheet of this color with its own lamp, instead of the page's backdrop, when alpha is 1. */
  uPlain: { value: THREE.Vector4 };
  uBlock: { value: THREE.Vector4 };
  uPrint: { value: THREE.Vector4 };
  uPrintTop: { value: THREE.Color };
  uPrintBottom: { value: THREE.Color };
  uPolish: { value: number };
  /** Rays per pixel. Shared by all the glass, so it can drop on slower machines. */
  uLooks: { value: number };
}
export type Glass = THREE.ShaderMaterial & { uniforms: GlassUniforms };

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
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = box.min.x + (i + 0.5) * step;
      const y = box.min.y + (j + 0.5) * step;
      let near = Infinity;
      let sign = 1;
      for (let k = 0, last = outline.length - 1; k < outline.length; last = k++) {
        const a = outline[k]!;
        const b = outline[last]!;
        const ex = b.x - a.x;
        const ey = b.y - a.y;
        const wx = x - a.x;
        const wy = y - a.y;
        const t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
        near = Math.min(near, (wx - ex * t) ** 2 + (wy - ey * t) ** 2);
        if (a.y > y !== b.y > y && x < (ex * (y - a.y)) / ey + a.x) sign = -sign;
      }
      const distance = sign * Math.sqrt(near);
      if (-distance > heart.room) {
        heart.room = -distance;
        heart.at.set(x, y);
      }
      data[j * w + i] = THREE.DataUtils.toHalfFloat(distance);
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
      uPlain: { value: new THREE.Vector4(0, 0, 0, 0) },
      uBlock: { value: new THREE.Vector4() },
      uPrint: { value: new THREE.Vector4() },
      uPrintTop: { value: new THREE.Color() },
      uPrintBottom: { value: new THREE.Color() },
      uPolish: { value: POLISH },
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

/** The sheet the corner R stands on. */
export function createTile(backdrop: Backdrop) {
  const plain = { value: new THREE.Vector4(0, 0, 0, 1) };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3000, 3000),
    new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: { uSpotColor: backdrop.uSpotColor, uPlain: plain },
      vertexShader: `varying vec2 vAt; void main(){ vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vAt; uniform vec3 uSpotColor; ${TILE}
        void main(){ gl_FragColor = vec4(tile(vAt, .3), 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  return { mesh, plain };
}

export interface Shadow {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** Puts the shadow where the body now throws it; `reach` is the body's size on the page. */
  follow(paperZ: number, reach: number): void;
}

/**
 * The shadow on the paper. Every point looks back at the softbox from ten
 * places on it: the farther the glass, the softer the edge, as in a real room.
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
      uniforms: { uOutline: uOutline!, uFrame: uFrame!, uBlock: uBlock!, uTint: uTint!, uPolish: uPolish!, uBody: { value: new THREE.Matrix4() }, uReach: { value: 1 }, uSun: { value: SUN } },
      vertexShader: `varying vec3 vAt; varying vec2 vUv; void main(){ vUv = uv; vec4 at = modelMatrix * vec4(position, 1.); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`,
      fragmentShader: `varying vec3 vAt; varying vec2 vUv; uniform mat4 uBody; uniform vec3 uSun; uniform vec3 uTint; uniform float uReach; ${SOLID}
        void main(){
          vec3 side = normalize(cross(uSun, vec3(0., 1., 0.))), up = cross(side, uSun);
          vec3 start = (uBody * vec4(vAt, 1.)).xyz;
          vec3 sum = vec3(0.);
          for (int i = 0; i < 10; i++) {
            float turn = float(i) * 2.39996, wide = sqrt((float(i) + .5) / 10.) * .2;
            vec3 dir = normalize((uBody * vec4(uSun + side * cos(turn) * wide + up * sin(turn) * wide, 0.)).xyz);
            float t = max(0., -dot(start, dir) - uReach), near = 1e4, soft = 6.;
            for (int k = 0; k < 14; k++) {
              float d = solid(start + dir * t);
              if (d < near) { near = d; soft = 5. + t * .075; }
              t += clamp(abs(d), 5., 200.);
            }
            float cover = 1. - smoothstep(-soft, soft, near);
            #if OPAQUE
              sum += vec3(1. - cover * .95);
            #else
              float clear = 1. - smoothstep(-24., -8., near);
              sum += mix(vec3(1.), uTint * mix(.10, .95, clear), cover);
            #endif
          }
          vec3 light = sum / 10.;
          // Light from the rest of the room still reaches the paper.
          light = mix(light, vec3(1.), ${opaque ? '.34' : '.26'});
          // High above the paper the shadow is wider than its sheet, so it fades before the border.
          vec2 border = smoothstep(0., .14, min(vUv, 1. - vUv));
          light = mix(vec3(1.), light, border.x * border.y);
          gl_FragColor = vec4(pow(light, vec3(1. / 2.2)) * .5, 1.);
        }`,
    }),
  );
  mesh.renderOrder = -1;
  const middle = new THREE.Vector3();
  const scale = new THREE.Vector3();
  return {
    mesh,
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
          vec3 c = mix(vec3(.055,.058,.062), vec3(.30,.31,.33), smoothstep(-.5, .9, y));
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
  lamp(1.8, [4.6, 7], [6.4, 7.6, 5.6], 0.22);
  const target = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  new THREE.CubeCamera(0.1, 100, target).update(renderer, room);
  // Metal needs the same room at every roughness.
  const generator = new THREE.PMREMGenerator(renderer);
  const blurred = generator.fromScene(room, 0.01).texture;
  generator.dispose();
  return { sharp: target.texture, blurred };
}
