import type { Lang } from '../../i18n/content';

/* The same code as the site of the farm, without the parts that need a place. Nothing here asks a server. */
type Word = Record<Lang, string>;
const DAY = 86_400_000;
const rad = Math.PI / 180;
const turn = (deg: number) => ((deg % 360) + 360) % 360;

export const SIGNS: Word[] = [
  { en: 'Aries', es: 'Aries' }, { en: 'Taurus', es: 'Tauro' }, { en: 'Gemini', es: 'Géminis' },
  { en: 'Cancer', es: 'Cáncer' }, { en: 'Leo', es: 'Leo' }, { en: 'Virgo', es: 'Virgo' },
  { en: 'Libra', es: 'Libra' }, { en: 'Scorpio', es: 'Escorpio' }, { en: 'Sagittarius', es: 'Sagitario' },
  { en: 'Capricorn', es: 'Capricornio' }, { en: 'Aquarius', es: 'Acuario' }, { en: 'Pisces', es: 'Piscis' },
];
export const BODIES: Word[] = [
  { en: 'Sun', es: 'Sol' }, { en: 'Moon', es: 'Luna' }, { en: 'Mercury', es: 'Mercurio' }, { en: 'Venus', es: 'Venus' }, { en: 'Mars', es: 'Marte' }, { en: 'Jupiter', es: 'Júpiter' }, { en: 'Saturn', es: 'Saturno' }, { en: 'Uranus', es: 'Urano' }, { en: 'Neptune', es: 'Neptuno' }, { en: 'Pluto', es: 'Plutón' },
];
/** In the order of the sky: new, waxing crescent, first quarter and so on. */
export const PHASES: Word[] = [
  { en: 'New moon', es: 'Luna nueva' }, { en: 'Waxing crescent', es: 'Luna creciente' }, { en: 'First quarter', es: 'Cuarto creciente' }, { en: 'Waxing gibbous', es: 'Gibosa creciente' }, { en: 'Full moon', es: 'Luna llena' }, { en: 'Waning gibbous', es: 'Gibosa menguante' }, { en: 'Last quarter', es: 'Cuarto menguante' }, { en: 'Waning crescent', es: 'Luna menguante' },
];

/** Longitude of the Sun and the Moon along the zodiac, in degrees. Main terms of Meeus: the error stays under half a degree. */
function longitudes(at: Date) {
  const T = (at.getTime() / DAY + 2440587.5 - 2451545) / 36525;
  const sin = (deg: number) => Math.sin(deg * rad);
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, A = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
  const sun = 280.46646 + 36000.76983 * T + 1.914602 * sin(M) + 0.019993 * sin(2 * M);
  const moon = 218.3164477 + 481267.88123421 * T
    + 6.288774 * sin(A) + 1.274027 * sin(2 * D - A) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * A) - 0.185116 * sin(M) - 0.114332 * sin(2 * F)
    + 0.058793 * sin(2 * D - 2 * A) + 0.057066 * sin(2 * D - M - A) + 0.053322 * sin(2 * D + A) + 0.045758 * sin(2 * D - M) - 0.040923 * sin(M - A) - 0.03472 * sin(D) - 0.030383 * sin(M + A);
  return { sun: turn(sun), moon: turn(moon) };
}

/** Phase of the Moon at 9 in the evening, island time (UTC−4), of a date written YYYY-MM-DD. */
export function moonOn(date: string) {
  const at = Date.parse(`${date}T21:00:00-04:00`);
  const angle = (ms: number) => { const l = longitudes(new Date(ms)); return turn(l.moon - l.sun); };
  const phase = angle(at);
  // New, full and the quarters last one night: the closest one to the exact angle, at the speed of the Moon that day.
  const half = turn(angle(at + DAY / 2) - angle(at - DAY / 2)) / 2;
  const quarter = Math.round(phase / 90);
  return { phase, name: PHASES[Math.abs(phase - quarter * 90) <= half ? (quarter % 4) * 2 : Math.floor(phase / 90) * 2 + 1]! };
}

