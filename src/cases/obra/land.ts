import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DataTexture, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight,
  InstancedMesh, LinearFilter, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, RGBAFormat, Scene,
  ShaderMaterial, SphereGeometry, Vector3, Vector4, type IUniform, type Material, type Texture,
} from "three";
import { boulderGeometry, bunch, patch, type Fabrics } from "./kit";
import { flowOf, heightAt, SCENERY, soft, step, TO_WATER, toWater, WATER, type Lie } from "./places";
import { bananaCrown, branchPicture, broadCrown, frondPicture, leafPicture, PALM, palmCrown, palmShape, pineCrown, pineShape, standing, treeShape, trunk, veinPicture } from "./plants";
import type { Steps } from "./steps";
import { lightAt, shapeOf, type Scene as Shown, type View } from "./view";
import { awayFrom, dice } from "./wall";

const FIELD = 60;
/** Metres from the middle to the end of the ground. */
const EDGE = 125;
/** Points of the picture of the shadows that nobody sees. */
const SPARE = 16;

/** Metres from the walls. */
const SKY = /* glsl */ `
uniform sampler2D mountains;
uniform vec3 sunDir, sunColour, skyColour, mistColour, blue;
uniform float night, time, mist, clouds, peaks;
varying vec3 vRay;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
float cloudAt(vec2 p) { return soft(p) * 0.5 + soft(p * 2.17 + 4.0) * 0.26 + soft(p * 4.9 + 9.0) * 0.14 + soft(p * 11.3) * 0.07 + soft(p * 23.0) * 0.03; }
void main() {
  vec3 d = normalize(vRay);
  float turn = atan(d.x, -d.z) / 6.2831853 + 0.5, up = max(d.y, 0.0);
  float toSun = max(dot(normalize(d), normalize(vec3(sunDir.x, max(sunDir.y, 0.1), sunDir.z))), 0.0);
  float warm = pow(max(dot(normalize(d * vec3(1.0, 0.3, 1.0)), normalize(vec3(sunDir.x, 0.05, sunDir.z))), 0.0), 3.0);
  vec3 high = skyColour * blue, low = mix(skyColour * vec3(0.7, 0.86, 1.0), sunColour * 0.32, 0.16 + 0.5 * warm);
  vec3 air = mix(low, high * vec3(0.72, 0.9, 1.1), pow(smoothstep(0.0, 0.5, up), 0.62));
  air += sunColour * (pow(toSun, 90.0) * 0.5 + pow(toSun, 8.0) * 0.09) * (1.0 - night);
  vec2 drift = d.xz / (up + 0.13) * 1.05 + time * 0.004;
  float cloud = cloudAt(drift) + clouds * 0.16, thick = smoothstep(0.52, 0.66, cloud);
  float lit = clamp((cloud - clouds * 0.16 - cloudAt(drift + sunDir.xz * 0.16)) * 3.2 + 0.62, 0.0, 1.0);
  air = mix(air, mix(skyColour * 0.42, sunColour * 0.34 + skyColour * 0.36, lit), thick * 0.92 * smoothstep(0.015, 0.16, up));
  vec2 cell = vec2(turn * 6.2832, d.y) * 150.0, box = floor(cell);
  vec2 place = 0.3 + 0.4 * vec2(hash(box + 3.0), hash(box + 11.0));
  float bright = pow(hash(box + 7.0), 4.0);
  float river = exp(-pow((d.y - 0.5 - 0.5 * sin(turn * 6.28 + 1.0)) * 3.0, 2.0)) * (0.4 + 0.6 * soft(vec2(turn * 60.0, d.y * 22.0)));
  float star = step(0.93 - river * 0.1, hash(box + 19.0)) * smoothstep(0.1 + 0.18 * bright, 0.0, length(fract(cell) - place)) * (0.2 + 1.2 * bright);
  vec3 dark = mix(vec3(0.05, 0.075, 0.14), vec3(0.008, 0.014, 0.045), smoothstep(0.0, 0.5, up)) + river * vec3(0.022, 0.024, 0.036) + star * vec3(0.85, 0.9, 1.0) * 1.3;
  air = mix(air, dark, night);
  vec4 photo = texture2D(mountains, vec2(turn, clamp((d.y + 0.045) / (0.045 + 0.265 * peaks), 0.004, 0.996)));
  vec3 land = photo.rgb * vec3(1.0, 1.02, 0.9);
  vec3 day = mix(land * (sunColour * 0.36 + skyColour * 0.3), low * 0.7, 0.05 + 0.13 * smoothstep(0.0, 0.25, up));
  land = mix(day, land * vec3(0.07, 0.1, 0.18) + vec3(0.004, 0.007, 0.015), night);
  vec3 all = mix(air, land, photo.a);
  // Mist lies low.
  float veil = clamp(mist * 1.3 - max(d.y - 0.02, 0.0) * 5.0 * (1.0 - mist), 0.0, 1.0);
  gl_FragColor = vec4(mix(all, mistColour, veil), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const WATER_COLOUR = /* glsl */ `
