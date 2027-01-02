import * as THREE from 'three';

/** Every texture is drawn here, so the scene needs no image besides the club's crest. */
const FONT = "'Saira Extra Condensed', Impact, sans-serif";
type Pen = CanvasRenderingContext2D;

function sheet(w: number, h: number): [HTMLCanvasElement, Pen] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')!];
}
function texture(canvas: HTMLCanvasElement, { color = false, rx = 1, ry = 1 } = {}) {
  const made = new THREE.CanvasTexture(canvas);
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.repeat.set(rx, ry);
  made.anisotropy = 8;
  if (color) made.colorSpace = THREE.SRGBColorSpace;
  return made;
}

/** Random with a seed: the scene looks the same on every visit. */
export function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

/** Fractal noise that repeats without a seam, from 0 to 1. */
function noise(n: number, octaves: [cells: number, weight: number][], seed: number) {
  const out = new Float32Array(n * n);
  const sum = octaves.reduce((all, [, weight]) => all + weight, 0);
  octaves.forEach(([cells, weight], o) => {
    const random = seeded(seed + o * 97);
    const grid = Float32Array.from({ length: cells * cells }, random);
    // The eased position is the same for every row, so it is worked out once.
    const steps = Array.from({ length: n }, (_, i) => {
      const at = (i / n) * cells;
      const cell = Math.floor(at);
      const t = at - cell;
      return [cell, (cell + 1) % cells, t * t * (3 - 2 * t)] as const;
    });
    for (let y = 0; y < n; y++) {
      const [y0, y1, sy] = steps[y]!;
      for (let x = 0; x < n; x++) {
        const [x0, x1, sx] = steps[x]!;
        const a = grid[y0 * cells + x0]! * (1 - sx) + grid[y0 * cells + x1]! * sx;
        const b = grid[y1 * cells + x0]! * (1 - sx) + grid[y1 * cells + x1]! * sx;
        out[y * n + x]! += ((a * (1 - sy) + b * sy) * weight) / sum;
      }
    }
  });
  return out;
}

