type Rgb = [number, number, number];

export interface Daylight {
  /** Degrees above the horizon. */
  sunElevation: number;
  sun: Rgb;
  sky: Rgb;
  moon: Rgb;
  /** What is left of the sky when no sunlight reaches it. */
  night: Rgb;
  /** Brings the computed sky, which spans a millionfold range, into the picture's scale. */
  skyGain: number;
  stars: number;
  exposure: number;
  /** Share of light lost to air per km. */
  haze: number;
}

const HOURS: (Daylight & { at: number })[] = [
  { at: 0, sunElevation: -16, sun: [0, 0, 0], sky: [0.05, 0.072, 0.13], moon: [0.3, 0.38, 0.54], night: [0.007, 0.0125, 0.03], skyGain: 60, stars: 1, exposure: 7.5, haze: 0.03 },
  { at: 0.45, sunElevation: -7, sun: [0, 0, 0], sky: [0.07, 0.092, 0.17], moon: [0.17, 0.21, 0.31], night: [0.008, 0.015, 0.038], skyGain: 60, stars: 0.6, exposure: 7.5, haze: 0.035 },
  { at: 0.68, sunElevation: -1.4, sun: [0.7, 0.24, 0.07], sky: [0.19, 0.2, 0.3], moon: [0, 0, 0], night: [0.004, 0.007, 0.02], skyGain: 34, stars: 0.05, exposure: 4.8, haze: 0.04 },
  { at: 0.82, sunElevation: 2.4, sun: [6.6, 3.7, 1.75], sky: [0.72, 0.84, 0.98], moon: [0, 0, 0], night: [0, 0, 0], skyGain: 20, stars: 0, exposure: 1.55, haze: 0.032 },
  { at: 0.91, sunElevation: 13, sun: [8.4, 4.9, 2.3], sky: [0.92, 1.02, 1.3], moon: [0, 0, 0], night: [0, 0, 0], skyGain: 12, stars: 0, exposure: 1.55, haze: 0.02 },
  { at: 1, sunElevation: 22, sun: [6, 5.3, 4.3], sky: [1.12, 1.34, 1.52], moon: [0, 0, 0], night: [0, 0, 0], skyGain: 9, stars: 0, exposure: 1.55, haze: 0.016 },
];

export function atHour(hour: number): Daylight {
  const next = Math.max(1, HOURS.findIndex((key) => key.at >= hour));
  const [a, b] = [HOURS[next - 1]!, HOURS[next]!];
  const k = Math.min(1, Math.max(0, (hour - a.at) / (b.at - a.at)));
  const mix = (x: number, y: number) => x + (y - x) * k;
  const mixRgb = (x: Rgb, y: Rgb): Rgb => [mix(x[0], y[0]), mix(x[1], y[1]), mix(x[2], y[2])];
  return {
    sunElevation: mix(a.sunElevation, b.sunElevation),
    sun: mixRgb(a.sun, b.sun),
    sky: mixRgb(a.sky, b.sky),
    moon: mixRgb(a.moon, b.moon),
    night: mixRgb(a.night, b.night),
    // The sky brightens by ratios, not by steps.
    skyGain: a.skyGain * (b.skyGain / a.skyGain) ** k,
    stars: mix(a.stars, b.stars),
    exposure: mix(a.exposure, b.exposure),
    haze: mix(a.haze, b.haze),
  };
}
