/** The four pieces of the R monogram, in the logo's own coordinates (y down). */
export type PartId = 'bowl' | 'cap' | 'stem' | 'leg';

export interface PartSpec {
  id: PartId;
  path: string;
  /** Dowel holes: x, y, radius. */
  holes: [number, number, number][];
  /** Glass color beside its case: 0 is the card's `--from`, 1 its `--to`. */
  tint: number;
  /** Resting rotation beside its case study. */
  rest: [number, number, number];
}

export const LOGO_CENTER: [number, number] = [174, 256];
export const DEPTH = 64;

export const PARTS: PartSpec[] = [
  {
    id: 'bowl',
    path: 'm201.394531 293.53125c80.925781 0 146.765625-65.839844 146.765625-146.765625s-65.839844-146.765625-146.765625-146.765625h-170.347656c-17.121094 0-31.046875 13.929688-31.046875 31.046875s13.929688 31.046875 31.046875 31.046875h170.347656c46.6875 0 84.671875 37.984375 84.671875 84.671875 0 46.691406-37.984375 84.671875-84.671875 84.671875h-170.347656c-17.121094 0-31.046875 13.929688-31.046875 31.046875 0 17.121094 13.929688 31.046875 31.046875 31.046875zm0 0',
    holes: [],
    tint: 0.82,
    rest: [-0.38, -0.5, 0.1],
  },
  {
    id: 'cap',
    path: 'm0 83.425781v126.679688c9.097656-5.414063 19.714844-8.535157 31.046875-8.535157h31.046875v-109.609374h-31.046875c-11.335937 0-21.949219-3.121094-31.046875-8.535157zm0 0',
    holes: [[31, 147, 12]],
    tint: 0.95,
    rest: [-0.45, 0.75, 0.34],
  },
  {
    id: 'stem',
    path: 'm31.046875 323.402344c-11.335937 0-21.949219-3.121094-31.046875-8.535156v166.082031c0 17.117187 13.929688 31.042969 31.046875 31.042969 17.121094 0 31.046875-13.925782 31.046875-31.042969v-157.546875zm0 0',
    holes: [[31, 372, 12], [31, 452, 12]],
    tint: 0.0,
    rest: [-0.4, 0.7, -0.62],
  },
  {
    id: 'leg',
    path: 'm372.261719 463.78125-102.351563-154.210938c-20.167968 8.519532-42.238281 13.386719-65.375 13.792969l115.992188 174.753907c5.769531 8.695312 15.457031 13.882812 25.910156 13.882812 6.09375 0 12.019531-1.792969 17.128906-5.183594 14.261719-9.46875 18.164063-28.773437 8.695313-43.035156zm0 0',
    holes: [[273, 372, 12], [321, 444, 12]],
    tint: 0.0,
    rest: [-0.4, -0.66, 0.2],
  },
];

/** Click areas of the corner R. Together they fill its tile, because the stem and the cap alone are too thin to press. */
export const DOCK_AREAS: Record<PartId, string> = {
  bowl: 'M-94 -90H442V318H112V72H-94z',
  cap: 'M-94 72H112V262H-94z',
  stem: 'M-94 262H112V318H172V602H-94z',
  leg: 'M172 318H442V602H172z',
};
