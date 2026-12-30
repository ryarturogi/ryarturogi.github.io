// The guided flight over a route, planned whole before it starts, the way a drone pilot flies it: arrive low and slow,
// circle the place, climb away, cross the forest high and fast. Knowing what comes next lets every turn begin early.
import { type Pose, turnTo } from './explore';
import type { Place } from './load';

/** A place the flight stops at, or dips towards in passing. */
export interface Visit {
  id: string;
  /** Share of the route walked on arrival, 0..1. */
  progress: number;
  kind: Place['kind'];
  /** How the place looks best. */
  pose: Pose;
}

/** One moment of the flight. */
export interface Moment extends Pose {
  /** Altitude of what is looked at, km. Smoothed: the camera must not shake with every gully. */
  y: number;
  progress: number;
}

interface Land {
  heightAt(x: number, z: number): number;
}

/**
 * Film crews let nothing cross the frame in less than seven seconds. The frame is about 1.47 times as wide as the
 * subject is far, so a camera twice as far away may fly twice as fast.
 */
export const FLOW = 1.47 / 7;
/** Degrees per second the view may turn. */
export const TURN = 13;
/** Km the camera draws back per km flown away from a place. */
const CLIMB = 1.25;
/** Km from what it looks at while crossing between places: higher on long legs. */
const cruise = (leg: number) => Math.min(1.25, 0.6 + leg * 0.045);
const CRUISE_TILT = 17;
/** How far the way ahead may stray from the middle of the view before the camera follows. */
const LAZY = 26;
/** Seconds spent circling each kind of place. Rests on the path are passed, only closer. */
const STAY: Record<Place['kind'], number> = { summit: 10, shelter: 7, valley: 6.5, trailhead: 5, rest: 0 };
/** The end of the route: a look at the place, then a slow way back until it is one peak among many. */
const LAST_STAY = 21;
const DRAW_BACK = 2.5;
/** Degrees per second around a place. */
const CIRCLE = 4;
/** How near the camera comes to a rest on the path, km. */
const PASSING = 0.42;
const TICK = 0.05;

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const ease = (k: number) => k * k * (3 - 2 * k);

/** Averages every moment with those before and after it. `sigma` is in ticks. */
function soften(values: Float64Array, sigma: number): Float64Array {
  // Three plain averages in a row come within a few percent of a bell curve, at a fraction of the work.
  const radius = Math.max(1, Math.round(sigma));
  let from = values;
  for (let pass = 0; pass < 3; pass++) {
    const to = new Float64Array(from.length);
    const at = (i: number) => from[clamp(i, 0, from.length - 1)]!;
    let sum = 0;
    for (let i = -radius; i <= radius; i++) sum += at(i);
    for (let i = 0; i < to.length; i++) {
      to[i] = sum / (radius * 2 + 1);
      sum += at(i + radius + 1) - at(i - radius);
    }
    from = to;
  }
  return from;
}

/** The steepest angle needed for ground and trees to stay out of the way, degrees. */
function clearTilt(land: Land, x: number, y: number, z: number, distance: number, heading: number, least: number): number {
  const [sin, cos] = [Math.sin((heading * Math.PI) / 180), Math.cos((heading * Math.PI) / 180)];
  let tilt = least;
  for (let i = 1; i <= 14; i++) {
    const away = distance * (i / 14);
    const reach = away * Math.cos((tilt * Math.PI) / 180);
    const ground = land.heightAt(x - sin * reach, z + cos * reach);
    // Pines are 25 m tall. Close to the subject the frame looks between them.
    const room = Math.min(0.045, away * 0.12);
    const need = (Math.asin(clamp((ground + room - y) / away, -1, 0.94)) * 180) / Math.PI;
    tilt = Math.max(tilt, need);
  }
  return tilt;
}

export class Tour {
  readonly seconds: number;
  private readonly tracks: Record<keyof Moment, Float64Array>;
  /** When each place is reached and left, seconds. */
  readonly stays: { id: string; from: number; to: number }[] = [];

