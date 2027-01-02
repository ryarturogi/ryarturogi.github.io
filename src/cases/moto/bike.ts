import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RAD, belt, disc, loft, mudguard, plate, rounded, surface, tube, turned, type P3 } from './shapes';
import { casting, dial, engineSize, engraved, leather, numberPlate, tankPaint, tread, tyreLetters, wear } from './textures';

/**
 * A black Softail Slim with high handlebars, crash bar and backrest. Everything is in metres, read from its side view:
 * 1.635 between axles and 16 inch tyres at both ends. It wears the crest of the club, not the badge of the factory.
 * x points to the front, y up, and z to its right side.
 */
const REAR: P3 = [-0.8, 0.318, 0];
const FRONT: P3 = [0.835, 0.318, 0];
const CRANK = [0.098, 0.305] as const;
const LAMP: P3 = [0.605, 0.925, 0];
const BLACK = '#050506';
const SIDES = [1, -1] as const;

interface Place { at?: P3; turn?: P3; size?: number | P3 }
type Skin = THREE.Material | THREE.Material[];
function put<T extends THREE.Object3D>(object: T, { at, turn, size }: Place = {}) {
  if (at) object.position.set(...at);
  if (turn) object.rotation.set(...turn);
  if (size) typeof size === 'number' ? object.scale.setScalar(size) : object.scale.set(...size);
  return object;
}
const group = (place: Place, ...parts: THREE.Object3D[]) => put(new THREE.Group(), place).add(...parts);
function mesh(geometry: THREE.BufferGeometry, skin: Skin, place?: Place) {
  const made = put(new THREE.Mesh(geometry, skin), place);
  made.castShadow = true;
  return made;
}
const box = (w: number, h: number, d: number, r: number, skin: Skin, place?: Place) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), skin, place);
function bar(a: P3, b: P3, r: number, skin: Skin, r2 = r) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const way = to.clone().sub(from);
  const made = mesh(new THREE.CylinderGeometry(r2, r, way.length(), 22), skin);
  made.position.copy(from.add(to).multiplyScalar(0.5));
  made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  return made;
}
function many(geometry: THREE.BufferGeometry, skin: Skin, places: THREE.Matrix4[]) {
  const made = new THREE.InstancedMesh(geometry, skin, places.length);
  places.forEach((place, i) => made.setMatrixAt(i, place));
  made.computeBoundingSphere();
  made.castShadow = true;
  return made;
}
const ring = (radius: number, thick: number) => new THREE.TorusGeometry(radius, thick, 12, 64);
const flip = (points: P3[]) => points.map(([x, y, z]): P3 => [x, y, -z]);

function skins(crest: THREE.Texture) {
  const [worn, grain, hide] = [wear(), casting(), leather()];
  const coat = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
  const flat = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const lacquer = { metalness: 0, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03 };
  const cover = engraved('AMAZONAS RC', 'DESDE 2007');
  const polished = flat({ color: '#cfccd2', metalness: 1, roughness: 0.24, roughnessMap: worn });
  const black = coat({ color: '#0a090b', metalness: 0.6, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.16 });
  return {
    polished, black,
    paint: coat({ color: BLACK, side: THREE.DoubleSide, ...lacquer }),
    tank: coat({ map: tankPaint(BLACK, crest.image as HTMLImageElement), ...lacquer }),
    chrome: flat({ color: '#f1eef2', metalness: 1, roughness: 0.09, roughnessMap: worn }),
    aluminium: flat({ color: '#9c989f', metalness: 1, roughness: 0.42, normalMap: grain, normalScale: new THREE.Vector2(0.35, 0.35) }),
    wrinkled: flat({ color: '#121013', metalness: 0.55, roughness: 0.62, normalMap: grain, normalScale: new THREE.Vector2(0.4, 0.4) }),
    pipe: coat({ color: '#dcd8de', metalness: 1, roughness: 0.12, roughnessMap: worn }),
    rubber: flat({ color: '#151315', roughness: 0.74, side: THREE.DoubleSide }),
    tyre: flat({ color: '#1b191b', roughness: 0.66, bumpMap: tread(), bumpScale: 5, side: THREE.DoubleSide }),
    letters: flat({ color: '#5f585c', alphaMap: tyreLetters('AMAZONAS RC'), transparent: true, roughness: 0.8, depthWrite: false }),
    cover: flat({ map: cover, bumpMap: cover, bumpScale: 1.4, metalness: 1, roughness: 0.26 }),
    leather: coat({ color: '#0e0b0c', roughness: 0.52, normalMap: hide, normalScale: new THREE.Vector2(0.7, 0.7), sheen: 0.4, sheenRoughness: 0.5 }),
    size: flat({ map: engineSize('103'), transparent: true, metalness: 0.9, roughness: 0.3 }),
    dial: coat({ map: dial(), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.02 }),
    amber: coat({ color: '#ff7a08', emissive: '#ff5a00', emissiveIntensity: 0.16, roughness: 0.25, clearcoat: 1 }),
    brake: flat({ color: '#8d8a90', metalness: 1, roughness: 0.32 }),
    glass: coat({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.02, clearcoat: 1 }),
    mirror: flat({ color: '#ffffff', metalness: 1, roughness: 0.02, side: THREE.DoubleSide }),
    dark: flat({ color: '#020202', roughness: 1, side: THREE.DoubleSide }),
    number: coat({ map: numberPlate('AMAZONAS', 'RC · 2007'), roughness: 0.45, clearcoat: 0.5 }),
    stop: flat({ color: '#3a0008', emissive: '#ff0016', emissiveIntensity: 0.9 }),
  };
}
type Skins = ReturnType<typeof skins>;

