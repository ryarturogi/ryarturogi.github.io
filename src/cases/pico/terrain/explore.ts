import { Vector3 } from 'three';
import type { View } from './engine';
import type { Terrain } from './load';

/** Where the camera is, told from the ground it looks at. */
export interface Pose {
  /** Ground looked at, km. */
  x: number;
  z: number;
  /** Km from there to the camera. */
  distance: number;
  /** Compass direction the camera looks towards, degrees. */
  heading: number;
  /** 90 looks straight down, 0 along the ground. */
  tilt: number;
}

export const CLOSEST = 0.004;
export const FARTHEST = 70;
const LOWEST_TILT = 3;
const HIGHEST_TILT = 88;
const LENS = 45;
const RAD = Math.PI / 180;

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);
/** Gathers speed sooner than it loses it. With an even curve, a long flight seems to ignore the button for over half a second. */
const depart = (k: number) => ease(clamp(k, 0, 1) ** 0.65);
/** The short way round from one compass direction to another. */
export const turnTo = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** A flight that climbs when the trip is long, so you see where you are going. `k` runs 0 to 1. */
export function flight(from: Pose, to: Pose, k: number): Pose {
  const e = depart(k);
  const travel = Math.hypot(to.x - from.x, to.z - from.z);
  const climb = Math.max(0, Math.log((travel * 0.8) / Math.max(from.distance, to.distance)));
  return {
    x: mix(from.x, to.x, e),
    z: mix(from.z, to.z, e),
    distance: Math.exp(mix(Math.log(from.distance), Math.log(to.distance), e) + (Number.isFinite(climb) ? climb : 0) * Math.sin(Math.PI * e)),
    heading: from.heading + turnTo(from.heading, to.heading) * e,
    tilt: mix(from.tilt, to.tilt, e),
  };
}

/** Seconds a flight should take: longer trips and bigger zooms take longer, within patience. */
export function flightTime(from: Pose, to: Pose): number {
  const travel = Math.hypot(to.x - from.x, to.z - from.z) / Math.max(0.05, Math.min(from.distance, to.distance));
  return clamp(1.1 + Math.log2(1 + travel) * 0.28 + Math.abs(Math.log2(to.distance / from.distance)) * 0.16, 1.2, 4.6);
}

export interface Stop {
  id: string;
  /** Share of the route walked on arrival, 0..1. */
  progress: number;
}

/** The places a route passes, in the order you reach them. */
export function stopsAlong(route: [x: number, z: number][], places: { id: string; at: [number, number] }[], within = 0.32): Stop[] {
  const walked = [0];
  for (let i = 1; i < route.length; i++) walked.push(walked[i - 1]! + Math.hypot(route[i]![0] - route[i - 1]![0], route[i]![1] - route[i - 1]![1]));
  const total = walked[walked.length - 1] || 1;
  const stops: Stop[] = [];
  for (const { id, at } of places) {
    const [x, z] = [at[0] / 1000, at[1] / 1000];
    let best = { away: Infinity, i: 0 };
    for (let i = 0; i < route.length; i++) {
      const away = Math.hypot(route[i]![0] - x, route[i]![1] - z);
      // Loops pass twice: keep the first visit unless a later one is clearly closer.
      if (away < best.away - (best.away < within ? 0.12 : 0)) best = { away, i };
    }
    if (best.away <= within) stops.push({ id, progress: walked[best.i]! / total });
  }
  return stops.sort((a, b) => a.progress - b.progress);
}

/** Moves a camera over the terrain the way an online globe does. */
export class Rig {
  readonly goal: Pose;
  readonly shown: Pose;
  private ground: number;
  private trip: { from: Pose; to: Pose; start: number; seconds: number } | null = null;
  private readonly position = new Vector3();
  private readonly target = new Vector3();
  private readonly subject = new Vector3();
  /** Share of the screen width covered by a panel on the left; the subject is framed in what is left. */
  panel = 0;

