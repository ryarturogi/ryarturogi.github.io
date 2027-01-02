import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { createBike } from './bike';
import type { P3 } from './shapes';
import { createSign } from './sign';
import { asphalt, seeded, wall } from './textures';

const NEON = '#ff1a12';
const WALL = -2.3;
const { clamp, damp, smoothstep } = THREE.MathUtils;

/** Where the camera stands, where it looks, and how wide. `fits` says how much of the width has to stay in view on a narrow screen. */
interface Shot { from: P3; to: P3; fov: number; fits: number }
export const SHOTS = {
  whole: { from: [0.85, 0.62, 4.85], to: [-0.06, 1.1, 0], fov: 32, fits: 1.84 },
  tank: { from: [1.2, 1.3, 2.62], to: [0.02, 0.84, 0], fov: 34, fits: 1.35 },
  engine: { from: [-0.5, 0.56, 1.75], to: [-0.02, 0.5, 0.05], fov: 34, fits: 1.1 },
  behind: { from: [-2.95, 0.72, 2.05], to: [-0.25, 0.74, 0], fov: 34, fits: 1.1 },
  front: { from: [3.45, 0.74, 0.62], to: [0.35, 0.84, -0.02], fov: 32, fits: 0.85 },
} satisfies Record<string, Shot>;
export type ShotId = keyof typeof SHOTS;

function lightStudio(renderer: THREE.WebGLRenderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color('#0c0a0e');
  const panel = (color: string, power: number, at: P3, turn: P3, w: number, h = 0) => {
    const shape = h ? new THREE.PlaneGeometry(w, h) : new THREE.CircleGeometry(w / 2, 48);
    const made = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    made.position.set(...at);
    made.rotation.set(...turn);
    studio.add(made);
  };
  const quarter = Math.PI / 2;
  // The long line over the tank and the chrome
  panel('#fff6fa', 6, [0.4, 5, 1.6], [quarter, 0, 0], 8, 1.1);
  // A low window on the side of the camera: without it the chrome only reflects black
  panel('#f3eef6', 2.1, [0, 2.2, 7], [0, Math.PI, 0], 13, 2.6);
  panel('#e6e8ff', 3.4, [7, 1.8, 2.5], [0, -quarter - 0.4, 0], 1.4, 4);
  panel('#ffe2c4', 2.6, [-7, 1.8, 2.5], [0, quarter + 0.4, 0], 1.4, 4);
  // Pale asphalt below, so the chrome has a horizon
  panel('#cfc6d2', 0.16, [0, -2, 2], [-quarter, 0, 0], 14, 10);
  // The sign as the motorcycle sees it, and two street lamps
  panel(NEON, 6, [0, 2.6, -4.4], [0, 0, 0], 9, 0.28);
  panel(NEON, 6, [0, 1.7, -4.4], [0, 0, 0], 9, 0.2);
  panel('#ffa64d', 9, [8, 3.4, -1.5], [0, -1.8, 0], 0.7);
  panel('#ffb066', 9, [-8, 3.4, -1.5], [0, 1.8, 0], 0.7);
  const maker = new THREE.PMREMGenerator(renderer);
  const made = maker.fromScene(studio, 0, 0.1, 100, { size: 512 });
  maker.dispose();
  release(studio);
  return made;
}

/** Wet asphalt. The scene is drawn a second time from under the floor, and the rough parts of the road blur it. */
function createFloor(size: number) {
  const target = new THREE.WebGLRenderTarget(size, size / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const under = new THREE.PerspectiveCamera();
  const matrix = new THREE.Matrix4();
  const { normal, roughness } = asphalt();
  const material = new THREE.MeshStandardMaterial({ color: '#141215', metalness: 0.1, roughness: 1, roughnessMap: roughness, normalMap: normal, normalScale: new THREE.Vector2(0.38, 0.38) });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['mirror'] = { value: target.texture };
    shader.uniforms['toMirror'] = { value: matrix };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 toMirror; varying vec4 vMirror;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvMirror = toMirror * modelMatrix * vec4(position, 1.);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mirror; varying vec4 vMirror;')
      .replace('#include <emissivemap_fragment>', `
        vec2 spot = vMirror.xy / vMirror.w + (normal - nonPerturbedNormal).xy * .035;
        float rough = smoothstep(.1, .55, roughnessFactor);
        vec2 wide = vec2(.004, .016) * (.25 + 2.2 * rough);
        vec3 seen = vec3(0.);
        for (int i = 0; i < 12; i++) {
          float turn = float(i) * 2.39996;
          float reach = sqrt((float(i) + .5) / 12.);
          seen += textureLod(mirror, spot + vec2(cos(turn), sin(turn)) * reach * wide, 1. + rough * 3.).rgb;
        }
        float graze = pow(1. - saturate(dot(normalize(vViewPosition), nonPerturbedNormal)), 2.5);
        totalEmissiveRadiance += min(seen / 12., vec3(5.)) * mix(.62, .3, rough) * mix(.3, 1., graze);`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 9;
  floor.receiveShadow = true;
  const [eye, goal, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    floor, target,
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
      eye.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(way);
      goal.copy(eye).add(way);
      under.position.set(eye.x, -eye.y, eye.z);
      under.up.set(0, -1, 0);
      under.lookAt(goal.x, -goal.y, goal.z);
      under.updateMatrixWorld();
      under.projectionMatrix.copy(camera.projectionMatrix);
      under.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
      floor.visible = false;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, under);
      renderer.setRenderTarget(before);
      floor.visible = true;
    },
  };
}

