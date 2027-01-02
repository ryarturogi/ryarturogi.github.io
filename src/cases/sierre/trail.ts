import type { Lang } from '../../i18n/content';
import type { Step } from './relief';

/** A simplified trail, drawn for this page over the relief. It is not a recording and it is not good for walking. Each leg is x, y and metres, in units of the drawing. */
const LEGS = [
  [[544,368,908],[532,356,929],[532,348,938],[536,340,946],[520,324,967],[496,316,990],[496,308,998],[504,294,1022],[496,284,1042],[504,266,1066],[496,252,1088],[488,258,1099],[488,240,1132],[502,232,1148],[482,228,1172],[472,216,1190]],
  [[472,216,1190],[448,228,1197],[432,228,1200],[416,244,1212],[400,252,1228],[380,248,1232],[368,232,1221],[368,216,1225],[376,206,1218],[376,188,1211],[360,164,1213],[344,152,1218]],
  [[344,152,1218],[336,146,1216],[320,140,1215],[308,140,1214],[292,132,1220],[264,132,1229],[256,136,1232]],
  [[256,136,1232],[252,144,1234],[252,158,1250],[242,164,1256],[224,160,1260],[208,166,1269],[192,160,1268]],
] as const;

export interface Stop { id: string; name: Record<Lang, string>; says: Record<Lang, string>; km: number; height: number }
export const STOPS: Stop[] = [
  { id: 'mata-grande', km: 0, height: 908, name: { en: 'Mata Grande', es: 'Mata Grande' }, says: { en: 'The village where the trail begins. The sun is about to leave it.', es: 'El pueblo donde empieza el camino. Al sol le queda poco.' } },
  { id: 'bends', km: 2.2, height: 1190, name: { en: 'The Bends', es: 'Las Curvas' }, says: { en: 'One bend after another between pastures. Most of the climb is behind you.', es: 'Una vuelta detrás de otra entre potreros. Ya subiste casi todo.' } },
  { id: 'turnoff', km: 4, height: 1218, name: { en: 'The Turnoff', es: 'El Desvío' }, says: { en: 'The trail splits. You carry straight on, towards the pines.', es: 'El camino se abre en dos. Tú sigues derecho, hacia los pinos.' } },
  { id: 'pines', km: 4.9, height: 1232, name: { en: 'The Pines', es: 'El Pinar' }, says: { en: 'It smells of resin and the sky is gone. Less than a kilometre to go.', es: 'Huele a resina y no se ve el cielo. Falta menos de un kilómetro.' } },
  { id: 'house', km: 5.7, height: 1268, name: { en: 'Sierrecity', es: 'Sierrecity' }, says: { en: 'The light among the mushrooms is the house. You made it.', es: 'Esa luz entre los hongos es la casa. Llegaste.' } },
];
export const LENGTH = 5.7;

/** Rounds the corners with a Catmull-Rom curve and gives every point its kilometre. */
export const TRAIL: Step[] = LEGS.flatMap((leg, l) => {
  const points: [number, number, number][] = [];
  for (let i = 0; i < leg.length - 1; i++) {
    const [a, b, c, d] = [leg[Math.max(i - 1, 0)]!, leg[i]!, leg[i + 1]!, leg[Math.min(i + 2, leg.length - 1)]!];
    for (let k = 0; k < 6; k++) {
      const u = k / 6;
      const at = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3);
      points.push([at(0), at(1), b[2] + (c[2] - b[2]) * u]);
    }
  }
  const last = leg.at(-1)!;
  points.push([last[0], last[1], last[2]]);
  const far = points.map(() => 0);
  for (let i = 1; i < points.length; i++) far[i] = far[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
  const [from, to] = [STOPS[l]!.km, STOPS[l + 1]!.km];
  return points.slice(l ? 1 : 0).map(([x, y, m], i) => ({ x, y, m, km: from + ((to - from) * far[i + (l ? 1 : 0)]!) / far.at(-1)! }));
});

export function pointAt(km: number): Step {
  const i = TRAIL.findIndex((p) => p.km >= km);
  if (i <= 0) return i ? TRAIL.at(-1)! : TRAIL[0]!;
  const [a, b] = [TRAIL[i - 1]!, TRAIL[i]!];
  const u = (km - a.km) / (b.km - a.km || 1);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, m: a.m + (b.m - a.m) * u, km };
}
