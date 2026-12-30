// Everything written or printed in the park: one texture with the flag, the plaque and the sign of every stop.
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { stopsAlong } from './explore';
import type { Place, Terrain } from './load';

const ATLAS = 2048;
/** Four pictures across the top, each two by one. The wind in `things.ts` counts on the flag being the first of four. */
const PICTURE = [ATLAS / 4, ATLAS / 8] as const;
const PICTURES = ['flag', 'plaque', 'notice', 'map'] as const;
/** Below them one sign per place, five boards high. */
const SIGNS = 5;
const SIGN = [ATLAS / SIGNS, (ATLAS - PICTURE[1]) / 4] as const;
export const BOARDS = 5;

type Patch = [u0: number, v0: number, u1: number, v1: number];

export function pictureOf(name: (typeof PICTURES)[number]): Patch {
  const at = PICTURES.indexOf(name) / 4;
  return [at, PICTURE[1] / ATLAS, at + 0.25, 0];
}

/** One board of the sign of place number `slot`, counted from the top. */
export function boardOf(slot: number, board: number): Patch {
  const [x, y] = [(slot % SIGNS) * SIGN[0], PICTURE[1] + Math.floor(slot / SIGNS) * SIGN[1]];
  const tall = SIGN[1] / BOARDS;
  return [(x + 2) / ATLAS, (y + (board + 1) * tall - 2) / ATLAS, (x + SIGN[0] - 2) / ATLAS, (y + board * tall + 2) / ATLAS];
}

/** The park keeps two kinds of sign: carved planks at the camps, printed metal along the trail. */
export const CARVED = new Set(['tablones', 'comparticion', 'aguita', 'cumbre', 'lilis']);

const PARK = 'Armando Bermúdez';

/** Kilometres as the park's own signs give them, read from photographs; the rest are measured on the map. */
const WRITTEN: Partial<Record<string, number>> = { 'aguita>comparticion': 4, 'aguita>cruce': 3, 'comparticion>lilis': 3.6, 'cumbre>lilis': 1.2 };

/** The stops before and after a place on its route, with the way to each in kilometres. */
function neighbours({ route, places }: Terrain, place: Place): { name: string; far: number }[] {
  const long = route.reduce((sum, [x, z], i, all) => (i ? sum + Math.hypot(x - all[i - 1]![0], z - all[i - 1]![1]) : 0), 0);
  const stops = stopsAlong(route, places);
  const here = stops.findIndex(({ id }) => id === place.id);
  if (here < 0) return [];
  return [stops[here - 1]!, stops[here + 1]!].flatMap((stop) =>
    stop ? [{ name: places.find(({ id }) => id === stop.id)!.name, far: WRITTEN[[stop.id, place.id].sort().join('>')] ?? Math.abs(stop.progress - stops[here]!.progress) * long }] : [],
  );
}