  constructor(
    private readonly terrain: Terrain,
    start: Pose,
    /** Without motion, every change is immediate. */
    private readonly calm: boolean,
  ) {
    this.goal = { ...start };
    this.shown = { ...start };
    this.ground = terrain.heightAt(start.x, start.z);
  }

  get flying() {
    return this.trip !== null;
  }

  /** Altitude of what is looked at, km. */
  get level() {
    return this.ground;
  }

  private settle() {
    const { goal, terrain } = this;
    const [wide, high] = terrain.farExtent;
    goal.x = clamp(goal.x, terrain.farCenter[0] - wide * 0.42, terrain.farCenter[0] + wide * 0.42);
    goal.z = clamp(goal.z, terrain.farCenter[1] - high * 0.42, terrain.farCenter[1] + high * 0.42);
    goal.distance = clamp(goal.distance, CLOSEST, FARTHEST);
    // From very high, looking at the horizon shows nothing but haze.
    goal.tilt = clamp(goal.tilt, Math.max(LOWEST_TILT, Math.log2(goal.distance / 12) * 9), HIGHEST_TILT);
  }

  /** Any hand on the controls ends a flight where it is. */
  private take() {
    if (!this.trip) return;
    this.trip = null;
    Object.assign(this.goal, this.shown);
  }

  set(pose: Partial<Pose>) {
    this.take();
    Object.assign(this.goal, pose);
    this.settle();
  }

  turn(heading: number, tilt: number) {
    this.take();
    this.goal.heading += heading;
    this.goal.tilt += tilt;
    this.settle();
  }

  /** Slides the land by a share of the screen height. Positive x pushes it right, positive y down. */
  slide(x: number, y: number, depth = this.goal.distance) {
    this.take();
    const reach = clamp(depth, this.goal.distance * 0.3, this.goal.distance * 3.5) * 2 * Math.tan((LENS / 2) * RAD);
    const [sin, cos] = [Math.sin(this.goal.heading * RAD), Math.cos(this.goal.heading * RAD)];
    const side = -x * reach;
    const forward = (y * reach) / Math.max(Math.sin(this.goal.tilt * RAD), 0.3);
    this.goal.x += cos * side + sin * forward;
    this.goal.z += sin * side - cos * forward;
    this.settle();
  }

  /** Below 1 comes closer. With a point given, that point stays under the finger. */
  zoom(factor: number, around: Vector3 | null = null) {
    this.take();
    const before = this.goal.distance;
    this.goal.distance = before * factor;
    this.settle();
    if (!around) return;
    const kept = this.goal.distance / before;
    this.goal.x = mix(around.x, this.goal.x, kept);
    this.goal.z = mix(around.z, this.goal.z, kept);
    this.settle();
  }

  /** Shows exactly this, now. `level` is the altitude of what is looked at, km. */
  put(pose: Pose, level: number) {
    this.trip = null;
    const { x, z, distance, heading, tilt } = pose;
    Object.assign(this.shown, { x, z, distance, heading, tilt });
    Object.assign(this.goal, this.shown);
    this.ground = level;
  }

  /** `slower` stretches the flight: 1 gets there briskly, more turns it into a shot of its own. */
  fly(to: Partial<Pose>, now: number, slower = 1) {
    const from = { ...this.shown };
    Object.assign(this.goal, to);
    this.settle();
    if (this.calm) {
      Object.assign(this.shown, this.goal);
      this.ground = this.terrain.heightAt(this.goal.x, this.goal.z);
      return;
    }
    this.trip = { from, to: { ...this.goal }, start: now, seconds: flightTime(from, this.goal) * slower };
  }