const bolts = (m: Skins, z: number, points: [number, number][]) =>
  many(new THREE.CylinderGeometry(0.0065, 0.0072, 0.008, 6).rotateX(Math.PI / 2), m.chrome, points.map(([x, y], i) => new THREE.Matrix4().makeRotationZ(i * 0.7).setPosition(x, y, z)));

function wheel(m: Skins, at: P3, half: number, side: number) {
  const [R, rim] = [0.318, 0.216];
  const tall = R - rim;
  const tyre = Array.from({ length: 45 }, (_, i): [number, number] => {
    const a = (-132 + 6 * i) * RAD;
    const s = Math.sin(a);
    return [R - tall / 2 + (tall / 2) * Math.cos(a), half * Math.sign(s) * Math.abs(s) ** 0.85];
  });
  // A strip on the side of the tyre, just outside the rubber, for the letters.
  const strip = Array.from({ length: 9 }, (_, i): [number, number] => {
    const a = (70 + i * 4.6) * RAD;
    return [R - tall / 2 + (tall / 2) * Math.cos(a), half * Math.sin(a) ** 0.85 + 0.0008];
  });
  const w = half * 0.82;
  const right: [number, number][] = [[-0.018, 0.4], [-0.004, 0.6], [0.006, 0.88], [0.018, 0.94], [0.014, 1]];
  const edge = [...right.toReversed().map(([r, z]) => [r, -z] as const), [-0.02, 0] as const, ...right].map(([r, z]): [number, number] => [rim + r, z * w]);
  const hub: [number, number][] = [[0, -0.075], [0.028, -0.075], [0.03, -0.06], [0.055, -0.056], [0.057, -0.048], [0.034, -0.042], [0.026, 0], [0.034, 0.042], [0.057, 0.048], [0.055, 0.056], [0.03, 0.06], [0.028, 0.075], [0, 0.075]];
  // Crossed spokes, changing side and direction like those of a real wheel.
  const [spokes, nipples]: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []];
  for (let i = 0; i < 48; i++) {
    const z = i % 2 ? 1 : -1;
    const cross = (Math.floor(i / 2) % 2 ? 1 : -1) * 52 * RAD;
    const a = (i / 48) * Math.PI * 2;
    const A = new THREE.Vector3(Math.cos(a + cross) * 0.05, Math.sin(a + cross) * 0.05, z * 0.05);
    const B = new THREE.Vector3(Math.cos(a) * (rim - 0.018), Math.sin(a) * (rim - 0.018), z * 0.012);
    const way = B.clone().sub(A);
    const length = way.length();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
    spokes.push(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), turn, new THREE.Vector3(1, length, 1)));
    nipples.push(new THREE.Matrix4().compose(B.clone().addScaledVector(way, -0.01), turn, new THREE.Vector3(1, 1, 1)));
  }
  return group({ at },
    group({ turn: [Math.PI / 2, 0, 0] }, mesh(turned(tyre, 128), m.tyre), mesh(turned(strip, 128), m.letters), mesh(turned(edge, 96), m.paint), mesh(turned(hub, 48), m.black)),
    many(new THREE.CylinderGeometry(0.0021, 0.0021, 1, 8), m.chrome, spokes),
    many(new THREE.CylinderGeometry(0.0036, 0.0036, 0.02, 8), m.polished, nipples),
    mesh(plate(disc(0.142, 0.07, [[0.128, 26, 0.0045], [0.112, 26, 0.0045], [0.096, 20, 0.004]]), 0.005, 0.0008), m.brake, { at: [0, 0, side] }),
    mesh(plate(disc(0.074, 0.03, [[0.054, 5, 0.012]]), 0.008, 0.001), m.black, { at: [0, 0, side] }),
  );
}

