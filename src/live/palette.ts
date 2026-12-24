/**
 * The whole page is painted from the two colors of the card's gradient. Every
 * section sits at one point along it, and its text color is chosen by contrast,
 * so any pair a visitor types stays readable.
 */
type Triple = [number, number, number];

export const DEFAULT_FROM = '#92FFC0';
export const DEFAULT_TO = '#002661';

/** Position of each section on the gradient: 0 is `--from`, 1 is `--to`. */
export const STOPS = { hero: 0, pcrecruiter: 0.2, credicomer: 0.36, alayacare: 0.64, contrata: 0.8, open: 0.92, contact: 1 } as const;
export type SectionId = keyof typeof STOPS;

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
}

export function makePalette(from: string, to: string): Palette {
  const tint = (hex: string, L: number, chroma: number) => {
    const [, a, b] = lab(hex);
    const scale = chroma / Math.max(Math.hypot(a, b), chroma);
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
    Object.entries(STOPS).map(([id, at]) => {
      const ground = mix(from, to, at);
      return [id, { ground, ink: inkFor(ground) }];
    }),
  ) as Palette['sections'];
  return { from, to, deep, pale, onFrom: inkFor(from), onTo: inkFor(to), sections };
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