/* Approximate orbits of JPL (Standish), good from 1800 to 2050: size, eccentricity, tilt, mean longitude, perihelion and node. Each pair is the value in 2000 and its change per century. */
type Pair = [number, number];
type Orbit = [Pair, Pair, Pair, Pair, Pair, Pair];
const EARTH: Orbit = [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]];
const PLANETS: Orbit[] = [
  [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.2503235, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
  [[0.72333566, 0.0000039], [0.00677672, -0.00004107], [3.39467605, -0.0007889], [181.9790995, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
  [[1.52371034, 0.00001847], [0.0933941, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
  [[5.202887, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
  [[9.53667594, -0.0012506], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
  [[19.18916464, -0.00196176], [0.04725744, -0.00004397], [0.77263783, -0.00242939], [313.23810451, 428.48202785], [170.9542763, 0.40805281], [74.01692503, 0.04240589]],
  [[30.06992276, 0.00026291], [0.00859048, 0.00005105], [1.77004347, 0.00035372], [-55.12002969, 218.45945325], [44.96476227, -0.32241464], [131.78422574, -0.00508664]],
  [[39.48211675, -0.00031596], [0.2488273, 0.0000517], [17.14001206, 0.00004818], [238.92903833, 145.20780515], [224.06891629, -0.04062942], [110.30393684, -0.01183482]],
];

const centuries = (at: Date) => (at.getTime() / DAY + 2440587.5 - 2451545) / 36525;

/** Position around the Sun, on the plane of the ecliptic. */
function around(orbit: Orbit, T: number): Pair {
  const [a, e, i, L, peri, node] = orbit.map(([value, rate]) => value + rate * T) as [number, number, number, number, number, number];
  const M = turn(L - peri) * rad, w = (peri - node) * rad, N = node * rad, I = i * rad;
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const u = x * Math.cos(w) - y * Math.sin(w), v = x * Math.sin(w) + y * Math.cos(w);
  return [u * Math.cos(N) - v * Math.cos(I) * Math.sin(N), u * Math.sin(N) + v * Math.cos(I) * Math.cos(N)];
}

/** Longitude of each body seen from the Earth, in the order of BODIES. */
export function positions(at: Date) {
  const T = centuries(at), { sun, moon } = longitudes(at), earth = around(EARTH, T);
  return [sun, moon, ...PLANETS.map((orbit) => {
    const [x, y] = around(orbit, T);
    return turn(Math.atan2(y - earth[1], x - earth[0]) / rad + 1.39697 * T); // from the axes of 2000 to those of the date
  })];
}

/** One sign, or the possible ones when the hour and the place are missing. */
export interface Sky { signs: number[][]; /** Points of fire, earth, air and water. */ elements: number[]; /** The one that weighs the most, or null on a tie. */ element: number | null; /** Another hour or place could turn over another card. */ open: boolean }

/** The Sun and the Moon weigh three. From Uranus on they do not count: they are the same for a whole generation. */
function weigh(longitudes: number[]) {
  const elements = [0, 0, 0, 0];
  longitudes.slice(0, 7).forEach((lon, i) => { elements[Math.floor(lon / 30) % 4]! += i < 2 ? 3 : 1; });
  const top = Math.max(...elements);
  const first = elements.indexOf(top);
  return { elements, element: elements.lastIndexOf(top) === first ? first : null };
}

/** The sky of a date of birth. Nobody asks for the hour or the place, so that day could be anywhere in the world: noon decides, and the edges say what is not certain. */
export function birthSky(date: string): Sky {
  const noon = Date.parse(`${date}T12:00:00Z`);
  const [first, now, last] = [noon - DAY / 2 - 14 * 3_600_000, noon, noon + DAY].map((ms) => positions(new Date(ms))) as [number[], number[], number[]];
  const result = weigh(now);
  return {
    ...result,
    signs: now.map((lon, i) => [...new Set([first[i]!, lon, last[i]!].map((deg) => Math.floor(deg / 30)))]),
    open: [first, last].some((edge) => weigh(edge).element !== result.element),
  };
}