uniform vec3 sunDir, sunColour, skyColour, mistColour;
uniform float night, time, mist, near, far;
varying vec3 vAt;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
${TO_WATER}
#define river step(0.001, flow.w)
float wave(vec2 p) {
  vec2 run = river > 0.5 ? vec2(-1.1, 0.0) : vec2(0.05, -0.35);
  float big = river > 0.5 ? 0.0 : sin(p.y * 1.1 + sin(p.x * 0.3) + time * 0.9) * 0.5 + 0.5;
  return big * 0.5 + soft(p * vec2(1.1, 2.3) - run * time) * 0.6 + soft(p * vec2(2.9, 5.1) - run * time * 1.7 + 7.0) * 0.28;
}
void main() {
  vec3 ray = vAt - cameraPosition;
  float away = length(ray);
  ray /= away;
  // Along the bank, and across it.
  vec2 p = onBank(vAt.xz);
  float calm = 1.0 / (1.0 + away * 0.05);
  float here = wave(p);
  vec2 tilt = vec2(here - wave(p + vec2(0.12, 0.0)), here - wave(p + vec2(0.0, 0.12))) * 1.5 * calm;
  vec3 normal = normalize(vec3(tilt.x * flow.y + tilt.y * flow.x, 1.0, tilt.y * flow.y - tilt.x * flow.x));
  float shore = -toWater(vAt.xz);
  float deep = river > 0.5 ? smoothstep(0.0, 2.6, shore) : smoothstep(-1.5, 55.0, shore);
  vec3 shallow = river > 0.5 ? vec3(0.24, 0.42, 0.3) : vec3(0.2, 0.8, 0.7), sunk = river > 0.5 ? vec3(0.02, 0.17, 0.15) : vec3(0.0, 0.17, 0.33);
  vec3 light = sunColour * 0.26 + skyColour * 0.3;
  vec3 body = mix(shallow, sunk, pow(deep, 0.55)) * light;
  // The sand shows through the first steps of water, and light moves over it.
  if (river < 0.5) body = mix(body, vec3(0.62, 0.72, 0.52) * light * (0.85 + 0.35 * here), smoothstep(2.5, -1.5, shore) * 0.6);
  float glance = 0.03 + 0.97 * pow(1.0 - max(dot(-ray, normal), 0.0), 5.0);
  vec3 back = reflect(ray, normal);
  vec3 mirror = mix(skyColour * vec3(0.72, 0.8, 0.86), skyColour * vec3(0.2, 0.4, 0.78), smoothstep(0.0, 0.5, back.y));
  if (river > 0.5) mirror = mix(vec3(0.05, 0.085, 0.04) * light * 2.0, mirror, smoothstep(0.12, 0.42, back.y));
  vec3 colour = mix(body, mirror, min(glance, 0.75) * (river > 0.5 ? 1.0 : 0.42));
  float glint = pow(max(dot(normalize(vec3(back.x, max(back.y, 0.0), back.z)), sunDir), 0.0), 240.0);
  colour += sunColour * glint * 1.6;
  float foam;
  if (river > 0.5) {
    float rapid = smoothstep(0.42, 0.75, soft(vec2(p.x * 0.24, 3.0)));
    // White water: long threads that run down the stream, broken by finer ones.
    float thread = soft(p * vec2(1.3, 6.0) + vec2(time * 2.4, 0.0)) * 0.5 + soft(p * vec2(4.0, 15.0) + vec2(time * 4.2, 3.0)) * 0.32 + soft(p * vec2(11.0, 31.0) + vec2(time * 6.0, 8.0)) * 0.18;
    foam = smoothstep(0.54, 0.76, thread + 0.2 * rapid - 0.1) * (0.25 + 0.65 * rapid) + smoothstep(0.3, 0.0, shore) * smoothstep(0.35, 0.6, thread) * 0.5;
    // Close to the eye the foam is made of small bubbles.
    foam *= mix(smoothstep(0.25, 0.75, soft(p * vec2(17.0, 29.0) + vec2(time * 5.0, 0.0)) * 0.6 + soft(p * 47.0) * 0.4), 1.0, smoothstep(4.0, 22.0, away));
  } else {
    // The water reaches the sand about a metre and a half before the line of the bank.
    float comes = -0.9 + 0.7 * sin(time * 0.45 + p.x * 0.12) + soft(p * vec2(0.6, 1.0)) * 1.3;
    float lace = soft(p * 5.0 + time * 0.2) * 0.6 + soft(p * 13.0) * 0.4;
    foam = smoothstep(0.75, 0.0, abs(shore - comes)) * smoothstep(0.2, 0.5, lace) + smoothstep(0.35, 0.0, abs(shore - comes - 2.4)) * smoothstep(0.4, 0.65, lace) * 0.7;
    float roll = fract((shore - time * -0.55) / 7.5 + soft(vec2(p.x * 0.16, 1.0)) * 0.7);
    foam += smoothstep(0.9, 1.0, roll) * smoothstep(3.0, 6.0, shore) * smoothstep(24.0, 9.0, shore) * smoothstep(0.3, 0.55, lace);
  }
  colour = mix(colour, (sunColour * 0.3 + skyColour * 0.36), clamp(foam, 0.0, 0.9));
  colour = mix(colour, colour * vec3(0.05, 0.07, 0.13) + skyColour * glance * 0.12 + sunColour * glint * 0.5, night);
  float veil = clamp((away - near) / (far - near), 0.0, 1.0);
  gl_FragColor = vec4(mix(colour, mistColour, veil), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** One landscape around one design, ready to be shown. */
interface Field {
  group: Group;
  grass: InstancedMesh;
  blades: number;
  far: number;
  reach: number;
}

/** What every landscape uses, so that it is sent only once to the graphics card. */
function* makeStock(fabrics: Fabrics, time: IUniform<number>, detail: number) {
  const sway = { uniforms: { time }, vertexHead: "uniform float time;" };
  const leaf = (name: string, material: Material, vertex: string) => patch(material, name, { ...sway, leaf: true, vertex });
  const breeze = "transformed.xz += 0.05 * sin(time * 1.1 + position.y * 2.0 + instanceMatrix[3].x) * vec2(1.0, 0.6);";
  const card = (map: Texture) => new MeshLambertMaterial({ map, side: DoubleSide, vertexColors: true, alphaTest: 0.4 });
  const bark = (color: string) => new MeshLambertMaterial({ map: fabrics.wood, color });
  const blades = bunch(detail < 1 ? 8 : 9, { height: 1, width: 0.055, lean: 0.6, spread: 0.6, parts: detail < 1 ? 2 : 3, base: 0.6 });
  yield;
  const grass = leaf("grass", new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }), `
    float wind = sin(time * 1.5 + instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.35) * 0.6 + sin(time * 3.1 + instanceMatrix[3].x * 1.9) * 0.25;
    transformed.xz += position.y * position.y * wind * vec2(0.3, 0.18);`);
  const broad = { crowns: [1, 2, 3].map(broadCrown), leaves: leaf("leaves", card(leafPicture()), breeze), trunk: trunk(3.7, 0.19, 0.08, 0.2), bark: bark("#c3b5a2") };
  yield;
  const pine = { crowns: [4, 5].map(pineCrown), leaves: leaf("leaves", card(branchPicture()), breeze), trunk: trunk(10.6, 0.2, 0.05, 0.15), bark: bark("#c4ab98") };
  yield;
  const palm = { crowns: [6, 7].map(palmCrown), leaves: leaf("palm", card(frondPicture()), "transformed.xz += 0.02 * (position.y - 3.0) * sin(time * 1.3 + instanceMatrix[3].x + position.z) * vec2(1.0, 0.5);"), trunk: trunk(PALM.high, 0.19, 0.095, PALM.lean), bark: bark("#cfc4b4") };
  yield;
  const banana = { crowns: [bananaCrown(6)], leaves: leaf("banana", new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, color: "#5c7c2f", roughness: 0.62, map: veinPicture() }), "transformed.xz += 0.03 * position.y * sin(time * 1.2 + instanceMatrix[3].x + position.y) * vec2(1.0, 0.5);"), trunk: trunk(1.55, 0.1, 0.05, 0), bark: new MeshLambertMaterial({ color: "#6d6a3c" }) };
  yield;
  const tussock = bunch(detail < 1 ? 18 : 30, { height: 1, width: 0.03, lean: 1.0, spread: 0.13, parts: detail < 1 ? 2 : 3, base: 0.4, seed: 6 });
  yield;
  const crop = bunch(detail < 1 ? 15 : 18, { height: 0.27, width: 0.21, lean: 1.05, spread: 0.07, parts: 3, base: 0.26, seed: 14 });
  yield;
  const woods = {
    broad: { shape: standing(1.3), leaves: leaf("far", card(treeShape()), "") },
    pine: { shape: standing(0.5), leaves: leaf("far", card(pineShape()), "") },
    palm: { shape: standing(0.62), leaves: leaf("far", card(palmShape()), "") },
  };
  yield;
  // Half a tube: the plastic roof of a greenhouse.
  const tunnel = new CylinderGeometry(1, 1, 1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  const plastic = new MeshStandardMaterial({ color: "#e9ece6", roughness: 0.45, side: DoubleSide });
  const greens = leaf("grass", new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }), "");
  const pebble = new SphereGeometry(0.05, 7, 5);
  const boulder = boulderGeometry();
  const rock = new MeshStandardMaterial({ map: fabrics.rock, bumpMap: fabrics.rock, bumpScale: 4, roughness: 0.95 });
  return { blades, grass, broad, pine, palm, banana, tussock, crop, woods, tunnel, plastic, greens, pebble, boulder, rock };
}

