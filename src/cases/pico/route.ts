import type { Text } from '../../i18n/content';

/** The way up from La Ciénaga, measured on the same map that the 3D shows. */
export const LENGTH = 21.3;
/** Metres above the sea, at equal steps along the way. */
export const HEIGHTS = [1107,1106,1123,1130,1122,1128,1124,1138,1146,1144,1166,1166,1172,1176,1166,1179,1179,1185,1195,1202,1210,1217,1223,1235,1257,1250,1254,1271,1278,1279,1295,1301,1313,1334,1354,1391,1410,1428,1437,1458,1485,1499,1507,1510,1535,1556,1586,1613,1623,1650,1683,1713,1731,1725,1767,1794,1802,1838,1864,1893,1940,1978,1981,1982,1994,2029,2072,2116,2165,2186,2180,2201,2237,2262,2310,2341,2379,2409,2442,2455,2483,2531,2559,2584,2615,2651,2678,2705,2700,2689,2676,2668,2665,2689,2711,2711,2698,2681,2684,2669,2650,2630,2620,2637,2648,2651,2665,2618,2567,2569,2558,2567,2546,2533,2521,2515,2477,2448,2432,2435,2449,2448,2442,2434,2410,2433,2453,2476,2499,2508,2492,2491,2481,2483,2474,2478,2501,2520,2535,2555,2585,2623,2653,2697,2736,2754,2787,2814,2846,2878,2909,2935,2959,2961,2975,3012,3040,3054,3068,3088,3097];

const rest: Text = { en: 'A rest on the trail', es: 'Un descanso en el camino' };
const shelter: Text = { en: 'Shelter for the night', es: 'Refugio para dormir' };
/** `at` is the share of the way behind you on arrival. */
export const STOPS: { id: string; name: string; at: number; height: number; about: Text }[] = [
  { id: 'cienaga', name: 'La Ciénaga', at: 0, height: 1110, about: { en: 'The last village, where the trail starts', es: 'El último pueblo, donde empieza el camino' } },
  { id: 'tablones', name: 'Los Tablones', at: 0.1867, height: 1270, about: shelter },
  { id: 'cotorra', name: 'Alto de la Cotorra', at: 0.3215, height: 1720, about: rest },
  { id: 'laguna', name: 'La Laguna', at: 0.3961, height: 1980, about: rest },
  { id: 'cruce', name: 'El Cruce', at: 0.4192, height: 2180, about: { en: 'Where another trail leaves for the Tetero valley', es: 'De aquí sale otro camino hacia el valle de Tetero' } },
  { id: 'aguita', name: 'Agüita Fría', at: 0.574, height: 2650, about: rest },
  { id: 'comparticion', name: 'La Compartición', at: 0.7916, height: 2450, about: { en: 'The large shelter, the last night before the summit', es: 'El refugio grande, la última noche antes de la cumbre' } },
  { id: 'lilis', name: 'Valle de Lilís', at: 0.9532, height: 2970, about: { en: 'Grassland between the two peaks', es: 'Un pajonal entre los dos picos' } },
  { id: 'cumbre', name: 'Pico Duarte', at: 1, height: 3098, about: { en: 'The summit: the bust of Juan Pablo Duarte, the flag and a cross', es: 'La cumbre: el busto de Juan Pablo Duarte, la bandera y una cruz' } },
];
