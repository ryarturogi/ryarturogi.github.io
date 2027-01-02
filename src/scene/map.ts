import * as THREE from 'three';
import { map } from '../live/map';
import type { TableId } from '../live/table';
import type { DockSource } from './dock';
import { createBackdrop, createGlass, createGround, createShadow, type Backdrop } from './optics';
import { DOCK_TURN, RG_CENTER, RG_SIZE, type PartId } from './parts';
import { createWash, reachOn, settle, type Table } from './wash';

/** Seconds for the RG to leave its corner and stand open, and for the flight through a piece. */
const OPEN = 1.5;
const DIVE = 1.35;
/** How far apart the pieces stand once open, and how each is held: nearer or farther, and slightly turned. */
const SPREAD = 1.13;
const HOLD: Record<PartId, [number, number, number, number]> = {
  arm: [40, 0.1, 0.07, 0.02],
  crown: [-30, 0.08, -0.14, -0.05],
  bend: [50, -0.1, -0.12, 0.04],
  cap: [-40, 0.04, -0.04, 0.03],
  stem: [30, -0.12, 0.06, -0.04],
  base: [70, 0.12, 0.04, -0.03],
  leg: [-20, -0.08, -0.16, 0.05],
  foot: [60, -0.14, -0.1, -0.05],
  hook: [40, 0.09, -0.1, 0.04],
  crest: [-10, -0.09, 0.1, -0.02],
  brow: [-50, 0.06, -0.08, 0.04],
  side: [-45, -0.06, 0.09, -0.03],
  back: [-25, 0.1, 0.05, 0.03],
  bowl: [-35, -0.12, -0.05, 0.03],
  keel: [45, 0.09, -0.07, -0.04],
  bar: [65, 0.07, -0.13, -0.04],
  tongue: [-15, -0.08, 0.1, 0.03],
};
/** Tilted less than the large RG of the last section, so the studio lamps don't wash the color off its faces. */
const TURN = [-0.1, 0.27, 0.04] as const;
/** How far the open RG follows the pointer. */
const LEAN = [0.14, 0.2] as const;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const during = (t: number, from: number, to: number) => smooth(clamp((t - from) / (to - from)));

export interface Corner {
  /** The whole tile, and the part of it where the R stands. */
  tile: DOMRect;
  box: DOMRect;
  /** Size of one logo unit in the corner tile. */
  unit: number;
  landed: number[];
  /** What it stands on. */
  table: Table;
}
interface View { width: number; height: number; distance: number }

/**
 * The RG as a menu: the same seventeen pieces, grown out of the corner until they
 * fill the screen, on a sheet of their own. Choosing one flies the camera
 * through it, and the glass turns into a window onto its case.
 */