type Stock = ReturnType<typeof makeStock> extends Generator<unknown, infer All> ? All : never;

/** The land depends on how much room the house takes, and not on its walls or its roof. */
const nameOf = ({ place, design }: Shown) => `${place} ${design.kind} ${design.size}`;

/** The shape of the ground around a house that is seen from this distance. */
export function lieOf({ design, place }: Shown, distance: number): Lie {
  const [a, b] = shapeOf(design);
  const { water, relief } = SCENERY[place];
  return { water, relief, room: Math.max(a, b) + 3.7, clear: distance * 1.3 + 7 };
}

/** The land around the house, with its mountains, plants and water, and the light of each hour. */
export class Land {
  scene = new Scene();
  private sun = new DirectionalLight("#fff", 1);
  private bounce = new Color("#e6cdac");
  private sky = new HemisphereLight("#fff", "#6b5a3a", 1);
  private built: IUniform<number> = { value: 0 };
  private uniforms: Record<string, IUniform>;
  private fog = new Fog("#fff", 24, 85);
  private flies: Points;
  private fields = new Map<string, Field>();
  private shown: Field | null = null;
  private thinned = false;
  private spare: DirectionalLight["shadow"]["map"] = null;
  private sharp: number;

  /** Makes what every landscape needs, in short steps. */
  static *start(fabrics: Fabrics, horizons: (name: string) => Texture, detail: number): Steps<Land> {
    const time = { value: 0 };
    const stock = yield* makeStock(fabrics, time, detail);
    return new Land(fabrics, horizons, detail, stock, time);
  }

