import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Shape, ExtrudeGeometry, SphereGeometry, TorusGeometry, Vector2, type Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Decor, Design } from "./design";
import { bunch, plankGeometry, type Fabrics } from "./kit";
import { planOfHouse, type Room, type Use } from "./plan";
import { arrange, gap, lampOf, type Thing } from "./rooms";
import { board, BOTTLE, BOWL, box, chair, disc, fleece, frond, JUG, noParts, paint, POT, put, sized, soft, stick, turned, URN, VASE, wear, type Parts, type Stuff } from "./shapes";
import type { Steps } from "./steps";
import { bands, diamonds, plaid, rings, threads, tiles, shadeOf, weave, type Cloth, type Painter } from "./textiles";
import { LINING } from "./wall";

interface Size {
  w: number;
  d: number;
  use: Use;
}
/** Each thing stands on the floor with its back to the wall behind it, at z = 0, and looks towards +z. */
type Maker = (parts: Parts, size: Size, style: Style) => void;

interface Style {
  /** The paint of the walls, and of the band at their foot when they have one. */
  wall: string;
  band?: string;
  /** The wood that is seen, and the one of the legs. */
  timber: string;
  dark: string;
  /** What is built with earth: the kitchen and the seats. */
  earth: string;
  linen: string;
  colours: string[];
  pots: string[];
  cloths: Record<Cloth, Painter>;
  /** Colour of the lamp by day, and of its light. */
  lamp: { make: (own: Parts, high: number) => void; colour: string; light: string; isPlain?: boolean };
  makers: Record<Exclude<Thing, "cot" | "seat" | "stove">, Maker>;
  /** What hangs over a bed or a seat, with its middle at the height of the eyes, on a wall at z = 0. */
  hang: (parts: Parts, style: Style) => void;
}

const FRUIT = ["#d98f2b", "#b5432c", "#7f9a3a", "#d9a53a"];
const fruit = (clay: BufferGeometry[], x: number, y: number, z: number) => FRUIT.forEach((colour, i) =>
  clay.push(paint(new SphereGeometry(0.044, 12, 10).translate(x + Math.cos(i * 1.7) * 0.06, y + (i === 3 ? 0.045 : 0), z + Math.sin(i * 1.7) * 0.06), colour)));

/** A mattress with its sheets, a blanket and pillows, on a frame that is `low` metres high. */
function bedding({ cloth, woven }: Parts, { w, d }: Size, { linen }: Style, low: number, pillow: string, part = 0.52) {
  cloth.push(soft(w - 0.06, 0.26, d - 0.14, 0, low + 0.1, d / 2 + 0.03, linen, 9), soft(w + 0.05, 0.28, 0.24, 0, low + 0.127, d * (0.98 - part) + 0.02, linen, 7));
  woven.push(wear(soft(w + 0.03, 0.27, d * part, 0, low + 0.122, d * (0.97 - part / 2), "#fff", 9), "blanket"));
  for (const x of w > 1.4 ? [-0.38, 0.38] : [0]) cloth.push(soft(0.62, 0.17, 0.4, x, low + 0.28, 0.34, pillow, 3));
}

/** Cushions that lean on the back of a seat. */
function cushions({ cloth, woven }: Parts, w: number, y: number, z: number, colours: string[]) {
  const count = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i < count; i++) {
    const cushion = soft(0.44, 0.42, 0.15, 0, 0, 0, colours[i % colours.length]!, 3);
    const [made, into] = i % 2 ? [cushion, cloth] : [wear(cushion, "cushion", "front"), woven];
    into.push(made.rotateX(-0.25).translate(((i + 0.5) / count - 0.5) * (w - 0.1), y, z));
  }
}

const roundRug = ({ woven }: Parts, r: number, z: number) => woven.push(wear(new CylinderGeometry(r, r, 0.014, 56).translate(0, 0.008, z), "rug"));
const longRug = ({ woven, cloth }: Parts, w: number, d: number, z: number, fringe: string) => {
  woven.push(wear(new BoxGeometry(w, 0.014, d).translate(0, 0.008, z), "rug"));
  for (let i = 0; i < 40; i++) for (const side of [-1, 1]) cloth.push(box(0.055, 0.006, 0.01, side * (w / 2 + 0.025), 0.005, z + (i / 39 - 0.5) * (d - 0.03), fringe));
};

/** The kitchen: a block of earth with a stove for wood, a table top, and a board with pots above. */
const kitchen = (more?: (parts: Parts, size: Size, style: Style) => void): Maker => (parts, size, style) => {
  const { clay, wood } = parts;
  const { w, d } = size;
  const { pots, timber, earth } = style;
  clay.push(soft(w, 0.86, d, 0, 0.42, d / 2, earth, 12));
  wood.push(board(w * 0.5, d - 0.06, 0.05, -w * 0.24, 0.875, d / 2, timber));
  // The stove burns wood under a plate of iron.
  clay.push(box(0.46, 0.3, 0.02, w * 0.26, 0.42, d + 0.002, "#2a1b14"), disc(0.2, 0.03, w * 0.26, 0.87, d / 2, "#33302e"), turned(sized(POT, 1.05), w * 0.26, 0.885, d / 2, pots[3]!));
  clay.push(turned(JUG, -w * 0.4, 0.9, d * 0.4, pots[0]!), turned(BOWL, -w * 0.18, 0.9, d * 0.55, pots[1]!), turned(sized(BOWL, 1.3), -w * 0.05, 0.9, d * 0.35, pots[0]!));
  wood.push(board(w * 0.8, 0.24, 0.045, 0, 1.42, 0.13, timber));
  for (const x of [-0.3, 0.3]) wood.push(stick([x * w, 1.4, 0.2], [x * w, 1.24, 0.02], 0.014, timber));
  for (let i = 0; i < 5; i++) clay.push(turned(sized(i % 2 ? JUG : BOWL, 0.75 + (i % 3) * 0.12), (i / 4 - 0.5) * w * 0.68, 1.445, 0.13, pots[(i + 1) % pots.length]!));
  more?.(parts, size, style);
};

/** A band of cement tiles on the front of the kitchen, and another over it. */
const tiled = ({ tile }: Parts, { w, d }: Size) => {
  const plate = (wide: number, high: number, x: number, y: number, z: number) => {
    const times = Math.max(1, Math.round(wide / high));
    tile.push(wear(new BoxGeometry(wide, high, 0.016, times).translate(x, y, z), "tiles", "front", times));
  };
  const free = w * 0.26 - 0.26 + w / 2 - 0.06;
  plate(free, 0.6, -w / 2 + 0.06 + free / 2, 0.42, d + 0.002);
  plate(w - 0.12, 0.34, 0, 1.07, 0.02);
};

type Filler = (parts: Parts, row: number, y: number, size: Size, style: Style) => void;
/** Shelves with a back of boards. `fill` puts the things on each one. */
const shelf = (fill: Filler): Maker => (parts, size, style) => {
  const { wood } = parts;
  const { w, d } = size;
  for (const x of [-1, 1]) wood.push(box(0.05, 1.7, d - 0.04, x * (w / 2 - 0.025), 0.85, d / 2, style.timber));
  for (let i = 0; i < 4; i++) wood.push(paint(plankGeometry(1.62, w / 4 - 0.008, 0.02).rotateZ(Math.PI / 2).translate((i - 1.5) * (w / 4) * 0.97, 0.87, 0.03), style.dark));
  [0.12, 0.55, 0.98, 1.4].forEach((y, row) => {
    wood.push(board(w - 0.06, d - 0.06, 0.04, 0, y, d / 2 + 0.01, style.timber));
    fill(parts, row, y + 0.02, size, style);
  });
};
const books: Filler = ({ cloth }, row, y, { w, d }, { colours, linen }) => {
  for (let i = 0; i < 7; i++) cloth.push(box(0.045, 0.21 + ((i * 5) % 3) * 0.03, 0.17, -w * 0.36 + i * 0.056, y + 0.105 + ((i * 5) % 3) * 0.015, d / 2 + 0.02, [...colours, linen][(i + row) % 5]!));
};
const jugs: Filler = ({ clay }, row, y, { d }, { pots }) => {
  for (let i = 0; i < 3; i++) clay.push(turned(sized(i === 1 ? BOWL : JUG, 0.95), (i - 1) * 0.29, y, d / 2, pots[(i + row) % pots.length]!));
};
const basket = (parts: Parts, r: number, high: number, x: number, y: number, z: number, colour = "#ffffff") =>
  parts.cane.push(turned([[0, 0], [r * 0.8, 0], [r, high * 0.55], [r * 0.93, high], [r * 0.86, high], [r * 0.9, high * 0.55], [r * 0.72, 0.02], [0, 0.02]], x, y, z, colour));
