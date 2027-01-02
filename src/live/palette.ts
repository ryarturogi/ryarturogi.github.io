/**
 * The page around the cases is painted from the two colors of the card's gradient. The
 * glass keeps them strong; the paper behind takes only a trace of them, light
 * in the first half of the page and dark in the second. Text color is chosen by
 * contrast, so any pair a visitor types stays readable.
 */
type Triple = [number, number, number];

export const DEFAULT_FROM = '#1FC98A';
export const DEFAULT_TO = '#04332B';

/** The paper of each section: which color stains it, how light it is, and how much stain it takes. The letters stand on the green of the card until a piece is pointed at. Then they take the paper of its case. */
export const PAPERS = {
  hero: ['from', 0.93, 0.014],
  light: ['from', 0.93, 0.014],
  contact: ['to', 0.335, 0.056],
  /** The foot of the articles and the cover of the CV. */
  dark: ['to', 0.2, 0.04],
} as const;

/**
 * Each case study keeps its own colors, taken from the logo or site of that company or project,
 * whatever the visitor types in the editor. `glass` tints its piece of the RG,
 * beside the case, in the corner and in the last section. `lamp` lights the glass from behind on
 * dark paper.
 */
export const WORLDS = {
  carbonweb: { ground: '#1a1c1f', ink: '#f2f5f4', from: '#69d757', to: '#00b0c2', glass: '#1fd3dc', lamp: '#0b6f66' },
  moonrate: { ground: '#ffe0d6', ink: '#22142e', from: '#facc15', to: '#4a2f8f', glass: '#ffc52e', lamp: null },
  pcrecruiter: { ground: '#e3e4f1', ink: '#14172c', from: '#3b5bdb', to: '#1c2a78', glass: '#5b7cf7', lamp: null },
  credicomer: { ground: '#a5ddd0', ink: '#00332b', from: '#d3af12', to: '#006957', glass: '#f59a1b', lamp: null },
  alayacare: { ground: '#121b58', ink: '#f1f4ff', from: '#f37021', to: '#121b58', glass: '#ff7a2e', lamp: '#b8620c' },
  mercandu: { ground: '#0a5fe0', ink: '#ffffff', from: '#8fcbff', to: '#032456', glass: '#a9dcff', lamp: null },
  contrata: { ground: '#ffc107', ink: '#03045e', from: '#ffc107', to: '#03045e', glass: '#ff5a26', lamp: null },
  doble: { ground: '#f4ecd9', ink: '#10224f', from: '#d8342c', to: '#1851b5', glass: '#1c50d6', lamp: null },
  flightlog: { ground: '#bfd9e6', ink: '#0f1e36', from: '#e5a93c', to: '#0f1e36', glass: '#d6149c', lamp: null },
  amazonas: { ground: '#170607', ink: '#f8efec', from: '#ff3b2f', to: '#5a0f12', glass: '#ff4a26', lamp: '#8f1a12' },
  picoduarte: { ground: '#0e1b35', ink: '#f4f1e8', from: '#ff9a2e', to: '#2c5596', glass: '#ffab3d', lamp: '#9a5210' },
  oconuco: { ground: '#cddcb6', ink: '#142c19', from: '#f2a65e', to: '#1f5230', glass: '#7cc243', lamp: null },
  moodoo: { ground: '#161310', ink: '#f1efed', from: '#ffc21a', to: '#ff5c93', glass: '#ff5c93', lamp: '#8f2a50' },
  sierrecity: { ground: '#25205e', ink: '#fbf1dc', from: '#ffc72c', to: '#d9466a', glass: '#ffd23f', lamp: '#8a5a1c' },
  vitalcheck: { ground: '#ffb597', ink: '#150e45', from: '#2438d6', to: '#150e45', glass: '#3a4bff', lamp: null },
  libraries: { ground: '#cfa36f', ink: '#21140a', from: '#d3202b', to: '#21140a', glass: '#e3262e', lamp: null },
  stockpulse: { ground: '#07070d', ink: '#f2f1f7', from: '#ffb14a', to: '#7b3cff', glass: '#a35bff', lamp: '#4b1f96' },
} as const;
export type CaseId = keyof typeof WORLDS;
export type SectionId = keyof typeof PAPERS | CaseId;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function hexToLinear(hex: string): Triple {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Triple;
}

function linearToHex(rgb: Triple): string {
  return `#${rgb
    .map((channel) => {
      const c = clamp(channel);
      const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
      return Math.round(s * 255).toString(16).padStart(2, '0');
    })
    .join('')}`;
}