export function createMap(studio: THREE.CubeTexture, page: Backdrop, sources: DockSource[]) {
  const dialog = map.dialog!;
  const slot = dialog.querySelector<HTMLElement>('[data-map-stage]')!;
  const line = dialog.querySelector<SVGElement>('[data-map-line]')!;
  const path = line.querySelector('path')!;
  const dot = line.querySelector('circle')!;
  const firstTitle = dialog.querySelector('.map-title')!;
  const firstList = dialog.querySelector('ol')!;

  const scene = new THREE.Scene();
  const paper: Backdrop = { ...createBackdrop(), uSize: page.uSize };
  const wash = createWash(paper);
  const words = [dialog, ...dialog.querySelectorAll<HTMLElement>('nav a, .map-hint, .map-close')];
  scene.add(createGround(paper));
  const pieces = sources.map(({ spec, geometry, center, distances, tint, id }) => {
    const glass = createGlass(studio, paper, distances);
    glass.uniforms.uTint.value.set(tint);
    const body = new THREE.Mesh(geometry, glass);
    const shadow = createShadow(body, glass);
    scene.add(body, shadow.mesh);
    const [away, ...turn] = HOLD[spec.id];
    return {
      id: spec.id,
      world: id,
      body,
      glass,
      shadow,
      away,
      hold: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
      home: new THREE.Vector3(center.x - RG_CENTER[0], RG_CENTER[1] - center.y, 0),
      heart: distances.heart,
      lift: 0,
      own: 0,
      dark: 0,
    };
  });

  /** 0 in the corner, 1 open. */
  let open = 0;
  let goal = 0;
  let time = 0;
  let flight: { piece: (typeof pieces)[number]; t: number; arrive: (() => void) | null; done: () => void } | null = null;
  let folded: (() => void) | null = null;
  let stage = new DOMRect();
  let last: readonly [number, number] = [0, 0];

  const corner = new THREE.Quaternion().setFromEuler(new THREE.Euler(...DOCK_TURN));
  const turn = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const up = new THREE.Vector3(0.25, 1, 0).normalize();
  const point = new THREE.Vector3();

  const ray = new THREE.Raycaster();

  /** Moves everything as if the camera flew into the heart of one piece. */
  function fly(view: View, t: number, { body, heart }: (typeof pieces)[number]) {
    const from = point.set(heart.at.x, heart.at.y, 0).multiplyScalar(body.scale.x).applyQuaternion(body.quaternion).add(body.position).clone();
    const end = Math.hypot(view.width, view.height) / 2 / (heart.room * body.scale.x);
    const zoom = Math.exp(Math.log(Math.max(end, 1)) * during(t, 0.08, 1));
    const face = new THREE.Quaternion().slerp(body.quaternion.clone().invert(), during(t, 0, 0.7));
    const to = from.clone().multiplyScalar(1 - during(t, 0, 0.62));
    for (const other of pieces) {
      other.body.position.sub(from).multiplyScalar(zoom).applyQuaternion(face).add(to);
      other.body.quaternion.premultiply(face);
      other.body.scale.multiplyScalar(zoom);
    }
  }

  function pose(view: View, lean: THREE.Vector2, home: Corner, still: boolean) {
    const place = (x: number, y: number) => new THREE.Vector3(x - view.width / 2, view.height / 2 - y, 0);
    const box = slot.getBoundingClientRect();
    // Once the dialog is closed its stage has no size, and the RG still has to fold.
    if (box.width) stage = box;
    const unit = Math.min(stage.width / (RG_SIZE[0] * SPREAD + 170), stage.height / (RG_SIZE[1] * SPREAD + 130));
    paper.uPaperZ.value = -unit * 210;
    const middle = place(stage.left + stage.width / 2, stage.top + stage.height / 2);
    const nook = place(home.box.left + home.box.width / 2, home.box.top + home.box.height / 2);
    turn.setFromEuler(euler.set(TURN[0] + lean.y * LEAN[0], TURN[1] + lean.x * LEAN[1], TURN[2]));

    pieces.forEach((piece, i) => {
      const { body, id } = piece;
      const wait = (i / (pieces.length - 1)) * 0.32;
      const out = during(open, 0.05 + wait, 0.65 + wait);
      const float = still ? 0 : out;
      const wave = time * 0.9 + i * 1.9;
      const from = piece.home.clone().multiplyScalar(home.unit).applyQuaternion(corner).add(nook);
      const to = piece.home.clone().multiplyScalar(SPREAD - piece.lift * 0.09).setZ(piece.away + piece.lift * 80);
      to.y += Math.sin(wave) * 5 * float;
      to.multiplyScalar(unit).applyQuaternion(turn).add(middle);
      body.position.lerpVectors(from, to, out);
      // They come toward the reader on their way, and each turns over once.
      body.position.z += Math.sin(out * Math.PI) * unit * (170 + wait * 560);
      const rest = turn.clone().multiply(piece.hold);
      spin.setFromEuler(euler.set(Math.sin(wave * 0.8) * 0.05 * float, Math.cos(wave * 0.7) * 0.07 * float, 0));
      rest.multiply(spin).slerp(spin.identity(), piece.lift * 0.3);
      body.quaternion.copy(corner).slerp(rest, out);
      if (!still) body.quaternion.multiply(spin.setFromAxisAngle(up, (1 - out) * Math.PI * 2));
      // A piece the reader has not met yet has an empty place in the corner, and grows from it.
      const met = lerp(home.landed[i]!, 1, during(open, 0.05, 0.4));
      body.scale.setScalar(Math.max(0.001, lerp(home.unit, unit, out) * met * (1 + piece.lift * 0.07)));
      piece.glass.uniforms.uClear.value = 0;
      if (map.active === id) drawLine(view, body, piece.lift);
    });
    if (flight) {
      fly(view, flight.t, flight.piece);
      flight.piece.glass.uniforms.uClear.value = clamp((flight.t - 0.36) / 0.42);
    }
    for (const { body, shadow, home: { x, y } } of pieces) {
      body.visible = body.position.z < view.distance * 0.7 || flight?.piece.body === body;
      shadow.mesh.visible = body.visible && !(flight && flight.t > 0.3);
      if (shadow.mesh.visible) shadow.follow(paper.uPaperZ.value, (Math.hypot(x, y) * 0.35 + 190) * body.scale.x);
    }
    light(home);
  }

  const onScreen = (view: View, { x, y, z }: THREE.Vector3) => {
    const near = view.distance / (view.distance - z);
    return [view.width / 2 + x * near, view.height / 2 - y * near] as const;
  };

  /** A thin line from the name to its piece, wherever the piece is now. From the second list it goes around the first one, by the side nearer to the piece. */
  function drawLine(view: View, body: THREE.Mesh, reveal: number) {
    const [x, y] = onScreen(view, body.position);
    const link = map.linkOf(map.active!);
    const name = link.firstElementChild!.getBoundingClientRect();
    const startY = name.top + name.height / 2;
    const around: [number, number][] = [];
    const list = link.closest('ol')!.getBoundingClientRect();
    const first = firstList.getBoundingClientRect();
    if (list.left > first.left) {
      // A name already below the first list needs no step.
      const edge = y < first.top + first.height / 2 ? firstTitle.getBoundingClientRect().top - 10 : Math.max(first.bottom + 14, startY > first.bottom ? startY : 0);
      around.push([list.left - 14, startY], [list.left - 14, edge], [first.left - 16, edge]);
    }
    path.setAttribute('d', `M${[[name.left - 8, startY], ...around, [x, y]].map((point) => point.join(' ')).join('L')}`);
    path.style.strokeDashoffset = String(1 - reveal);
    dot.setAttribute('cx', String(x));
    dot.setAttribute('cy', String(y));
    dot.style.opacity = String(clamp(reveal * 4 - 3));
  }

  /** The lamp stays behind the RG as it grows. */
  function light({ box }: Corner) {
    const grown = during(open, 0, 0.8);
    const x = lerp(box.left + box.width / 2, stage.left + stage.width / 2, grown);
    const y = lerp(box.top + box.height / 2, stage.top + stage.height / 2, grown);
    paper.uLamp.value.set(x, y, lerp(box.height * 0.65, Math.max(stage.height, stage.width) * 0.72, grown), -1e6);
  }

  /** Green, or the paper of the piece being chosen. It grows out of that piece, and in the corner it is the corner's again. */
  function paint(view: View, home: Corner, tables: Record<TableId, Table>, delta: number, still: boolean) {
    const piece = flight?.piece ?? pieces.find(({ id }) => id === map.active);
    const nook = [home.box.left + home.box.width / 2, home.box.top + home.box.height / 2] as const;
    if (piece) last = onScreen(view, piece.body.position);
    if (piece) wash.want(tables[piece.world], last, delta, still);
    else wash.want(goal ? tables.contact : home.table, goal && open === 1 ? last : nook, delta, still, 0, open < 1);
    wash.dress(words);
    for (const part of pieces) {
      settle(part, part.glass, part.shadow, wash.at(...onScreen(view, part.body.position)), delta, still);
      part.glass.uniforms.uReach.value = reachOn(part);
    }
  }

  /** The canvas is cut to the tile, and the cut grows until it is the screen. */
  function clip(canvas: HTMLCanvasElement, view: View, { tile }: Corner) {
    const grown = during(open, 0, 0.55);
    canvas.style.clipPath = grown === 1 ? '' : `inset(${[tile.top, view.width - tile.right, view.height - tile.bottom, tile.left].map((side) => `${(side * (1 - grown)).toFixed(1)}px`).join(' ')} round ${(24 * (1 - grown)).toFixed(1)}px)`;
  }

  return {
    scene,
    /** True from the first frame out of the corner to the last one back into it. */
    get busy() {
      return goal > 0 || open > 0;
    },
    /** The color it stands on, unless it is on its way back to the corner. */
    get paper() {
      return goal ? wash.table.ground : undefined;
    },
    /** `table` is what the corner stands on now. */
    open(table: Table) {
      wash.lay(table);
      for (const piece of pieces) Object.assign(piece, { own: table.own, dark: table.dark });
      goal = 1;
    },
    shut(done: () => void) {
      goal = 0;
      folded = done;
      if (open === 0) finish();
    },
    dive(id: PartId, arrive: () => void, done: () => void) {
      open = goal = 1;
      flight = { piece: pieces.find((piece) => piece.id === id)!, t: 0, arrive, done };
    },
    at(x: number, y: number, view: View, camera: THREE.Camera): PartId | null {
      if (open < 0.6) return null;
      ray.setFromCamera(new THREE.Vector2((x / view.width) * 2 - 1, 1 - (y / view.height) * 2), camera);
      const hit = ray.intersectObjects(pieces.map((piece) => piece.body), false)[0]?.object;
      return pieces.find((piece) => piece.body === hit)?.id ?? null;
    },
    /** Moves the RG for one frame; false once it is back in the corner or behind the reader. */
    update(delta: number, view: View, lean: THREE.Vector2, home: Corner, tables: Record<TableId, Table>, canvas: HTMLCanvasElement, still: boolean): boolean {
      time += delta;
      const step = still ? 1 : delta / OPEN;
      open = goal ? Math.min(1, open + step) : Math.max(0, open - step * 1.5);
      const { active } = map;
      const settle = 1 - Math.exp(-delta * 9);
      for (const piece of pieces) {
        piece.lift += (Number(piece.id === active || piece === flight?.piece) - piece.lift) * settle;
      }
      if (flight) {
        flight.t = Math.min(1, flight.t + delta / DIVE);
        // The page moves while the glass still covers all of it.
        if (flight.t > 0.12 && flight.arrive) {
          flight.arrive();
          flight.arrive = null;
        }
      }
      pose(view, lean, home, still);
      paint(view, home, tables, delta, still);
      clip(canvas, view, home);
      if (flight?.t === 1 || (open === 0 && goal === 0)) {
        finish();
        return false;
      }
      return true;
    },
  };

  function finish() {
    const done = flight?.done ?? folded;
    open = goal = 0;
    flight = folded = null;
    for (const piece of pieces) piece.lift = 0;
    done?.();
  }
}