const folded = (cloth: BufferGeometry[], x: number, y: number, z: number, w: number, colours: string[]) =>
  colours.forEach((colour, i) => cloth.push(soft(w - (i % 2) * 0.02, 0.065, 0.24, x, y + 0.033 + i * 0.062, z, colour, 7)));

const chest = (top: (parts: Parts, size: Size, style: Style) => void): Maker => (parts, size, style) => {
  const { w, d } = size;
  parts.wood.push(box(w, 0.4, d - 0.05, 0, 0.24, d / 2, style.dark), board(w + 0.05, d, 0.05, 0, 0.465, d / 2, style.timber));
  for (const x of [-0.25, 0.25]) parts.wood.push(box(w * 0.46, 0.3, 0.02, x * w, 0.25, d - 0.02, style.timber));
  parts.clay.push(...[-0.05, 0.05].map((x) => paint(new SphereGeometry(0.016, 10, 8).translate(x * w, 0.27, d + 0.002), "#3a2b20")));
  top(parts, size, style);
};

/** A slice of a trunk on its foot, with something to eat from. */
function roundTable({ wood, clay }: Parts, z: number, { timber, dark, pots }: Style, high = 0.74, r = 0.54) {
  wood.push(paint(new CylinderGeometry(r, r - 0.02, 0.06, 40).translate(0, high - 0.03, z), timber), disc(0.07, high - 0.06, 0, (high - 0.06) / 2, z, dark, 0.13), disc(0.26, 0.05, 0, 0.04, z, dark, 0.3));
  clay.push(turned(JUG, 0.14, high, z - 0.1, pots[0]!), turned(sized(BOWL, 1.4), -0.17, high, z + 0.08, pots[1]!));
  fruit(clay, -0.17, high + 0.09, z + 0.08);
}
const around = (z: number, r: number, count: number, first: number, make: (own: Parts, i: number) => void, parts: Parts) => {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + first;
    put(parts, (own) => make(own, i), Math.sin(angle) * r, 0, z + Math.cos(angle) * r, angle + Math.PI);
  }
};

const cord = ({ wood }: Parts, from: number, high: number) => { if (high > from) wood.push(box(0.012, high - from, 0.012, 0, (from + high) / 2, 0, "#4b3a2a")); };

/** The furniture of the country houses of Ocoa: earth, palm, and the colours of clay. */
const campo: Style = {
  wall: "#f1dfc6", timber: "#d9b48a", dark: "#b98a5e", earth: "#e2c4a0", linen: "#efe6d6",
  colours: ["#a6452e", "#c98d3f", "#39536b", "#efe6d6"], pots: ["#b86d47", "#e8d3b4", "#39536b", "#7d3f28"],
  cloths: {
    rug: rings("#d8c08e", [[0.84, 0.92, "#a6452e"], [0.5, 0.56, "#39536b"], [0.2, 0.26, "#a6452e"]]),
    blanket: bands("#c98d3f", [["#c98d3f", 150], ["#39536b", 16], ["#efe0c2", 10], ["#39536b", 16], ["#c98d3f", 64]]),
    cushion: bands("#a6452e", [["#a6452e", 70], ["#e9d5b0", 9], ["#a6452e", 14], ["#e9d5b0", 9]]),
    tiles: tiles("#efe0c8", ["#a6452e", "#39536b", "#c98d3f"]),
  },
  lamp: {
    colour: "#e2bd84", light: "#ffae52",
    make(own, high) {
      own.lamp.push(new SphereGeometry(0.24, 26, 12, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 0.06, 0), new TorusGeometry(0.235, 0.014, 8, 36).rotateX(Math.PI / 2).translate(0, 0.03, 0));
      cord(own, 0.28, high);
    },
  },
  makers: {
    bed(parts, size, style) {
      const { w, d } = size;
      parts.wood.push(box(w, 0.2, d - 0.05, 0, 0.24, d / 2, style.timber));
      for (let i = 0; i < 3; i++) parts.wood.push(paint(plankGeometry(w, 0.24, 0.05).translate(0, 0.46 + i * 0.245, 0.04), style.timber));
      for (const x of [-1, 1]) for (const z of [0.1, d - 0.1]) parts.wood.push(box(0.1, 0.16, 0.1, x * (w / 2 - 0.07), 0.08, z, style.dark));
      bedding(parts, size, style, 0.34, "#f7f1e6");
    },
    bench(parts, { w, d }, { earth, linen, colours }) {
      // Seats of earth are part of the wall.
      parts.clay.push(soft(w, 0.42, d, 0, 0.2, d / 2, earth, 9), soft(w, 0.82, 0.16, 0, 0.42, 0.07, earth, 9));
      parts.cloth.push(soft(w - 0.12, 0.14, d - 0.2, 0, 0.47, d / 2 + 0.06, linen, 6));
      cushions(parts, w, 0.72, 0.24, [colours[1]!, colours[2]!]);
    },
    kitchen: kitchen(),
    shelf: shelf((parts, row, y, size, style) => {
      (row % 2 ? jugs : books)(parts, row, y, size, style);
      if (row === 0) basket(parts, 0.15, 0.24, size.w * 0.27, y, size.d / 2);
      if (row === 2) parts.clay.push(turned(sized(JUG, 0.9), size.w * 0.3, y, size.d / 2, style.pots[0]!));
    }),
    chest: chest(({ clay }, { w, d }, { pots }) => clay.push(turned(JUG, w * 0.26, 0.49, d / 2, pots[1]!), turned(BOWL, -w * 0.2, 0.49, d / 2, pots[0]!))),
    table(parts, { d }, style) {
      const z = d / 2;
      roundRug(parts, 1.12, z);
      roundTable(parts, z, style);
      around(z, 0.74, 4, 0.6, ({ wood }) => {
        wood.push(disc(0.19, 0.06, 0, 0.44, 0, style.timber, 0.17));
        for (let k = 0; k < 3; k++) wood.push(stick([Math.cos(k * 2.1) * 0.15, 0, Math.sin(k * 2.1) * 0.15], [Math.cos(k * 2.1) * 0.09, 0.42, Math.sin(k * 2.1) * 0.09], 0.022, style.dark));
      }, parts);
    },
    plant({ clay, leaf }, { d }, { pots }) {
      clay.push(turned(URN, 0, 0, d / 2, pots[0]!));
      leaf.push(bunch(18, { height: 0.95, width: 0.1, lean: 0.7, spread: 0.07, parts: 5, seed: 12 }).translate(0, 0.32, d / 2));
    },
  },
  hang({ woven, cane }) {
    // Trays of palm, as the ones that clean the coffee.
    for (const [x, y, r] of [[-0.36, 0.02, 0.23], [0.1, 0.14, 0.18], [0.44, -0.06, 0.15]]) {
      woven.push(wear(new CylinderGeometry(r, r, 0.012, 40).translate(x!, 0.02, -y!), "rug").rotateX(Math.PI / 2));
      cane.push(paint(new TorusGeometry(r, 0.014, 8, 40).translate(x!, y!, 0.028), "#ffffff"));
    }
  },
};