function grey(data: Float32Array, n: number, value: (v: number) => number = (v) => v) {
  const [canvas, pen] = sheet(n, n);
  const image = pen.createImageData(n, n);
  for (let i = 0; i < data.length; i++) {
    const v = Math.min(1, Math.max(0, value(data[i]!))) * 255;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v;
    image.data[i * 4 + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}
function bumps(height: Float32Array, n: number, strength: number) {
  const [canvas, pen] = sheet(n, n);
  const image = pen.createImageData(n, n);
  const at = (x: number, y: number) => height[((y + n) % n) * n + ((x + n) % n)]!;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const k = 127 / Math.hypot(dx, dy, 1);
    const i = (y * n + x) * 4;
    image.data[i] = dx * k + 128;
    image.data[i + 1] = dy * k + 128;
    image.data[i + 2] = k + 128;
    image.data[i + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

export function asphalt() {
  const n = 512;
  const grain = noise(n, [[128, 1], [256, 0.8], [64, 0.4]], 11);
  const dry = noise(n, [[3, 1], [8, 0.7], [19, 0.45], [47, 0.25]], 5).map((v) => THREE.MathUtils.smoothstep(v, 0.3, 0.72));
  // In a puddle the grain disappears under the water.
  const height = grain.map((v, i) => v * (0.06 + 0.94 * dry[i]!));
  return {
    normal: texture(bumps(height, n, 3.2), { rx: 12, ry: 12 }),
    roughness: texture(grey(dry.map((s, i) => 0.1 + s * (0.2 + grain[i]! * 0.34)), n), { rx: 8, ry: 8 }),
  };
}
export const leather = () => texture(bumps(noise(512, [[60, 1], [130, 0.7], [16, 0.3]], 23).map((v) => 1 - Math.abs(v - 0.5) * 2.2), 512, 1.5), { rx: 3, ry: 4 });
export const casting = () => texture(bumps(noise(256, [[90, 1], [128, 0.8]], 41), 256, 1.1), { rx: 6, ry: 6 });
/** Brushed metal and finger marks: they break the perfect reflection of the chrome. */
export const wear = () => texture(grey(noise(256, [[7, 1], [40, 0.4], [100, 0.3]], 67), 256, (v) => 0.85 + v * 0.25), { rx: 2, ry: 2 });

/** Pattern of the tyre: the same arrows as the ring of the crest. */
export function tread() {
  const [canvas, pen] = sheet(256, 1024);
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, 256, 1024);
  pen.strokeStyle = '#000';
  pen.lineCap = 'round';
  const line = (width: number, draw: () => void) => { pen.lineWidth = width; pen.beginPath(); draw(); pen.stroke(); };
  for (const dx of [-256, 0, 256]) {
    line(26, () => {
      pen.moveTo(dx + 40, 488); pen.quadraticCurveTo(dx + 110, 400, dx + 190, 292);
      pen.moveTo(dx + 40, 536); pen.quadraticCurveTo(dx + 110, 624, dx + 190, 732);
    });
    line(15, () => { pen.moveTo(dx + 178, 470); pen.lineTo(dx + 238, 350); pen.moveTo(dx + 178, 554); pen.lineTo(dx + 238, 674); });
  }
  line(9, () => { pen.moveTo(0, 512); pen.lineTo(256, 512); });
  for (const y of [196, 214, 810, 828]) line(4, () => { pen.moveTo(0, y); pen.lineTo(256, y); });
  return texture(canvas, { rx: 34 });
}

/** Paint of the tank, with the crest on both sides: v = 0.25 is the right one and 0.75 the left. */
export function tankPaint(color: string, crest: HTMLImageElement) {
  const n = 2048;
  const [canvas, pen] = sheet(n, n);
  pen.fillStyle = color;
  pen.fillRect(0, 0, n, n);
  const h = 400;
  const w = (h * crest.width) / crest.height;
  for (const turn of [false, true]) {
    pen.save();
    pen.translate(n / 2, turn ? n * 0.25 : n * 0.75);
    if (turn) pen.rotate(Math.PI);
    pen.drawImage(crest, 300 - w / 2, -h / 2 - 20, w, h);
    pen.restore();
  }
  return texture(canvas, { color: true });
}

const centred = (pen: Pen, font: string) => { pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = `${font} ${FONT}`; };

/** The engine's size on the air filter, on a clear ground. */
export function engineSize(text: string) {
  const [canvas, pen] = sheet(512, 176);
  pen.fillStyle = '#e9e5ea';
  centred(pen, 'italic 800 150px');
  pen.fillText(text, 256, 94);
  return texture(canvas, { color: true });
}

/** Speedometer: black face, a mark every 20 and the needle at zero. */
export function dial() {
  const n = 512;
  const [canvas, pen] = sheet(n, n);
  pen.fillStyle = '#0b0a0c';
  pen.fillRect(0, 0, n, n);
  pen.translate(n / 2, n / 2);
  pen.strokeStyle = pen.fillStyle = '#ece6e0';
  centred(pen, '600 44px');
  const ray = (a: number, from: number, to: number, width: number) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(Math.cos(a) * from, Math.sin(a) * from);
    pen.lineTo(Math.cos(a) * to, Math.sin(a) * to);
    pen.stroke();
  };
  for (let i = 0; i <= 20; i++) {
    const a = ((135 + i * 13.5) * Math.PI) / 180;
    ray(a, 236, i % 2 ? 216 : 204, i % 2 ? 4 : 8);
    if (i % 4 === 0) pen.fillText(String(i * 10), Math.cos(a) * 164, Math.sin(a) * 164);
  }
  pen.strokeStyle = '#ff2a1c';
  ray((135 * Math.PI) / 180, 0, 190, 9);
  return texture(canvas, { color: true });
}

export function numberPlate(title: string, small: string) {
  const [canvas, pen] = sheet(1024, 512);
  pen.fillStyle = '#e9e6e8';
  pen.fillRect(0, 0, 1024, 512);
  pen.strokeStyle = pen.fillStyle = '#1b0d16';
  pen.lineWidth = 14;
  pen.strokeRect(24, 24, 976, 464);
  centred(pen, '800 290px');
  pen.fillText(title, 512, 230, 900);
  centred(pen, '600 90px');
  pen.fillText(small, 512, 415, 900);
  return texture(canvas, { color: true });
}

/** Wall of stone blocks like those of Santo Domingo's Colonial Zone. */
export function wall() {
  const n = 1024;
  const pores = noise(n, [[180, 1], [90, 0.8], [30, 0.5]], 71);
  const stains = noise(n, [[5, 1], [13, 0.6]], 83);
  const random = seeded(19);
  const height = new Float32Array(n * n);
  const tone = new Float32Array(n * n);
  const rows = 8;
  const h = n / rows;
  for (let row = 0; row < rows; row++) {
    // Each row splits its stones in its own way and closes without a seam.
    const cuts = [0];
    while (cuts.at(-1)! < 1) cuts.push(cuts.at(-1)! + 0.17 + random() * 0.2);
    const xs = cuts.map((cut) => (cut / cuts.at(-1)!) * n);
    const shift = random() * n;
    const tones = xs.map(() => random());
    for (let y = row * h; y < (row + 1) * h; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const pore = pores[i]!;
      const px = (x + shift + (pore - 0.5) * 9 + n) % n;
      let k = 0;
      while (k < xs.length - 2 && xs[k + 1]! <= px) k++;
      const edge = Math.min(px - xs[k]!, xs[k + 1]! - px, y - row * h + (pore - 0.5) * 8, (row + 1) * h - y + (pore - 0.5) * 8);
      const stone = THREE.MathUtils.smoothstep(edge, 1, 8);
      const hole = THREE.MathUtils.smoothstep(pore, 0.66, 0.76);
      height[i] = stone * (0.62 + pore * 0.42 + tones[k]! * 0.12) - hole * 0.3;
      tone[i] = (0.5 + stone * (0.16 + tones[k]! * 0.3) - hole * 0.14) * (0.62 + stains[i]! * 0.62);
    }
  }
  return { color: texture(grey(tone, n), { rx: 15, ry: 1.75, color: true }), normal: texture(bumps(height, n, 3.4), { rx: 15, ry: 1.75 }) };
}

/** Raised letters on the side of the tyre. */
export function tyreLetters(text: string) {
  const [canvas, pen] = sheet(4096, 160);
  pen.fillStyle = '#fff';
  centred(pen, '800 150px');
  for (const at of [1024, 3072]) pen.fillText(text, at, 88, 1470);
  return texture(canvas, { color: true });
}

/** Timing cover, engraved with the name of the club. */
export function engraved(top: string, bottom: string) {
  const n = 1024;
  const [canvas, pen] = sheet(n, n);
  pen.fillStyle = '#d9d5dc';
  pen.fillRect(0, 0, n, n);
  pen.translate(n / 2, n / 2);
  pen.strokeStyle = pen.fillStyle = '#17101a';
  for (const [r, w] of [[478, 10], [318, 6]] as const) { pen.lineWidth = w; pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.stroke(); }
  centred(pen, '800 128px');
  const arc = (text: string, way: 1 | -1) => {
    const widths = [...text].map((letter) => pen.measureText(letter).width + 14);
    let a = (-way * widths.reduce((x, y) => x + y, 0)) / 398 / 2;
    [...text].forEach((letter, i) => {
      const half = (way * widths[i]!) / 398 / 2;
      a += half;
      pen.save();
      pen.rotate(a);
      pen.fillText(letter, 0, way * -398);
      pen.restore();
      a += half;
    });
  };
  arc(top, 1);
  arc(bottom, -1);
  pen.lineWidth = 7;
  for (let i = 0; i < 40; i++) { pen.rotate((Math.PI * 2) / 40); pen.beginPath(); pen.moveTo(0, 150); pen.lineTo(0, 292); pen.stroke(); }
  return texture(canvas, { color: true });
}