function toOklab([r, g, b]: Triple): Triple {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, a, b]: Triple): Triple {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const lab = (hex: string) => toOklab(hexToLinear(hex));

/** Mixes in OKLab, which keeps the middle of the gradient saturated instead of gray. */
export function mix(from: string, to: string, amount: number): string {
  const a = lab(from);
  const b = lab(to);
  return linearToHex(fromOklab(a.map((value, i) => value + (b[i]! - value) * amount) as Triple));
}

/** How many colors of glass a kaleidoscope holds. */
export const CHIPS = 5;

/** The colors light splits into behind a piece: its own first, then its neighbors on the wheel and two from across it. */
export function prismOf(hex: string): string[] {
  const [, a, b] = lab(hex);
  const hue = Math.atan2(b, a);
  return [0, 0.75, -0.8, 2.3, -2.2].map((turn) => linearToHex(fromOklab([0.7, Math.cos(hue + turn) * 0.24, Math.sin(hue + turn) * 0.24])));
}

const luminance = (hex: string) => {
  const [r, g, b] = hexToLinear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

export interface Palette {
  from: string;
  to: string;
  /** Near-black and near-white, both tinted by the pair. */
  deep: string;
  pale: string;
  onFrom: string;
  onTo: string;
  sections: Record<SectionId, { ground: string; ink: string }>;
  /** Lamp light on the dark paper. */
  glow: string;
  /** Glass has to let light through, so its color never gets as dark as `--to`: 0 is the first color, 1 the second. */
  glass(at: number): string;
}

export function makePalette(from: string, to: string): Palette {
  const tint = (hex: string, L: number, chroma: number) => {
    const [, a, b] = lab(hex);
    const scale = chroma / Math.max(Math.hypot(a, b), chroma);
    return linearToHex(fromOklab([L, a * scale, b * scale]));
  };
  /** The same hue at a given lightness, with as much color as asked even when the source has less. */
  const vivid = (hex: string, L: number, chroma: number) => {
    const [, a, b] = lab(hex);
    const own = Math.hypot(a, b);
    const scale = own < 0.02 ? 1 : chroma / own;
    return linearToHex(fromOklab([L, a * scale, b * scale]));
  };
  const deep = tint(to, 0.2, 0.05);
  const pale = tint(from, 0.985, 0.014);
  const inkFor = (ground: string) => {
    const best = contrast(ground, deep) > contrast(ground, pale) ? deep : pale;
    if (contrast(ground, best) >= 4.5) return best;
    // Mid-gray grounds: pure black or white always reaches 4.5.
    return contrast(ground, '#000000') > contrast(ground, '#ffffff') ? '#000000' : '#ffffff';
  };
  const sections = Object.fromEntries(
    Object.entries(PAPERS).map(([id, [stain, light, amount]]) => {
      const ground = tint(stain === 'from' ? from : to, light, amount);
      return [id, { ground, ink: inkFor(ground) }];
    }),
  ) as Palette['sections'];
  for (const [id, { ground, ink }] of Object.entries(WORLDS)) sections[id as CaseId] = { ground, ink };
  const glass = (at: number) => {
    const [L, a, b] = lab(mix(from, to, at * 0.6));
    const chroma = Math.hypot(a, b);
    // Clear glass stays clear; colored glass gets a color worth looking through.
    const wanted = chroma < 0.04 ? chroma : Math.max(chroma, 0.15);
    const light = Math.min(0.86, Math.max(L, 0.56));
    return linearToHex(fromOklab([light, (a * wanted) / (chroma || 1), (b * wanted) / (chroma || 1)]));
  };
  return { from, to, deep, pale, onFrom: inkFor(from), onTo: inkFor(to), sections, glow: vivid(mix(from, to, 0.5), 0.6, 0.12), glass };
}

/** The palette as custom properties, for the server render and for live updates. */
export function paletteVars(palette: Palette): Record<string, string> {
  const vars: Record<string, string> = {
    '--from': palette.from,
    '--to': palette.to,
    '--deep': palette.deep,
    '--pale': palette.pale,
    '--on-from': palette.onFrom,
    '--on-to': palette.onTo,
  };
  for (const [id, { ground, ink }] of Object.entries(palette.sections)) {
    vars[`--ground-${id}`] = ground;
    vars[`--ink-${id}`] = ink;
  }
  return vars;
}

/** What a case overrides, so shared controls inside it use its colors and not the card's. */
export function worldVars(id: CaseId): string {
  const { from, to, ground, ink } = WORLDS[id];
  const { deep, pale, onFrom, onTo } = makePalette(from, to);
  return Object.entries({ from, to, ground, ink, deep, pale, 'on-from': onFrom, 'on-to': onTo }).map(([name, value]) => `--${name}:${value}`).join(';');
}
