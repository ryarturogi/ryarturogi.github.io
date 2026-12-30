import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { dice } from "./wall";

/** Points of each side of a cloth. Four of them share one picture. */
const SIDE = 512;
/** What each quarter of the picture is for. */
export const CLOTHS = { rug: 0, blanket: 1, cushion: 2, tiles: 3 } as const;
export type Cloth = keyof typeof CLOTHS;
export type Painter = (context: CanvasRenderingContext2D) => void;

const fill = (context: CanvasRenderingContext2D, colour: string) => {
  context.fillStyle = colour;
  context.fillRect(0, 0, SIDE, SIDE);
};

/** Bands across the cloth: each one is a colour and how wide it is. They repeat to the end. */
export const bands = (ground: string, rows: [colour: string, wide: number][], isUpright = false): Painter => (context) => {
  fill(context, ground);
  for (let at = 0; at < SIDE;) for (const [colour, wide] of rows) {
    context.fillStyle = colour;
    if (isUpright) context.fillRect(at, 0, wide, SIDE);
    else context.fillRect(0, at, SIDE, wide);
    at += wide;
  }
};

/** Wool of the mountains, with two bands that cross. */
export const plaid = (ground: string, dark: string, light: string): Painter => (context) => {
  fill(context, ground);
  for (const isUpright of [true, false]) for (let at = 0; at < SIDE; at += 128) {
    for (const [from, wide, colour, strong] of [[18, 44, dark, 0.55], [72, 8, light, 0.75], [88, 8, light, 0.75], [106, 5, dark, 0.6]] as const) {
      context.globalAlpha = strong;
      context.fillStyle = colour;
      if (isUpright) context.fillRect(at + from, 0, wide, SIDE);
      else context.fillRect(0, at + from, SIDE, wide);
    }
  }
  context.globalAlpha = 1;
};

/** Diamonds with steps, one inside the other, as they come out of a hand loom. */
export const diamonds = (ground: string, colours: string[], across = 4, down = 4): Painter => (context) => {
  fill(context, ground);
  const [w, h] = [SIDE / across, SIDE / down];
  const steps = 8;
  for (let row = 0; row < down; row++) for (let column = 0; column < across; column++) {
    [1, 0.72, 0.42].forEach((size, ring) => {
      context.fillStyle = colours[(row * 2 + column + ring) % colours.length]!;
      for (let i = 0; i < steps; i++) {
        const wide = Math.ceil((1 - Math.abs(i + 0.5 - steps / 2) / (steps / 2)) * steps) / steps * size;
        context.fillRect((column + 0.5 - wide / 2) * w, (row + 0.5 - size / 2 + (i / steps) * size) * h, wide * w, (size * h) / steps + 1);
      }
    });
  }
  colours.slice(0, 2).forEach((colour, i) => {
    context.fillStyle = colour;
    for (const y of [i * 14, SIDE - 14 - i * 14]) context.fillRect(0, y, SIDE, 14);
  });
};

/** A round mat, plaited in rings. */
export const rings = (ground: string, marks: [from: number, to: number, colour: string][]): Painter => (context) => {
  fill(context, ground);
  const middle = SIDE / 2;
  for (let r = middle; r > 4; r -= 7) {
    const part = r / middle;
    context.fillStyle = marks.find(([from, to]) => part > from && part <= to)?.[2] ?? ground;
    context.beginPath();
    context.arc(middle, middle, r, 0, Math.PI * 2);
    context.fill();
    // The strands of the plait.
    context.strokeStyle = "rgb(60 35 15 / 0.2)";
    context.lineWidth = 1.5;
    context.stroke();
    const count = Math.round(r * 0.9);
    context.beginPath();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      context.moveTo(middle + Math.cos(angle) * r, middle + Math.sin(angle) * r);
      context.lineTo(middle + Math.cos(angle + 0.05) * (r - 7), middle + Math.sin(angle + 0.05) * (r - 7));
    }
    context.stroke();
  }
};