/** The cold nights of Constanza and Valle Nuevo: pine, wool, and a fire. */
const montana: Style = {
  wall: "#ddb98c", timber: "#a8713f", dark: "#6d4526", earth: "#c69a70", linen: "#e9dcc4",
  colours: ["#7a2b22", "#2f4a3a", "#b98d4c", "#e9dcc4"], pots: ["#5f6f63", "#d9c6a5", "#8a4630", "#3b3532"],
  cloths: {
    rug: diamonds("#5b2a21", ["#d9b77c", "#2f4a3a", "#8b3a2a"], 3, 3), blanket: plaid("#8c2f25", "#2a1c1a", "#e6cf9f"),
    cushion: plaid("#2f4a3a", "#16241c", "#d9c08c"), tiles: tiles("#d9c6a5", ["#5f6f63", "#8a4630", "#b98d4c"]),
  },
  lamp: {
    colour: "#ffdca0", light: "#ff9a3c", isPlain: true,
    make(own, high) {
      own.lamp.push(new CylinderGeometry(0.085, 0.1, 0.24, 20).translate(0, 0.08, 0));
      own.clay.push(disc(0.15, 0.025, 0, -0.05, 0, "#2e2824"), disc(0.03, 0.09, 0, 0.245, 0, "#2e2824", 0.15), paint(new TorusGeometry(0.05, 0.007, 6, 20).translate(0, 0.33, 0), "#2e2824"));
      for (let i = 0; i < 4; i++) { const [x, z] = [Math.cos(i * 1.571) * 0.13, Math.sin(i * 1.571) * 0.13]; own.clay.push(stick([x, -0.05, z], [x, 0.21, z], 0.007, "#2e2824")); }
      cord(own, 0.37, high);
    },
  },
  makers: {
    bed(parts, size, style) {
      const { w, d } = size;
      const { wood, cloth } = parts;
      // Trunks of pine without their bark.
      for (const x of [-1, 1]) {
        wood.push(stick([x * (w / 2 - 0.07), 0, 0.08], [x * (w / 2 - 0.07), 1.12, 0.08], 0.065, style.timber, 0.055), stick([x * (w / 2 - 0.07), 0, d - 0.08], [x * (w / 2 - 0.07), 0.62, d - 0.08], 0.065, style.timber, 0.058));
        wood.push(stick([x * (w / 2 - 0.06), 0.3, 0.08], [x * (w / 2 - 0.06), 0.3, d - 0.08], 0.055, style.timber));
      }
      for (const y of [0.56, 0.76, 0.98]) wood.push(stick([-w / 2 + 0.07, y, 0.08], [w / 2 - 0.07, y, 0.08], 0.052, style.timber));
      for (const y of [0.3, 0.5]) wood.push(stick([-w / 2 + 0.07, y, d - 0.08], [w / 2 - 0.07, y, d - 0.08], 0.05, style.timber));
      bedding(parts, { ...size, w: w - 0.16, d: d - 0.06 }, style, 0.36, "#efe4cf", 0.6);
      cloth.push(fleece(w * 0.62, 0.62, 0.08, 0.635, d * 0.74, "#efe6d4"));
    },
    bench(parts, { w, d }, style) {
      const { wood, cloth } = parts;
      wood.push(board(w, d - 0.12, 0.08, 0, 0.36, d / 2 + 0.04, style.timber));
      for (const x of [-1, 1]) wood.push(paint(new CylinderGeometry(0.14, 0.16, 0.32, 18).translate(x * (w / 2 - 0.22), 0.16, d / 2 + 0.03), style.dark), box(0.08, 0.36, d - 0.1, x * (w / 2 - 0.04), 0.5, d / 2 + 0.03, style.timber));
      for (const y of [0.52, 0.72]) wood.push(paint(plankGeometry(w - 0.04, 0.17, 0.045).translate(0, y, 0.05), style.timber));
      cloth.push(soft(w - 0.2, 0.15, d - 0.2, 0, 0.47, d / 2 + 0.06, style.colours[1]!, 6));
      cushions(parts, w - 0.25, 0.73, 0.22, [style.colours[0]!, style.colours[2]!]);
      cloth.push(fleece(0.62, d - 0.12, w * 0.24, 0.56, d / 2 + 0.08, "#f0e7d6"));
    },
    kitchen: kitchen(({ clay, wood }, { w }) => {
      // Pots of copper hang under the board.
      wood.push(stick([-w * 0.36, 1.35, 0.2], [w * 0.36, 1.35, 0.2], 0.01, "#2e2824"));
      [0.09, 0.075, 0.06, 0.1].forEach((r, i) => {
        const x = (i / 3 - 0.5) * w * 0.6;
        clay.push(paint(new SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).rotateX(Math.PI / 2 - 0.12).translate(x, 1.17, 0.13), "#d9824a"), paint(new TorusGeometry(r, 0.005, 6, 26).rotateX(-0.12).translate(x, 1.17, 0.13), "#a85d33"), stick([x, 1.17 + r, 0.14], [x, 1.35, 0.2], 0.007, "#a85d33"));
      });
    }),
    shelf(parts, size, style) {
      if (size.use !== "live") {
        return shelf((own, row, y, { w, d }) => {
          if (row === 0) folded(own.cloth, -w * 0.2, y, d / 2, 0.42, [style.colours[0]!, style.linen, style.colours[1]!, style.colours[2]!]);
          else if (row === 2) folded(own.cloth, w * 0.2, y, d / 2, 0.42, [style.colours[1]!, style.linen, style.colours[0]!]);
          (row % 2 ? jugs : row ? books : () => {})(own, row, y, size, style);
          if (row === 0) basket(own, 0.15, 0.26, w * 0.28, y, d / 2);
        })(parts, size, style);
      }
      // The living room has a fireplace of earth that gets narrow towards the roof.
      const { clay, wood, fire } = parts;
      const { w, d } = size;
      for (const x of [-1, 1]) clay.push(soft(0.24, 0.86, d, x * (w / 2 - 0.12), 0.42, d / 2, style.earth, 9));
      clay.push(soft(w, 0.2, d, 0, 0.88, d / 2, style.earth, 9), soft(w * 0.72, 0.5, d * 0.86, 0, 1.18, d * 0.43, style.earth, 6), soft(w * 0.46, 0.5, d * 0.74, 0, 1.5, d * 0.37, style.earth, 6));
      clay.push(box(w - 0.4, 0.8, 0.03, 0, 0.42, 0.04, "#1f1512"), board(w - 0.36, d - 0.02, 0.05, 0, 0.03, d / 2, "#8d6a4e"));
      wood.push(board(w + 0.06, d + 0.05, 0.05, 0, 1, d / 2 + 0.02, style.dark));
      for (const [x, z, turn] of [[-0.05, 0.2, 0.25], [0.06, 0.25, -0.3], [0, 0.15, 0.02]]) wood.push(paint(new CylinderGeometry(0.035, 0.04, 0.42, 12).rotateZ(Math.PI / 2).rotateY(turn!).translate(x!, 0.095 + z! * 0.06, z!), "#5a3b25"));
      [[-0.11, 0.2], [0.02, 0.32], [0.12, 0.22], [-0.03, 0.18], [0.07, 0.14]].forEach(([x, high], i) => fire.push(new ConeGeometry(0.05, high, 9, 3).translate(x!, 0.12 + high! / 2, 0.18 + (i % 2) * 0.05)));
      clay.push(turned(sized(JUG, 0.8), -w * 0.34, 1.025, d / 2, style.pots[0]!), turned(sized(JUG, 0.62), -w * 0.18, 1.025, d / 2 + 0.03, style.pots[1]!));
    },
    chest: chest(({ cloth, lamp, clay }, { w, d }, { colours, linen }) => {
      folded(cloth, -w * 0.22, 0.49, d / 2, 0.4, [colours[1]!, linen, colours[0]!]);
      lamp.push(new CylinderGeometry(0.05, 0.055, 0.15, 18).translate(w * 0.28, 0.6, d / 2));
      clay.push(disc(0.075, 0.03, w * 0.28, 0.505, d / 2, "#2e2824"), disc(0.02, 0.05, w * 0.28, 0.7, d / 2, "#2e2824", 0.07));
    }),
    table(parts, { d }, style) {
      const { wood, clay } = parts;
      const z = d / 2;
      longRug(parts, 1.95, 1.55, z, "#d9c6a5");
      for (let i = 0; i < 3; i++) wood.push(board(1.08, 0.245, 0.06, 0, 0.72, z + (i - 1) * 0.25, style.timber));
      for (const x of [-0.42, 0.42]) wood.push(box(0.1, 0.66, 0.6, x, 0.35, z, style.dark));
      wood.push(box(0.84, 0.09, 0.05, 0, 0.3, z, style.dark));
      for (const side of [-1, 1]) {
        wood.push(board(1, 0.24, 0.05, 0, 0.44, z + side * 0.58, style.timber));
        for (const x of [-0.36, 0.36]) wood.push(box(0.06, 0.42, 0.2, x, 0.21, z + side * 0.58, style.dark));
      }
      clay.push(turned(POT, 0.05, 0.75, z, style.pots[3]!), turned(sized(BOWL, 0.8), -0.3, 0.75, z + 0.2, style.pots[1]!), turned(sized(BOWL, 0.8), 0.34, 0.75, z - 0.2, style.pots[1]!));
      for (const [x, away] of [[-0.3, -0.18], [0.32, 0.2]]) clay.push(turned([[0, 0], [0.04, 0], [0.042, 0.09], [0.034, 0.09], [0.03, 0.02], [0, 0.02]], x!, 0.75, z + away!, style.pots[0]!));
    },
    plant(parts, { d }) {
      basket(parts, 0.22, 0.34, 0, 0, d / 2);
      parts.clay.push(disc(0.18, 0.02, 0, 0.29, d / 2, "#3b2a1c"));
      for (let i = 0; i < 13; i++) parts.leaf.push(...frond(0.5 + (i % 4) * 0.08, 0.11, i * 2.4, 0.95 + (i % 3) * 0.3, "#ffffff", 13).map((leaf) => leaf.translate(0, 0.28, d / 2)));
    },
  },
  hang({ woven, wood, cloth }) {
    // A cloth of the loom on a branch.
    woven.push(wear(new BoxGeometry(1.05, 0.56, 0.012).translate(0, -0.02, 0.03), "rug", "front"));
    wood.push(stick([-0.62, 0.27, 0.035], [0.62, 0.275, 0.035], 0.017, "#8a5c36", 0.013));
    for (let i = 0; i < 34; i++) cloth.push(box(0.012, 0.07, 0.006, (i / 33 - 0.5) * 1.02, -0.335, 0.03, "#d9c6a5"));
  },
};

