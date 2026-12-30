import * as THREE from 'three';
import { hexToLinear, WORLDS, type CaseId, type Palette, type SectionId } from '../live/palette';
import { dress, type TableId } from '../live/table';
import { DEPTH } from './parts';
import { WAVES, type Backdrop, type Glass, type Shadow } from './optics';

export interface Table {
  id: TableId;
  ground: string;
  /** The light on the middle of it. */
  lamp: THREE.Color;
  /** 1 where the paper would stain the glass, so each piece needs a white lamp of its own; 0 where the paper lights it well. */
  own: number;
  /** 1 where a shadow can't be seen, but the colored light that comes through the glass can. */
  dark: number;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ease = (t: number) => t * t * (3 - 2 * t);
/** Seconds a wave of color takes to cover everything. */
const FILL = 0.85;
/** Seconds a piece has to be wanted before its wave starts, and seconds before the green comes back. A pointer crosses many pieces, and gaps between them. */
const PATIENCE = { piece: 0.05, green: 0.35 };
/** The width of a wave's edge, as a share of how far it has come. */
const EDGE = 0.16;

/** `closing` is the section that lends its paper to the green table. The CV cover asks for a darker one. */
export function layTables({ sections, glow }: Palette, closing: SectionId = 'contact') {
  const lay = (id: TableId, ground: string, lamp: THREE.Color): Table => {
    const [r, g, b] = hexToLinear(ground);
    // Paper that lacks one color can't show it through the glass.
    const own = 1 - ease(clamp((Math.min(r, g, b) - 0.12) / 0.25));
    return { id, ground, lamp, own, dark: Number(0.2126 * r + 0.7152 * g + 0.0722 * b < 0.2) };
  };
  const tables = { contact: lay('contact', sections[closing].ground, new THREE.Color(glow).multiplyScalar(0.7)) } as Record<TableId, Table>;
  for (const [id, { ground, lamp, ink }] of Object.entries(WORLDS)) {
    const light = hexToLinear(ink)[1] > 0.5;
    tables[id as CaseId] = lay(id as CaseId, ground, lamp ? new THREE.Color(lamp) : new THREE.Color().setScalar(light ? 0 : 0.3));
  }
  return tables;
}

/** Pours one paper over another: each new color grows out of a point until it is all there is. */
export function createWash(paper: Backdrop) {
  let base: Table | null = null;
  let waves: { table: Table; x: number; y: number; t: number; radius: number }[] = [];
  let waited = 0;
  const top = () => waves.at(-1)?.table ?? base;

  return {
    /** The color it has, or is about to have everywhere. */
    get table() {
      return top()!;
    },
    /** Lays a paper at once, and forgets every wave. */
    lay(table: Table) {
      base = table;
      waves = [];
      waited = 0;
    },
    /**
     * Asks for a paper, every frame, from a point in CSS pixels. `drop` is how far down the paper has moved, and `now` skips the wait.
     * True while something still moves.
     */
    want(table: Table, [x, y]: readonly [number, number], delta: number, still: boolean, drop = 0, now = false): boolean {
      const { x: width, y: height } = paper.uSize.value;
      if (!base || (still && top() !== table)) this.lay(table);
      if (top() === table) waited = 0;
      else if ((waited += delta) > (now ? 0 : table.id === 'contact' ? PATIENCE.green : PATIENCE.piece)) {
        waited = 0;
        if (waves.length === WAVES) base = waves.shift()!.table;
        waves.push({ table, x, y: y - drop, t: 0, radius: 0 });
      }
      for (const wave of waves) {
        wave.t = Math.min(1, wave.t + delta / FILL);
        const far = Math.hypot(Math.max(wave.x, width - wave.x), Math.max(wave.y + drop, height - wave.y - drop));
        wave.radius = ease(wave.t) * far * (1 + EDGE);
      }
      const full = waves.findLastIndex((wave) => wave.t === 1);
      if (full >= 0) {
        base = waves[full]!.table;
        waves = waves.slice(full + 1);
      }
      paper.uTable.value.set(base!.ground);
      paper.uLampColor.value.copy(base!.lamp);
      paper.uWaves.value.forEach((spot, i) => {
        const wave = waves[i];
        spot.set(wave?.x ?? 0, (wave?.y ?? 0) + drop, wave?.radius ?? 0);
        if (!wave) return;
        paper.uWaveGrounds.value[i]!.set(wave.table.ground);
        paper.uWaveLamps.value[i]!.copy(wave.table.lamp);
      });
      return waves.length > 0 || waited > 0;
    },
    /** Each of these words takes the ink of the paper it is on, as the edge of a wave comes to it. */
    dress(words: HTMLElement[], drop = 0) {
      const boxes = words.map((word) => word.getBoundingClientRect());
      words.forEach((word, i) => {
        const { left, top, width, height } = boxes[i]!;
        if (width) dress(word, this.at(left + width / 2, top + height / 2, drop).id);
      });
    },
    /** The paper under a point. */
    at(x: number, y: number, drop = 0): Table {
      return waves.findLast((wave) => Math.hypot(x - wave.x, y - drop - wave.y) < wave.radius * (1 - EDGE / 2))?.table ?? base!;
    },
  };
}
export type Wash = ReturnType<typeof createWash>;

/** How a piece is lit by the paper it is on. */
export interface Stand {
  own: number;
  dark: number;
}

/** How far light goes in a piece of the RG before it has fully taken the tint: less when a lamp stands right behind it. */
export const reachOn = ({ own }: Stand) => DEPTH * (1.6 - own * 0.55);

/** Lets a piece get used to a new paper; true while it does. `share` is how much of it belongs to the RG already. */
export function settle(stand: Stand, glass: Glass, shadow: Shadow, table: Table, delta: number, still: boolean, share = 1): boolean {
  const rate = still ? 1 : 1 - Math.exp(-delta * 9);
  let moving = false;
  for (const key of ['own', 'dark'] as const) {
    const gap = table[key] - stand[key];
    stand[key] = Math.abs(gap) < 0.004 ? table[key] : stand[key] + gap * rate;
    if (stand[key] !== table[key]) moving = true;
  }
  glass.uniforms.uWhite.value = stand.own * share;
  shadow.among(stand.dark, share);
  return moving;
}
