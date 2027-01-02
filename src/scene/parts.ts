/**
 * The seventeen glass pieces of the RG monogram, one per case study, in the logo's own
 * coordinates (y down). The R holds the jobs, at eight companies, and the G the projects Ricardo built alone.
 */
export type PartId = 'arm' | 'crown' | 'bend' | 'cap' | 'stem' | 'base' | 'leg' | 'foot' | 'hook' | 'crest' | 'brow' | 'side' | 'back' | 'bowl' | 'keel' | 'bar' | 'tongue';

export interface PartSpec {
  id: PartId;
  path: string;
  /** How far it stands from its place in the logo. */
  apart: [number, number];
  /** Resting rotation beside its case study. */
  rest: [number, number, number];
}

/** The flat logo, without the space between the pieces: width and height. */
export const LOGO_SIZE: [number, number] = [782, 512];
/** Both letters, a little larger than drawn because their pieces stand apart. */
export const RG_SIZE: [number, number] = [854, 566];
export const RG_CENTER: [number, number] = [427, 283];
type Turn = [number, number, number];
/** How the small and the large monogram are held. Turned further, the side of each piece would cover the gap to the next one. */
export const DOCK_TURN: Turn = [-0.24, 0.34, 0.03];
export const RG_TURN: Turn = [-0.3, 0.32, 0.04];
/** How far the large monogram follows the pointer. */
export const RG_LEAN: [number, number] = [0.06, 0.08];
/** What the corner tile shows: left, top, width and height. */
export const DOCK_VIEW = [-95, -110, 1034, 782] as const;
/** One letter alone: the R of the jobs and the G of the projects. */
export const LETTER_VIEW = { work: [-14, -14, 420, 596], projects: [446, -14, 420, 596] } as const;
export const DEPTH = 64;

const CAP = 'm0 83.425781v126.679688c9.097656-5.414063 19.714844-8.535157 31.046875-8.535157h31.046875v-109.609374h-31.046875c-11.335937 0-21.949219-3.121094-31.046875-8.535157zm0 0';
const STEM = 'm31.046875 323.402344c-11.335937 0-21.949219-3.121094-31.046875-8.535156v166.082031c0 17.117187 13.929688 31.042969 31.046875 31.042969 17.121094 0 31.046875-13.925782 31.046875-31.042969v-157.546875zm0 0';

/** The flat logo. The R is as it was first drawn, in four strokes, and the G has two of the same width. The glass cuts them into seventeen pieces. */
export const LOGO = [
  'm201.394531 293.53125c80.925781 0 146.765625-65.839844 146.765625-146.765625s-65.839844-146.765625-146.765625-146.765625h-170.347656c-17.121094 0-31.046875 13.929688-31.046875 31.046875s13.929688 31.046875 31.046875 31.046875h170.347656c46.6875 0 84.671875 37.984375 84.671875 84.671875 0 46.691406-37.984375 84.671875-84.671875 84.671875h-170.347656c-17.121094 0-31.046875 13.929688-31.046875 31.046875 0 17.121094 13.929688 31.046875 31.046875 31.046875zm0 0',
  CAP,
  STEM,
  'm372.261719 463.78125-102.351563-154.210938c-20.167968 8.519532-42.238281 13.386719-65.375 13.792969l115.992188 174.753907c5.769531 8.695312 15.457031 13.882812 25.910156 13.882812 6.09375 0 12.019531-1.792969 17.128906-5.183594 14.261719-9.46875 18.164063-28.773437 8.695313-43.035156zm0 0',
  'M780.32 148.92A173 173 0 0 0 436 173V339A173 173 0 0 0 782 339V333.46C772.9 338.88 762.29 342 750.95 342H719.86A110.9 110.9 0 0 1 498.1 339V173A110.9 110.9 0 0 1 718.83 157.56A31.05 31.05 0 0 0 780.32 148.92z',
  'M625 250H750.95A31.05 31.05 0 0 1 750.95 312.09H625A31.05 31.05 0 0 1 625 250z',
];

/** Where the G starts. */
const G = 460;

