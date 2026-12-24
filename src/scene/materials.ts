import * as THREE from 'three';

/** Optical depth, not size: less than the real depth keeps the inclusions from doubling. */
export const GLASS_THICKNESS = 16;

export interface Glass {
  material: THREE.MeshPhysicalMaterial;
  /** Light the glass gives back from inside, in its own color. */
  glow: THREE.Color;
}

/** Cast glass, colored in the mass. Each material takes the studio itself: `envMapIntensity` has no effect on `scene.environment`. */
export function createGlass(envMap: THREE.Texture): Glass {
  const glow = new THREE.Color();
  const material = new THREE.MeshPhysicalMaterial({
    envMap,
    color: '#ffffff',
    transmission: 1,
    roughness: 0.045,
    ior: 1.52,
    thickness: GLASS_THICKNESS,
    attenuationDistance: GLASS_THICKNESS,
    envMapIntensity: 0.4,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uGlow'] = { value: glow };
    pourGlass(shader);
  };
  return { material, glow };
}

/** The block the card is cast in: clear acrylic with polished edges. */
export function createAcrylic(envMap: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({
    envMap,
    color: '#ffffff',
    transmission: 1,
    roughness: 0.03,
    ior: 1.49,
    thickness: 26,
    attenuationDistance: 60,
    envMapIntensity: 0.8,
    specularIntensity: 1,
  });
}

/**
 * Cast glass is uneven: pale where it is thin, dark where it is deep, with flow
 * lines from when it was poured. The shader walks the refracted ray through the
 * slab, adds up density along the way, and hands the result to three's own
 * transmission as a per-pixel attenuation distance.
 */
function pourGlass(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      varying vec3 vResin; varying vec3 vResinEye; varying vec3 vResinNormal;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vResin = position; vResinNormal = normal;
      vResinEye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz;`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vResin; varying vec3 vResinEye; varying vec3 vResinNormal;
      float resinHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float resinNoise(vec3 x){
        vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
        return mix(mix(mix(resinHash(i), resinHash(i + vec3(1,0,0)), f.x), mix(resinHash(i + vec3(0,1,0)), resinHash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(resinHash(i + vec3(0,0,1)), resinHash(i + vec3(1,0,1)), f.x), mix(resinHash(i + vec3(0,1,1)), resinHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      uniform vec3 uGlow; vec3 resinGlow; float resinDepth;
      void walkResin(){
        vec3 ray = refract(normalize(vResin - vResinEye), normalize(vResinNormal), 1. / 1.54);
        float exitZ = ray.z < 0. ? (-32. - vResin.z) / ray.z : (32. - vResin.z) / max(ray.z, .001);
        float path = min(exitZ, 62. / max(length(ray.xy), .001));
        float stride = path / 10., thick = 0., gold = 0.;
        for (int i = 0; i < 10; i++) {
          vec3 p = vResin + ray * stride * (float(i) + .5);
          vec3 q = p * vec3(.011, .017, .026);
          q += 1.6 * vec3(resinNoise(q * 1.7 + 4.), resinNoise(q * 1.7 + 19.), 0.);
          float flow = resinNoise(q * 2.3);
          float veil = smoothstep(.52, .60, resinNoise(q * vec3(3.2, 7., 5.) + 9.)) * smoothstep(.78, .66, resinNoise(q * vec3(3.2, 7., 5.) + 9.));
          thick += mix(.25, 1.75, flow * flow) + veil * .5;
          gold += smoothstep(.45, .85, 1. - flow) * (1. - float(i) / 12.);
        }
        resinDepth = thick / 10. * path / 64.;
        resinGlow = uGlow * gold / 10. * path / 64.;
      }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Hand polishing leaves slow waves, so reflections bend and break up.
      vec3 wave = vResin * .021;
      vec3 ripple = vec3(resinNoise(wave), resinNoise(wave + 31.), resinNoise(wave + 57.)) - .5;
      ripple += .35 * (vec3(resinNoise(wave * 3.1), resinNoise(wave * 3.1 + 31.), resinNoise(wave * 3.1 + 57.)) - .5);
      normal = normalize(normal + ripple * .10);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      walkResin();
      // The sun enters at the top left and gathers at the far edge.
      float gather = clamp(dot(normal, normalize(vec3(.62, -.62, .30))), 0., 1.);
      totalEmissiveRadiance += resinGlow * .5 + uGlow * pow(gather, 2.4) * .6;`)
    .replace('#include <transmission_fragment>', THREE.ShaderChunk.transmission_fragment.replace(
      'material.attenuationDistance = attenuationDistance;',
      'material.attenuationDistance = attenuationDistance / max(resinDepth, .06);',
    ));
}

