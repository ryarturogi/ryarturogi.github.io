import type { Code } from './logbook';

/** Real airfields: latitude, longitude, and the side of the mark where the name goes. */
export const FIELDS = {
  MDST: { at: [19.406, -70.605], side: 'left' },
  MDPP: { at: [19.758, -70.57], side: 'right' },
  MDCY: { at: [19.267, -69.742], side: 'right' },
  MDJB: { at: [18.573, -69.986], side: 'right' },
  MDPC: { at: [18.567, -68.363], side: 'under' },
  MDBH: { at: [18.251, -71.12], side: 'right' },
} as const satisfies Record<Code, unknown>;

const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** Nautical miles and true course between two airfields. The course is measured at the middle of the line, as on a paper chart, so the way back is always the opposite. */
export function leg(from: Code, to: Code) {
  const [[a, b], [c, d]] = [FIELDS[from].at, FIELDS[to].at];
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  const course = (Math.atan2((d - b) * Math.cos(rad((a + c) / 2)), c - a) * 180) / Math.PI;
  return { miles: 6880.1 * Math.asin(Math.sqrt(h)), course: (course + 360) % 360 };
}