  private constructor(private fabrics: Fabrics, private horizons: (name: string) => Texture, private detail: number, private stock: Stock, private time: IUniform<number>) {
    this.uniforms = {
      mountains: { value: null }, sunDir: { value: new Vector3() }, sunColour: { value: new Vector3() }, skyColour: { value: new Vector3() }, mistColour: { value: this.fog.color },
      blue: { value: new Vector3() }, clouds: { value: 0 }, peaks: { value: 1 }, night: { value: 0 }, time: this.time, mist: { value: 0 }, near: { value: 0 }, far: { value: 0 },
    };
    const dome = new Mesh(new SphereGeometry(285, 32, 20), new ShaderMaterial({
      uniforms: this.uniforms, side: BackSide, depthWrite: false, fog: false,
      vertexShader: "varying vec3 vRay; void main() { vRay = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }",
      fragmentShader: SKY,
    }));
    dome.frustumCulled = false;
    dome.renderOrder = 1; // after the ground, so that hidden sky costs nothing
    this.sun.castShadow = true;
    this.sharp = detail < 1 ? 1024 : 2048;
    this.sun.shadow.mapSize.setScalar(this.sharp);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3;
    this.sun.shadow.autoUpdate = false;
    this.scene.fog = this.fog;
    this.scene.add(dome, this.sun, this.sun.target, this.sky);

    const random = dice(8);
    const spots = new Float32Array(46 * 3);
    for (let i = 0; i < 46; i++) spots.set([(random() - 0.5) * 17, 0.3 + random() * 2.2, (random() - 0.5) * 17], i * 3);
    const cloud = new BufferGeometry();
    cloud.setAttribute("position", new BufferAttribute(spots, 3));
    this.flies = new Points(cloud, patch(new PointsMaterial({ color: "#ffe39a", size: 0.07, transparent: true, blending: AdditiveBlending, depthWrite: false }), "flies", {
      uniforms: { time: this.time },
      vertexHead: "uniform float time; varying float vLit;",
      vertex: "float own = obraHash(position.xz) * 40.0; transformed += 0.45 * vec3(sin(time * 0.5 + own), sin(time * 0.8 + own * 2.0) * 0.5, cos(time * 0.4 + own)); vLit = pow(max(0.0, sin(time * 1.3 + own * 3.0)), 3.0);",
      fragmentHead: "varying float vLit;",
      colour: "float ring = length(gl_PointCoord - 0.5); if (ring > 0.5) discard; diffuseColor.a *= vLit * smoothstep(0.5, 0.0, ring);",
    }));
    this.flies.frustumCulled = false;
    this.flies.renderOrder = 2;
    this.scene.add(this.flies);
  }

  /** The spare picture of the shadows takes the place of the real one, which stays as it is, or the other way round. */
  changeShadows() {
    const { shadow } = this.sun;
    [shadow.map, this.spare] = [this.spare, shadow.map];
    shadow.mapSize.setScalar(shadow.mapSize.x === SPARE ? this.sharp : SPARE);
    shadow.needsUpdate = true;
  }

  /** The lights that also reach the things of this layer. */
  lightLayer(layer: number) {
    for (const light of [this.sun, this.sky]) light.layers.enable(layer);
  }

  /** The land of this scene, if it is already made. */
  of(scene: Shown): Group | undefined {
    return this.fields.get(nameOf(scene))?.group;
  }

  /** Makes the land of a scene, hidden, in short steps. */
  *make(scene: Shown, distance: number): Steps {
    // The last landscapes stay, so going back to one is instant.
    if (this.fields.size > 6) this.forget();
    this.fields.set(nameOf(scene), yield* this.plant(scene, distance));
  }

