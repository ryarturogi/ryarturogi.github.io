import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from "three";
import { dice } from "./wall";

export const PATTERNS = ["diamonds", "waves", "suns", "weave"] as const;
export type Pattern = (typeof PATTERNS)[number];

const [WIDE, TALL] = [1024, 512];
/** Red is painted with lime, green with dark earth, and blue is cut into the plaster. */
const [LIME, EARTH, CUT, NOTHING] = ["#f00", "#0f0", "#00f", "#000"];

/** Drawn once, because the builder makes a new house each time that its size changes. */
const pictures = new Map<Pattern, HTMLCanvasElement>();

/** Drawings that a hand makes on fresh plaster. Each one repeats to the sides without a seam. */
export function patternPicture(pattern: Pattern): CanvasTexture {
  const canvas = pictures.get(pattern) ?? draw(pattern);
  pictures.set(pattern, canvas);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.anisotropy = 8;
  return texture;
}

function draw(pattern: Pattern): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDE, TALL];
  const context = canvas.getContext("2d")!;
  const random = dice(PATTERNS.indexOf(pattern) + 61);
  context.fillStyle = NOTHING;
  context.fillRect(0, 0, WIDE, TALL);
  context.lineCap = context.lineJoin = "round";

  // No line made by hand is quite straight.
  const shake = () => (random() - 0.5) * 3.4;
  const line = (points: [number, number][], colour: string, wide: number, closed = false) => {
    context.strokeStyle = colour;
    context.lineWidth = wide;
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x + shake(), y + shake()) : context.moveTo(x, y)));
    if (closed) context.closePath();
    context.stroke();
  };
  const shape = (points: [number, number][], colour: string) => {
    context.fillStyle = colour;
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x + shake(), y + shake()) : context.moveTo(x, y)));
    context.fill();
  };
  const dot = (x: number, y: number, size: number, colour: string) => {
    context.fillStyle = colour;
    context.beginPath();
    context.ellipse(x + shake(), y + shake(), size * (0.92 + random() * 0.16), size * (0.92 + random() * 0.16), 0, 0, Math.PI * 2);
    context.fill();
  };
  const level = (y: number): [number, number][] => Array.from({ length: 33 }, (_, i) => [i * 32, y + (i % 32 ? shake() : 0)]);
  const dots = (y: number, count: number, size: number, colour: string) => {
    for (let i = 0; i < count; i++) dot(((i + 0.5) / count) * WIDE, y, size, colour);
  };
  const teeth = (y: number, high: number, count: number, colour: string) => {
    const wide = WIDE / count;
    for (let i = 0; i < count; i++) shape([[i * wide + 5, y], [(i + 1) * wide - 5, y], [(i + 0.5) * wide, y + high]], colour);
  };
  const border = () => {
    for (const y of [16, TALL - 16]) line(level(y), LIME, 13);
    for (const y of [36, TALL - 36]) line(level(y), CUT, 6);
  };

  if (pattern === "diamonds") {
    border();
    teeth(58, 46, 16, EARTH);
    teeth(TALL - 58, -46, 16, EARTH);
    for (let i = 0; i < 4; i++) {
      const [x, y] = [(i + 0.5) * 256, TALL / 2];
      const diamond = (size: number): [number, number][] => [[x, y - size], [x + size * 0.92, y], [x, y + size], [x - size * 0.92, y]];
      line(diamond(128), LIME, 12, true);
      shape(diamond(92), EARTH);
      shape(diamond(56), LIME);
      shape(diamond(28), NOTHING);
      line(diamond(110), CUT, 5, true);
      for (const side of [-1, 1]) dot(i * 256, y + side * 84, 17, LIME);
      dot(i * 256, y, 9, EARTH);
    }
  } else if (pattern === "waves") {
    const wave = (y: number, high: number, turn: number): [number, number][] =>
      Array.from({ length: 129 }, (_, i) => [i * 8, y + high * Math.sin((i / 128) * Math.PI * 4 + turn) + (high / 3) * Math.sin((i / 128) * Math.PI * 8 + turn * 2)]);
    for (let i = 0; i < 7; i++) {
      const y = 78 + i * 59;
      line(wave(y, 36, 0.3 + i * 0.16), i % 3 === 1 ? EARTH : LIME, i % 3 === 1 ? 20 : 11);
      line(wave(y + 27, 36, 0.38 + i * 0.16), CUT, 5);
    }
    for (let i = 0; i < 2; i++) {
      const [x, y] = [150 + i * 512, 290];
      dot(x, y, 78, NOTHING);
      line(Array.from({ length: 90 }, (_, k) => [x + Math.cos(k * 0.2) * (6 + k * 0.72), y + Math.sin(k * 0.2) * (6 + k * 0.72)]), LIME, 10);
    }
  } else if (pattern === "suns") {
    border();
    for (let i = 0; i < 4; i++) {
      const [x, y] = [(i + 0.5) * 256, TALL - 62];
      for (let k = 0; k <= 12; k++) {
        const angle = Math.PI + (k / 12) * Math.PI;
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        line([[x + cos * 134, y + sin * 134], [x + cos * (k % 2 ? 188 : 228), y + sin * (k % 2 ? 188 : 228)]], k % 2 ? EARTH : LIME, 14);
      }
      const half = (size: number): [number, number][] => Array.from({ length: 25 }, (_, k) => [x + Math.cos(Math.PI + (k / 24) * Math.PI) * size, y + Math.sin(Math.PI + (k / 24) * Math.PI) * size]);
      line(half(114), LIME, 12);
      line(half(92), CUT, 6);
      shape(half(72), EARTH);
      shape(half(36), LIME);
      const top = i * 256;
      shape([[top - 62, 62], [top + 62, 62], [top, 158]], EARTH);
      shape([[top + WIDE - 62, 62], [top + WIDE + 62, 62], [top + WIDE, 158]], EARTH);
      dot(top, 196, 13, LIME);
      if (!i) dot(WIDE, 196, 13, LIME);
    }
  } else {
    border();
    // Steps and crosses, as in a basket.
    const step = 64;
    for (let row = 0; row < 5; row++) for (let i = 0; i < 8; i++) {
      const [x, y] = [i * 128 + (row % 2) * 64, 96 + row * 80];
      // The one at the edge is drawn at both ends.
      for (const at of x ? [x] : [0, WIDE]) {
        shape([[at, y - 40], [at + step * 0.62, y], [at, y + 40], [at - step * 0.62, y]], (row + i) % 3 ? LIME : EARTH);
        shape([[at, y - 19], [at + 19, y], [at, y + 19], [at - 19, y]], NOTHING);
        dot(at, y, 6, LIME);
      }
    }
    dots(56, 32, 6, EARTH);
    dots(TALL - 56, 32, 6, EARTH);
  }
  return canvas;
}
