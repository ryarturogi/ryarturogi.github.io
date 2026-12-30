export const KINDS = ["dome", "domes", "curve", "patio", "terrace", "loft", "flat", "cabin", "oven"] as const;
export type Kind = (typeof KINDS)[number];
/** Houses of today, whose windows are part of their shape. */
export const isModern = (kind: Kind) => !["dome", "cabin", "oven"].includes(kind);
const EARTH = ["superadobe", "coB", "adobe", "quincha"] as const;

/** The names are the ones that the request form already uses. */
export const WALLS = ["superadobe", "quincha", "coB", "adobe", "madera", "piedra"] as const;
export type Wall = (typeof WALLS)[number];

export const ROOFS = ["thatch", "shingle", "living"] as const;
export type Roof = (typeof ROOFS)[number];

export const WINDOWS = [0, 2, 4] as const;

/** What the rooms are furnished with. */
export const DECORS = ["campo", "montana", "mar", "calma", "artesania"] as const;
export type Decor = (typeof DECORS)[number];

/** What the visitor builds on the screen. */
export interface Design {
  kind: Kind;
  wall: Wall;
  roof: Roof;
  windows: number;
  /** Ends of recycled bottles in the walls, that let coloured light through. */
  glass: boolean;
  /** Square metres inside. For an oven, centimetres across. */
  size: number;
  /** Without one, the house has the first of its kind. */
  decor?: Decor;
}

/** What each kind can be made of, how large, and how its rooms can look. A dome cannot be raised with planks or canes. */
export const KIND_OPTIONS: Record<Kind, { walls: readonly Wall[]; size: { min: number; max: number; step: number; start: number }; hasRoof: boolean; hasWindows: boolean; decors: readonly Decor[] }> = {
  dome: { walls: ["superadobe", "coB", "adobe", "piedra"], size: { min: 10, max: 60, step: 1, start: 20 }, hasRoof: false, hasWindows: true, decors: ["calma", "campo", "montana"] },
  cabin: { walls: WALLS, size: { min: 15, max: 120, step: 5, start: 40 }, hasRoof: true, hasWindows: true, decors: ["campo", "montana", "artesania"] },
  domes: { walls: ["superadobe", "coB", "adobe"], size: { min: 45, max: 160, step: 5, start: 70 }, hasRoof: false, hasWindows: false, decors: ["artesania", "campo", "mar"] },
  flat: { walls: EARTH, size: { min: 40, max: 180, step: 5, start: 80 }, hasRoof: false, hasWindows: false, decors: ["calma", "montana", "mar"] },
  curve: { walls: EARTH, size: { min: 35, max: 140, step: 5, start: 65 }, hasRoof: true, hasWindows: false, decors: ["campo", "montana", "calma"] },
  loft: { walls: EARTH, size: { min: 60, max: 200, step: 5, start: 100 }, hasRoof: true, hasWindows: false, decors: ["montana", "calma", "artesania"] },
  patio: { walls: EARTH, size: { min: 80, max: 220, step: 5, start: 120 }, hasRoof: false, hasWindows: false, decors: ["artesania", "mar", "campo"] },
  terrace: { walls: EARTH, size: { min: 70, max: 220, step: 5, start: 120 }, hasRoof: false, hasWindows: false, decors: ["mar", "calma", "artesania"] },
  oven: { walls: ["coB", "adobe", "piedra"], size: { min: 80, max: 160, step: 10, start: 110 }, hasRoof: false, hasWindows: false, decors: [] },
};

export const FIRST_DESIGN: Design = { kind: "dome", wall: "superadobe", roof: "thatch", windows: 2, glass: false, size: KIND_OPTIONS.dome.size.start, decor: "campo" };

/** Bottles are laid in earth or between stones, not in planks, and an oven would break them. */
export const canHaveGlass = ({ kind, wall }: Pick<Design, "kind" | "wall">) => kind !== "oven" && wall !== "madera";

/** How the rooms look: what was chosen, if this kind of house has it. An oven has no rooms. */
export function decorOf({ kind, decor }: Pick<Design, "kind" | "decor">): Decor | undefined {
  const { decors } = KIND_OPTIONS[kind];
  return decors.find((one) => one === decor) ?? decors[0];
}

/** Another kind of building. Keeps what is still possible, and starts at a usual size with the usual glass. */
export function changeKind(design: Design, kind: Kind): Design {
  if (kind === design.kind) return design;
  const { walls, size } = KIND_OPTIONS[kind];
  return { ...design, kind, size: size.start, glass: isModern(kind), wall: walls.includes(design.wall) ? design.wall : walls[0]! };
}

/** The design as a short text for a link, such as `dome-superadobe-20-2`. */
export function writeDesign({ kind, wall, size, windows, roof, glass, decor }: Design): string {
  const { hasRoof, hasWindows, decors } = KIND_OPTIONS[kind];
  const rooms = decorOf({ kind, decor });
  return [kind, wall, size, ...(hasWindows ? [windows] : []), ...(hasRoof ? [roof] : []), ...(glass && canHaveGlass({ kind, wall }) ? ["glass"] : []), ...(rooms && rooms !== decors[0] ? [rooms] : [])].join("-");
}