function cylinder(m: Skins, angle: number) {
  const fins = (count: number, y: number, step: number, narrow = 0) => Array.from({ length: count }, (_, i) => {
    const k = 1 - (i / (count - 1)) * narrow;
    return new THREE.Matrix4().makeScale(k, 1, k).setPosition(0, y + i * step, 0);
  });
  const edged = [m.black, m.polished];
  return group({ at: [0.03, 0.36, 0], turn: [0, 0, angle] },
    mesh(new THREE.CylinderGeometry(0.06, 0.063, 0.2, 40), m.black, { at: [0, 0.225, 0] }),
    many(plate(rounded(0.158, 0.142, 0.05), 0.0052, 0.0012).rotateX(Math.PI / 2), edged, fins(13, 0.15, 0.0125)),
    box(0.14, 0.085, 0.12, 0.02, m.black, { at: [0, 0.355, 0] }),
    many(plate(rounded(0.172, 0.15, 0.035), 0.0065, 0.0015).rotateX(Math.PI / 2), edged, fins(5, 0.325, 0.0155, 0.06)),
    // Rocker cover in two levels
    box(0.182, 0.03, 0.15, 0.007, m.polished, { at: [0, 0.405, 0] }),
    box(0.166, 0.034, 0.136, 0.01, m.polished, { at: [0, 0.437, 0] }),
    // Pushrod tubes
    ...[-0.026, 0.026].flatMap((x) => [
      bar([x * 1.5, 0.09, 0.1], [x, 0.36, 0.083], 0.0095, m.chrome),
      bar([x * 1.48, 0.1, 0.1], [x * 1.38, 0.15, 0.097], 0.0135, m.chrome),
      bar([x * 1.05, 0.33, 0.085], [x, 0.36, 0.083], 0.0135, m.chrome),
    ]),
    bar([-0.055, 0.36, -0.06], [-0.062, 0.385, -0.12], 0.008, m.rubber),
  );
}

function engine(m: Skins) {
  const block = new THREE.Shape();
  block.absarc(0.03, 0.36, 0.135, -Math.PI * 0.95, Math.PI * 0.12, false);
  block.lineTo(0.12, 0.49).lineTo(0.03, 0.455).lineTo(-0.06, 0.49).closePath();
  const cams = new THREE.Shape();
  cams.moveTo(-0.075, 0.29);
  cams.bezierCurveTo(-0.03, 0.225, 0.09, 0.225, 0.135, 0.3).bezierCurveTo(0.165, 0.36, 0.15, 0.42, 0.1, 0.452);
  cams.bezierCurveTo(0.06, 0.468, 0, 0.468, -0.04, 0.452).bezierCurveTo(-0.095, 0.42, -0.105, 0.34, -0.075, 0.29);
  const lying = (points: [number, number][]) => turned(points, 64).rotateX(Math.PI / 2);
  const back: P3 = [0, Math.PI, 0];
  const K = 0.95;
  return group({},
    // The block is drawn around (0.03, 0.36) and then placed on the real crankshaft.
    group({ at: [CRANK[0] - 0.03 * K, CRANK[1] - 0.36 * K, 0], size: K },
      mesh(plate(block, 0.17, 0.02), m.wrinkled),
      cylinder(m, -22.5 * RAD), cylinder(m, 22.5 * RAD),
      mesh(plate(cams, 0.05, 0.016), m.black, { at: [0, 0, 0.108] }),
      mesh(new THREE.CylinderGeometry(0.064, 0.067, 0.008, 72), m.chrome, { at: [0.032, 0.352, 0.1335], turn: [Math.PI / 2, 0, 0] }),
      mesh(new THREE.CircleGeometry(0.0615, 72), m.cover, { at: [0.032, 0.352, 0.1379] }),
      bolts(m, 0.135, [[-0.072, 0.325], [-0.058, 0.418], [0.12, 0.42], [0.112, 0.27]]),
      // Intake and air filter, plain black with the size of the engine
      mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.16, 24), m.aluminium, { at: [0.03, 0.617, 0.06], turn: [0, 0, Math.PI / 2] }),
      bar([0.03, 0.617, 0.03], [0.03, 0.617, 0.13], 0.03, m.black),
      group({ at: [0.03, 0.617, 0.162] },
        mesh(lying([[0, 0.03], [0.05, 0.03], [0.054, 0.027], [0.06, 0.03], [0.082, 0.028], [0.096, 0.02], [0.103, 0.006], [0.104, -0.006], [0.104, -0.034], [0.094, -0.044], [0, -0.044]]), m.black),
        mesh(plate(rounded(0.092, 0.034, 0.008), 0.006, 0.0015), m.black, { at: [0, 0, 0.033] }),
        mesh(new THREE.PlaneGeometry(0.088, 0.03), m.size, { at: [0, 0, 0.0365] })),
      // Gearbox and primary drive
      mesh(plate(rounded(0.26, 0.19, 0.045), 0.19, 0.02), m.wrinkled, { at: [-0.27, 0.33, 0] }),
      mesh(plate(rounded(0.185, 0.088, 0.043), 0.03, 0.01), m.black, { at: [-0.285, 0.325, 0.108] }),
      bolts(m, 0.125, [[-0.345, 0.325], [-0.225, 0.325]]),
      mesh(plate(belt(0.03, 0.36, 0.105, -0.27, 0.35, 0.128), 0.06, 0.022), m.black, { at: [0, 0, -0.125] }),
      mesh(lying([[0, 0.02], [0.05, 0.018], [0.066, 0.012], [0.07, 0], [0.07, -0.01]]), m.chrome, { at: [-0.27, 0.35, -0.155], turn: back }),
      mesh(lying([[0, 0.012], [0.03, 0.01], [0.04, 0.004], [0.042, -0.006]]), m.chrome, { at: [0.03, 0.36, -0.156], turn: back }),
      mesh(lying([[0, 0.012], [0.04, 0.01], [0.05, 0], [0.05, -0.02]]), m.chrome, { at: [0.03, 0.62, -0.12], turn: back })),
    // Oil cooler with its fins, at the foot of the frame
    box(0.085, 0.105, 0.07, 0.01, m.black, { at: [0.335, 0.194, 0] }),
    many(plate(rounded(0.1, 0.085, 0.012), 0.005, 0.001).rotateX(Math.PI / 2), m.wrinkled, Array.from({ length: 8 }, (_, i) => new THREE.Matrix4().makeTranslation(0.335, 0.15 + i * 0.0125, 0))),
    // Oil tank behind the rear cylinder
    box(0.2, 0.25, 0.25, 0.04, m.paint, { at: [-0.318, 0.47, 0], turn: [0, 0, -7 * RAD] }),
    bar([-0.262, 0.575, 0.085], [-0.258, 0.607, 0.085], 0.02, m.chrome),
  );
}