  /** Advances to `now` (seconds) and says whether anything still moves. */
  step(now: number, delta: number): boolean {
    const { shown, goal } = this;
    const k = this.calm ? 1 : 1 - Math.exp(-delta / 0.11);
    let moving = false;
    if (this.trip) {
      const at = (now - this.trip.start) / this.trip.seconds;
      Object.assign(shown, flight(this.trip.from, this.trip.to, at));
      if (at >= 1) this.trip = null;
      moving = true;
    } else {
      const gaps = [goal.x - shown.x, goal.z - shown.z, goal.heading - shown.heading, goal.tilt - shown.tilt];
      shown.x += gaps[0]! * k;
      shown.z += gaps[1]! * k;
      shown.heading += gaps[2]! * k;
      shown.tilt += gaps[3]! * k;
      const ratio = goal.distance / shown.distance;
      shown.distance *= ratio ** k;
      moving = Math.hypot(gaps[0]!, gaps[1]!) > shown.distance * 2e-4 || Math.abs(gaps[2]!) + Math.abs(gaps[3]!) > 0.02 || Math.abs(ratio - 1) > 1e-3;
    }
    const level = this.terrain.heightAt(shown.x, shown.z);
    const rise = level - this.ground;
    this.ground += rise * (this.calm ? 1 : 1 - Math.exp(-delta / 0.16));
    return moving || Math.abs(rise) > 2e-4;
  }

  view(aspect: number, rest: Omit<View, 'position' | 'target' | 'fov' | 'subject'>): View {
    const { shown, position, target, subject } = this;
    const [heading, tilt] = [shown.heading * RAD, shown.tilt * RAD];
    // Look at people's height, not at their feet.
    target.set(shown.x, this.ground + Math.min(0.0014, shown.distance * 0.1), shown.z);
    position.set(
      target.x - Math.sin(heading) * Math.cos(tilt) * shown.distance,
      target.y + Math.sin(tilt) * shown.distance,
      target.z + Math.cos(heading) * Math.cos(tilt) * shown.distance,
    );
    const floor = this.terrain.heightAt(position.x, position.z) + Math.max(0.0017, Math.min(0.12, shown.distance * 0.05));
    position.y = Math.max(position.y, floor);
    subject.copy(target);
    const aside = this.panel * aspect * Math.tan((LENS / 2) * RAD) * shown.distance;
    for (const point of [position, target]) {
      point.x -= Math.cos(heading) * aside;
      point.z -= Math.sin(heading) * aside;
    }
    return { ...rest, position, target, subject, fov: LENS };
  }
}

const probe = new Vector3();

/** Follows a line of sight until it meets the ground. */
export function meetGround(terrain: Terrain, from: Vector3, direction: Vector3, limit = 120): Vector3 | null {
  let step = 0.002;
  let before = 0;
  for (let at = 0.001; at < limit; at += step) {
    probe.copy(from).addScaledVector(direction, at);
    const clear = probe.y - terrain.heightAt(probe.x, probe.z);
    if (clear < 0) {
      let [low, high] = [before, at];
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        probe.copy(from).addScaledVector(direction, middle);
        if (probe.y < terrain.heightAt(probe.x, probe.z)) high = middle;
        else low = middle;
      }
      return probe.copy(from).addScaledVector(direction, high).clone();
    }
    if (direction.y > 0 && probe.y > 3.2) return null;
    before = at;
    // Nothing on this terrain is steeper than about 60 degrees: clear height is safe distance.
    step = Math.max(0.002, clear * 0.5, at * 0.004);
  }
  return null;
}

/** Whether a hill stands between the eye and a point. */
export function hidden(terrain: Terrain, eye: Vector3, point: Vector3): boolean {
  const away = eye.distanceTo(point);
  const steps = Math.min(48, Math.max(8, Math.ceil(away / 0.12)));
  for (let i = 1; i < steps; i++) {
    const k = (i / steps) ** 1.3;
    probe.copy(point).lerp(eye, k);
    if (probe.y < terrain.heightAt(probe.x, probe.z)) return true;
  }
  return false;
}
