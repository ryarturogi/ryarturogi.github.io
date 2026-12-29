import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, PlaneGeometry, SRGBColorSpace, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { hash } from "./places";
import { dice } from "./wall";

const picture = (width: number, height: number, draw: (context: CanvasRenderingContext2D, random: () => number) => void, seed: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, dice(seed));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

/** A bunch of leaves seen from the front, used by every broad tree. */
export const leafPicture = () => picture(256, 256, (context, random) => {
  for (let i = 0; i < 190; i++) {
    const [angle, away] = [random() * Math.PI * 2, Math.sqrt(random())];
    const reach = 62 + 26 * Math.sin(angle * 3 + 1) + 18 * Math.sin(angle * 5);
    const light = 24 + random() * 20 + (i / 190) * 16;
    context.save();
    context.translate(128 + Math.cos(angle) * away * reach, 128 + Math.sin(angle) * away * reach);
    context.rotate(random() * Math.PI * 2);
    context.fillStyle = `hsl(${66 + random() * 28} ${20 + random() * 14}% ${light}%)`;
    context.beginPath();
    context.ellipse(0, 0, 10 + random() * 6, 3.4 + random() * 2.2, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}, 77);

/** Long needles in tufts at the end of the twigs, as the pine of Hispaniola has them. */
export const branchPicture = () => picture(256, 256, (context, random) => {
  const tuft = (x: number, y: number, long: number, aim: number) => {
    for (let i = 0; i < 52; i++) {
      const turn = aim + (random() - 0.5) * 3.4;
      const reach = long * (0.6 + random() * 0.5);
      context.strokeStyle = `hsl(${76 + random() * 32} ${20 + random() * 18}% ${20 + random() * 34}%)`;
      context.lineWidth = 1.3 + random();
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach);
      context.stroke();
    }
  };
  const twig = (x: number, y: number, toX: number, toY: number, wide: number) => {
    context.strokeStyle = "rgb(96 78 60)";
    context.lineWidth = wide;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(toX, toY);
    context.stroke();
  };
  // The foot of the branch is at the bottom of the picture.
  twig(128, 256, 128, 40, 5);
  for (let k = 0; k < 13; k++) {
    const y = 196 - k * 12.5;
    const side = k % 2 ? 1 : -1;
    const reach = (30 + random() * 52) * (1 - k / 22);
    twig(128, y, 128 + side * reach, y - reach * 0.55, 2.5);
    tuft(128 + side * reach * 0.6, y - reach * 0.33, 25, side > 0 ? -0.5 : Math.PI + 0.5);
    tuft(128 + side * reach, y - reach * 0.55, 30, side > 0 ? -0.5 : Math.PI + 0.5);
    if (k > 4) tuft(128, y, 26, -Math.PI / 2);
  }
  tuft(128, 44, 38, -Math.PI / 2);
}, 31);

/** A pane of glass by day: the sky above, the dark room below, and a curtain on each side. */
export const panePicture = () => picture(256, 256, (context) => {
  // The glass shows the sky, the far hills, and below them the room behind it.
  const light = context.createLinearGradient(0, 0, 40, 256);
  light.addColorStop(0, "#c3d4dd");
  light.addColorStop(0.24, "#a3b5b9");
  light.addColorStop(0.36, "#6f8076");
  light.addColorStop(0.52, "#4f5247");
  light.addColorStop(0.75, "#57493a");
  light.addColorStop(1, "#79624a");
  context.fillStyle = light;
  context.fillRect(0, 0, 256, 256);
  context.fillStyle = "rgb(94 112 98 / 0.55)";
  context.beginPath();
  context.moveTo(0, 100);
  for (let x = 0; x <= 256; x += 8) context.lineTo(x, 84 + 13 * Math.sin(x * 0.031) + 6 * Math.sin(x * 0.083 + 1));
  context.lineTo(256, 126);
  context.lineTo(0, 126);
  context.fill();
  for (const side of [0, 1]) for (let i = 0; i < 15; i++) {
    const x = side ? 256 - i * 3.4 : i * 3.4;
    context.fillStyle = `hsl(38 22% ${46 + Math.sin(i * 1.5) * 13}% / 0.6)`;
    context.fillRect(x - 2, 0, 4, 256);
  }
}, 77);

/** Whole trees seen from far away, for the forest behind the meadow. */
export const pineShape = () => picture(128, 256, (context, random) => {
  context.fillStyle = "rgb(88 70 56)";
  context.fillRect(62, 40, 4, 216);
  for (let i = 0; i < 620; i++) {
    const up = random() ** 0.8;
    const reach = (1 - up) ** 0.75 * 46 + 5;
    const layer = Math.floor(up * 9) / 9;
    const [x, y] = [64 + (random() - 0.5) * 2 * reach, 168 - (layer + random() * 0.05) * 158 + Math.abs(random() - 0.5) * 12];
    context.strokeStyle = `hsl(${80 + random() * 34} ${20 + random() * 16}% ${16 + random() * 26}%)`;
    context.lineWidth = 2.4;
    context.beginPath();
    context.moveTo(x - 7, y + random() * 5);
    context.lineTo(x + 7, y - random() * 6);
    context.stroke();
  }
}, 51);
/** The round crown of a tree on a hill, dark under its leaves. Its trunk is hidden by the trees before it. */
export const treeShape = () => picture(256, 256, (context, random) => {
  const lobes = Array.from({ length: 15 }, (_, k) => {
    const [angle, away] = [k * 2.4, Math.sqrt(k / 15) * 74];
    return [128 + Math.cos(angle) * away, 134 + Math.sin(angle) * away * 0.86, 34 + random() * 20];
  }).sort((a, b) => a[1]! - b[1]!);
  for (const [cx, cy, reach] of lobes) {
    for (let i = 0; i < 260; i++) {
      const [angle, away] = [random() * Math.PI * 2, Math.sqrt(random())];
      const [x, y] = [cx! + Math.cos(angle) * away * reach!, cy! + Math.sin(angle) * away * reach! * 0.85];
      // Each mass of leaves takes the light on top.
      const up = -Math.sin(angle) * away;
      context.fillStyle = `hsl(${72 + random() * 30} ${22 + random() * 16}% ${15 + up * 9 + (1 - cy! / 256) * 12 + random() * 11}%)`;
      context.beginPath();
      context.ellipse(x, y, 2.4 + random() * 3, 1.6 + random() * 2, random() * 3, 0, Math.PI * 2);
      context.fill();
    }
  }
}, 52);
/** A coconut palm seen from far away. */
export const palmShape = () => picture(128, 256, (context, random) => {
  context.strokeStyle = "rgb(150 136 116)";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(58, 256);
  context.quadraticCurveTo(60, 150, 66, 74);
  context.stroke();
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2 + random() * 0.2;
    const [x, y] = [66 + Math.cos(angle) * 60, 66 + Math.sin(angle) * 34 + 20 * Math.abs(Math.cos(angle)) + random() * 8];
    context.strokeStyle = `hsl(${76 + random() * 26} ${30 + random() * 16}% ${17 + random() * 22 - Math.sin(angle) * 6}%)`;
    context.lineWidth = 6 + random() * 4;
    context.beginPath();
    context.moveTo(66, 70);
    context.quadraticCurveTo(66 + Math.cos(angle) * 36, 46 + Math.sin(angle) * 30, x, y);
    context.stroke();
  }
}, 53);
/** Two crossed pictures, one metre high. */
export function standing(wide: number) {
  const faces = [0, Math.PI / 2].map((turn) => new PlaneGeometry(wide, 1).translate(0, 0.5, 0).rotateY(turn));
  const geometry = mergeGeometries(faces);
  const normals = geometry.getAttribute("normal");
  for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
  geometry.setAttribute("color", new BufferAttribute(new Float32Array(normals.count * 3).fill(1), 3));
  return geometry;
}

