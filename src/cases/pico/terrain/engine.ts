import {
  type BufferGeometry,
  ClampToEdgeWrapping,
  CustomBlending,
  type Data3DTexture,
  DataArrayTexture,
  DataTexture,
  DataUtils,
  DepthTexture,
  DoubleSide,
  FloatType,
  Frustum,
  GLSL3,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LessEqualCompare,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  NoColorSpace,
  NormalBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  Scene,
  ShaderMaterial,
  type ShaderMaterialParameters,
  UnsignedIntType,
  Vector2,
  Texture,
  Vector3,
  Vector4,
  WebGL3DRenderTarget,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { buildSites, furnish, spotsOf } from './camps';
import { buildCrag } from './crag';
import { fromAfar, Tiles } from './culling';
import { cloudFragment, cloudNoiseFragment } from './clouds';
import { atHour, type Daylight } from './daylight';
import { airFragment, contactFragment, printFragment, quarterFragment } from './film';
import {
  forestFragment,
  forestGeometry,
  forestVertex,
  grassFragment,
  grassGeometry,
  grassVertex,
  NearTrees,
  nearTreeFragment,
  nearTreeVertex,
} from './forest';
import { growTrees, photographTrees, photographTwigs, randomFrom } from './plants';
import { letterTexture } from './lettering';
import { download, slowConnection, type WorldFileName } from './download';
import { screenVertex } from './glsl';
import { CHANCES, Ground, groundFragment, groundVertex } from './ground';
import { BUMP_SPAN, loadTerrain, MAX_HORIZON, METRE, type Raster, readPixels, SUN_AZIMUTH } from './load';
import { loadModels } from './models';
import { Litter, natureVertex } from './nature';
import { breathe } from './pace';
import { SKY_HEIGHT, SKY_WIDTH, skyFragment } from './sky';
import { SCANS, siteVertex, smokeFragment, smokeVertex, thingFragment } from './things';
import {
  clearings,
  clearingTexture,
  Decals,
  lineFragment,
  lineGeometry,
  lineVertex,
  walk,
} from './trail';
import { riverFragment, riverGeometries, riverVertex } from './water';
import { YARDS } from './yards';

export interface View {
  position: Vector3;
  target: Vector3;
  fov: number;
  /** 0 is the dead of night, 1 is mid-morning. See daylight.ts. */
  hour: number;
  /** 0 clear, 1 overcast. */
  clouds: number;
  /** Cloud floor and ceiling in metres above sea level. */
  cloudBase: number;
  cloudTop: number;
  /** Position along the selected route, 0..1. */
  progress: number;
  /** Multiplies the haze: 1 is a humid morning, 0.3 a day after rain. */
  haze: number;
  /** Strength of the route line, 0..1. */
  line: number;
  /** What must stay in plain sight, when it is not the centre of the frame. */
  subject?: Vector3;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  lite: boolean;
  /** Share of the files that has arrived, 0 to 1. */
  onProgress?(share: number): void;
}

const CLOUD_PIXELS = 400_000;
/** Trees and tussocks along one side of a tile. */
const [TREES_IN_TILE, GRASS_IN_TILE] = [15, 15];

type Uniforms = Record<string, { value: unknown }>;

async function loadPicture(name: WorldFileName, premultiplyAlpha: PremultiplyAlpha = 'default'): Promise<Texture> {
  return new Texture(await createImageBitmap(await download(name), { colorSpaceConversion: 'none', premultiplyAlpha }));
}

/** Pictures on the left of the sheet become the first layers, slopes on the right the rest. */
function splitSheet({ width, data }: ImageData, rows: number): Uint8Array<ArrayBuffer> {
  const side = width / 2;
  const out = new Uint8Array(side * side * rows * 2 * 4);
  for (let y = 0; y < side * rows; y++) {
    for (const right of [0, 1]) out.set(data.subarray((y * width + right * side) * 4, (y * width + (right + 1) * side) * 4), (right * side * side * rows + y * side) * 4);
  }
  return out;
}

export async function createEngine(options: EngineOptions) {
  const { canvas, lite } = options;
  const small = lite || slowConnection();
  const files = {
    height: small ? 'height-sm.webp' : 'height.webp',
    color: small ? 'color-sm.webp' : 'color.webp',
    materials: small ? 'materials-sm.webp' : 'materials.webp',
    scans: small ? 'scans-sm.webp' : 'scans.webp',
    flora: small ? 'flora-sm.webp' : 'flora.webp',
  } satisfies Record<string, WorldFileName>;
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  // Some browsers do the work of a graphics card that is not there. The page would stop for seconds at every frame.
  const card = gl.getExtension('WEBGL_debug_renderer_info');
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(card?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)))) {
    renderer.dispose();
    throw new Error('No graphics card');
  }
  let [arrived, wanted] = [0, 0];
  const counted = async <T>(piece: Promise<T>): Promise<T> => {
    wanted++;
    const result = await piece;
    options.onProgress?.(++arrived / wanted);
    return result;
  };
  const [terrain, color, farColor, strip, scanSheet, flora, models] = await Promise.all([
    counted(loadTerrain(small)),
    counted(loadPicture(files.color)),
    counted(loadPicture('far-color.webp')),
    counted(readPixels(files.materials)),
    counted(readPixels(files.scans)),
    counted(loadPicture(files.flora, 'none')),
    counted(loadModels()),
  ]);

  await breathe();
  for (const picture of [color, farColor, flora]) {
    picture.colorSpace = NoColorSpace;
    picture.flipY = false;
    picture.anisotropy = lite ? 2 : 8;
    picture.minFilter = LinearMipmapLinearFilter;
    picture.needsUpdate = true;
  }

  const info = new DataTexture(terrain.info, terrain.near.width, terrain.near.height, RGBAFormat, HalfFloatType);
  info.minFilter = LinearMipmapLinearFilter;
  info.magFilter = LinearFilter;
  info.generateMipmaps = true;
  info.wrapS = info.wrapT = ClampToEdgeWrapping;
  // Vertices need exact ground level: full floats, read cell by cell.
  const exactly = ({ data, width, height }: Raster) => new DataTexture(data, width, height, RedFormat, FloatType);
  const [near, far, bumps] = [exactly(terrain.near), exactly(terrain.far), exactly(terrain.bumps)];
  // Clouds only need it smooth, and half floats blend everywhere.
  const softNear = new DataTexture(Uint16Array.from(terrain.near.data, (y) => DataUtils.toHalfFloat(y)), terrain.near.width, terrain.near.height, RedFormat, HalfFloatType);
  softNear.minFilter = softNear.magFilter = LinearFilter;
  const cover = new DataTexture(new Uint8Array(terrain.cover.data.buffer), terrain.cover.width, terrain.cover.height);
  cover.magFilter = LinearFilter;
  cover.minFilter = LinearMipmapLinearFilter;
  cover.generateMipmaps = true;
  const materials = new DataArrayTexture(new Uint8Array(strip.data.buffer), strip.width, strip.width, strip.height / strip.width);
  materials.wrapS = materials.wrapT = RepeatWrapping;
  materials.magFilter = LinearFilter;
  materials.minFilter = LinearMipmapLinearFilter;
  materials.generateMipmaps = true;
  materials.anisotropy = lite ? 2 : 8;
  const scans = new DataArrayTexture(splitSheet(scanSheet, SCANS), scanSheet.width / 2, scanSheet.width / 2, SCANS * 2);
  scans.wrapS = scans.wrapT = RepeatWrapping;
  scans.magFilter = LinearFilter;
  scans.minFilter = LinearMipmapLinearFilter;
  scans.generateMipmaps = true;
  scans.anisotropy = lite ? 2 : 8;
  for (const texture of [info, near, far, bumps, softNear, cover, materials, scans]) texture.needsUpdate = true;
  await breathe();
  // Once on the graphics chip, the copy in memory is dead weight.
  for (const texture of [materials, scans]) texture.onUpdate = () => void Object.assign(texture.image, { data: null });
  const letters = letterTexture(terrain);
  await breathe();
  const random = randomFrom(2024);
  const chance = new DataTexture(Uint8Array.from({ length: CHANCES * CHANCES * 4 }, () => random() * 256), CHANCES, CHANCES);
  chance.wrapS = chance.wrapT = RepeatWrapping;
  chance.minFilter = chance.magFilter = LinearFilter;
  chance.needsUpdate = true;

  const camera = new PerspectiveCamera(45, 1, 0.001, 190);
  const sceneTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, count: 2, samples: lite ? 0 : 4 });
  const [sceneColor, sceneRange] = sceneTarget.textures as [Texture, Texture];
  for (const texture of sceneTarget.textures) texture.minFilter = texture.magFilter = NearestFilter;
  sceneRange.format = RGFormat;
  sceneTarget.depthTexture = new DepthTexture(1, 1, FloatType);
  const skyTarget = new WebGLRenderTarget(SKY_WIDTH, SKY_HEIGHT, { type: HalfFloatType, depthBuffer: false });
  const cloudTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  const contactTarget = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const linearTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  const glareTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  /** Beyond this many km a camp is smaller than a pixel. */
  const siteReach = lite ? 7 : 14;
  const shadowSize = lite ? 1024 : 2048;
  const shadowTarget = new WebGLRenderTarget(shadowSize, shadowSize);
  const shadowDepth = new DepthTexture(shadowSize, shadowSize, UnsignedIntType);
  shadowDepth.compareFunction = LessEqualCompare;
  shadowDepth.minFilter = shadowDepth.magFilter = LinearFilter;
  shadowTarget.depthTexture = shadowDepth;
  const sunCamera = new OrthographicCamera();

  // --- what stands where, decided before anything grows
  const crag = await buildCrag(terrain, models, lite);
  await breathe();
  const items = furnish(terrain);
  await breathe();
  const spots = spotsOf(terrain, items);
  // The page stays alive between these pieces: together they take a phone a few seconds.
  const clearing = clearings(terrain, spots, lite ? 1152 : 2304);
  const clearingMap = clearingTexture(clearing);
  await breathe();

  const spacing = lite ? 0.0118 : 0.0092;
  const side = lite ? 210 : 440;
  const tall = 0.0235;
  const nearReach = lite ? 0.055 : 0.105;
  const twigs = photographTwigs(renderer, lite ? 512 : 1024);
  await breathe();
  const treeModels = growTrees();
  await breathe();
  const trees = photographTrees(renderer, treeModels, twigs, lite ? 320 : 768);

  /** Where the camera was when the closest yards were last picked. */
  const yardsSeen = new Vector3(1e4, 0, 0);
  // Shared by reference between every pass, so one write updates them all.
  const shared = {
    uCamera: { value: new Vector3() },
    uGaze: { value: new Vector4() },
    uEye: { value: new Vector3() },
    uSunDirection: { value: new Vector3() },
    uSunElevation: { value: 0 },
    uSunLight: { value: new Vector3() },
    uSkyLight: { value: new Vector3() },
    uMoonLight: { value: new Vector3() },
    uTime: { value: 0 },
    uYards: { value: Array.from({ length: YARDS }, () => new Vector4()) },
    uYardSizes: { value: Array.from({ length: YARDS }, () => new Vector3()) },
    uYardCount: { value: 0 },
    uDusk: { value: 0 },
    uLamps: { value: Array.from({ length: 4 }, () => new Vector4()) },
    uCloudShade: { value: 0 },
    uCloudFloor: { value: 0 },
    uResolution: { value: new Vector2(1, 1) },
    uTreesCenter: { value: new Vector2(1e4, 1e4) },
    uTreesReach: { value: (side * spacing) / 2 },
    uNear: { value: near },
    uFar: { value: far },
    uBumps: { value: bumps },
    uBumpSpan: { value: BUMP_SPAN },
    uColor: { value: color },
    uFarColor: { value: farColor },
    uCover: { value: cover },
    uClearing: { value: clearingMap },
    uMaterials: { value: materials },
    uScans: { value: scans },
    uFlora: { value: flora },
    uTwigs: { value: twigs.textures[0]! },
    uTwigShape: { value: twigs.textures[1]! },
    uTrees: { value: trees.texture },
    uPrint: { value: letters },
    uInfo: { value: info },
    uChance: { value: chance },
    uExtent: { value: new Vector2(...terrain.extent) },
    uFarExtent: { value: new Vector2(...terrain.farExtent) },
    uFarCenter: { value: new Vector2(...terrain.farCenter) },
    uMaxHorizon: { value: MAX_HORIZON },
    uTall: { value: tall },
    uSpacing: { value: spacing },
    uNearTrees: { value: nearReach },
    uSoftEdges: { value: lite ? 0 : 1 },
    uShadow: { value: shadowDepth },
    uShadowMatrix: { value: new Matrix4() },
    uShadowEye: { value: new Vector3() },
    uShadowCenter: { value: new Vector3() },
    uShadowOn: { value: 0 },
    uShadowReach: { value: 0.1 },
    uSky: { value: skyTarget.texture },
    uRange: { value: sceneRange },
    uInverseView: { value: camera.matrixWorld },
    uInverseProjection: { value: camera.projectionMatrixInverse },
  };
  const made: { dispose(): void }[] = [
    renderer, color, farColor, info, near, far, bumps, softNear, cover, materials, scans, flora, letters, chance, clearingMap, trees, twigs,
    sceneTarget, skyTarget, cloudTarget, contactTarget, linearTarget, glareTarget, shadowTarget,
  ];
  const material = (vertexShader: string, fragmentShader: string, uniforms: Uniforms = {}, rest: ShaderMaterialParameters = {}) => {
    const result = new ShaderMaterial({ glslVersion: GLSL3, vertexShader, fragmentShader, blending: NoBlending, uniforms: { ...shared, ...uniforms }, ...rest, defines: { ...(lite && { LITE: 1 }), ...rest.defines } });
    made.push(result);
    return result;
  };

  const world = new Scene();
  const shades = new Scene();
  for (const scene of [world, shades]) scene.matrixWorldAutoUpdate = false;
  const put = <T extends Mesh>(object: T, scene = world): T => {
    object.frustumCulled = false;
    scene.add(object);
    made.push(object.geometry);
    return object;
  };
  /** Draws a shape in the picture and in the shadow map. `seen` is the part of it inside the picture, if that is known. */
  const solid = (geometry: BufferGeometry, vertex: string, fragment: string, uniforms: Uniforms = {}, rest: ShaderMaterialParameters = {}, seen = geometry): [Mesh, Mesh] => [
    put(new Mesh(seen, material(vertex, fragment, uniforms, rest))),
    put(new Mesh(geometry, material(vertex, fragment, uniforms, { ...rest, alphaToCoverage: false, side: DoubleSide, defines: { SHADOW_PASS: 1 } })), shades),
  ];

  const decals = new Decals(renderer, terrain, spots, lite ? 1024 : 2048, material);
  made.push(decals);
  const decalUniforms: Uniforms = {
    uDecalNear: { value: decals.near.texture },
    uDecalFar: { value: decals.far.texture },
    uDecalNearAt: { value: decals.nearAt },
    uDecalFarAt: { value: decals.farAt },
  };

  await breathe();
  const land = new Ground(terrain, lite ? 1.7 : 2.3, lite ? 0.08 : 0.04);
  const groundMesh = put(new Mesh(land.geometry, material(groundVertex, groundFragment, { ...decalUniforms, uPatchReach: { value: land.reach }, uClose: { value: 1 } })));
  // Everything else goes first: the ground it hides is then never shaded.
  groundMesh.renderOrder = 5;
  await breathe();
  const water = material(riverVertex, riverFragment, {}, { side: DoubleSide });
  for (const geometry of riverGeometries(terrain, lite ? 0.012 : 0.007)) {
    const river = put(new Mesh(geometry, water));
    river.renderOrder = 6;
    river.frustumCulled = true;
  }

  await breathe();
  const treeRest: ShaderMaterialParameters = { side: DoubleSide, alphaToCoverage: !lite };
  const woods = new Tiles(forestGeometry(TREES_IN_TILE), terrain, TREES_IN_TILE, side, spacing, tall * 1.3);
  const forest = put(new Mesh(woods.geometry, material(forestVertex, forestFragment, { uFace: { value: new Vector3() } }, treeRest)));
  forest.renderOrder = 3;
  const shadeSide = lite ? 48 : 88;
  const shadeForest = {
    uTreesCenter: { value: new Vector2() },
    uTreesReach: { value: (shadeSide * spacing) / 2 },
    uFace: { value: new Vector3() },
  };
  const shadeWoods = new Tiles(forestGeometry(TREES_IN_TILE), terrain, TREES_IN_TILE, shadeSide, spacing, tall * 1.3);
  put(new Mesh(shadeWoods.geometry, material(forestVertex, forestFragment, shadeForest, { side: DoubleSide, defines: { SHADOW_PASS: 1 } })), shades);
  const standing = new NearTrees(treeModels, terrain, clearing, spacing, tall, nearReach);
  const scattered: Mesh[] = [];
  const scatter = (mesh: Mesh) => {
    mesh.renderOrder = 2;
    scattered.push(mesh);
  };
  standing.geometries.forEach((geometry, i) => scatter(solid(geometry, nearTreeVertex, nearTreeFragment, {}, treeRest, standing.seen[i]!.geometry)[0]));

  await breathe();
  const litter = new Litter(models, terrain, clearing, lite ? 0.045 : 0.095);
  litter.geometries.forEach((geometry, i) => scatter(solid(geometry, natureVertex, thingFragment, {}, { side: DoubleSide }, litter.seen[i]!.geometry)[0]));

  // Dense tussocks underfoot, broader ones beyond.
  const meadows = [
    { side: lite ? 120 : 300, spacing: lite ? 0.0004 : 0.00024, size: 0.00078, inner: 0, below: 0.07 },
    { side: lite ? 90 : 260, spacing: 0.00095, size: 0.0019, inner: lite ? 0.018 : 0.03, below: 0.2 },
  ].map(({ side: count, spacing: gap, size, inner, below }) => {
    const center = { value: new Vector2() };
    const there = { value: 1 };
    const uniforms = { uGrassCenter: center, uGrassSide: { value: count }, uGrassSpacing: { value: gap }, uGrassSize: { value: size }, uGrassInner: { value: inner }, uGrassThere: there };
    const tiles = new Tiles(grassGeometry(GRASS_IN_TILE), terrain, GRASS_IN_TILE, count, gap, size * 2);
    const mesh = put(new Mesh(tiles.geometry, material(grassVertex, grassFragment, { ...decalUniforms, ...uniforms }, treeRest)));
    mesh.renderOrder = 4;
    return { mesh, tiles, center: center.value, there, below, reach: count * gap };
  });

  // --- camps
  const sites = (await buildSites(terrain, items, models, crag)).map((site) => {
    const offset = { value: new Vector3() };
    // Measured in metres around the camp; the camera asks in kilometres.
    site.geometry.computeBoundingSphere();
    const ball = site.geometry.boundingSphere!;
    ball.center.multiplyScalar(METRE).add(new Vector3(...site.origin));
    ball.radius = (ball.radius + 1) * METRE;
    const meshes = solid(site.geometry, siteVertex, thingFragment, { uOrigin: { value: new Vector3(...site.origin) }, uOffset: offset }, { side: DoubleSide });
    for (const mesh of meshes) mesh.frustumCulled = true;
    // Bare rock is most of the summit's weight. From a distance its small faces share a pixel.
    const far = lite && site.geometry.getAttribute('position').count > 60_000 ? fromAfar(site.geometry, 0.7, 'look') : site.geometry;
    if (far !== site.geometry) made.push(far);
    return { ...site, far, offset, meshes };
  });
  const hearths = sites.flatMap(({ origin, hearths: list }) =>
    list.map(({ at, smoke, light }) => ({ at: new Vector3(origin[0] + at[0] * METRE, origin[1] + at[1] * METRE, origin[2] + at[2] * METRE), smoke, light })),
  );
  const chimneys = hearths.filter(({ smoke }) => smoke > 0);
  const PUFFS = lite ? 9 : 16;
  const smokeGeometry = new InstancedBufferGeometry();
  smokeGeometry.setAttribute('position', new PlaneGeometry(2, 2).getAttribute('position'));
  smokeGeometry.setIndex([0, 2, 1, 2, 3, 1]);
  smokeGeometry.setAttribute('source', new InstancedBufferAttribute(new Float32Array(chimneys.flatMap(({ at }) => Array.from({ length: PUFFS }, () => at.toArray()).flat())), 3));
  smokeGeometry.setAttribute('puff', new InstancedBufferAttribute(new Float32Array(chimneys.flatMap((_, i) => Array.from({ length: PUFFS }, (__, k) => [(k + (i % 3) * 0.3) / PUFFS, (k * 0.618 + i * 0.27) % 1]).flat())), 2));
  smokeGeometry.instanceCount = chimneys.length * PUFFS;
  const smoke = put(
    new Mesh(
      smokeGeometry,
      material(smokeVertex, smokeFragment, {}, { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }),
    ),
  );
  smoke.renderOrder = 9;

  await breathe();
  const path = walk(terrain, terrain.route);

  // --- the route
  const lineMaterial = material(
    lineVertex,
    lineFragment,
    { uWidth: { value: 5 }, uProgress: { value: 1 }, uStrength: { value: 1 }, uTrail: { value: new Vector3(1, 0.42, 0.07) } },
    { side: DoubleSide, transparent: true, depthWrite: false, blending: NormalBlending },
  );
  const line = put(new Mesh(lineGeometry(path), lineMaterial));
  line.renderOrder = 8;
  const pass = (fragmentShader: string, uniforms: Uniforms) => {
    const shader = material(screenVertex, fragmentShader, uniforms, { depthTest: false, depthWrite: false });
    const quad = new Mesh(new PlaneGeometry(2, 2), shader);
    quad.frustumCulled = false;
    made.push(quad.geometry);
    const scene = new Scene();
    scene.add(quad);
    return { scene, uniforms: shader.uniforms };
  };
  const draw = (scene: Scene, target: WebGLRenderTarget | null) => {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  };

  const noise = (() => {
    const size = lite ? 48 : 96;
    const target = new WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
    const texture = target.texture as Data3DTexture;
    texture.minFilter = texture.magFilter = LinearFilter;
    texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
    const slice = pass(cloudNoiseFragment, { uSlice: { value: 0 } });
    for (let z = 0; z < size; z++) {
      slice.uniforms['uSlice']!.value = (z + 0.5) / size;
      renderer.setRenderTarget(target, z);
      renderer.render(slice.scene, camera);
    }
    renderer.setRenderTarget(null);
    made.push(target);
    return texture;
  })();

  const sky = pass(skyFragment, { uSkyGain: { value: 1 }, uNight: { value: new Vector3() } });
  const clouds = pass(cloudFragment, {
    uNoise: { value: noise },
    uHeight: { value: softNear },
    uBase: { value: 0 },
    uTop: { value: 1 },
    uCoverage: { value: 0 },
    uSteps: { value: lite ? 30 : 52 },
    uLightSteps: { value: lite ? 3 : 5 },
  });
  const contact = pass(contactFragment, { uLens: { value: 1 } });
  const air = pass(airFragment, {
    uContact: { value: contactTarget.texture },
    uScene: { value: sceneColor },
    uClouds: { value: cloudTarget.texture },
    uCloudSize: { value: new Vector2(1, 1) },
    uHaze: { value: 0.03 },
    uStars: { value: 0 },
    uCloudy: { value: false },
  });
  const quarter = pass(quarterFragment, { uLinear: { value: linearTarget.texture } });
  const print = pass(printFragment, {
    uLinear: { value: linearTarget.texture },
    uGlare: { value: glareTarget.texture },
    uExposure: { value: 1 },
    uFrame: { value: 0 },
    uGrain: { value: 0.014 },
    uAspect: { value: 1 },
  });

  let ratio = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 1.5);
  const resize = () => {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const [w, h] = [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))];
    // Clouds are soft: past this size, more pixels cost time and show nothing new.
    const shrink = Math.max(2, Math.sqrt((w * h) / CLOUD_PIXELS));
    const cloudSize = [Math.ceil(w / shrink), Math.ceil(h / shrink)] as const;
    sceneTarget.setSize(w, h);
    linearTarget.setSize(w, h);
    glareTarget.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    contactTarget.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    cloudTarget.setSize(...cloudSize);
    (air.uniforms['uCloudSize']!.value as Vector2).set(...cloudSize);
    shared.uResolution.value.set(w, h);
    lineMaterial.uniforms['uWidth']!.value = 5.5 * ratio;
    camera.aspect = width / height;
    print.uniforms['uAspect']!.value = camera.aspect;
  };
  resize();

  const applyDaylight = (light: Daylight, haze: number) => {
    const elevation = (light.sunElevation * Math.PI) / 180;
    const azimuth = (SUN_AZIMUTH * Math.PI) / 180;
    shared.uSunDirection.value.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));
    shared.uSunElevation.value = light.sunElevation;
    shared.uSunLight.value.fromArray(light.sun);
    shared.uSkyLight.value.fromArray(light.sky);
    shared.uMoonLight.value.fromArray(light.moon);
    shared.uDusk.value = Math.min(1, Math.max(0, 1 - (light.sunElevation + 5) / 7));
    sky.uniforms['uSkyGain']!.value = light.skyGain;
    (sky.uniforms['uNight']!.value as Vector3).fromArray(light.night);
    air.uniforms['uStars']!.value = light.stars;
    air.uniforms['uHaze']!.value = light.haze * haze;
    print.uniforms['uExposure']!.value = light.exposure;
    lineMaterial.uniforms['uStrength']!.value = 2.6 / light.exposure;
  };

  const pointAt = (progress: number, into = new Vector3()): Vector3 => {
    const at = Math.min(0.99999, Math.max(0, progress)) * (path.length - 1);
    const i = Math.floor(at);
    return into.copy(path[i]!).lerp(path[i + 1]!, at - i);
  };
  /** What the shadow map was last drawn for. */
  let cast = '';
  const [ahead, focus, sun, texel] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const castShadows = (above: number) => {
    const on = shared.uSunElevation.value > 0.4 && above < 1.4;
    shared.uShadowOn.value = on ? 1 : 0;
    if (!on) return;
    // Steps of size, so the map does not swim while the camera glides.
    const reach = 1.35 ** Math.round(Math.log(Math.min(0.36, Math.max(0.035, focus.distanceTo(camera.position) * 0.95))) / Math.log(1.35));
    sun.copy(shared.uSunDirection.value);
    const depth = reach * 5;
    sunCamera.left = sunCamera.bottom = -reach;
    sunCamera.right = sunCamera.top = reach;
    sunCamera.near = 0;
    sunCamera.far = depth * 2;
    sunCamera.position.set(0, 0, 0);
    sunCamera.lookAt(-sun.x, -sun.y, -sun.z);
    sunCamera.updateMatrixWorld(true);
    // Snap the centre to whole texels of the map. Small screens move it in longer steps and keep the map in between.
    const size = ((reach * 2) / shadowSize) * (lite ? 32 : 1);
    texel.copy(focus).applyMatrix4(sunCamera.matrixWorldInverse);
    texel.set(Math.round(texel.x / size) * size, Math.round(texel.y / size) * size, lite ? Math.round(texel.z / size) * size : texel.z).applyMatrix4(sunCamera.matrixWorld);
    const now = [reach, ...sun, ...texel, standing.version, litter.version].map((v) => v.toFixed(6)).join();
    if (lite && now === cast) return;
    cast = now;
    sunCamera.position.copy(texel).addScaledVector(sun, depth);
    sunCamera.updateMatrixWorld(true);
    sunCamera.updateProjectionMatrix();
    shared.uShadowCenter.value.copy(texel);
    shared.uShadowEye.value.copy(sunCamera.position);
    shared.uShadowReach.value = reach;
    shared.uShadowMatrix.value.copy(sunCamera.matrixWorldInverse).setPosition(0, 0, 0).premultiply(sunCamera.projectionMatrix);
    shadeForest.uTreesCenter.value.set(texel.x, texel.z);
    shadeForest.uFace.value.copy(sun);
    shadeWoods.update(shadeForest.uTreesCenter.value);
    shared.uEye.value.copy(sunCamera.position);
    for (const { offset, origin, meshes } of sites) {
      offset.value.set(origin[0] - sunCamera.position.x, origin[1] - sunCamera.position.y, origin[2] - sunCamera.position.z);
      meshes[1].visible = Math.hypot(origin[0] - texel.x, origin[2] - texel.z) < reach + 0.12;
    }
    renderer.setRenderTarget(shadowTarget);
    renderer.clear(true, true, false);
    renderer.render(shades, sunCamera);
  };

  // The ground reads the shadow map even from heights that cast none: without this it would not be drawn.
  renderer.initRenderTarget(shadowTarget);
  // Programs are built side by side in the background; drawing with one that is not ready would freeze the page.
  const ready = (scene: Scene, target: WebGLRenderTarget | null) => {
    renderer.setRenderTarget(target);
    return renderer.compileAsync(scene, camera);
  };
  const building = ([[world, sceneTarget], [shades, shadowTarget], [sky.scene, skyTarget], [clouds.scene, cloudTarget], [contact.scene, contactTarget], [air.scene, linearTarget], [quarter.scene, glareTarget], [print.scene, null]] as const).map(([scene, target]) => ready(scene, target));
  renderer.setRenderTarget(null);
  await Promise.all(building);
  let frame = 0;
  let skyHour = NaN;
  const frustum = new Frustum();
  const eyeToScreen = new Matrix4();
  const lampOrder: { power: number; at: Vector3 }[] = [];
  const render = (view: View, seconds: number) => {
    camera.position.copy(view.position);
    // Never fly through a hillside.
    const floor = terrain.heightAt(camera.position.x, camera.position.z);
    camera.position.y = Math.max(camera.position.y, floor + 0.0015);
    const above = camera.position.y - floor;
    // Portrait screens would crop the sides away, so open the lens.
    camera.fov = camera.aspect < 1 ? Math.min(74, view.fov * (1 + (1 - camera.aspect) * 0.75)) : view.fov;
    // Looking straight down has no "up": lean a hair to the north.
    camera.lookAt(view.target);
    camera.near = Math.min(0.4, Math.max(0.00035, above * 0.16));
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    frustum.setFromProjectionMatrix(eyeToScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    applyDaylight(atHour(view.hour), view.haze);
    shared.uCamera.value.copy(camera.position);
    if (yardsSeen.distanceTo(camera.position) > 0.02) {
      yardsSeen.copy(camera.position);
      const close = terrain.yards
        .map((yard) => ({ yard, away: Math.hypot(yard.x - camera.position.x, yard.z - camera.position.z) }))
        .filter(({ away }) => away < 2.5)
        .sort((a, b) => a.away - b.away)
        .slice(0, YARDS);
      close.forEach(({ yard }, i) => {
        shared.uYards.value[i]!.set(yard.x, yard.z, yard.cos, yard.sin);
        shared.uYardSizes.value[i]!.set(yard.long, yard.wide, yard.level);
      });
      shared.uYardCount.value = close.length;
    }
    shared.uTime.value = seconds;
    const subject = view.subject ?? view.target;
    const gaze = camera.position.distanceTo(subject);
    // Half the width a camp needs, narrowing as the camera pulls away into the overview.
    shared.uGaze.value.set(subject.x, subject.y, subject.z, gaze < 0.4 ? Math.min(0.024, gaze * 0.34) * Math.min(1, (0.4 - gaze) / 0.12) : 0);

    // What the camera looks at on the ground: shadows, trees and paths gather there.
    camera.getWorldDirection(ahead);
    const reachDown = ahead.y < -0.02 ? above / -ahead.y : 1e3;
    focus.copy(camera.position).addScaledVector(ahead, Math.min(reachDown, camera.position.distanceTo(view.target)));
    focus.y = terrain.heightAt(focus.x, focus.z);
    const flat = Math.hypot(ahead.x, ahead.z) || 1;
    // Trees behind the camera are wasted: push the square forward.
    const push = Math.min(shared.uTreesReach.value * 0.84, Math.max(0.02, (reachDown * flat) || 0));
    shared.uTreesCenter.value.set(camera.position.x + (ahead.x / flat) * push, camera.position.z + (ahead.z / flat) * push);
    forest.visible = above < 5;
    shared.uTreesReach.value = forest.visible ? (side * spacing) / 2 : 0.0001;
    if (forest.visible) woods.update(shared.uTreesCenter.value, frustum, camera.position);
    for (const { mesh, tiles, center, there, below, reach } of meadows) {
      mesh.visible = above < below;
      // Thins out on the way up instead of vanishing at one height.
      there.value = Math.min(1, Math.max(0, (below - above) / (below * 0.35)));
      center.set(camera.position.x + (ahead.x / flat) * reach * 0.36, camera.position.z + (ahead.z / flat) * reach * 0.36);
      if (mesh.visible) tiles.update(center, frustum, camera.position);
    }
    standing.update(camera.position);
    litter.update(camera.position);
    standing.cull(frustum);
    litter.cull(frustum);
    for (const mesh of scattered) mesh.visible = (mesh.geometry as InstancedBufferGeometry).instanceCount > 0;
    decals.update(focus.distanceTo(camera.position) < 0.12 ? camera.position : focus);

    if (shared.uDusk.value > 0) {
      lampOrder.length = 0;
      for (const { at, light } of hearths) if (light > 0) lampOrder.push({ power: light, at });
      lampOrder.sort((a, b) => a.at.distanceToSquared(focus) - b.at.distanceToSquared(focus));
      shared.uLamps.value.forEach((lamp, i) => (lampOrder[i] ? lamp.set(...lampOrder[i].at.toArray(), lampOrder[i].power * 3.2) : lamp.set(0, 0, 0, 0)));
    }

    line.visible = view.line > 0.01;
    lineMaterial.uniforms['uProgress']!.value = view.progress;
    const [base, top] = [view.cloudBase * METRE, view.cloudTop * METRE];
    clouds.uniforms['uCoverage']!.value = view.clouds;
    air.uniforms['uCloudy']!.value = view.clouds > 0.01;
    clouds.uniforms['uBase']!.value = base;
    clouds.uniforms['uTop']!.value = top;
    shared.uCloudFloor.value = base;
    shared.uCloudShade.value = Math.min(0.8, view.clouds * 1.2);
    print.uniforms['uFrame']!.value = frame++ % 97;

    // The sky only changes with the hour.
    if (view.hour !== skyHour) draw(sky.scene, skyTarget);
    skyHour = view.hour;
    castShadows(above);
    shared.uEye.value.copy(camera.position);
    for (const { offset, origin, meshes, geometry, far } of sites) {
      offset.value.set(origin[0] - camera.position.x, origin[1] - camera.position.y, origin[2] - camera.position.z);
      const away = offset.value.length();
      meshes[0].visible = away < siteReach;
      meshes[0].geometry = away > 0.45 ? far : geometry;
    }
    land.update(camera.position, frustum);
    renderer.setRenderTarget(sceneTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, false);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    renderer.render(world, camera);
    contact.uniforms['uLens']!.value = 0.5 / Math.tan((camera.fov * Math.PI) / 360);
    draw(contact.scene, contactTarget);
    if (view.clouds > 0.01) draw(clouds.scene, cloudTarget);
    draw(air.scene, linearTarget);
    draw(quarter.scene, glareTarget);
    draw(print.scene, null);
  };

  return {
    terrain,
    camera,
    path,
    render,
    resize,
    pointAt,
    /** Trades sharpness for smoothness. Returns false once there is nothing left to give. */
    lowerQuality(share: number): boolean {
      if (ratio <= 0.6) return false;
      ratio = Math.max(0.6, ratio * share);
      resize();
      return true;
    },
    dispose() {
      for (const thing of made.reverse()) thing.dispose();
    },
  };
}

export type Engine = Awaited<ReturnType<typeof createEngine>>;