/** The houses by the sea: lime, blue, a net over the bed and a hammock. */
const mar: Style = {
  wall: "#f6f5ef", band: "#7fb6b8", timber: "#e6dccb", dark: "#c9b99f", earth: "#f0ece1", linen: "#fbf9f3",
  colours: ["#2f7f93", "#7fb6b8", "#e4c98f", "#fbf9f3"], pots: ["#5a9fae", "#f4efe2", "#2c6480", "#dcb98a"],
  cloths: {
    rug: rings("#dcc79c", [[0.9, 1, "#3f8a9c"], [0.62, 0.68, "#f4efe2"], [0.3, 0.36, "#3f8a9c"]]),
    blanket: bands("#f7f4ea", [["#f7f4ea", 46], ["#3f8a9c", 22], ["#f7f4ea", 10], ["#3f8a9c", 6]]),
    cushion: bands("#f7f4ea", [["#f7f4ea", 26], ["#2f7f93", 26]], true), tiles: tiles("#f4f2ea", ["#3f8a9c", "#1f5670", "#e4c98f"]),
  },
  lamp: {
    colour: "#efd9b0", light: "#ffc47c",
    make(own, high) {
      own.lamp.push(new SphereGeometry(0.25, 26, 18).scale(1, 0.86, 1).translate(0, 0.1, 0));
      cord(own, 0.3, high);
    },
  },
  makers: {
    bed(parts, size, style) {
      const { w, d } = size;
      const { wood, net, cane } = parts;
      wood.push(box(w, 0.18, d - 0.05, 0, 0.26, d / 2, style.timber));
      for (const x of [-1, 1]) for (const z of [0.08, d - 0.09]) wood.push(box(0.09, z < 1 ? 1 : 0.42, 0.09, x * (w / 2 - 0.045), z < 1 ? 0.5 : 0.21, z, style.timber));
      wood.push(box(w, 0.07, 0.05, 0, 0.99, 0.08, style.timber), box(w, 0.07, 0.05, 0, 0.46, 0.08, style.timber));
      cane.push(box(w - 0.16, 0.46, 0.02, 0, 0.72, 0.08, "#ffffff"));
      bedding(parts, size, style, 0.34, "#ffffff", 0.36);
      // The net hangs from a ring, and falls around the bed in folds.
      const [top, foot] = [1.95, 0.2];
      const fall = new LatheGeometry(Array.from({ length: 15 }, (_, i) => new Vector2(1, i / 14)), 120);
      const at = fall.getAttribute("position");
      for (let i = 0; i < at.count; i++) {
        const t = at.getY(i);
        const angle = Math.atan2(at.getZ(i), at.getX(i));
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        const edge = (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (-1 / 6);
        const down = 1 - t;
        const open = 0.13 + 0.87 * Math.min(1, down * 1.12) ** 0.62;
        const folds = 1 + (0.035 + 0.02 * down) * Math.sin(angle * 26) + 0.02 * Math.sin(angle * 11 + 1);
        const mix = (wide: number) => (open < 0.3 ? 0.13 + (open - 0.13) * wide : open * edge * wide) * folds;
        at.setXYZ(i, c * mix(w / 2 + 0.07), foot + t * (top - foot), d / 2 + s * mix(d / 2 + 0.04));
      }
      fall.computeVertexNormals();
      net.push(paint(fall, "#ffffff"));
      wood.push(paint(new TorusGeometry(0.15, 0.012, 8, 30).rotateX(Math.PI / 2).translate(0, top, d / 2), style.dark), stick([0, top, d / 2], [0, top + 0.3, d / 2], 0.006, "#d9cdb8"));
    },
    bench(parts, { w, d }, style) {
      const { wood, cane, cloth } = parts;
      const z = d / 2;
      if (w < 1.6) {
        // Where a hammock does not fit there is a wide chair of rattan.
        cane.push(soft(w, 0.36, d - 0.06, 0, 0.2, z + 0.02, "#ffffff", 8), soft(w, 0.74, 0.13, 0, 0.5, 0.08, "#ffffff", 6));
        for (const x of [-1, 1]) cane.push(soft(0.13, 0.3, d - 0.08, x * (w / 2 - 0.065), 0.48, z + 0.02, "#ffffff", 5));
        cloth.push(soft(w - 0.28, 0.15, d - 0.2, 0, 0.44, z + 0.06, style.linen, 6));
        return cushions(parts, w - 0.28, 0.68, 0.24, [style.colours[1]!, style.colours[0]!]);
      }
      const [end, high] = [w / 2 - 0.08, 1.16];
      wood.push(box(w * 0.86, 0.08, 0.1, 0, 0.05, z, style.dark));
      for (const x of [-1, 1]) wood.push(box(0.1, 0.07, d - 0.1, x * w * 0.36, 0.045, z, style.dark), stick([x * w * 0.35, 0.06, z], [x * end, high + 0.05, z], 0.04, style.timber, 0.032), stick([x * w * 0.18, 0.07, z], [x * w * 0.415, 0.6, z], 0.022, style.timber));
      const [columns, rows] = [44, 14];
      const cloths: BufferGeometry = new BoxGeometry(1, 0.012, 1, columns, 1, rows);
      const at = cloths.getAttribute("position");
      for (let i = 0; i < at.count; i++) {
        const [s, across, up] = [at.getX(i) * 2, at.getZ(i) * 2, at.getY(i)];
        // Tight at both ends, and wide where one lies.
        const wide = 0.05 + 0.3 * (1 - s ** 4);
        const sag = 0.42 + (high - 0.46) * Math.abs(s) ** 2.1;
        at.setXYZ(i, s * (end - 0.2), sag + up + 0.24 * wide * across * across + 0.012 * Math.sin(across * 9 + s * 3), z + across * wide);
      }
      cloths.computeVertexNormals();
      const flat = new BoxGeometry(1, 0.012, 1, columns, 1, rows);
      const drawn = wear(flat, "blanket");
      const shape = cloths.toNonIndexed();
      shape.setAttribute("uv", drawn.getAttribute("uv"));
      shape.setAttribute("color", drawn.getAttribute("color"));
      parts.woven.push(shape);
      for (const x of [-1, 1]) for (let k = -2; k <= 2; k++) cloth.push(stick([x * end, high - 0.02, z], [x * (end - 0.2), high - 0.05 + Math.abs(k) * 0.006, z + k * 0.024], 0.004, style.linen));
      parts.woven.push(wear(soft(0.42, 0.13, 0.36, 0, 0, 0, "#fff", 3), "cushion").rotateZ(0.5).translate(-w * 0.27, 0.68, z));
    },
    kitchen: kitchen(tiled),
    shelf: shelf((parts, row, y, size, style) => {
      const { w, d } = size;
      if (row === 0) for (const x of [-0.24, 0.24]) basket(parts, 0.17, 0.27, x * w, y, d / 2);
      else if (row === 2) {
        ["#3b8fa0", "#9fcfc4", "#d9a94f", "#5d9a6b", "#2c6480"].forEach((colour, i) => parts.tile.push(plain(turned(sized(BOTTLE, 0.85 + (i % 3) * 0.12), (i - 2) * 0.16, y, d / 2 + (i % 2) * 0.05, colour))));
      } else jugs(parts, row, y, size, style);
    }),
    chest: chest((parts, { w, d }, { pots }) => {
      basket(parts, 0.16, 0.2, -w * 0.24, 0.49, d / 2);
      parts.clay.push(turned(sized(VASE, 0.62), w * 0.24, 0.49, d / 2, pots[0]!));
      for (let i = 0; i < 5; i++) parts.leaf.push(...frond(0.34, 0.07, i * 1.3, 1.5, "#ffffff", 9).map((leaf) => leaf.translate(w * 0.24, 0.8, d / 2)));
    }),
    table(parts, { d }, style) {
      const z = d / 2;
      roundRug(parts, 1.14, z);
      roundTable(parts, z, style, 0.74, 0.52);
      around(z, 0.7, 4, 0.5, (own) => chair(own, "#5fb0c0"), parts);
    },
    plant(parts, { d }) {
      basket(parts, 0.23, 0.36, 0, 0, d / 2);
      parts.clay.push(disc(0.19, 0.02, 0, 0.3, d / 2, "#3b2a1c"));
      for (let i = 0; i < 9; i++) parts.leaf.push(...frond(0.78 + (i % 3) * 0.12, 0.2, i * 2.4, 1.25 + (i % 4) * 0.35, "#ffffff", 17).map((leaf) => leaf.translate(0, 0.32, d / 2)));
    },
  },
  hang({ clay, wood }, { timber }) {
    // Two fish cut from old boards of a boat.
    for (const [x, y, colour] of [[-0.25, 0.09, "#3f8a9c"], [0.27, -0.11, "#e0a24f"]] as const) {
      const fish = new Shape();
      fish.moveTo(-0.26, 0);
      fish.bezierCurveTo(-0.16, 0.13, 0.06, 0.12, 0.17, 0.018);
      fish.lineTo(0.27, 0.085);
      fish.lineTo(0.24, 0);
      fish.lineTo(0.27, -0.085);
      fish.lineTo(0.17, -0.018);
      fish.bezierCurveTo(0.06, -0.12, -0.16, -0.13, -0.26, 0);
      clay.push(paint(new ExtrudeGeometry(fish, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }).translate(x, y, 0.015), colour));
      wood.push(disc(0.012, 0.008, 0, 0, 0, "#23303a").rotateX(Math.PI / 2).translate(x - 0.17, y + 0.025, 0.04), box(0.008, 0.15, 0.006, x - 0.1, y, 0.038, timber));
    }
  },
};