function createWall() {
  const { color, normal } = wall();
  const deep = new THREE.Vector2(1.1, 1.1);
  const place = (shape: THREE.BufferGeometry, material: THREE.Material, y: number, z: number) => {
    const made = new THREE.Mesh(shape, material);
    made.position.set(0, y, z);
    made.receiveShadow = true;
    return made;
  };
  return new THREE.Group().add(
    place(new THREE.PlaneGeometry(36, 4.2), new THREE.MeshStandardMaterial({ map: color, normalMap: normal, normalScale: deep, color: '#8d7c70', roughness: 0.88 }), 2.1, WALL),
    place(new THREE.BoxGeometry(36, 0.16, 0.26), new THREE.MeshStandardMaterial({ color: '#4a4344', roughness: 0.9 }), 4.24, WALL + 0.03),
    place(new THREE.BoxGeometry(36, 0.12, 0.8), new THREE.MeshStandardMaterial({ color: '#4b474b', normalMap: normal, normalScale: deep, roughness: 0.55 }), 0.06, WALL + 0.4),
  );
}

/** The city at night: a low glow with the outline of houses, and lamps and windows out of focus at both ends of the street. */
function createCity() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d;
      float random(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float a = atan(d.z, d.x) * 13.;
        float roof = .09 + .085 * random(floor(a)) + .05 * random(floor(a * 2.3) + 40.);
        vec3 sky = vec3(.004, .003, .008) + exp(-max(d.y - .02, 0.) * 4.5) * vec3(.075, .036, .034);
        gl_FragColor = vec4(mix(vec3(.007, .0045, .007), sky, smoothstep(roof - .004, roof + .012, d.y)), 1.);
      }`,
  }));
  sky.frustumCulled = false;
  const random = seeded(77);
  const pick = (colors: string[]) => colors[Math.floor(random() * colors.length)]!;
  const spots: { at: THREE.Vector3; size: number; color: THREE.Color }[] = [];
  const add = (x: number, y: number, z: number, size: number, color: string, power: number) => spots.push({ at: new THREE.Vector3(x, y, z), size, color: new THREE.Color(color).multiplyScalar(power) });
  for (const side of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      add(side * (8 + i * 4.2), 3.3, -1.5, 0.44, '#ffab54', 1.5);
      add(side * (10 + i * 4.2), 3.3, 7.5, 0.44, '#ffb566', 1.3);
    }
    for (let i = 0; i < 34; i++) {
      const high = random() < 0.6;
      add(side * (17 + random() * 14), high ? 1 + random() * 2.6 : 0.45 + random() * 0.35, -1.4 + random() * 11, 0.2 + random() * 0.34,
        pick(high ? ['#ffcf96', '#ffe6c8', '#ff9d4a', '#8fd0ff'] : ['#ff2b3f', '#fff2e2', '#ff2b3f', NEON]), 0.22 + random() * 0.6);
    }
  }
  const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 at; varying vec3 tint; void main() { at = uv; tint = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 at; varying vec3 tint; void main() { float d = length(at - .5) * 2.; float a = smoothstep(1., .74, d) * (.7 + .3 * smoothstep(.4, .85, d)); gl_FragColor = vec4(tint * a * .55, a); }',
  }), spots.length);
  spots.forEach(({ color }, i) => lights.setColorAt(i, color));
  lights.frustumCulled = false;
  const [matrix, size] = [new THREE.Matrix4(), new THREE.Vector3()];
  return {
    city: new THREE.Group().add(sky, lights),
    face(camera: THREE.Camera) {
      spots.forEach((spot, i) => lights.setMatrixAt(i, matrix.compose(spot.at, camera.quaternion, size.setScalar(spot.size))));
      lights.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Bulb, beam and light of the headlight. It hangs from the fork, so it turns with it. */
function createLamp() {
  const lamp = new THREE.Group();
  const [bulb, glow] = [{ value: 0 }, { value: 0 }];
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.091, 64), new THREE.ShaderMaterial({
    uniforms: { k: bulb },
    vertexShader: 'varying vec2 p; void main() { p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float k; varying vec2 p;
      void main() {
        float r = length(p);
        float dish = (.35 + .9 * smoothstep(.25, .8, r) * (1. - smoothstep(.86, 1., r))) * (.72 + .28 * cos(p.x * 46.));
        gl_FragColor = vec4(vec3(1., .95, .88) * (exp(-r * r * 11.) * 6.5 + dish) * k + vec3(.02), 1.);
      }`,
  }));
  lens.rotation.y = Math.PI / 2;
  lens.position.x = -0.0085;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.95, 4, 48, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: glow },
    vertexShader: 'varying vec2 at; varying vec3 n; varying vec3 v; void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float k; varying vec2 at; varying vec3 n; varying vec3 v; void main() { gl_FragColor = vec4(vec3(1., .93, .86) * k * pow(abs(dot(normalize(n), normalize(v))), 2.2) * pow(at.y, 2.6), 1.); }',
  }));
  beam.position.set(2.02, -0.13, 0);
  beam.rotation.z = Math.PI / 2 - 0.06;
  // It starts in front of the mudguard: from the bulb itself it burned it.
  const light = new THREE.SpotLight('#fff1e2', 0, 14, 0.5, 0.9, 1.7);
  light.position.set(0.62, -0.08, 0);
  light.target.position.set(6, -0.7, 0);
  lamp.add(lens, beam, light, light.target);
  return { lamp, shine(k: number) { bulb.value = k; glow.value = k * 0.13; light.intensity = 46 * k; } };
}