/** One leaf of a coconut palm: a rib along the middle and thin leaflets on both sides. */
export const frondPicture = () => picture(128, 512, (context, random) => {
  for (let i = 0; i < 128; i++) {
    const t = i / 128;
    const y = 506 - t * 490;
    const long = 62 * Math.sin(Math.min(1, t * 1.02 + 0.1) * Math.PI) ** 0.5;
    for (const side of [-1, 1]) {
      context.strokeStyle = `hsl(${72 + random() * 22} ${30 + random() * 14}% ${34 + random() * 24}%)`;
      context.lineWidth = 2 + random() * 1.4;
      context.beginPath();
      context.moveTo(64, y);
      context.lineTo(64 + side * long * (0.8 + random() * 0.2), y - 26 - random() * 12);
      context.stroke();
    }
  }
  context.fillStyle = "rgb(196 190 120)";
  context.fillRect(61.5, 8, 5, 504);
}, 12);

/** The rib and the veins of a banana leaf. */
export const veinPicture = () => picture(128, 512, (context, random) => {
  context.fillStyle = "rgb(222 222 214)";
  context.fillRect(0, 0, 128, 512);
  for (let y = -40; y < 560; y += 3 + random() * 5) {
    context.strokeStyle = random() > 0.45 ? `rgb(150 158 130 / ${random() * 0.7})` : `rgb(255 255 236 / ${random() * 0.7})`;
    context.lineWidth = 0.6 + random() * 2.2;
    context.beginPath();
    context.moveTo(0, y - 26);
    context.lineTo(64, y);
    context.lineTo(128, y - 26);
    context.stroke();
  }
  context.fillStyle = "rgb(255 250 205)";
  context.fillRect(60, 0, 8, 512);
}, 5);