/** Few things, pale wood and linen. The light does the rest. */
const calma: Style = {
  wall: "#f5efe4", timber: "#ecd3ac", dark: "#d3b48a", earth: "#eee3d1", linen: "#f6f0e4",
  colours: ["#b9a58a", "#8f9a83", "#d9c7ab", "#f6f0e4"], pots: ["#cbb79b", "#f3ece0", "#8f9a83", "#5b5650"],
  cloths: {
    rug: rings("#e6dac2", [[0.93, 0.97, "#b9a58a"]]), blanket: bands("#c9b698", [["#c9b698", 230], ["#ece2ce", 8], ["#c9b698", 12], ["#ece2ce", 8]]),
    cushion: bands("#8f9a83", [["#8f9a83", 120], ["#d6d9c8", 5]]), tiles: tiles("#f1ebdf", ["#d3c5ae", "#8f9a83", "#b9a58a"]),
  },
  lamp: {
    colour: "#fff6e6", light: "#ffd9a0", isPlain: true,
    make(own, high) {
      const shade = new SphereGeometry(0.3, 40, 90).scale(1, 0.82, 1);
      const at = shade.getAttribute("position");
      // Paper over thin hoops.
      for (let i = 0; i < at.count; i++) { const swell = 1 + 0.01 * Math.cos(at.getY(i) * 130); at.setXYZ(i, at.getX(i) * swell, at.getY(i), at.getZ(i) * swell); }
      shade.computeVertexNormals();
      own.lamp.push(shade.translate(0, 0.1, 0));
      cord(own, 0.34, high);
    },
  },
  makers: {
    bed(parts, size, style) {
      const { w, d } = size;
      parts.wood.push(box(w - 0.24, 0.12, d - 0.24, 0, 0.06, d / 2, style.dark));
      const count = 5;
      for (let i = 0; i < count; i++) parts.wood.push(board(d, (w / count) - 0.006, 0.05, 0, 0, 0, style.timber).rotateY(Math.PI / 2).translate(((i + 0.5) / count - 0.5) * w, 0.15, d / 2));
      bedding(parts, { ...size, w: w - 0.12, d: d - 0.1 }, style, 0.2, "#fffaf0", 0.3);
      parts.cloth.push(soft(w - 0.3, 0.16, 0.19, 0, 0.47, 0.6, style.colours[1]!, 3));
    },
    bench(parts, { w, d }, style) {
      const { wood, cloth } = parts;
      wood.push(board(w, d - 0.04, 0.05, 0, 0.24, d / 2, style.timber));
      for (const x of [-1, 1]) for (const z of [0.1, d - 0.1]) wood.push(box(0.05, 0.22, 0.05, x * (w / 2 - 0.12), 0.11, z, style.timber));
      for (const x of [-1, 1]) wood.push(box(0.045, 0.34, d - 0.06, x * (w / 2 - 0.0225), 0.42, d / 2, style.timber));
      const seats = w > 1.6 ? 3 : 2;
      for (let i = 0; i < seats; i++) {
        const [wide, x] = [(w - 0.12) / seats, ((i + 0.5) / seats - 0.5) * (w - 0.12)];
        cloth.push(soft(wide - 0.012, 0.19, d - 0.12, x, 0.36, d / 2 + 0.03, style.linen, 7), soft(wide - 0.02, 0.42, 0.18, 0, 0, 0, style.linen, 5).rotateX(-0.16).translate(x, 0.62, 0.15));
      }
      parts.woven.push(wear(soft(0.4, 0.38, 0.14, 0, 0, 0, "#fff", 3), "cushion", "front").rotateX(-0.3).translate(-w * 0.3, 0.63, 0.33));
      cloth.push(soft(0.4, 0.38, 0.14, 0, 0, 0, style.colours[0]!, 3).rotateX(-0.3).translate(w * 0.3, 0.63, 0.33));
    },
    kitchen: kitchen(),
    shelf: shelf(({ cloth, clay, ...parts }, row, y, { w, d }, { linen, colours, pots }) => {
      if (row === 0) basket({ cloth, clay, ...parts }, 0.18, 0.26, -w * 0.2, y, d / 2, "#fff2dd");
      if (row === 1) folded(cloth, w * 0.16, y, d / 2, 0.44, [linen, colours[2]!, linen]);
      if (row === 2) clay.push(turned(sized(VASE, 0.55), -w * 0.26, y, d / 2, pots[0]!), turned(sized(BOWL, 1.1), w * 0.12, y, d / 2, pots[1]!));
      if (row === 3) clay.push(turned(sized(JUG, 0.8), w * 0.27, y, d / 2, pots[3]!));
    }),
    chest: chest(({ clay, cloth }, { w, d }, { pots, linen, colours }) => {
      clay.push(turned(sized(VASE, 0.6), w * 0.28, 0.49, d / 2, pots[0]!));
      cloth.push(box(0.26, 0.035, 0.18, -w * 0.18, 0.508, d / 2, colours[1]!), box(0.22, 0.03, 0.16, -w * 0.18, 0.54, d / 2, linen));
    }),
    table(parts, { d }, style) {
      const { wood, clay, cloth } = parts;
      const z = d / 2;
      roundRug(parts, 1.16, z);
      wood.push(paint(new CylinderGeometry(0.52, 0.5, 0.05, 40).translate(0, 0.36, z), style.timber));
      for (let i = 0; i < 3; i++) wood.push(stick([Math.cos(i * 2.094) * 0.36, 0, z + Math.sin(i * 2.094) * 0.36], [Math.cos(i * 2.094) * 0.3, 0.34, z + Math.sin(i * 2.094) * 0.3], 0.03, style.dark));
      clay.push(turned(sized(VASE, 0.7), 0.12, 0.385, z - 0.12, style.pots[1]!), turned(sized(BOWL, 0.9), -0.2, 0.385, z + 0.06, style.pots[0]!), turned(sized(BOWL, 0.62), -0.02, 0.385, z + 0.26, style.pots[2]!));
      twigs(parts, 0.12, 0.74, z - 0.12, 5, 0.42);
      around(z, 0.76, 4, 0.785, ({ cloth: own }, i) => { own.push(paint(new CylinderGeometry(0.24, 0.24, 0.1, 30).translate(0, 0.055, 0), [style.linen, style.colours[1], style.linen, style.colours[0]][i]!)); own.push(soft(0.5, 0.14, 0.5, 0, 0.07, 0, [style.linen, style.colours[1], style.linen, style.colours[0]][i]!, 2.6)); }, { ...parts, cloth });
    },
    plant(parts, { d }, { pots }) {
      parts.clay.push(turned(sized(VASE, 1.15), 0, 0, d / 2, pots[1]!));
      twigs(parts, 0, 0.6, d / 2, 7, 0.78);
    },
  },
  hang(parts, { timber }) {
    // One leaf, dried between two sheets of paper.
    const { wood, cloth } = parts;
    for (const x of [-0.34, 0.34]) {
      cloth.push(box(0.42, 0.56, 0.008, x, 0, 0.012, "#fbf6ea"));
      for (const side of [-1, 1]) wood.push(box(0.022, 0.6, 0.025, x + side * 0.22, 0, 0.018, timber), box(0.46, 0.022, 0.025, x, side * 0.29, 0.018, timber));
      parts.leaf.push(...frond(0.42, 0.13, 0, 0.35, "#d6dcc0", 13).map((one) => one.scale(1, 0.05, 1).rotateX(-Math.PI / 2).rotateZ(x < 0 ? 0.12 : -0.1).translate(x, -0.2, 0.022)));
    }
  },
};

