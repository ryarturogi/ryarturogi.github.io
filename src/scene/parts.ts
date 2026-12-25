/** The eight glass pieces of the R monogram, one per case study, in the logo's own coordinates (y down). */
export type PartId = 'arm' | 'crown' | 'bend' | 'cap' | 'stem' | 'base' | 'leg' | 'foot';

export interface PartSpec {
  id: PartId;
  path: string;
  /** How far it stands from its place in the logo. */
  apart: [number, number];
  /** Resting rotation beside its case study. */
  rest: [number, number, number];
}

export const LOGO_CENTER: [number, number] = [174, 256];
/** The R of eight pieces is a little larger than the logo, because they stand apart. */
export const R_CENTER: [number, number] = [192, 281];
export const R_SIZE: [number, number] = [384, 562];
type Turn = [number, number, number];
/** How the small and the large R are held. Turned further, the side of each piece would cover the gap to the next one. */
export const DOCK_TURN: Turn = [-0.26, 0.46, 0.04];
export const R_TURN: Turn = [-0.32, 0.42, 0.05];
/** How far the large R follows the pointer. */
export const R_LEAN: [number, number] = [0.06, 0.08];
/** What the corner tile shows: left, top, width and height. */
export const DOCK_VIEW = [-95, -89, 573, 740] as const;
export const DEPTH = 64;

const CAP = 'm0 83.425781v126.679688c9.097656-5.414063 19.714844-8.535157 31.046875-8.535157h31.046875v-109.609374h-31.046875c-11.335937 0-21.949219-3.121094-31.046875-8.535157zm0 0';
const STEM = 'm31.046875 323.402344c-11.335937 0-21.949219-3.121094-31.046875-8.535156v166.082031c0 17.117187 13.929688 31.042969 31.046875 31.042969 17.121094 0 31.046875-13.925782 31.046875-31.042969v-157.546875zm0 0';

/** The monogram as it was drawn, in four strokes. The glass R cuts two of them into six. */
export const LOGO = [
  'm201.394531 293.53125c80.925781 0 146.765625-65.839844 146.765625-146.765625s-65.839844-146.765625-146.765625-146.765625h-170.347656c-17.121094 0-31.046875 13.929688-31.046875 31.046875s13.929688 31.046875 31.046875 31.046875h170.347656c46.6875 0 84.671875 37.984375 84.671875 84.671875 0 46.691406-37.984375 84.671875-84.671875 84.671875h-170.347656c-17.121094 0-31.046875 13.929688-31.046875 31.046875 0 17.121094 13.929688 31.046875 31.046875 31.046875zm0 0',
  CAP,
  STEM,
  'm372.261719 463.78125-102.351563-154.210938c-20.167968 8.519532-42.238281 13.386719-65.375 13.792969l115.992188 174.753907c5.769531 8.695312 15.457031 13.882812 25.910156 13.882812 6.09375 0 12.019531-1.792969 17.128906-5.183594 14.261719-9.46875 18.164063-28.773437 8.695313-43.035156zm0 0',
];

/** In the order of the cases. */
export const PARTS: PartSpec[] = [
  { id: 'arm', path: 'M31.05 0H158L134 62.09H31.05A31.05 31.05 0 0 1 31.05 0z', apart: [0, 0], rest: [-0.42, 0.6, 0.3] },
  { id: 'crown', path: 'M165.5 0H201.39A146.77 146.77 0 0 1 348.1 143.2H286A84.67 84.67 0 0 0 201.39 62.09H141.5z', apart: [31, 0], rest: [-0.36, -0.42, -0.5] },
  { id: 'bend', path: 'M348.1 150.3A146.77 146.77 0 0 1 201.39 293.53H141.5L165.5 231.44H201.39A84.67 84.67 0 0 0 286 150.3z', apart: [31, 32], rest: [-0.38, -0.5, 0.1] },
  { id: 'cap', path: CAP, apart: [0, 20], rest: [-0.45, 0.75, 0.34] },
  { id: 'stem', path: STEM, apart: [0, 50], rest: [-0.4, 0.7, -0.62] },
  { id: 'base', path: 'M31.05 231.44H158L134 293.53H31.05A31.05 31.05 0 0 1 31.05 231.44z', apart: [0, 32], rest: [-0.44, 0.56, -0.7] },
  { id: 'leg', path: 'M269.91 309.57L311.4 372L259.7 406.3L204.54 323.36C227.67 322.96 249.74 318.09 269.91 309.57z', apart: [0, 41], rest: [-0.4, -0.66, 0.2] },
  { id: 'foot', path: 'M315.3 377.9L372.26 463.78C381.73 478.05 377.83 497.35 363.57 506.82C358.46 510.21 352.53 512 346.44 512C335.99 512 326.3 506.81 320.53 498.12L263.6 412.2z', apart: [6, 50], rest: [-0.36, 0.62, 0.24] },
];

/** Click areas of the corner R. Together they fill its tile, because most pieces alone are too thin to press. */
export const DOCK_AREAS: Record<PartId, string> = {
  arm: 'M-95 -89H165V82H-95z',
  crown: 'M165 -89H478V163H165z',
  bend: 'M165 163H478V338H165z',
  cap: 'M-95 82H165V246H-95z',
  base: 'M-95 246H165V345H-95z',
  stem: 'M-95 345H186V651H-95z',
  leg: 'M165 338H478V437H186V345H165z',
  foot: 'M186 437H478V651H186z',
};