  constructor(path: { x: number; z: number }[], visits: Visit[], land: Land) {
    const step = path.length > 1 ? Math.hypot(path[1]!.x - path[0]!.x, path[1]!.z - path[0]!.z) || 0.008 : 0.008;
    const last = path.length - 1;
    const stops = visits.map((visit) => ({ ...visit, at: Math.round(visit.progress * last) })).sort((a, b) => a.at - b.at);
    const held = stops.filter(({ kind }) => STAY[kind] > 0);
    const near = (i: number) => path[clamp(Math.round(i), 0, last)]!;

    // --- how far away, at every step of the path
    const far = new Float64Array(path.length);
    const closest = new Int32Array(path.length).fill(-1);
    /** How far each place lies from the path. */
    const beside = held.map(({ at, pose }) => Math.hypot(pose.x - path[at]!.x, pose.z - path[at]!.z));
    const edges = [0, ...held.map(({ at }) => at), last];
    for (let leg = 1; leg < edges.length; leg++) far.fill(cruise((edges[leg]! - edges[leg - 1]!) * step), edges[leg - 1]!, edges[leg]! + 1);
    for (const { kind, pose, at } of stops) {
      const low = STAY[kind] ? pose.distance : PASSING;
      for (let i = 0; i <= last; i++) far[i] = Math.min(far[i]!, low + Math.abs(i - at) * step * CLIMB);
    }
    for (let i = 0; i <= last; i++) held.forEach(({ at }, n) => {
      if (closest[i]! < 0 || Math.abs(at - i) < Math.abs(held[closest[i]!]!.at - i)) closest[i] = n;
    });

    // --- the flight as raw moments, evenly spaced in time
    const raw = { x: [], z: [], y: [], distance: [], heading: [], tilt: [], progress: [] } as Record<keyof Moment, number[]>;
    let heading = held[0] && held[0].at * step < 0.3 ? held[0].pose.heading - (CIRCLE * STAY[held[0].kind]) / 2 : this.course(near, 0, far[0]! / step);
    const record = (i: number, view: number) => {
      const stop = held[closest[i]!];
      const away = stop ? Math.abs(stop.at - i) * step : Infinity;
      // The path passes beside a camp; the camera looks at the camp itself.
      const pull = stop ? ease(clamp(1 - away / Math.max(0.3, stop.pose.distance * 5, beside[closest[i]!]! * 4), 0, 1)) : 0;
      const [x, z] = stop ? [path[i]!.x + (stop.pose.x - path[i]!.x) * pull, path[i]!.z + (stop.pose.z - path[i]!.z) * pull] : [path[i]!.x, path[i]!.z];
      raw.x.push(x);
      raw.z.push(z);
      raw.y.push(land.heightAt(x, z));
      raw.distance.push(Math.log(far[i]!));
      raw.heading.push(view);
      raw.tilt.push(CRUISE_TILT + ((stop?.pose.tilt ?? CRUISE_TILT) - CRUISE_TILT) * (stop ? ease(clamp(1 - Math.log(far[i]! / stop.pose.distance) / 2.2, 0, 1)) : 0));
      raw.progress.push(i / last);
    };
    let spare = 0;
    for (let i = 0; i <= last; i++) {
      const stay = held.find(({ at }) => at === i);
      if (stay) {
        const final = stay === held[held.length - 1]! && i > last * 0.98;
        const long = final ? LAST_STAY : STAY[stay.kind];
        const off = turnTo(heading, stay.pose.heading);
        // Pass through the best view halfway. Coming from far round, circle faster, then longer.
        const rate = Math.abs(off) * 2 < CIRCLE * long ? this.sense(near, i, stay, step) * CIRCLE : clamp((off * 2) / long, -TURN * 0.7, TURN * 0.7);
        const seconds = Math.max(long, Math.abs((off * 2) / rate));
        const from = raw.x.length * TICK;
        for (let t = 0; t < seconds; t += TICK) {
          heading += rate * TICK;
          record(i, heading);
        }
        this.stays.push({ id: stay.id, from, to: raw.x.length * TICK });
        if (final) {
          // The last picture draws back, and the flight ends there even if the path goes on for a few metres.
          const first = Math.round(from / TICK);
          const count = raw.distance.length - first;
          for (let k = 0; k < count; k++) raw.distance[first + k]! += ease(clamp((k / count - 0.3) / 0.7, 0, 1)) * DRAW_BACK;
          raw.progress.fill(1, first);
          break;
        }
        continue;
      }
      const next = held.find(({ at }) => at > i);
      const course = this.course(near, i, Math.max(0.3, far[i]!) / step);
      const off = turnTo(heading, course);
      const lazy = heading + Math.sign(off) * Math.max(0, Math.abs(off) - LAZY);
      const pull = next ? ease(clamp(1 - ((next.at - i) * step) / 1.6, 0, 1)) : 0;
      const wanted = lazy + (next ? turnTo(lazy, next.pose.heading - (Math.sign(turnTo(lazy, next.pose.heading)) * CIRCLE * STAY[next.kind]) / 2) * pull : 0);
      const seconds = step / (FLOW * far[i]!);
      // A sharp turn takes the time it takes, wherever it falls.
      const turn = clamp(wanted - heading, -TURN * 0.8 * seconds, TURN * 0.8 * seconds);
      heading += turn;
      for (spare += seconds; spare >= TICK; spare -= TICK) {
        record(i, heading);
      }
    }

    const smooth = (name: keyof Moment, seconds: number) => soften(Float64Array.from(raw[name]), seconds / TICK);
    const tracks = { x: smooth('x', 1.1), z: smooth('z', 1.1), y: smooth('y', 1.4), distance: smooth('distance', 1.1), heading: smooth('heading', 1.7), tilt: smooth('tilt', 1.4), progress: smooth('progress', 1.1) };
    for (let i = 0; i < tracks.distance.length; i++) tracks.distance[i] = Math.exp(tracks.distance[i]!);

    // --- keep hills out of the line of sight, rising before they arrive
    const often = Math.round(0.4 / TICK);
    const needed = Float64Array.from({ length: Math.ceil(tracks.x.length / often) }, (_, k) => {
      const i = k * often;
      return clearTilt(land, tracks.x[i]!, tracks.y[i]!, tracks.z[i]!, tracks.distance[i]!, tracks.heading[i]!, tracks.tilt[i]!);
    });
    const risen = needed.map((_, k) => Math.max(...needed.subarray(Math.max(0, k - 4), k + 5)));
    const eased = soften(risen, 3);
    for (let i = 0; i < tracks.tilt.length; i++) {
      const k = i / often;
      const [a, b] = [eased[Math.floor(k)]!, eased[Math.min(eased.length - 1, Math.floor(k) + 1)]!];
      tracks.tilt[i] = Math.max(tracks.tilt[i]!, a + (b - a) * (k % 1));
    }
    this.tracks = tracks;
    this.seconds = (tracks.x.length - 1) * TICK;
  }