  /** Changes the land for the one of this scene, which is already made. */
  show(scene: Shown) {
    const field = this.fields.get(nameOf(scene))!;
    if (field === this.shown) return;
    if (this.shown) this.shown.group.visible = false;
    field.group.visible = true;
    this.shown = field;
    const { horizon, haze, sky, peaks } = SCENERY[scene.place];
    this.uniforms.mountains!.value = this.horizons(horizon);
    this.uniforms.haze = { value: haze };
    this.uniforms.blue!.value.set(...sky.blue);
    this.uniforms.clouds!.value = sky.clouds;
    this.uniforms.peaks!.value = peaks;
    // Fewer blades of grass on a device that is late. They go now, when nobody can see it.
    if (this.thinned) field.grass.count = Math.floor(field.blades * 0.6);
    Object.assign(this.sun.shadow.camera, { left: -field.reach, right: field.reach, top: field.reach, bottom: -field.reach, near: 1, far: 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  private *plant({ design, place }: Shown, distance: number): Steps<Field> {
    const { fabrics, detail, stock } = this;
    const scenery = SCENERY[place];
    const { water, crops } = scenery;
    const group = new Group();
    const away = awayFrom(design);
    const [a, b] = shapeOf(design);
    const lie = lieOf({ design, place }, distance);
    const { room } = lie;
    const wide = room - 2.5;
    const door = design.kind === "dome" || design.kind === "oven" ? a : b;
    const rim = lie.clear + scenery.relief.from;
    const flow = { value: new Vector4(...flowOf(lie)) };
    const height = (x: number, z: number) => heightAt(lie, x, z);
    const shoreAt = (x: number, z: number) => toWater(lie, x, z);
    const sand = water?.kind === "sea";
    const shoal = water?.shoal ?? 0;

    const greenAt = (x: number, z: number) => {
      const off = away(x, z);
      const path = z > 0 ? step(1.25, 0.45, Math.abs(x + Math.sin(z * 0.55) * 0.45)) * step(door + 11, door + 3, z) : 0;
      const worn = off + (soft(x * 0.9, z * 0.9) - 0.5) * 2 + (soft(x * 3.7, z * 3.7) - 0.5) * 0.9 - path * 2.4;
      const bare = 1 - scenery.grass.cover * 0.75;
      const patchy = step(bare - 0.16, bare + 0.08, soft(x * 0.45 + 4, z * 0.45) * 0.8 + 0.2);
      const shore = shoreAt(x, z) + (soft(x * 0.8 + 9, z * 0.8) - 0.5) * 2;
      return step(0.75, 1.9, worn) * patchy * (sand ? step(shoal, shoal + 6, shore) : step(shoal * 0.5, shoal, shore));
    };
    // Beds of vegetables start after the yard of the house, and leave a path to the door.
    const cropAt = (x: number, z: number) => (crops ? step(room + 0.2, room + 0.9, Math.max(Math.abs(x) * 0.95, Math.abs(z))) * (z > 0 ? step(0.9, 1.4, Math.abs(x)) : 1) : 0);

    // Red: how green the ground is. Green: how much light reaches it next to the wall. Blue: beds, or the stones of a river.
    const cells = detail < 1 ? 192 : 320;
    const known = new Uint8Array(cells * cells * 4);
    for (let j = 0; j < cells; j++) {
      yield;
      for (let i = 0; i < cells; i++) {
        const [x, z] = [((i + 0.5) / cells - 0.5) * FIELD, ((j + 0.5) / cells - 0.5) * FIELD];
        const bed = cropAt(x, z);
        const stony = water && !sand ? step(shoal, shoal * 0.3, shoreAt(x, z) + (soft(x * 0.7, z * 0.7) - 0.5) * 1.6) : bed;
        known.set([greenAt(x, z) * (1 - bed) * 255, (1 - 0.6 * Math.exp(-Math.max(0, away(x, z) - 0.25) / 0.4)) * 255, stony * 255, 255], (j * cells + i) * 4);
      }
    }
    const mask = new DataTexture(known, cells, cells, RGBAFormat);
    mask.magFilter = mask.minFilter = LinearFilter;
    mask.needsUpdate = true;

    const parts = detail < 1 ? 140 : 200;
    const ground = new PlaneGeometry(EDGE * 2, EDGE * 2, parts, parts).rotateX(-Math.PI / 2);
    const at = ground.getAttribute("position");
    const uv = ground.getAttribute("uv");
    for (let i = 0; i < at.count; i++) {
      if (i % 400 === 0) yield;
      // Smaller squares near the house.
      const [x, z] = [at.getX(i), at.getZ(i)].map((v) => Math.sign(v) * (Math.abs(v) / EDGE) ** 1.7 * EDGE);
      at.setXYZ(i, x!, height(x!, z!), z!);
      uv.setXY(i, x!, z!);
    }
    yield;
    ground.computeVertexNormals();
    yield;
    const { hue, strong, light, tall } = scenery.grass;
    const lawn = new Color().setHSL(hue, strong * 0.8, light * 2.1);
    const earth = new Mesh(ground, patch(new MeshStandardMaterial({ map: fabrics.soil, bumpMap: fabrics.soil, bumpScale: sand ? 1.2 : 3, roughness: 1, color: scenery.soil }), "ground", {
      uniforms: { mask: { value: mask }, grass: { value: fabrics.grass }, stones: { value: fabrics.rock }, built: this.built, lawnTint: { value: lawn }, kind: { value: sand ? 2 : crops ? 1 : 0 }, flow, forest: { value: new Color(scenery.woods.floor) }, edges: { value: new Vector3(shoal, rim, scenery.grass.cover) } },
      fragmentHead: `uniform sampler2D mask, grass, stones; uniform float built, kind; uniform vec3 lawnTint, forest, edges; varying vec3 vField;${TO_WATER}`,
      vertexHead: "varying vec3 vField;",
      vertex: "vField = position;",
      colour: `
        vec4 known = texture2D(mask, vField.xz / ${FIELD.toFixed(1)} + 0.5);
        // Farther away than the map of the ground, the same rules in short.
        float bank = toWater(vField.xz) + (obraSoft(vField.xz * 0.7) - 0.5) * 1.6;
        vec4 beyond = kind > 0.5 && kind < 1.5 ? vec4(0.0, 1.0, 1.0, 1.0) : vec4(smoothstep(edges.x * 0.5, edges.x + (kind > 1.5 ? 6.0 : 0.0), bank) * min(1.0, edges.z), 1.0, kind > 1.5 ? 0.0 : smoothstep(edges.x, edges.x * 0.3, bank), 1.0);
        known = mix(known, beyond, smoothstep(${(FIELD / 2 - 5).toFixed(1)}, ${(FIELD / 2 - 1).toFixed(1)}, max(abs(vField.x), abs(vField.z))));
        vec3 lawn = mix(texture2D(grass, vField.xz * 0.61).rgb, texture2D(grass, mat2(0.8, 0.6, -0.6, 0.8) * vField.xz * 0.37).rgb, 0.5);
        lawn = mix(lawn, vec3(dot(lawn, vec3(0.35, 0.5, 0.15))) * lawnTint * 2.6, 0.72) * (0.75 + 0.5 * obraSoft(vField.xz * 0.9)) * (0.8 + 0.4 * obraSoft(vField.xz * 0.22));
        if (kind > 1.5) {
          float grain = dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2));
          vec3 sandy = vec3(0.72, 0.565, 0.385) * (0.82 + grain * 0.8) * (0.92 + 0.16 * obraSoft(vField.xz * vec2(0.7, 2.6)));
          diffuseColor.rgb = sandy * mix(0.5, 1.0, smoothstep(${WATER.toFixed(2)} + 0.02, ${WATER.toFixed(2)} + 0.24, vField.y + 0.06 * obraSoft(vField.xz)));
        } else {
          diffuseColor.rgb *= vec3(1.12, 0.92, 0.76) * (0.72 + 0.5 * obraSoft(vField.xz * 0.55));
          if (kind > 0.5) {
            float furrow = sin(vField.x * 8.9760) * 0.5 + 0.5;
            diffuseColor.rgb *= mix(1.0, 0.42 + 0.5 * furrow, known.b);
          } else {
            vec3 cobble = texture2D(stones, vField.xz * 0.9).rgb * (0.62 + 0.5 * obraSoft(vField.xz * 5.0)) * vec3(0.92, 0.88, 0.8);
            diffuseColor.rgb = mix(diffuseColor.rgb, cobble, known.b * 0.85) * mix(0.55, 1.0, smoothstep(${WATER.toFixed(2)}, ${WATER.toFixed(2)} + 0.13, vField.y));
          }
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, lawn, known.r) * mix(1.0, known.g, built);
        float wooded = smoothstep(edges.y - 5.0, edges.y + 5.0, length(vField.xz) + (obraSoft(vField.xz * 0.14) - 0.5) * 12.0) * smoothstep(edges.x, edges.x + 5.0, bank);
        diffuseColor.rgb = mix(diffuseColor.rgb, forest * (0.55 + 0.9 * obraSoft(vField.xz * 0.5)), wooded * 0.9);`,
    }));
    earth.receiveShadow = true;
    group.add(earth);

    if (water) {
      const surface = new Mesh(new PlaneGeometry(sand ? 560 : EDGE * 2, sand ? 560 : 26).rotateX(-Math.PI / 2).translate(0, WATER, sand ? 0 : flow.value.z).rotateY(water.side), new ShaderMaterial({
        uniforms: { ...this.uniforms, flow },
        vertexShader: "varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }",
        fragmentShader: WATER_COLOUR,
      }));
      group.add(surface);
    }

    const random = dice(21);
    const colour = new Color();
    const matrix = new Matrix4();
    const set = (mesh: InstancedMesh, i: number, x: number, z: number, y: number, size: [number, number, number], turn = random() * 6.3) =>
      mesh.setMatrixAt(i, matrix.makeRotationY(turn).scale(new Vector3(...size)).setPosition(x, height(x, z) + y, z));
    const add = (...meshes: InstancedMesh[]) => {
      for (const mesh of meshes) mesh.frustumCulled = false;
      group.add(...meshes);
    };

    // Grass: thicker near the camera, and only where the ground is green.
    const { tussock } = scenery.grass;
    const close = distance + (tussock ? 9 : 5);
    const tufts: { x: number; z: number; size: number }[] = [];
    const wanted = Math.round((detail < 1 ? 6200 : 19_000) * (crops || sand ? 0.55 : tussock ? (detail < 1 ? 0.95 : 0.62) : 1));
    for (let tries = 0; tufts.length < wanted && tries < wanted * 4; tries++) {
      if (tries % 200 === 0) yield;
      const q = Math.sqrt(random()) ** 1.25 * close;
      const turn = random() * Math.PI * 2;
      const [x, z] = [Math.cos(turn) * q, Math.sin(turn) * q];
      const green = greenAt(x, z) * (1 - cropAt(x, z));
      if (random() < green * 1.05 - 0.05) tufts.push({ x, z, size: (0.45 + 0.75 * random()) * (0.55 + 0.45 * green) * (0.7 + 0.75 * soft(x * 0.6, z * 0.6)) });
    }
    const grass = new InstancedMesh(tussock ? stock.tussock : stock.blades, stock.grass, tufts.length);
    for (const [i, { x, z, size }] of tufts.entries()) {
      if (i % 200 === 0) yield;
      set(grass, i, x, z, -0.01, tussock ? [tall * size * 1.5, tall * size * 1.1, tall * size * 1.5] : [0.3, tall * size * (1 + 0.5 * step(close * 0.4, close, Math.hypot(x, z))), 0.3]);
      const dry = soft(x * 0.22, z * 0.22);
      grass.setColorAt(i, colour.setHSL(hue + 0.035 * (0.5 - dry) - random() * 0.045, strong * (0.85 + random() * 0.4), light * (0.75 + random() * 0.65 + dry * 0.3)));
    }
    grass.receiveShadow = true;
    add(grass);

    // Small stones where the ground is bare.
    const pebbles = new InstancedMesh(stock.pebble, stock.rock, sand ? 60 : 220);
    yield;
    for (let i = 0; i < pebbles.count; i++) {
      const [q, turn] = [wide * 0.8 + random() * 6, random() * Math.PI * 2];
      const [x, z] = [Math.cos(turn) * q, Math.sin(turn) * q];
      const size = away(x, z) < 0.4 || greenAt(x, z) > 0.8 ? 0 : 0.25 + random() ** 3 * 1.5;
      set(pebbles, i, x, z, 0, [size * 1.3, size * 0.7, size]);
      pebbles.setColorAt(i, colour.set(sand ? "#d8c9b0" : "#a4937c").multiplyScalar(0.7 + random() * 0.5));
    }
    pebbles.receiveShadow = true;
    add(pebbles);

    if (scenery.boulders) {
      const boulders = new InstancedMesh(stock.boulder, stock.rock, scenery.boulders);
      for (let i = 0; i < boulders.count; i++) {
        yield;
        let [x, z] = [0, 0];
        const beside = water && random() < 0.85;
        const [sin, cos, middle, half] = flow.value.toArray();
        for (let tries = 0; tries < 40; tries++) {
          if (beside) {
            // On both banks, and some of them in the stream.
            const [along, across] = [(random() - 0.5) * 58, middle + (random() - 0.5) * 2 * (half + shoal * 0.8 + 2)];
            [x, z] = [along * cos + across * sin, across * cos - along * sin];
          } else [x, z] = [(random() - 0.5) * 26, (random() - 0.5) * 26];
          const shore = shoreAt(x, z);
          if (away(x, z) > 3 && (!beside || (sand ? Math.abs(shore) < 1.5 && Math.hypot(x, z) > room + 5 : shore < shoal * 0.8 && (shore > -0.9 || random() < 0.45)))) break;
        }
        const size = (0.28 + random() ** 3 * 1.9) * (beside ? 1 : 0.6);
        set(boulders, i, x, z, size * 0.08, [size * (0.9 + random() * 0.6), size * (0.6 + random() * 0.5), size]);
        boulders.setColorAt(i, colour.set(scenery.stones[i % scenery.stones.length]!).multiplyScalar(0.75 + random() * 0.4));
      }
      boulders.castShadow = boulders.receiveShadow = true;
      add(boulders);
    }

    if (crops) {
      const places: [number, number, number][] = [];
      const [across, along] = [0.7, detail < 1 ? 0.62 : 0.46];
      for (let x = -24.5; x < 25; x += across) {
        yield;
        for (let z = -25; z < 25; z += along) if (cropAt(x, z) > 0.6) places.push([x + 0.175, z + (random() - 0.5) * 0.12, Math.floor((x + 40) / 11.2) + 3 * Math.floor((z + 50) / 11)]);
      }
      const beds = new InstancedMesh(stock.crop, stock.greens, places.length);
      // Each plot has its own vegetable: cabbage, potato, garlic, lettuce, beans.
      const plots = [[0.27, 0.6, 0.15, 1.5, 1], [0.28, 0.58, 0.1, 1.7, 1.3], [0.31, 0.32, 0.16, 1, 1.5], [0.26, 0.6, 0.145, 1.45, 0.95], [0.28, 0.6, 0.12, 1.6, 1.15]];
      for (const [i, [x, z, plot]] of places.entries()) {
        if (i % 200 === 0) yield;
        const [h, s, l, w, t] = plots[(plot * 7) % plots.length]!;
        const size = 0.85 + random() * 0.35;
        set(beds, i, x, z, 0, [w! * size, t! * size, w! * size]);
        beds.setColorAt(i, colour.setHSL(h!, s!, l! * (0.8 + random() * 0.4)));
      }
      beds.receiveShadow = true;
      add(beds);
    }

    const { pines, broad, palms, bananas } = scenery;
    const grow = function* (kind: typeof stock.broad, count: number, where: (i: number) => [x: number, z: number, size: number], tint: (colour: Color) => void, shade = false, sunk = 0): Steps {
      if (!count) return;
      const spots = Array.from({ length: count }, (_, i) => where(i)).filter(([x, z]) => shoreAt(x, z) > 0.8);
      const trunks = new InstancedMesh(kind.trunk, kind.bark, spots.length);
      const tops = kind.crowns.map((crown, k) => new InstancedMesh(crown, kind.leaves, Math.ceil((spots.length - k) / kind.crowns.length)));
      yield;
      for (const [i, [x, z, size]] of spots.entries()) {
        if (i % 100 === 0) yield;
        const [mesh, slot] = [tops[i % tops.length], Math.floor(i / tops.length)];
        set(mesh!, slot, x, z, -0.05 - sunk * size, [size, size * (0.9 + random() * 0.25), size]);
        mesh!.setColorAt(slot, (tint(colour), colour));
        trunks.setMatrixAt(i, matrix);
      }
      for (const mesh of [trunks, ...tops]) mesh.castShadow = shade;
      add(trunks, ...tops);
    };
    const amount = 0.55 + 0.45 * detail;
    const ring = (count: number, from: number, deep: number, size: number, less: number) => (i: number): [number, number, number] => {
      const turn = ((i + random() * 0.8) / count) * Math.PI * 2;
      const q = distance * 1.4 + from + random() ** 0.7 * deep;
      return [Math.sin(turn) * q, Math.cos(turn) * q, size * (0.75 + random() * 0.5) * (i % 3 ? 1 : less)];
    };
    const [manyPines, manyBroad] = [Math.round(pines * amount * 1.4), Math.round(broad * amount * 1.7)];
    const [hue2, strong2, light2] = scenery.woods.tint;
    const leafy = (more: number) => (c: Color) => { c.setHSL(hue2 + (random() - 0.5) * 0.05, strong2 + 0.04, light2 * more * (0.8 + random() * 0.4)); };
    const deep = Math.max(6, scenery.relief.from + 6);
    yield* grow(stock.pine, manyPines, ring(manyPines, 0, deep, 1, 0.6), leafy(1.35));
    yield* grow(stock.broad, manyBroad, ring(manyBroad, 0, deep, 1.05, 0.6), leafy(1.3));
    // Not between the camera and the house.
    const aside = (from: number, to: number): [number, number] => {
      const q = from + random() * (to - from);
      const turn = q < distance * 1.25 ? 1.15 + random() * (Math.PI * 2 - 2.3) : random() * Math.PI * 2;
      return [Math.sin(turn) * q, Math.cos(turn) * q];
    };
    yield* grow(stock.pine, scenery.young, () => [...aside(room + 6, rim), 0.24 + random() * 0.28], leafy(1.45), false, 4.2);
    // The forest covers the hills, and its first bushes come down to the meadow.
    const { kind, cover, tall: canopy } = scenery.woods;
    const { shape, leaves } = stock.woods[kind];
    const wood = new InstancedMesh(shape, leaves, Math.round(1300 + 3400 * detail));
    const mixed = new InstancedMesh(stock.woods.broad.shape, stock.woods.broad.leaves, Math.round(260 + 500 * detail));
    for (const [mesh, high, last] of [[wood, canopy, EDGE - 8], [mixed, kind === "pine" ? 2 : 3.4, rim + 34]] as const) {
      let i = 0;
      for (let tries = 0; i < mesh.count && tries < mesh.count * 4; tries++) {
        if (tries % 200 === 0) yield;
        const [turn, q] = [random() * Math.PI * 2, rim - 3 + random() ** 0.8 * (last - rim + 3)];
        const [x, z] = [Math.sin(turn) * q, Math.cos(turn) * q];
        if (shoreAt(x, z) < shoal + 1 || soft(x * 0.07 + 3, z * 0.07) > cover * 0.62 + 0.3 * step(rim, rim + 30, q)) continue;
        // Farther trees are larger, so that fewer of them close the forest.
        const size = high * (0.65 + random() * 0.6) * (1 + 0.35 * step(rim, EDGE, q));
        set(mesh, i, x, z, -0.4, [size, size, size]);
        mesh.setColorAt(i++, colour.setHSL(hue2 + (random() - 0.5) * 0.05, strong2, light2 * (0.7 + random() * 0.6)));
      }
      mesh.count = i;
    }
    add(wood, mixed);
    // Greenhouses, and rows of cypress that keep the wind from the fields.
    if (crops) {
      const tunnels = new InstancedMesh(stock.tunnel, stock.plastic, 21);
      const windbreak = new InstancedMesh(stock.woods.broad.shape, stock.woods.broad.leaves, 66);
      for (let i = 0; i < tunnels.count; i++) {
        const [turn, q] = [0.9 + Math.floor(i / 3) * 0.86, rim + 1 + (Math.floor(i / 3) % 2) * 9];
        set(tunnels, i, Math.sin(turn) * q + ((i % 3) - 1) * 5.2 * Math.cos(turn), Math.cos(turn) * q - ((i % 3) - 1) * 5.2 * Math.sin(turn), -0.1, [15, 2.7, 2.5], turn + Math.PI / 2);
      }
      for (let i = 0; i < windbreak.count; i++) {
        const [turn, q] = [0.7 + Math.floor(i / 11) * 1.03 + (i % 11) * 0.034, rim - 7 + (Math.floor(i / 11) % 3) * 5];
        const size = 4.5 + random() * 2;
        set(windbreak, i, Math.sin(turn) * q, Math.cos(turn) * q, -0.2, [size * 0.24, size, size * 0.24]);
        windbreak.setColorAt(i, colour.setHSL(0.27, 0.24, 0.26 + random() * 0.08));
      }
      add(tunnels, windbreak);
    }
    // A few pines stand near the house, where their shadow reaches it.
    if (pines > 8) yield* grow(stock.pine, 4, (i) => { const [turn, q] = [[2.3, 3.0, 3.9, 4.6][i], room + 2.4 + (i % 2) * 2.2]; return [Math.sin(turn!) * q, Math.cos(turn!) * q, 0.62 + random() * 0.2]; }, leafy(1.5), true);
    const tops = [2.0, 2.35, 2.6, 3.5, 3.75, 4.3, 4.55, 1.8, 3.05];
    yield* grow(stock.banana, bananas, (i) => { const q = wide + 3.2 + ((i * 1.7) % 2.6); return [Math.sin(tops[i]!) * q, Math.cos(tops[i]!) * q, (0.95 + random() * 0.45) * Math.min(1, 0.55 + wide * 0.1)]; }, (c) => c.setScalar(0.85 + random() * 0.3), true);
    yield* grow(stock.palm, palms, (i) => {
      if (i < 6) { const [turn, q] = [[2.05, 4.15, 2.5, 3.75, 1.7, 4.6][i], room + 0.6 + (i % 3) * 1.1]; return [Math.sin(turn!) * q, Math.cos(turn!) * q, 0.85 + random() * 0.3]; }
      return [...aside(room + 3, rim + 8), 1.15 + random() * 0.55];
    }, (c) => c.setHSL(0.19 + random() * 0.04, 0.26, 0.25 + random() * 0.14), true);

    group.visible = false;
    this.scene.add(group);
    return { group, grass, blades: grass.count, far: distance, reach: wide + 3.4 };
  }

  /** The next landscapes will have fewer blades of grass, for a device that is late. */
  thin() {
    this.thinned = true;
  }

  update(view: View, seconds: number, moved: boolean) {
    const { sun, colour, sky, night } = lightAt(view.hour);
    this.time.value = seconds;
    this.built.value = Math.min(1, view.footing);
    const { sunDir, sunColour, skyColour, near, far, mist } = this.uniforms;
    if (moved || sunDir!.value.distanceTo(new Vector3(...sun)) > 0.02) {
      this.sun.shadow.needsUpdate = true;
      sunDir!.value.set(...sun);
    }
    sunColour!.value.set(...colour);
    skyColour!.value.set(...sky);
    this.uniforms.night!.value = night;
    this.sun.position.copy(sunDir!.value).multiplyScalar(28);
    this.sun.color.setRGB(...colour).multiplyScalar(1 / 3);
    this.sun.intensity = 6.4 - 4.2 * night;
    this.sky.color.setRGB(...sky);
    this.sky.groundColor.setRGB(0.3 * colour[0] / 3, 0.23 * colour[1] / 3, 0.14 * colour[2] / 3);
    // In a room the light comes back from the floor and the walls.
    const inside = view.tour?.inside ?? 0;
    this.sky.groundColor.lerp(this.bounce, inside * (1 - 0.75 * night));
    this.sky.intensity = (1.8 - 0.35 * night) * (1 + (0.35 - 0.7 * night) * inside);

    const haze = this.uniforms.haze!.value * (1 - night * 0.6);
    const { far: distance } = this.shown!;
    this.fog.near = near!.value = distance * 1.3;
    this.fog.far = far!.value = distance * 1.3 + 270 - 235 * Math.sqrt(Math.min(1, haze * 1.6));
    mist!.value = haze * 0.62;
    this.fog.color.setRGB(0.12 * colour[0] + sky[0] * 0.2, 0.135 * colour[1] + sky[1] * 0.23, 0.12 * colour[2] + sky[2] * 0.3).lerp(new Color(0.014, 0.021, 0.04), night);
    (this.flies.material as PointsMaterial).opacity = Math.max(0, (night - 0.4) / 0.6);
    this.flies.visible = night > 0.4;
  }

  /** Lets go of every landscape that is not on the screen. */
  private forget() {
    for (const [name, field] of this.fields) {
      if (field === this.shown) continue;
      this.fields.delete(name);
      field.group.removeFromParent();
      const own = new Set<Material>();
      field.group.traverse((object) => {
        if (object instanceof InstancedMesh) object.dispose(); // its shape and material are of every landscape
        else if (object instanceof Mesh) {
          object.geometry.dispose();
          own.add(object.material);
        }
      });
      for (const material of own) material.dispose();
    }
  }

  destroy() {
    this.shown = null;
    this.forget();
    this.spare?.dispose();
  }
}