/** Cement tiles like those of the old houses of Santo Domingo and Puerto Plata. */
export const tiles = (ground: string, colours: [string, string, string], across = 4): Painter => (context) => {
  fill(context, ground);
  const side = SIDE / across;
  for (let i = 0; i < across * across; i++) {
    const [x, y] = [(i % across) * side, Math.floor(i / across) * side];
    context.fillStyle = colours[0];
    for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      context.save();
      context.beginPath();
      context.rect(x, y, side, side);
      context.clip();
      context.beginPath();
      context.arc(x + cx! * side, y + cy! * side, side * 0.42, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
    context.fillStyle = colours[1];
    for (let k = 0; k < 4; k++) {
      context.beginPath();
      context.ellipse(x + side / 2 + Math.cos(k * 1.571 + 0.785) * side * 0.17, y + side / 2 + Math.sin(k * 1.571 + 0.785) * side * 0.17, side * 0.17, side * 0.075, k * 1.571 + 0.785, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = colours[2];
    context.beginPath();
    context.arc(x + side / 2, y + side / 2, side * 0.06, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "rgb(70 50 35 / 0.35)";
    context.lineWidth = 1.2;
    context.strokeRect(x, y, side, side);
  }
};

/** Draws the cloths of an interior on one picture, with the threads of a loom. */
export function weave(painters: Record<Cloth, Painter>): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE * 2;
  const context = canvas.getContext("2d")!;
  const random = dice(41);
  for (const [name, i] of Object.entries(CLOTHS) as [Cloth, number][]) {
    context.save();
    context.beginPath();
    context.translate((i % 2) * SIDE, Math.floor(i / 2) * SIDE);
    context.rect(0, 0, SIDE, SIDE);
    context.clip();
    painters[name](context);
    // Threads are never the same shade.
    for (let at = 0; at < SIDE; at += 2) {
      const strong = name === "tiles" ? 0 : 0.1;
      context.fillStyle = `rgb(35 20 10 / ${random() * strong})`;
      context.fillRect(0, at, SIDE, 1);
      context.fillStyle = `rgb(255 245 225 / ${random() * strong})`;
      context.fillRect(at, 0, 1, SIDE);
    }
    // Wear, as large soft spots.
    for (let k = 0; k < 14; k++) {
      const [x, y, r] = [random() * SIDE, random() * SIDE, 60 + random() * 120];
      const spot = context.createRadialGradient(x, y, 0, x, y, r);
      const colour = random() > 0.5 ? "255 246 228" : "70 45 25";
      spot.addColorStop(0, `rgb(${colour} / 0.07)`);
      spot.addColorStop(1, `rgb(${colour} / 0)`);
      context.fillStyle = spot;
      context.fillRect(0, 0, SIDE, SIDE);
    }
    context.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The shade under what stands on the floor: dark in the middle, and nothing at the edges. */
export function shadeOf(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(64, 64);
  for (let i = 0; i < 64 * 64; i++) {
    const [x, y] = [(i % 64) / 63, Math.floor(i / 64) / 63].map((t) => Math.min(1, Math.min(t, 1 - t) / 0.24));
    const dark = x! * x! * (3 - 2 * x!) * y! * y! * (3 - 2 * y!);
    image.data.set([0, 0, 0, dark * 255], i * 4);
  }
  context.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}

/** The relief of a plain cloth: threads that go over and under each other. */
export function threads(times: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  for (let i = 0; i < 16; i++) {
    const [x, y] = [(i % 4) * 8, Math.floor(i / 4) * 8];
    const isOver = (i + Math.floor(i / 4)) % 2 === 0;
    const light = context.createLinearGradient(x, y, isOver ? x : x + 8, isOver ? y + 8 : y);
    light.addColorStop(0, "#444");
    light.addColorStop(0.5, "#fff");
    light.addColorStop(1, "#444");
    context.fillStyle = light;
    context.fillRect(x, y, 8, 8);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.setScalar(times);
  return texture;
}