/** In the order of the cases. */
export const PARTS: PartSpec[] = [
  { id: 'arm', path: 'M31.05 0H158L134 62.09H31.05A31.05 31.05 0 0 1 31.05 0z', apart: [0, 0], rest: [-0.42, 0.6, 0.3] },
  { id: 'crown', path: 'M165.5 0H201.39A146.77 146.77 0 0 1 348.1 143.2H286A84.67 84.67 0 0 0 201.39 62.09H141.5z', apart: [31, 0], rest: [-0.36, -0.42, -0.5] },
  { id: 'bend', path: 'M348.1 150.3A146.77 146.77 0 0 1 201.39 293.53H141.5L165.5 231.44H201.39A84.67 84.67 0 0 0 286 150.3z', apart: [31, 32], rest: [-0.38, -0.5, 0.1] },
  { id: 'cap', path: CAP, apart: [0, 20], rest: [-0.45, 0.75, 0.34] },
  { id: 'stem', path: STEM, apart: [0, 50], rest: [-0.4, 0.7, -0.62] },
  { id: 'base', path: 'M31.05 231.44H158L134 293.53H31.05A31.05 31.05 0 0 1 31.05 231.44z', apart: [0, 32], rest: [-0.44, 0.56, -0.7] },
  { id: 'leg', path: 'M269.91 309.57L311.4 372L259.7 406.3L204.54 323.36C227.67 322.96 249.74 318.09 269.91 309.57z', apart: [0, 41], rest: [-0.4, -0.66, 0.2] },
  { id: 'foot', path: 'M315.3 377.9L372.26 463.78C381.73 478.05 377.83 497.35 363.57 506.82C358.46 510.21 352.53 512 346.44 512C335.99 512 326.3 506.81 320.53 498.12L263.6 412.2z', apart: [9, 55], rest: [-0.36, 0.62, 0.24] },
  { id: 'hook', path: 'M344.5 150A173 173 0 0 0 243.9 15.2L233.7 80.2A110.9 110.9 0 0 1 281.5 150z', apart: [G + 49, 16], rest: [-0.36, 0.44, 0.3] },
  { id: 'crest', path: 'M229.3 9.4A173 173 0 0 0 81.1 26.4L129.5 71A110.9 110.9 0 0 1 225.1 75.1z', apart: [G + 26, -12], rest: [-0.4, 0.5, -0.2] },
  { id: 'brow', path: 'M68.2 35.4A173 173 0 0 0 1.1 153.1L66.2 143.2A110.9 110.9 0 0 1 120.4 75.4z', apart: [G - 8, 9], rest: [-0.38, -0.46, 0.26] },
  { id: 'side', path: 'M0 173V307.5L62.1 283.5V173A110.9 110.9 0 0 1 63.9 153L0.1 168.8z', apart: [G, 28], rest: [-0.42, 0.66, 0.36] },
  { id: 'back', path: 'M0 320.5V339A173 173 0 0 0 48.8 459.4L82.3 402.8A110.9 110.9 0 0 1 62.1 339V296.5z', apart: [G - 5, 45], rest: [-0.4, 0.62, -0.34] },
  { id: 'bowl', path: 'M60.2 470.2A173 173 0 0 0 204.2 509.2L175.7 449.9A110.9 110.9 0 0 1 88.4 410.7z', apart: [G + 3, 64], rest: [-0.44, -0.4, -0.24] },
  { id: 'keel', path: 'M219.5 505.6A173 173 0 0 0 330.7 410.2L265.7 399.9A110.9 110.9 0 0 1 185.7 449.2z', apart: [G + 45, 61], rest: [-0.4, 0.46, 0.34] },
  { id: 'bar', path: 'M307.9 250H315A31 31 0 0 1 346 281V339A173 173 0 0 1 336.5 395.6L270.8 391.2A110.9 110.9 0 0 0 283.9 339V312.1z', apart: [G + 45, 32], rest: [-0.38, -0.56, 0.2] },
  { id: 'tongue', path: 'M182 250H294.9L270.9 312.1H158z', apart: [G + 24, 36], rest: [-0.42, 0.58, 0.24] },
];