const SLASH = 0.5;
/** Cuts the mouth of a pipe at a slant: its top reaches further back than its bottom. */
function slashed(geometry: THREE.BufferGeometry, end: P3) {
  const p = geometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - (p.getY(i) - end[1]) * SLASH * THREE.MathUtils.smoothstep(end[0] + 0.16 - p.getX(i), 0, 0.16));
  geometry.computeVertexNormals();
  return geometry;
}
function pipes(m: Skins) {
  // A 5 cm pipe that opens into a straight 7.6 cm silencer
  const radius = (from: number) => (t: number) => 0.0245 + 0.0135 * THREE.MathUtils.smoothstep(t, from, from + 0.045);
  const routes: [P3[], number][] = [
    [[[0.225, 0.585, 0.05], [0.29, 0.575, 0.1], [0.325, 0.51, 0.142], [0.285, 0.41, 0.16], [0.235, 0.325, 0.168], [0.175, 0.245, 0.174], [0.08, 0.211, 0.178], [-0.2, 0.205, 0.182], [-0.6, 0.202, 0.186], [-1, 0.2, 0.188]], 0.66],
    [[[-0.03, 0.595, 0.05], [-0.085, 0.575, 0.115], [-0.118, 0.505, 0.158], [-0.155, 0.41, 0.175], [-0.22, 0.338, 0.182], [-0.33, 0.314, 0.186], [-0.6, 0.313, 0.19], [-1.085, 0.315, 0.192]], 0.52],
  ];
  return group({},
    ...routes.flatMap(([route, opens]) => {
      const end = route.at(-1)!;
      return [
        mesh(slashed(tube(route, radius(opens), { nu: 180, nv: 32 }), end), m.pipe),
        group({ at: end, turn: [0, 0, Math.atan(SLASH)] }, group({ turn: [0, Math.PI / 2, 0], size: [1, Math.hypot(1, SLASH), 1] },
          mesh(ring(0.0365, 0.0026), m.chrome), mesh(new THREE.CircleGeometry(0.0355, 40), m.dark, { at: [0, 0, 0.006] }))),
      ];
    }),
    ...([[-0.79, 0.201, 0.187], [-0.86, 0.314, 0.191]] as P3[]).map((at) => mesh(ring(0.0378, 0.0022), m.chrome, { at, turn: [0, Math.PI / 2, 0] })),
    bar([-0.56, 0.258, 0.13], [-0.56, 0.258, 0.185], 0.013, m.black),
  );
}