function release(scene: THREE.Object3D) {
  scene.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.Light) object.dispose();
    if (!(object instanceof THREE.Mesh)) return;
    (object.geometry as THREE.BufferGeometry).dispose();
    for (const material of [object.material as THREE.Material | THREE.Material[]].flat()) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}

interface Setup { canvas: HTMLCanvasElement; crest: string; lite: boolean; calm: boolean; onTurn: () => void; onLost: () => void }
/** The slow work is split in pieces, so the page keeps answering while the garage is built. */
const breathe = () => new Promise((done) => setTimeout(done, 16));

export async function createStage({ canvas, crest, lite, calm, onTurn, onLost }: Setup) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  // Some browsers do the work of a graphics card that is not there. The page would stop for seconds at every frame.
  const gl = renderer.getContext();
  const card = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(card?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)))) {
    renderer.dispose();
    throw new Error('No graphics card');
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let sharp = Math.min(devicePixelRatio, lite ? 1.5 : 1.75);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060304');
  scene.fog = new THREE.Fog('#0b0606', 9, 34);
  const [badge] = await Promise.all([new THREE.TextureLoader().loadAsync(crest), document.fonts.load("800 80px 'Saira Extra Condensed'", 'AMAZONAS'), document.fonts.load("600 80px 'Saira Extra Condensed'", '2007')]);
  const studio = lightStudio(renderer);
  scene.environment = studio.texture;
  await breathe();
  const ground = createFloor(lite ? 1024 : 2048);
  await breathe();
  const back = createWall();
  await breathe();
  const { sign, light } = createSign();
  const { lamp, shine } = createLamp();
  const { city, face } = createCity();
  await breathe();
  const bike = createBike(badge, lamp);
  await breathe();

  const key = new THREE.SpotLight('#fff4ec', 0, 0, 0.4, 1);
  key.position.set(2.6, 4.4, 3.6);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  key.shadow.bias = -0.0004;
  // A sodium lamp behind: it cuts the outline in warm light against the red.
  const warm = new THREE.SpotLight('#ffab54', 20, 0, 0.5, 1);
  warm.position.set(-5, 3.6, 0.6);
  warm.castShadow = true;
  warm.shadow.mapSize.setScalar(1024);
  warm.shadow.bias = -0.0004;
  const tail = new THREE.PointLight('#ff0a2a', 0.07, 1.6);
  tail.position.set(-1.36, 0.42, 0);
  scene.add(city, ground.floor, back, sign, bike, key, warm, tail);

  const camera = new THREE.PerspectiveCamera(33, 1, 0.05, 60);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.5, 1.6);
  const output = new OutputPass();
  // A dark edge, and a little grain so the blacks do not show bands.
  output.material.fragmentShader = output.material.fragmentShader.replace(/\}\s*$/, `
    float edge = length((vUv - .5) * vec2(1.15, 1.));
    gl_FragColor.rgb *= 1. - .62 * smoothstep(.34, .86, edge);
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016;
  }`);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(output);

  /** The camera in round coordinates about what it looks at, so it walks around the motorcycle and not through it. */
  const stand = ({ from, to, fov, fits }: Shot) => {
    const [x, y, z] = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
    return { angle: Math.atan2(z, x), rise: Math.asin(y / Math.hypot(x, y, z)), far: Math.hypot(x, y, z), x: to[0], y: to[1], z: to[2], fov, fits };
  };
  const goal = stand(SHOTS.whole);
  const now = { ...goal };
  const parts = Object.keys(goal) as (keyof typeof goal)[];
  const aim = new THREE.Vector3();
  let [aspect, clock, last, frame, revs, gas, slow] = [1.6, calm ? 9 : 0, 0, 0, 0, 0, 0];
  let [active, running, gone] = [false, false, false];

  const shoot = () => {
    const far = now.far * Math.max(1, now.fits / aspect);
    const [flat, angle] = [Math.cos(now.rise) * far, now.angle];
    aim.set(now.x, now.y, now.z);
    camera.position.set(now.x + Math.cos(angle) * flat, Math.max(0.16, now.y + Math.sin(now.rise) * far), Math.max(now.z + Math.sin(angle) * flat, -1.5));
    camera.fov = now.fov;
    camera.aspect = aspect;
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    light(clock);
    // The sign comes first, the headlight sparks twice, and the light of the studio rises.
    const spark = clock < 1.15 ? 0 : clock < 1.22 ? 0.7 : clock < 1.32 ? 0.05 : clock < 1.38 ? 0.9 : clock < 1.48 ? 0.15 : 1;
    const rise = smoothstep(clock, 1, 2.9);
    scene.environmentIntensity = 0.06 + 0.94 * rise;
    key.intensity = 54 * rise;
    shine(spark * (running ? 1.15 + revs * 0.45 : 0.85));
    face(camera);
    ground.reflect(renderer, scene, camera);
    renderer.shadowMap.autoUpdate = false;
    composer.render();
  };
  const tick = (time: number) => {
    frame = 0;
    if (gone) return;
    const step = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
    // A computer that cannot keep up gets a softer picture, and not a slower one.
    slow = last && time - last > 30 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 24 && sharp > 1) { sharp = 1; slow = 0; resize(); }
    last = time;
    clock = Math.min(9, clock + step);
    revs = damp(revs, running ? gas : 0, 6, step);
    let moving = clock < 3.2 || Math.abs(revs - (running ? gas : 0)) > 0.004;
    for (const part of parts) {
      now[part] = calm ? goal[part] : damp(now[part], goal[part], 4.5, step);
      if (Math.abs(now[part] - goal[part]) > 0.0006) moving = true;
      else now[part] = goal[part];
    }
    const shake = running && !calm ? 0.0007 + revs * 0.0014 : 0;
    bike.position.y = Math.sin(time * 0.083) * shake;
    bike.rotation.x = -4.5 * Math.PI / 180 + Math.sin(time * 0.061) * shake * 0.9;
    shoot();
    if (active && (moving || shake)) frame = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => { if (active && !frame && !gone) frame = requestAnimationFrame(tick); };
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(sharp);
    composer.setSize(w, h);
    wake();
  };
  const turn = (angle: number, rise = 0) => {
    goal.angle = clamp(goal.angle + angle, 0.1, Math.PI - 0.1);
    goal.rise = clamp(goal.rise + rise, -0.2, 0.75);
    wake();
  };

  const listeners = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(name: K, act: (event: HTMLElementEventMap[K]) => void) => canvas.addEventListener(name, act, { signal: listeners.signal });
  let held: { id: number; x: number; y: number } | null = null;
  on('pointerdown', (event) => {
    if (event.button) return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  on('pointermove', (event) => {
    if (held?.id !== event.pointerId) return;
    turn(((event.clientX - held.x) / canvas.clientWidth) * 3.4, ((event.clientY - held.y) / canvas.clientHeight) * 1.1);
    held.x = event.clientX;
    held.y = event.clientY;
    onTurn();
  });
  for (const name of ['pointerup', 'pointercancel'] as const) on(name, () => { held = null; });
  canvas.addEventListener('webglcontextlost', () => { if (!gone) onLost(); }, { signal: listeners.signal });
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);
  resize();

  return {
    view(id: ShotId) { Object.assign(goal, stand(SHOTS[id])); wake(); },
    turn(degrees: number) { turn(degrees * Math.PI / 180); },
    run(on: boolean) { running = on; wake(); },
    gas(amount: number) { gas = amount; wake(); },
    /** Draws only while someone can see it. */
    show(visible: boolean) { active = visible; if (visible) wake(); else { cancelAnimationFrame(frame); frame = last = 0; } },
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      listeners.abort();
      watcher.disconnect();
      release(scene);
      for (const thing of [badge, studio, ground.target, bloom, output, composer]) thing.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type Stage = Awaited<ReturnType<typeof createStage>>;