  /** Which way round to circle a place: towards where the path goes on. */
  private sense(near: (i: number) => { x: number; z: number }, i: number, stay: Visit, step: number): number {
    return Math.sign(turnTo(stay.pose.heading, this.course(near, i + 0.5 / step, 0.5 / step))) || 1;
  }

  /** Direction of the way around step `i`, seen from far enough away to ignore its bends. */
  private course(near: (i: number) => { x: number; z: number }, i: number, reach: number): number {
    const [a, b] = [near(i - reach * 0.4), near(i + reach * 1.2)];
    return (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180) / Math.PI;
  }

  at(seconds: number): Moment {
    const { tracks } = this;
    const k = clamp(seconds, 0, this.seconds) / TICK;
    const i = Math.min(tracks.x.length - 2, Math.floor(k));
    const between = (track: Float64Array) => track[i]! + (track[i + 1]! - track[i]!) * (k - i);
    return { x: between(tracks.x), y: between(tracks.y), z: between(tracks.z), distance: between(tracks.distance), heading: between(tracks.heading), tilt: between(tracks.tilt), progress: between(tracks.progress) };
  }

  /** When a share of the route has been covered. */
  timeOf(progress: number): number {
    const track = this.tracks.progress;
    if (progress >= 1) return this.seconds;
    let [low, high] = [0, track.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (track[middle]! < progress) low = middle + 1;
      else high = middle;
    }
    return low * TICK;
  }

  /** For those who asked for less motion: the stop on show at a moment, or the next one. The flight between is skipped. */
  stopFrom(seconds: number): { from: number; to: number } | null {
    return this.stays.find(({ to }) => seconds < to) ?? null;
  }

  /** The place in the picture at a moment, if there is one. */
  placeAt(seconds: number): string | null {
    return this.stays.find(({ from, to }) => seconds > from - 1.5 && seconds < to + 1)?.id ?? null;
  }
}