function frame(m: Skins) {
  const cradle: P3[] = [[0.405, 0.88, 0.02], [0.385, 0.74, 0.055], [0.36, 0.52, 0.085], [0.345, 0.3, 0.095], [0.315, 0.17, 0.098], [0.22, 0.125, 0.1], [-0.1, 0.12, 0.105], [-0.42, 0.13, 0.11], [-0.5, 0.2, 0.112], [-0.5, 0.4, 0.108], [-0.44, 0.55, 0.095], [-0.3, 0.64, 0.05]];
  // The swingarm is a triangle: that is why this model seems to have no suspension.
  const upper: P3[] = [[-0.45, 0.53, 0.105], [-0.58, 0.44, 0.117], [-0.7, 0.365, 0.124], [-0.8, 0.322, 0.126]];
  const lower: P3[] = [[-0.48, 0.235, 0.112], [-0.64, 0.262, 0.12], [-0.8, 0.315, 0.126]];
  const guard: P3[] = [[0.372, 0.56, 0.07], [0.365, 0.565, 0.15], [0.33, 0.545, 0.245], [0.285, 0.48, 0.3], [0.27, 0.4, 0.305], [0.285, 0.315, 0.27], [0.315, 0.235, 0.18], [0.325, 0.19, 0.095]];
  const half = new THREE.Shape();
  half.moveTo(-0.15, -0.045);
  half.lineTo(0.15, -0.045).bezierCurveTo(0.14, 0.03, 0.07, 0.062, 0, 0.062).bezierCurveTo(-0.07, 0.062, -0.14, 0.03, -0.15, -0.045);
  const both = (route: P3[], r: number, nu: number) => [route, flip(route)].map((way) => mesh(tube(way, r, { nu }), m.black));
  return group({},
    ...both(cradle, 0.0165, 150), ...both(upper, 0.0155, 50), ...both(lower, 0.0155, 50), ...both(guard, 0.0155, 110),
    mesh(tube([[0.41, 0.91, 0], [0.2, 0.76, 0], [0, 0.69, 0], [-0.2, 0.655, 0], [-0.34, 0.61, 0]], 0.021), m.black),
    bar([REAR[0], REAR[1], -0.15], [REAR[0], REAR[1], 0.15], 0.014, m.chrome),
    mesh(plate(belt(-0.19, 0.3, 0.052, REAR[0], REAR[1], 0.108), 0.026, 0.002), m.rubber, { at: [0, 0, -0.1] }),
    mesh(plate(disc(0.106, 0.035, [[0.072, 6, 0.02]]), 0.022, 0.002), m.black, { at: [REAR[0], REAR[1], -0.11] }),
    mesh(plate(rounded(0.1, 0.055, 0.018), 0.06, 0.008), m.black, { at: [-0.69, 0.4, 0.1], turn: [0, 0, 35 * RAD] }),
    // Half-moon footboards, brake pedal and gear lever
    ...SIDES.flatMap((s) => [
      bar([0.345, 0.32, s * 0.1], [0.335, 0.335, s * 0.155], 0.011, m.black),
      group({ at: [0.17, 0.2, s * 0.25], turn: [s * 0.02, 0, 3.5 * RAD] },
        mesh(plate(half, 0.014, 0.004).rotateX(s * Math.PI / 2), m.black),
        mesh(plate(half, 0.01, 0.003).rotateX(s * Math.PI / 2).scale(0.9, 1, 0.84), m.rubber, { at: [0, 0.009, 0] })),
      bar([0.07, 0.16, s * 0.1], [0.07, 0.188, s * 0.24], 0.011, m.black),
      bar([0.28, 0.17, s * 0.095], [0.27, 0.198, s * 0.24], 0.011, m.black),
      bar([0.29, 0.2, s * 0.2], [0.345, 0.285, s * 0.225], 0.008, m.black),
      mesh(plate(rounded(0.085, 0.05, 0.02), 0.016, 0.004).rotateX(Math.PI / 2), m.rubber, { at: [0.345, 0.295, s * 0.235], turn: [0, 0, 38 * RAD] }),
    ]),
    bar([0.02, 0.13, -0.11], [-0.12, 0.03, -0.27], 0.0085, m.black),
  );
}

/** Mudguard with a rolled edge on both sides. */
const guarded = (m: Skins, at: P3, radius: number, half: number, from: number, to: number, depth: number) => group({ at },
  mesh(mudguard(radius, half, from, to, depth), m.paint),
  ...SIDES.map((s) => mesh(tube(Array.from({ length: 24 }, (_, i): P3 => {
    const a = (from + ((to - from) * i) / 23) * RAD;
    return [Math.cos(a) * (radius - depth), Math.sin(a) * (radius - depth), s * half * (i % 23 ? 1 : 0.86)];
  }), 0.0042, { nv: 10 }), m.paint)),
);