export function letterTexture(terrain: Terrain): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('2D canvas unavailable');
  const within = (x: number, y: number, w: number, h: number, draw: () => void) => {
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(0, 0, w, h);
    pen.clip();
    draw();
    pen.restore();
  };
  const write = (text: string, x: number, y: number, room: number, size: number, color: string, weight = 700) => {
    pen.fillStyle = color;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    for (let fit = size; fit > 10; fit -= 1) {
      pen.font = `${weight} ${fit}px Archivo, "Helvetica Neue", Arial, sans-serif`;
      if (pen.measureText(text).width < room) break;
    }
    pen.fillText(text, x, y);
  };
  const picture = (name: (typeof PICTURES)[number], draw: (w: number, h: number) => void) =>
    within(PICTURES.indexOf(name) * PICTURE[0], 0, PICTURE[0], PICTURE[1], () => draw(...PICTURE));

  picture('flag', (w, h) => {
    // Bandera dominicana: white cross, blue and red quarters, the shield in the middle.
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, w, h);
    const arm = h * 0.19;
    const [side, tall] = [(w - arm) / 2, (h - arm) / 2];
    pen.fillStyle = '#002d62';
    pen.fillRect(0, 0, side, tall);
    pen.fillRect(w - side, h - tall, side, tall);
    pen.fillStyle = '#ce1126';
    pen.fillRect(w - side, 0, side, tall);
    pen.fillRect(0, h - tall, side, tall);
    pen.fillStyle = '#1f6b3a';
    pen.beginPath();
    pen.arc(w / 2, h / 2, arm * 0.4, 0, 7);
    pen.fill();
    pen.fillStyle = '#ce1126';
    pen.fillRect(w / 2 - arm * 0.2, h / 2 - arm * 0.24, arm * 0.2, arm * 0.44);
    pen.fillStyle = '#002d62';
    pen.fillRect(w / 2, h / 2 - arm * 0.24, arm * 0.2, arm * 0.44);
  });
  picture('plaque', (w, h) => {
    pen.fillStyle = '#1d1a17';
    pen.fillRect(0, 0, w, h);
    write('JUAN PABLO DUARTE', w / 2, h * 0.34, w * 0.88, 44, '#c9b48a');
    write('PADRE DE LA PATRIA', w / 2, h * 0.62, w * 0.88, 32, '#c9b48a', 500);
  });
  picture('notice', (w, h) => {
    // The yellow and green notices beside the shelters.
    pen.fillStyle = '#e3b51c';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1c6b45';
    pen.fillRect(0, h * 0.74, w, h * 0.26);
    write('CUIDA EL PARQUE', w / 2, h * 0.24, w * 0.86, 50, '#2b2a22');
    write('Llévate tu basura', w / 2, h * 0.5, w * 0.8, 36, '#2b2a22', 500);
    write('Parque Nacional', w / 2, h * 0.87, w * 0.8, 30, '#f4f1e2', 600);
  });
  picture('map', (w, h) => {
    pen.fillStyle = '#dcd6c4';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#4f7a4c';
    pen.fillRect(w * 0.05, h * 0.12, w * 0.5, h * 0.76);
    pen.strokeStyle = '#b3401c';
    pen.lineWidth = 5;
    pen.beginPath();
    pen.moveTo(w * 0.1, h * 0.75);
    for (let i = 1; i < 9; i++) pen.lineTo(w * (0.1 + i * 0.045), h * (0.75 - i * 0.06 + (i % 2) * 0.05));
    pen.stroke();
    pen.fillStyle = '#6d665a';
    for (let i = 0; i < 9; i++) pen.fillRect(w * 0.6, h * (0.16 + i * 0.085), w * (0.24 + ((i * 7) % 4) * 0.03), h * 0.03);
  });

  const [w, h] = [SIGN[0], SIGN[1] / BOARDS];
  terrain.places.forEach((place, slot) => {
    const carved = CARVED.has(place.id);
    const near = neighbours(terrain, place);
    const ink = carved ? '#e9dfc8' : '#f6f4ee';
    const board = (n: number, draw: () => void) =>
      within((slot % SIGNS) * w, PICTURE[1] + Math.floor(slot / SIGNS) * SIGN[1] + n * h, w, h, () => {
        pen.fillStyle = carved ? ['#4a3222', '#523726', '#45301f', '#4d3423', '#5c4028'][n]! : n === 0 ? '#12823f' : '#6f5a3c';
        pen.fillRect(0, 0, w, h);
        if (carved) {
          // Grain of the plank.
          for (let i = 0; i < 26; i++) {
            pen.fillStyle = i % 3 ? 'rgba(20,10,4,0.16)' : 'rgba(190,150,105,0.1)';
            pen.fillRect(((i * 97 + slot * 31) % 60) - 30, (i * 37.7 + n * 13) % h, w + 60, 1 + (i % 3));
          }
        } else {
          pen.strokeStyle = ink;
          pen.lineWidth = 3;
          pen.beginPath();
          pen.roundRect(6, 6, w - 12, h - 12, 14);
          pen.stroke();
        }
        draw();
      });
    const pair = (say: (stop: { name: string; far: number }) => string, size: number) => {
      if (near.length < 2) {
        if (near[0]) write(say(near[0]), w / 2, h / 2, w * 0.86, size, ink, 600);
        return;
      }
      near.forEach((stop, i) => write(say(stop), w * (0.26 + i * 0.48), h / 2, w * 0.41, size, ink, 600));
      pen.fillStyle = ink;
      pen.fillRect(w / 2 - 1.5, h * 0.2, 3, h * 0.6);
    };
    board(0, () => {
      // A tree stands for the park.
      pen.fillStyle = ink;
      pen.fillRect(w * 0.105, h * 0.5, 5, h * 0.32);
      for (const [x, y, r] of [[0.11, 0.3, 0.16], [0.075, 0.42, 0.12], [0.15, 0.42, 0.12]] as const) {
        pen.beginPath();
        pen.arc(w * x, h * y, h * r, 0, 7);
        pen.fill();
      }
      write('PARQUE NACIONAL', w * 0.59, h * 0.32, w * 0.68, 27, ink, 600);
      write(PARK.toUpperCase(), w * 0.59, h * 0.66, w * 0.68, 30, ink);
    });
    board(1, () => {
      write(place.name, w / 2, h * 0.36, w * 0.88, 40, ink);
      write(`Altura ${place.elevation.toLocaleString('en-US')} m`, w / 2, h * 0.74, w * 0.8, 23, ink, 500);
    });
    board(2, () => pair(({ name }) => name, 28));
    board(3, () => pair(({ far }) => `${far.toFixed(1)} km`, 28));
    board(4, () => {
      // No fires, no weapons, no litter, no noise.
      for (let i = 0; i < 4; i++) {
        const [x, y, r] = [w * (0.2 + i * 0.2), h / 2, h * 0.3];
        pen.fillStyle = '#f3efe4';
        pen.beginPath();
        pen.arc(x, y, r, 0, 7);
        pen.fill();
        pen.fillStyle = '#2b2622';
        if (i === 0) pen.fillRect(x - 4, y - r * 0.55, 8, r);
        else if (i === 1) pen.fillRect(x - r * 0.6, y - 4, r * 1.2, 8);
        else if (i === 2) pen.fillRect(x - r * 0.35, y - r * 0.35, r * 0.7, r * 0.75);
        else pen.fillRect(x - r * 0.45, y - 9, r * 0.5, 18);
        pen.strokeStyle = '#b3231c';
        pen.lineWidth = 5;
        pen.beginPath();
        pen.arc(x, y, r, 0, 7);
        pen.moveTo(x - r * 0.7, y - r * 0.7);
        pen.lineTo(x + r * 0.7, y + r * 0.7);
        pen.stroke();
      }
    });
  });

  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  return texture;
}
