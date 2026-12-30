/**
 * The half of a page that goes over the fold in the middle of the card, from the right side to the
 * left one. It is held by the fold, so it never leaves the card. All lengths are in px: `x` from the
 * fold, `y` from the top of the paper and `z` from the table to the reader.
 */
export const COLUMNS = 72;
export const ROWS = 40;
/** For each point: its place (x, y, z) and where its paper looks (x, y, z). */
export const NUMBERS = 6;

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
const soft = (t: number) => t * t * (3 - 2 * t);

export interface LeafSize {
  /** From the fold to the end of the paper, with the ivy that grows out of it. */
  long: number;
  top: number;
  bottom: number;
  /** How far down the reader sees it. The lowest corner on the screen goes first. */
  seen: number;
}

/** The angle of the paper with the table, at a part of its length (0 is the fold, 1 the free edge). */
function angleAt(part: number, moment: number) {
  // The hand takes the free edge, and the rest follows it.
  const late = 0.42 * (1 - moment);
  const own = clamp(moment * (1 + late) - late * (1 - part));
  const turned = Math.PI * (0.4 * own + 0.6 * soft(own));
  // In the air the edge stays a little behind, as thick paper does.
  const behind = 0.75 * Math.sin(Math.PI * moment) ** 2 * part * part;
  return Math.max(turned - behind, 0);
}

/** Where every point of the leaf is, from lying on the right side (0) to lying on the left one (1). */
export function bendLeaf(moment: number, { long, top, bottom, seen }: LeafSize, points = new Float32Array((COLUMNS + 1) * (ROWS + 1) * NUMBERS)) {
  const step = long / COLUMNS;
  for (let row = 0; row <= ROWS; row++) {
    const y = top + ((bottom - top) * row) / ROWS;
    const first = 0.1 * soft(clamp(y / seen));
    const now = moment <= 0 ? 0 : clamp(moment * 1.1 - 0.1 + first);
    let [x, z] = [0, 0];
    for (let column = 0; column <= COLUMNS; column++) {
      const at = (row * (COLUMNS + 1) + column) * NUMBERS;
      const s = column * step;
      // Paper made by hand is never quite flat, and it shows when it is in the air.
      const air = clamp(z / (long * 0.6)) * (s / long);
      const wave = air * (Math.sin(y * 0.012 + s * 0.007 + 0.7) * 3.2 + Math.sin(y * 0.029 - s * 0.018) * 1.3);
      points[at] = x;
      points[at + 1] = y;
      points[at + 2] = z + wave;
      const angle = angleAt((column + 0.5) / COLUMNS, now);
      x += step * Math.cos(angle);
      z += step * Math.sin(angle);
    }
  }
  const place = (row: number, column: number) => (Math.min(Math.max(row, 0), ROWS) * (COLUMNS + 1) + Math.min(Math.max(column, 0), COLUMNS)) * NUMBERS;
  for (let row = 0; row <= ROWS; row++) {
    for (let column = 0; column <= COLUMNS; column++) {
      const [before, after, above, below] = [place(row, column - 1), place(row, column + 1), place(row - 1, column), place(row + 1, column)];
      const [ax, ay, az] = [0, 1, 2].map((i) => points[after + i]! - points[before + i]!);
      const [bx, by, bz] = [0, 1, 2].map((i) => points[below + i]! - points[above + i]!);
      const [nx, ny, nz] = [ay! * bz! - az! * by!, az! * bx! - ax! * bz!, ax! * by! - ay! * bx!];
      const size = Math.hypot(nx, ny, nz) || 1;
      const at = place(row, column);
      points[at + 3] = nx / size;
      points[at + 4] = ny / size;
      points[at + 5] = nz / size;
    }
  }
  return points;
}