function frontEnd(m: Skins) {
  // High handlebars: they rise almost straight from the clamp and bend towards the rider.
  const side = (s: number): P3[] => [[0.418, 1.072, s * 0.07], [0.41, 1.1, s * 0.15], [0.378, 1.18, s * 0.215], [0.322, 1.295, s * 0.262], [0.285, 1.342, s * 0.292], [0.22, 1.35, s * 0.35], [0.115, 1.33, s * 0.445]];
  const head: P3 = [0.41, 1, 0];
  const along = (t: number, z: number): P3 => [FRONT[0] + (head[0] - FRONT[0]) * t, FRONT[1] + (head[1] - FRONT[1]) * t, z];
  const lean: P3 = [0, 0, Math.atan2(FRONT[0] - head[0], head[1] - FRONT[1])];
  const facing = (points: [number, number][]) => turned(points, 80).rotateZ(-Math.PI / 2);
  const clamp = plate(rounded(0.085, 0.27, 0.035), 0.03, 0.006).rotateX(Math.PI / 2);
  const cap = turned([[0, 0.02], [0.011, 0.017], [0.019, 0.008], [0.021, 0], [0.021, -0.006]], 40).rotateX(Math.PI / 2);
  const reflector = plate(rounded(0.021, 0.125, 0.008), 0.008, 0.002);
  const mirror = plate(rounded(0.135, 0.078, 0.026), 0.022, 0.008).rotateY(-Math.PI / 2);
  const mirrorGlass = plate(rounded(0.122, 0.066, 0.022), 0.002, 0).rotateY(-Math.PI / 2);
  return group({},
    // Lower leg, polished sleeve and black cover: the three widths of the fork
    ...[0.115, -0.115].flatMap((z) => [
      bar(along(-0.035, z), along(0.36, z), 0.0275, m.polished, 0.029),
      bar(along(0.36, z), along(0.49, z), 0.03, m.polished, 0.032),
      bar(along(0.485, z), along(0.5, z), 0.0345, m.chrome),
      bar(along(0.49, z), along(0.7, z), 0.036, m.polished),
      bar(along(0.7, z), along(1, z), 0.0385, m.black),
      bar(along(1, z), along(1.02, z), 0.03, m.chrome, 0.02),
      mesh(cap, m.chrome, { at: [FRONT[0], FRONT[1], z + Math.sign(z) * 0.03], turn: [0, z > 0 ? 0 : Math.PI, 0] }),
      mesh(reflector, m.amber, { at: along(0.23, z + Math.sign(z) * 0.028), turn: lean }),
      bar([0.66, 0.6, z * 0.72], [0.66, 0.6, z * 1.3], 0.011, m.chrome),
      bar([0.715, 0.617, z * 0.72], [0.715, 0.617, z * 1.2], 0.01, m.chrome),
    ]),
    bar([FRONT[0], FRONT[1], -0.14], [FRONT[0], FRONT[1], 0.14], 0.012, m.chrome),
    mesh(clamp, m.black, { at: along(0.985, 0), turn: lean }),
    mesh(clamp, m.black, { at: along(0.72, 0), turn: lean }),
    mesh(plate(rounded(0.2, 0.19, 0.03), 0.02, 0.006).rotateY(Math.PI / 2), m.black, { at: along(0.85, 0), turn: lean }),
    bar([0.43, 0.84, 0], [0.39, 0.97, 0], 0.034, m.black),
    mesh(plate(rounded(0.11, 0.06, 0.018), 0.055, 0.008), m.black, { at: [0.725, 0.4, -0.092], turn: [0, 0, 50 * RAD] }),
    // Black headlight with its visor
    group({ at: LAMP },
      mesh(facing([[0, -0.122], [0.025, -0.119], [0.056, -0.102], [0.083, -0.066], [0.097, -0.022], [0.101, 0.02], [0.102, 0.036]]), m.paint),
      mesh(facing([[0.004, -0.05], [0.034, -0.042], [0.068, -0.013], [0.09, 0.028]]), m.mirror),
      mesh(facing([[0.094, 0.032], [0.08, 0.043], [0.045, 0.052], [0, 0.056]]), m.glass),
      mesh(surface(20, 48, (u, v) => {
        const a = (18 + 144 * v) * RAD;
        const r = 0.1045 - u * 0.006;
        return [0.036 + u * 0.036 * Math.max(0, Math.sin(v * Math.PI)) ** 0.7, Math.sin(a) * r, Math.cos(a) * r];
      }), m.paint),
      mesh(ring(0.099, 0.0075), m.black, { at: [0.034, 0, 0], turn: [0, Math.PI / 2, 0] }),
      mesh(ring(0.0945, 0.0028), m.chrome, { at: [0.04, 0, 0], turn: [0, Math.PI / 2, 0] }),
      bar([-0.04, -0.07, 0], [-0.1, -0.11, 0], 0.018, m.black)),
    // Handlebars, grips, levers and mirrors
    mesh(tube([...side(1).reverse(), [0.418, 1.068, 0], ...side(-1)], 0.0155, { nu: 220, nv: 20, tension: 0.4 }), m.black),
    ...SIDES.flatMap((s) => [
      bar([0.405, 1, s * 0.052], [0.418, 1.075, s * 0.052], 0.021, m.black),
      bar([0.212, 1.35, s * 0.357], [0.11, 1.327, s * 0.449], 0.0205, m.rubber),
      bar([0.11, 1.327, s * 0.449], [0.105, 1.326, s * 0.4535], 0.0215, m.black),
      bar([0.255, 1.351, s * 0.319], [0.212, 1.35, s * 0.357], 0.0235, m.black),
      bar([0.275, 1.345, s * 0.335], [0.185, 1.311, s * 0.445], 0.0065, m.black, 0.005),
      box(0.05, 0.034, 0.06, 0.008, m.black, { at: [0.268, 1.375, s * 0.312], turn: [0, s * 0.8, 0] }),
      bar([0.25, 1.373, s * 0.33], [0.25, 1.443, s * 0.375], 0.0055, m.black),
      bar([0.25, 1.443, s * 0.375], [0.232, 1.461, s * 0.4], 0.0055, m.black),
      group({ at: [0.218, 1.471, s * 0.41], turn: [0, s * 0.18, 0] }, mesh(mirror, m.black), mesh(mirrorGlass, m.mirror, { at: [-0.0125, 0, 0] })),
      mesh(tube([[0.2, 1.335, s * 0.33], [0.285, 1.32, s * 0.285], [0.365, 1.19, s * 0.21], [0.4, 1.08, s * 0.14], [0.385, 0.95, s * 0.09], [0.36, 0.72, s * 0.085]], 0.0055, { nu: 80, nv: 10 }), m.rubber),
      mesh(tube([[0.2, 1.33, s * 0.325], [0.31, 1.285, s * 0.255], [0.405, 1.13, s * 0.19], [0.445, 0.95, s * 0.13], [0.5, 0.78, s * 0.085], [0.6, 0.64, s * 0.08]], 0.0048, { nu: 80, nv: 10 }), m.rubber),
    ]),
  );
}