/** Branches with small leaves, as they are cut in the garden. */
function twigs({ wood, leaf }: Parts, x: number, y: number, z: number, count: number, long: number) {
  for (let i = 0; i < count; i++) {
    const [turn, lean] = [i * 2.4, 0.22 + (i % 3) * 0.16];
    const tall = long * (0.7 + ((i * 7) % 4) * 0.1);
    const at = (t: number): [number, number, number] => [x + Math.sin(turn) * lean * tall * t ** 1.4, y + tall * t * (1 - 0.12 * t), z + Math.cos(turn) * lean * tall * t ** 1.4];
    for (let k = 0; k < 4; k++) wood.push(stick(at(k / 4), at((k + 1) / 4), 0.005 - k * 0.0008, "#8a6a4a", 0.004 - k * 0.0008));
    for (let k = 2; k < 12; k++) {
      const [px, py, pz] = at(k / 11);
      leaf.push(paint(new SphereGeometry(0.036, 8, 6).scale(0.42, 0.08, 1).translate(0, 0, 0.034).rotateX(-0.5).rotateY(turn + k * 2.2).translate(px, py, pz), "#cfe0c4"));
    }
  }
}
const plain = (geometry: BufferGeometry) => {
  // A white point between the tiles, so that glass and tiles share one material.
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.505, 0.006);
  return geometry;
};

/** A doll of clay without a face, as they are made in Higüerito, in Moca. */
function doll({ clay }: Parts, x: number, y: number, z: number, dress: string, hat: string, size: number) {
  const part = (points: number[][], colour: string) => clay.push(turned(sized(points, size), x, y, z, colour));
  part([[0, 0], [0.085, 0], [0.08, 0.03], [0.045, 0.13], [0.035, 0.18], [0.02, 0.2], [0, 0.2]], dress);
  part([[0.086, 0.004], [0.09, 0.012], [0.083, 0.03]], "#f2e6cf");
  clay.push(paint(new SphereGeometry(0.03 * size, 16, 12).scale(0.92, 1.1, 0.92).translate(x, y + 0.228 * size, z), "#8d5b3c"));
  part([[0.062, 0.243], [0.034, 0.252], [0.03, 0.272], [0, 0.278]], hat);
  clay.push(paint(new SphereGeometry(0.016 * size, 10, 8).translate(x + 0.02 * size, y + 0.13 * size, z + 0.045 * size), "#e4b23c"), paint(new SphereGeometry(0.014 * size, 10, 8).translate(x, y + 0.128 * size, z + 0.05 * size), "#c23b3b"));
}