/** Cards of leaves around a few centres. The light treats each centre as one round mass. */
function cards(lobes: { at: Vector3; size: number }[], each: number, wide: number, flat: number, random: () => number) {
  const low = Math.min(...lobes.map(({ at }) => at.y));
  const high = Math.max(...lobes.map(({ at }) => at.y));
  return mergeGeometries(lobes.flatMap(({ at, size }) => Array.from({ length: each }, () => {
    const out = new Vector3(random() - 0.5, random() - 0.4, random() - 0.5).normalize();
    const side = wide * (0.8 + random() * 0.4);
    const card = new PlaneGeometry(side, side).rotateZ(random() * 6).rotateX((random() - 0.5) * 1.6 - flat).rotateY(random() * 6.3)
      .translate(at.x + out.x * size, at.y + out.y * size * (flat ? 0.4 : 0.8), at.z + out.z * size);
    const normals = card.getAttribute("normal");
    const shade = (0.34 + 0.66 * Math.min(1, Math.max(0, out.y * 0.65 + 0.5))) * (0.75 + 0.25 * ((at.y - low) / (high - low)));
    for (let i = 0; i < 4; i++) normals.setXYZ(i, out.x, out.y * 0.7 + 0.45, out.z);
    card.setAttribute("color", new BufferAttribute(new Float32Array(12).fill(shade), 3));
    return card;
  })));
}

export function broadCrown(seed: number) {
  const random = dice(seed);
  return cards(Array.from({ length: 11 }, (_, i) => ({
    at: new Vector3((random() - 0.5) * 4.6, 2 + random() * 3.4 + (i === 0 ? 0.9 : 0), (random() - 0.5) * 4.6), size: 0.8 + random() * 0.8,
  })), 15, 1.55, 0, random);
}

/** Pinus occidentalis: a long bare trunk, and rings of branches that turn up at the tip. */
export function pineCrown(seed: number) {
  const random = dice(seed);
  const rings = 11;
  return mergeGeometries(Array.from({ length: rings * 4 }, (_, i) => {
    const up = Math.floor(i / 4) / (rings - 1);
    // Some branches are missing, as on a real tree.
    const long = ((1 - up) ** 0.65 * 2.5 + 0.75) * (random() < 0.12 ? 0.35 : 0.72 + random() * 0.45);
    const [turn, rise] = [i * 1.72 + random() * 0.5, 0.05 + up * 0.75 + (random() - 0.5) * 0.25];
    const outward = new Vector3(Math.sin(turn), 0, Math.cos(turn));
    const faces = [0, Math.PI / 2].map((roll) => {
      const face = new PlaneGeometry(long * 0.8, 1, 1, 3).translate(0, 0.5, 0).rotateY(roll);
      const at = face.getAttribute("position");
      const normals = face.getAttribute("normal");
      const colours = new Float32Array(at.count * 3);
      for (let k = 0; k < at.count; k++) {
        const [x, t, z] = [at.getX(k), at.getY(k), at.getZ(k)];
        at.setXYZ(k, x, z + long * (rise * t - 0.22 * t + 0.3 * t * t), t * long);
        const normal = new Vector3(x * 0.4, 0.85, 0.75 * t).normalize();
        normals.setXYZ(k, normal.x, normal.y, normal.z);
        colours.fill((0.42 + 0.58 * t) * (0.72 + 0.28 * up), k * 3, k * 3 + 3);
      }
      face.setAttribute("color", new BufferAttribute(colours, 3));
      return face;
    });
    return mergeGeometries(faces).rotateY(turn).translate(outward.x * 0.05, 5 + up * 5.4 + random() * 0.35, outward.z * 0.05);
  }));
}