function body(m: Skins) {
  const strut = new THREE.Shape();
  strut.moveTo(-0.99, 0.625);
  strut.bezierCurveTo(-0.985, 0.668, -0.93, 0.672, -0.87, 0.674).bezierCurveTo(-0.72, 0.678, -0.6, 0.64, -0.38, 0.572);
  strut.lineTo(-0.385, 0.53).bezierCurveTo(-0.5, 0.548, -0.6, 0.6, -0.72, 0.622).bezierCurveTo(-0.82, 0.636, -0.92, 0.632, -0.99, 0.625);
  const cap = turned([[0, 0.014], [0.024, 0.013], [0.031, 0.009], [0.033, 0], [0.036, -0.008]], 48);
  const bullet = turned([[0, -0.05], [0.014, -0.046], [0.025, -0.03], [0.029, -0.008], [0.029, 0.016]], 40).rotateZ(Math.PI / 2);
  const lens = turned([[0.0265, 0.012], [0.024, 0.022], [0.014, 0.028], [0, 0.03]], 40).rotateZ(Math.PI / 2);
  const tail = plate(rounded(0.026, 0.13, 0.012), 0.018, 0.006).rotateY(-Math.PI / 2);
  return group({},
    mesh(loft([[-0.128, 0.722, 0.004, 0.004, 0.004], [-0.115, 0.722, 0.045, 0.022, 0.018], [-0.06, 0.738, 0.088, 0.05, 0.04], [0.013, 0.76, 0.124, 0.076, 0.068], [0.115, 0.782, 0.152, 0.122, 0.092], [0.216, 0.79, 0.156, 0.13, 0.1], [0.297, 0.79, 0.137, 0.106, 0.094], [0.343, 0.792, 0.09, 0.066, 0.06], [0.358, 0.792, 0.004, 0.004, 0.004]], 2.5, 110, 100), m.tank),
    // Long console over the joint of the tank, with the speedometer in front
    mesh(loft([[-0.1, 0.745, 0.004, 0.004, 0.004], [-0.085, 0.75, 0.024, 0.014, 0.03], [0, 0.82, 0.038, 0.032, 0.05], [0.1, 0.895, 0.052, 0.034, 0.06], [0.19, 0.935, 0.068, 0.04, 0.06], [0.265, 0.935, 0.07, 0.05, 0.08], [0.325, 0.9, 0.05, 0.05, 0.07], [0.345, 0.88, 0.004, 0.004, 0.004]], 2.3, 80, 56), m.black),
    group({ at: [0.235, 0.983, 0], turn: [0, 0, 9 * RAD] },
      mesh(turned([[0, 0.006], [0.05, 0.005], [0.056, 0.003], [0.06, -0.004], [0.06, -0.02]]), m.chrome),
      mesh(new THREE.CircleGeometry(0.049, 64), m.dial, { at: [0, 0.0066, 0], turn: [-Math.PI / 2, 0, -Math.PI / 2] })),
    // Seats and backrest
    mesh(loft([[-0.605, 0.7, 0.006, 0.006, 0.006], [-0.59, 0.7, 0.1, 0.022, 0.03], [-0.525, 0.682, 0.15, 0.044, 0.085], [-0.42, 0.65, 0.155, 0.032, 0.07], [-0.34, 0.648, 0.142, 0.034, 0.05], [-0.25, 0.672, 0.1, 0.032, 0.04], [-0.17, 0.704, 0.066, 0.03, 0.034], [-0.105, 0.722, 0.042, 0.024, 0.028], [-0.095, 0.722, 0.004, 0.004, 0.004]], 2.7, 90, 72), m.leather),
    mesh(loft([[-0.868, 0.795, 0.006, 0.006, 0.006], [-0.855, 0.795, 0.08, 0.026, 0.022], [-0.79, 0.792, 0.108, 0.04, 0.032], [-0.69, 0.775, 0.112, 0.04, 0.034], [-0.61, 0.748, 0.095, 0.032, 0.034], [-0.595, 0.745, 0.006, 0.006, 0.006]], 3, 60, 60), m.leather),
    box(0.055, 0.145, 0.235, 0.026, m.leather, { at: [-0.888, 0.928, 0], turn: [0, 0, 5 * RAD] }),
    // The rear arc sits higher than the wheel, to leave it room to move.
    guarded(m, [-0.8, 0.42, 0], 0.335, 0.108, 20, 153, 0.125),
    ...SIDES.flatMap((s) => [
      mesh(cap, m.chrome, { at: [0.2, 0.908, s * 0.095], turn: [s * 0.2, 0, 0] }),
      mesh(tube([[-0.845, 0.665, s * 0.132], [-0.862, 0.76, s * 0.13], [-0.895, 0.85, s * 0.11], [-0.9, 0.95, s * 0.085]], 0.0085, { nu: 50, nv: 14 }), m.chrome),
      mesh(plate(strut, 0.016, 0.005), m.black, { at: [0, 0, s * 0.118] }),
      ...([[-0.868, 0.651], [-0.742, 0.648], [-0.47, 0.576], [-0.4, 0.551]] as const).map(([x, y]) => bar([x, y, s * 0.12], [x, y, s * 0.134], 0.0095, m.chrome)),
      bar([-0.955, 0.648, s * 0.12], [-0.955, 0.648, s * 0.155], 0.009, m.black),
      group({ at: [-0.965, 0.648, s * 0.168] }, mesh(bullet, m.black), mesh(lens, m.amber)),
    ]),
    // Tail light and number plate
    group({ at: [-1.116, 0.545, 0], turn: [0, 0, -28 * RAD] }, mesh(tail, m.stop, { at: [-0.006, 0, 0] }), mesh(tail, m.black, { at: [0.004, 0, 0], size: [1, 1.16, 1.12] })),
    group({ at: [-1.135, 0.43, 0], turn: [0, -Math.PI / 2, 0] }, box(0.2, 0.108, 0.006, 0.003, m.black), mesh(new THREE.PlaneGeometry(0.186, 0.093), m.number, { at: [0, 0, 0.0045] })),
    bar([-1.13, 0.46, 0], [-1.06, 0.53, 0], 0.01, m.black),
  );
}

/** On its stand: it leans to the left, and the handlebars are turned to the camera. What hangs from the lamp turns with them. */
export function createBike(crest: THREE.Texture, lamp: THREE.Object3D) {
  const m = skins(crest);
  lamp.position.set(LAMP[0] + 0.04, LAMP[1], 0);
  const turning = group({ at: [-0.41, -0.92, 0] }, wheel(m, FRONT, 0.068, -0.078), guarded(m, FRONT, 0.35, 0.088, 66, 173, 0.085), frontEnd(m), lamp);
  const steering = group({ at: [0.41, 0.92, 0] }, turning);
  steering.quaternion.setFromAxisAngle(new THREE.Vector3(-0.425, 0.682, 0).normalize(), -11 * RAD);
  return group({ turn: [-4.5 * RAD, 0, 0] }, wheel(m, REAR, 0.076, 0.088), frame(m), engine(m), pipes(m), body(m), steering);
}