/** The work of Dominican hands: painted chairs, dolls without a face, cement tiles and a tambora. */
const artesania: Style = {
  wall: "#f3cfa4", band: "#2f7d7a", timber: "#c58a52", dark: "#8f5a33", earth: "#efc89a", linen: "#f6ead3",
  colours: ["#c23f2e", "#1f7a78", "#e2a42f", "#7d3f6b"], pots: ["#c4562f", "#f2dfbd", "#1f7a78", "#8d3b27"],
  cloths: {
    rug: diamonds("#b23a2b", ["#e2a42f", "#1f7a78", "#f2dfbd", "#5b2846"], 4, 3), blanket: diamonds("#f2dfbd", ["#c23f2e", "#1f7a78", "#e2a42f", "#7d3f6b"], 5, 5),
    cushion: diamonds("#1f7a78", ["#e2a42f", "#c23f2e", "#f2dfbd"], 2, 2), tiles: tiles("#f2dfbd", ["#c4562f", "#1f7a78", "#e2a42f"]),
  },
  lamp: {
    colour: "#dca866", light: "#ffa545",
    make(own, high) {
      // A hat of palm, turned into a lamp.
      own.lamp.push(new LatheGeometry([[0.4, 0], [0.38, 0.015], [0.17, 0.1], [0.14, 0.24], [0.1, 0.28], [0, 0.285]].map(([r, y]) => new Vector2(r, y! - 0.02)), 36));
      own.cloth.push(paint(new CylinderGeometry(0.156, 0.166, 0.045, 32, 1, true).translate(0, 0.115, 0), "#c23f2e"));
      cord(own, 0.26, high);
    },
  },
  makers: {
    bed(parts, size, style) {
      const { w, d } = size;
      const { wood, cane, cloth } = parts;
      wood.push(box(w, 0.2, d - 0.05, 0, 0.24, d / 2, style.timber));
      for (const x of [-1, 1]) for (const z of [0.1, d - 0.1]) wood.push(turned([[0, 0], [0.035, 0], [0.055, 0.06], [0.035, 0.1], [0.06, 0.16], [0, 0.16]], x * (w / 2 - 0.08), 0, z, style.dark));
      const arch = (half: number, foot: number, rise: number) => {
        const shape = new Shape();
        shape.moveTo(-half, foot);
        shape.lineTo(-half, 0.72);
        shape.absellipse(0, 0.72, half, rise, Math.PI, 0, true);
        shape.lineTo(half, foot);
        return shape;
      };
      const rim = arch(w / 2, 0.3, 0.52);
      rim.holes.push(arch(w / 2 - 0.09, 0.44, 0.43));
      wood.push(paint(new ExtrudeGeometry(rim, { depth: 0.05, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, 0.02), style.timber));
      const mat = new ExtrudeGeometry(arch(w / 2 - 0.08, 0.42, 0.44), { depth: 0.015, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, 0.03);
      cane.push(paint(mat, "#ffffff"));
      bedding(parts, size, style, 0.34, "#fbf1dd", 0.62);
      cloth.push(soft(w * 0.5, 0.15, 0.17, 0, 0.67, 0.55, style.colours[2]!, 3));
    },
    bench(parts, { w, d }, style) {
      const count = w > 1.6 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        put(parts, (own) => {
          chair(own, ["#2b8f8a", "#cf4a38"][i]!, true);
          own.woven.push(wear(soft(0.4, 0.36, 0.12, 0, 0, 0, "#fff", 3), "cushion", "front").rotateX(-0.26).translate(0, 0.65, -0.24));
        }, count > 1 ? (i - 0.5) * 1.12 : 0, 0, d / 2 + 0.06, count > 1 ? (0.5 - i) * 0.35 : 0.1);
      }
      if (count < 2) return;
      parts.wood.push(disc(0.17, 0.035, 0, 0.5, d / 2 - 0.02, style.timber), stick([0, 0, d / 2 - 0.02], [0, 0.49, d / 2 - 0.02], 0.028, style.dark), disc(0.11, 0.03, 0, 0.015, d / 2 - 0.02, style.dark, 0.13));
      parts.clay.push(turned(sized(BOWL, 0.6), 0, 0.518, d / 2 - 0.02, style.pots[2]!));
    },
    kitchen: kitchen(tiled),
    shelf: shelf((parts, row, y, size, style) => {
      const { d } = size;
      if (row === 1 || row === 3) [0, 1, 2].forEach((i) => doll(parts, (i - 1) * 0.28, y, d / 2 + 0.02, style.colours[(i + row) % 4]!, ["#e6c98d", style.colours[(i + row + 1) % 4]][i % 2]!, 1.02 + (i % 2) * 0.14));
      else if (row === 0) { basket(parts, 0.17, 0.26, -0.24, y, d / 2); parts.clay.push(turned(sized(JUG, 1.1), 0.24, y, d / 2, style.pots[0]!)); } else books(parts, row, y, size, style);
    }),
    chest: chest(({ clay, wood, cloth }, { w, d }, { colours }) => {
      // The drum of the merengue, with its ropes.
      const [x, y, z] = [-w * 0.1, 0.655, d / 2];
      wood.push(paint(new CylinderGeometry(0.15, 0.15, 0.42, 28).rotateZ(Math.PI / 2).translate(x, y, z), colours[0]!));
      for (const side of [-1, 1]) {
        clay.push(paint(new CylinderGeometry(0.158, 0.158, 0.02, 28).rotateZ(Math.PI / 2).translate(x + side * 0.215, y, z), "#ecdcbd"));
        wood.push(paint(new TorusGeometry(0.16, 0.012, 8, 30).rotateY(Math.PI / 2).translate(x + side * 0.2, y, z), "#8f5a33"));
      }
      for (let i = 0; i < 12; i++) {
        const [a, b] = [(i / 12) * Math.PI * 2, ((i + 0.5) / 12) * Math.PI * 2];
        for (const [from, to] of [[a, b], [b + Math.PI / 12, b]]) cloth.push(stick([x - 0.2, y + Math.cos(from!) * 0.158, z + Math.sin(from!) * 0.158], [x + 0.2, y + Math.cos(to!) * 0.158, z + Math.sin(to!) * 0.158], 0.004, "#f2e6cf"));
      }
      clay.push(turned(sized(BOWL, 0.9), w * 0.36, 0.49, d / 2, "#1f7a78"));
    }),
    table(parts, { d }, style) {
      const z = d / 2;
      longRug(parts, 2.05, 1.6, z, "#f2dfbd");
      roundTable(parts, z, style, 0.74, 0.52);
      around(z, 0.7, 4, 0.5, (own, i) => chair(own, ["#cf4a38", "#2b8f8a", "#e8a935", "#8a4a78"][i]!), parts);
    },
    plant({ clay, leaf, cloth }, { d }, { pots }) {
      clay.push(turned(URN, 0, 0, d / 2, pots[2]!), turned([[0.215, 0.2], [0.224, 0.215], [0.224, 0.25], [0.219, 0.265]], 0, 0, d / 2, "#e2a42f"));
      leaf.push(bunch(16, { height: 0.78, width: 0.2, lean: 0.75, spread: 0.07, parts: 6, seed: 8 }).translate(0, 0.32, d / 2));
      // Anthuriums.
      for (let i = 0; i < 6; i++) {
        const [turn, high, out] = [i * 2.4 + 0.4, 0.82 + (i % 3) * 0.12, 0.1 + (i % 3) * 0.07];
        const [x, z] = [Math.sin(turn) * out, d / 2 + Math.cos(turn) * out];
        cloth.push(stick([0, 0.34, d / 2], [x, high, z], 0.006, "#5f8a3f", 0.004), paint(new SphereGeometry(0.07, 14, 10).scale(1, 0.1, 1.2).rotateX(0.9).rotateY(turn).translate(x, high, z), "#c9302c"), stick([x, high, z], [x + Math.sin(turn) * 0.05, high + 0.07, z + Math.cos(turn) * 0.05], 0.008, "#ecc45a", 0.005));
      }
    },
  },
  hang({ clay }) {
    // A sun of clay, with its face and its rays.
    const [face, ray] = ["#c96a3a", "#e2a042"];
    clay.push(paint(new SphereGeometry(0.17, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.32, 1).rotateX(Math.PI / 2).translate(0, 0, 0.02), face));
    for (let i = 0; i < 16; i++) {
      const long = i % 2 ? 0.1 : 0.15;
      clay.push(paint(new ConeGeometry(0.035, long, 10).scale(1, 1, 0.4).translate(0, 0.175 + long / 2, 0).rotateZ((i / 16) * Math.PI * 2).translate(0, 0, 0.025), i % 2 ? face : ray));
    }
    for (const x of [-0.06, 0.06]) clay.push(paint(new SphereGeometry(0.018, 12, 8).scale(1.4, 0.6, 0.6).translate(x, 0.035, 0.07), "#7d3f24"), paint(new TorusGeometry(0.032, 0.005, 6, 14, Math.PI).translate(x, 0.045, 0.068), "#7d3f24"));
    clay.push(paint(new SphereGeometry(0.02, 12, 8).scale(0.8, 1.6, 1).translate(0, 0, 0.075), "#d67a47"), paint(new TorusGeometry(0.055, 0.008, 6, 18, Math.PI).rotateZ(Math.PI).translate(0, -0.035, 0.066), "#7d3f24"));
    clay.push(paint(new TorusGeometry(0.17, 0.012, 8, 40).translate(0, 0, 0.022), ray));
  },
};

const STYLES: Record<Decor, Style> = { campo, montana, mar, calma, artesania };
/** The narrow version of a thing is made as the wide one. */
const AS: Partial<Record<Thing, keyof Style["makers"]>> = { cot: "bed", seat: "bench", stove: "kitchen" };

/** What a house has inside, ready to be put in its place. */
export interface Interior {
  decor: Decor;
  meshes: Mesh[];
  wall: Color;
  /** The colour of the foot of the walls. Without it they have one colour. */
  band: Color | null;
  /** The part of the lamps that shines. */
  bulb: MeshStandardMaterial;
  textures: Texture[];
}

export function clear({ meshes, textures }: Interior) {
  for (const mesh of meshes) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    (mesh.material as MeshStandardMaterial).dispose();
  }
  for (const texture of textures) texture.dispose();
}