/** A trunk that leans, thicker at the foot. */
export function trunk(high: number, foot: number, head: number, lean: number) {
  const curve = new CatmullRomCurve3([new Vector3(0, -0.4, 0), new Vector3(lean * 0.12, high * 0.35, 0), new Vector3(lean * 0.5, high * 0.72, 0), new Vector3(lean, high, 0)]);
  const tube: BufferGeometry = new TubeGeometry(curve, 9, 1, 7);
  const at = tube.getAttribute("position");
  const [centre, point] = [new Vector3(), new Vector3()];
  for (let i = 0; i < at.count; i++) {
    const t = Math.floor(i / 8) / 9;
    curve.getPointAt(t, centre);
    point.fromBufferAttribute(at, i).sub(centre).multiplyScalar(foot + (head - foot) * Math.min(1, t * 1.6) ** 0.5).add(centre);
    at.setXYZ(i, point.x, point.y, point.z);
  }
  return tube;
}

export const PALM = { high: 6.6, lean: 1.5 };

/** The head of a coconut palm: leaves that rise, open, and hang over. */
export function palmCrown(seed: number) {
  const random = dice(seed);
  return mergeGeometries(Array.from({ length: 17 }, (_, k) => {
    const leaf = new PlaneGeometry(1, 1, 2, 7).translate(0, 0.5, 0);
    const at = leaf.getAttribute("position");
    const colours = new Float32Array(at.count * 3);
    const [long, up] = [2.9 + random() * 0.7, 1.15 - (k / 17) * 1.75 + random() * 0.2];
    for (let i = 0; i < at.count; i++) {
      const [x, t] = [at.getX(i), at.getY(i)];
      const out = long * t * (1 - 0.22 * t);
      at.setXYZ(i, x * 1.15, up * long * 0.5 * t - 1.35 * t * t * (1 + 0.3 * k / 17) - Math.abs(x) * 0.5 * t, out);
      colours.fill((0.55 + 0.45 * t) * (1 - (k / 17) * 0.3), i * 3, i * 3 + 3);
    }
    leaf.setAttribute("color", new BufferAttribute(colours, 3));
    leaf.computeVertexNormals();
    faceUp(leaf);
    return leaf.rotateY(k * 2.4 + random() * 0.4).translate(PALM.lean, PALM.high, 0);
  }));
}

/** Light comes from above for both faces of a leaf. */
function faceUp(leaf: BufferGeometry) {
  const normals = leaf.getAttribute("normal");
  for (let i = 0; i < normals.count; i++) if (normals.getY(i) < 0) normals.setXYZ(i, -normals.getX(i), -normals.getY(i), -normals.getZ(i));
}

/** A banana plant: long leaves that rise and fall over. */
export function bananaCrown(seed: number) {
  const random = dice(seed);
  return mergeGeometries(Array.from({ length: 12 }, (_, k) => {
    const leaf = new PlaneGeometry(1, 1, 4, 9).translate(0, 0.5, 0);
    const at = leaf.getAttribute("position");
    const colours = new Float32Array(at.count * 3);
    const [long, up] = [1.7 + random() * 0.8, 0.55 + random() * 0.75];
    for (let i = 0; i < at.count; i++) {
      const [x, t] = [at.getX(i), at.getY(i)];
      const width = 0.5 * Math.sin(Math.min(1, t * 1.05 + 0.06) * Math.PI) ** 0.55;
      const torn = Math.abs(x) > 0.4 ? 0.12 * hash(Math.round(t * 9), k) : 0;
      at.setXYZ(i, x * width, 1.5 + up * long * t - 1.15 * long * t * t * (0.55 + (1 - up) * 0.5) - Math.abs(x) * 0.16 - torn, long * t * (1 - 0.2 * t));
      const light = 0.55 + 0.45 * t - (Math.abs(x) < 0.05 ? -0.2 : 0);
      colours.set([light, light, light * 0.9], i * 3);
    }
    leaf.setAttribute("color", new BufferAttribute(colours, 3));
    leaf.computeVertexNormals();
    faceUp(leaf);
    return leaf.rotateY(k * 2.4 + random() * 0.6);
  }));
}