/** A photographer's light tent: one big overhead box, strips for edges, black flags for contrast. */
export function createStudio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const studio = new THREE.Scene();
  const walls = new THREE.Mesh(
    new THREE.SphereGeometry(40, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `varying vec3 vDir; void main(){
        vec3 low = vec3(.035,.05,.045), mid = vec3(.24,.29,.27), high = vec3(.95,1.02,1.);
        float y = normalize(vDir).y;
        gl_FragColor = vec4(y < 0. ? mix(mid, low, smoothstep(0., .75, -y)) : mix(mid, high, smoothstep(0., .9, y)), 1.);
      }`,
    }),
  );
  studio.add(walls);
  const panel = (color: string, power: number, size: [number, number], at: [number, number, number]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  panel('#fff6e6', 9, [7, 4], [-4, 7, 5]);
  panel('#ffffff', 14, [0.7, 9], [-8, 1, 3]);
  panel('#eaf4ff', 6, [1.4, 8], [8, 2, 4]);
  panel('#ffffff', 5, [6, 0.6], [2, -6, 6]);
  panel('#ffe9c4', 11, [0.5, 6], [9, -2, 1]);
  panel('#ffffff', 7, [5, 0.35], [-3, -5, 4]);
  panel('#0b1210', 1, [3.4, 6], [4, 1, 9]);
  panel('#0b1210', 1, [9, 2.4], [-1, -3.5, 8]);
  panel('#0f1a16', 1, [3, 6], [-6, -3, 6]);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(studio, 0.025);
  generator.dispose();
  return target.texture;
}

export const MAX_STOPS = 10;

/** The page's color, painted per pixel: each section's ground, blended where two sections meet. */
export function createGround(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      uColors: { value: Array.from({ length: MAX_STOPS }, () => new THREE.Color()) },
      uTops: { value: new Array<number>(MAX_STOPS).fill(1e6) },
      uSize: { value: new THREE.Vector2(1, 1) },
      uPool: { value: new THREE.Vector3(0, 0, 0) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2., 1., 1.); }`,
    fragmentShader: `
      varying vec2 vUv; uniform vec3 uColors[${MAX_STOPS}]; uniform float uTops[${MAX_STOPS}]; uniform vec2 uSize; uniform vec3 uPool;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        vec2 px = vec2(vUv.x, 1. - vUv.y) * uSize;
        vec3 col = uColors[0];
        for (int i = 1; i < ${MAX_STOPS}; i++) col = mix(col, uColors[i], smoothstep(-.075, .075, (px.y - uTops[i]) / uSize.y));
        // A softbox over the card, falling off across the paper.
        float d = length((px - uPool.xy) / max(uPool.z, 1.));
        col *= mix(1., 1.16 - .34 * smoothstep(.1, 1.7, d), step(.5, uPool.z));
        col += (hash(gl_FragCoord.xy) - .5) / 220.;
        gl_FragColor = vec4(col, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** Light stained by the glass: dense at the rim, clear inside. The canvas holds density; the shader turns it into color. */
export function createGlassShadow(path: string, box: { x: number; y: number; w: number; h: number }) {
  const pad = 90;
  const canvas = document.createElement('canvas');
  canvas.width = box.w + pad * 2;
  canvas.height = box.h + pad * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const shape = new Path2D(path);
  // shadowBlur works in every browser; the shape itself is drawn far off canvas.
  const cast = (color: string, blur: number, dx: number, dy: number, scale: number) => {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 5000;
    ctx.translate(pad + dx - 5000 + (box.w * (1 - scale)) / 2, pad + dy + (box.h * (1 - scale)) / 2);
    ctx.scale(scale, scale);
    ctx.translate(-box.x, -box.y);
    ctx.fillStyle = '#000';
    ctx.fill(shape);
    ctx.restore();
  };
  cast('rgba(20,20,20,.62)', 54, 0, 0, 1);
  cast('rgba(96,96,96,.8)', 30, 4, 4, 0.985);
  cast('rgba(215,215,215,.75)', 22, 12, 12, 0.94);
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(canvas.width, canvas.height),
    new THREE.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.MultiplyBlending,
      depthWrite: false,
      toneMapped: false,
      uniforms: { uDensity: { value: texture }, uTint: { value: new THREE.Color() } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      // Beer-Lambert: the deeper the glass, the more of its own color the light keeps.
      fragmentShader: `
        varying vec2 vUv; uniform sampler2D uDensity; uniform vec3 uTint;
        void main(){
          float depth = 1. - texture2D(uDensity, vUv).r;
          gl_FragColor = vec4(exp(log(clamp(uTint, .03, .97)) * depth * .95), 1.);
        }`,
    }),
  );
  mesh.renderOrder = -1;
  return mesh;
}