/** The houses whose walls are straight from the floor to the roof. */
const STRAIGHT: Design["kind"][] = ["flat", "loft", "patio", "terrace", "cabin"];

/** Makes everything that is inside a house. Nobody sees it until it is put there. */
export function* furniture(design: Design, decor: Decor, fabrics: Fabrics): Steps<Interior> {
  const plan = planOfHouse(design);
  const style = STYLES[decor];
  const parts = noParts();
  for (const { thing, x, z, w, d, turn, floor } of arrange(plan)) {
    yield;
    const own = noParts();
    const [wide, deep] = turn ? [d * 2, w * 2] : [w * 2, d * 2];
    const { use } = plan.rooms.toSorted((one, other) => far(one) - far(other))[0]!;
    style.makers[AS[thing] ?? (thing as keyof Style["makers"])](own, { w: wide, d: deep, use }, style);
    const place = new Matrix4().makeRotationY(turn).setPosition(x, floor, z).multiply(new Matrix4().makeTranslation(0, 0, -deep / 2));
    // Straight walls stand a little behind the furniture, and something can hang on them where there is no window.
    const isOnWall = ["bed", "cot", "bench", "seat"].includes(thing) && STRAIGHT.includes(design.kind);
    if (isOnWall && !plan.windows.concat(plan.panes).some(([wx, wz, level]) => Math.abs(level - floor) < 1 && gap({ x, z, w, d }, wx, wz) < 0.7)) {
      put(own, (hung) => style.hang(hung, style), 0, 1.62, LINING[design.wall] - 0.49);
    }
    const [wideShade, deepShade] = thing === "table" ? [1.5, 1.5] : [wide + 0.34, deep + 0.34];
    own.shade.push(new BoxGeometry(wideShade, 0.0001, deepShade).translate(0, thing === "table" ? 0.019 : 0.004, deep / 2));
    for (const name of Object.keys(own) as Stuff[]) parts[name].push(...own[name].map((geometry) => geometry.applyMatrix4(place)));

    function far(room: Room) { return Math.hypot(room.x - x, room.z - z) + 9 * Math.abs(room.floor - floor); }
  }
  yield;
  for (const { x, z, floor, high } of plan.rooms) {
    // A roof can slope, so the cord goes into it. A floor above hides less.
    const hasRoomAbove = plan.rooms.some((other) => other.floor > floor + 1);
    put(parts, (own) => style.lamp.make(own, high - lampOf(high) + (hasRoomAbove ? 0.05 : 0.23)), x, floor + lampOf(high), z);
  }
  yield;
  const cloths: CanvasTexture = weave(style.cloths);
  yield;
  const [fine, wide, dark] = [threads(26), threads(110), shadeOf()];
  const { colour, light, isPlain } = style.lamp;
  const bulb = new MeshStandardMaterial({ map: isPlain ? null : fabrics.cane, color: colour, emissive: light, side: DoubleSide });
  const materials: Record<Stuff, MeshStandardMaterial> = {
    wood: new MeshStandardMaterial({ color: new Color(1.9, 1.75, 1.6), map: fabrics.wood, bumpMap: fabrics.wood, bumpScale: 1, vertexColors: true, roughness: 0.62 }),
    clay: new MeshStandardMaterial({ map: fabrics.plaster, bumpMap: fabrics.plaster, bumpScale: 0.4, vertexColors: true, roughness: 0.8 }),
    cloth: new MeshStandardMaterial({ bumpMap: fine, bumpScale: 1.2, vertexColors: true, roughness: 1 }),
    woven: new MeshStandardMaterial({ map: cloths, bumpMap: wide, bumpScale: 1.6, vertexColors: true, roughness: 1, side: DoubleSide }),
    tile: new MeshStandardMaterial({ map: cloths, vertexColors: true, roughness: 0.28 }),
    cane: new MeshStandardMaterial({ map: fabrics.cane, bumpMap: fabrics.cane, bumpScale: 2, color: new Color(1.5, 1.32, 1.05), vertexColors: true, roughness: 0.85 }),
    leaf: new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, color: "#6c9a43", roughness: 0.7 }),
    net: new MeshStandardMaterial({ side: DoubleSide, vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.05 }),
    fire: new MeshStandardMaterial({ color: "#ff8a2a", emissive: "#ff7a1c", emissiveIntensity: 2.6, transparent: true, opacity: 0.85 }),
    lamp: bulb,
    shade: new MeshStandardMaterial({ map: dark, color: "#120a05", transparent: true, opacity: 0.62, depthWrite: false, roughness: 1 }),
  };
  const meshes: Mesh[] = [];
  for (const name of Object.keys(parts) as Stuff[]) {
    yield;
    if (!parts[name].length) { if (name !== "lamp") materials[name].dispose(); continue; }
    const mesh = new Mesh(mergeGeometries(parts[name].map(alike)), materials[name]);
    mesh.castShadow = !["lamp", "net", "fire", "shade"].includes(name);
    mesh.receiveShadow = name !== "fire";
    meshes.push(mesh);
  }
  return { decor, meshes, wall: new Color(style.wall), band: style.band ? new Color(style.band) : null, bulb, textures: [cloths, fine, wide, dark] };
}

/** Pieces can only be joined when all of them say the same things. */
function alike(geometry: BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (!flat.getAttribute("color")) flat.setAttribute("color", new BufferAttribute(new Float32Array(flat.getAttribute("position").count * 3).fill(1), 3));
  return flat;
}
