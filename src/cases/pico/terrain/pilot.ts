import { createEngine } from './engine';
import { clamp, hidden, type Pose, Rig, type Stop, stopsAlong, turnTo } from './explore';
import { METRE } from './load';
import { Pace } from './pace';
import { Tour } from './tour';
import { Vector3 } from 'three';

/** Hours of the day, as positions in daylight.ts. */
export const HOURS = { day: 0.97, dawn: 0.9, night: 0.24 } as const;
export type Hour = keyof typeof HOURS;

/** How to look at a place on arrival: camps from outside their trees, the summit face to face. */
const ARRIVAL: Record<string, Partial<Pose>> = {
  cumbre: { distance: 0.026, tilt: 9, heading: 300 },
  comparticion: { distance: 0.085, tilt: 28, heading: 318 },
  tablones: { distance: 0.08, tilt: 25, heading: 262 },
  cienaga: { distance: 0.16, tilt: 26, heading: 120 },
  lilis: { distance: 0.05, tilt: 17 },
};
const CAMP: Omit<Pose, 'x' | 'z'> = { distance: 0.075, tilt: 26, heading: 335 };
/** Seconds of the flight the slider can drag past without turning the view into a blur. */
const SCRUB = 8;
/** The flight plans for a visitor with time. Here it runs faster, so that the summit comes in about two minutes. */
const SPEED = 1.7;
/** The flag and the river move for this many seconds after the last touch. Then the picture rests. */
const AWAKE = 9;
const CLOUDS = 0.42;

export interface Reading {
  /** Share of the route behind, 0 to 1. */
  progress: number;
  /** Metres above the sea. */
  altitude: number;
  /** The stop on show, if there is one. */
  place: string | null;
}
export interface PilotOptions {
  canvas: HTMLCanvasElement;
  lite: boolean;
  /** For those who asked for less motion: cuts instead of flights. */
  calm: boolean;
  /** Names to keep over their places, by place id. */
  tags: Map<string, HTMLElement>;
  onProgress(share: number): void;
  onFrame(reading: Reading): void;
  /** The flight ended, or someone took over. */
  onTourEnd(): void;
  onLost(): void;
}

export async function createPilot(options: PilotOptions) {
  const { canvas, lite, calm, tags } = options;
  const engine = await createEngine({ canvas, lite, onProgress: options.onProgress });
  const { terrain } = engine;
  const places = new Map(terrain.places.map((place) => [place.id, place]));
  const stops: Stop[] = stopsAlong(terrain.route, terrain.places);
  const clock = () => performance.now() / 1000;

  const whole = (): Pose => {
    const [xs, zs] = [terrain.route.map((p) => p[0]), terrain.route.map((p) => p[1])];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const wide = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    // Upright, the way runs up the picture: the village below and the summit above.
    if (wide < 1) return { x: (left + right) / 2, z: (top + bottom) / 2, distance: 15, heading: -86, tilt: 44 };
    const span = Math.max(((right - left) * 1.6) / Math.min(2.4, wide), (bottom - top) * 1.15);
    return { x: (left + right) / 2, z: (top + bottom) / 2 + span * 0.05, distance: Math.max(6, span * 1.05), heading: -8, tilt: 34 };
  };
  const rig = new Rig(terrain, whole(), calm);

  /** `time` is the second of the flight, `shown` the one on screen and `flow` how fast it runs. */
  const tour = { on: false, at: 1, time: 0, shown: 0, flow: 0 };
  const light = { now: HOURS.day as number, goal: HOURS.day as number };
  let flight: Tour | null = null;
  const planned = (): Tour => {
    const visits = stops.map(({ id, progress }) => {
      const place = places.get(id)!;
      return { id, progress, kind: place.kind, pose: { ...CAMP, ...ARRIVAL[id]!, x: place.at[0] * METRE, z: place.at[1] * METRE } };
    });
    return (flight ??= new Tour(engine.path, visits, terrain));
  };
  const here = new Vector3();
  engine.pointAt(1, here);
  /** The camera stays with the flight after a pause, until someone goes elsewhere. */
  let following = false;
  let arriving = false;
  /** What hands have changed of the planned shot, and how much of it is on screen. */
  const own = { zoom: 0, heading: 0, tilt: 0 };
  const applied = { ...own };
  let placed: Pose | null = null;
  let lift = 0;
  let steered = -Infinity;
  /** The place someone asked to see, once the flight there is over. */
  let visited: string | null = null;
  /** A phone held upright sees a narrow slice: step back to fit the same place in. */
  const roomy = () => (canvas.clientWidth / Math.max(1, canvas.clientHeight) < 1 ? 1.25 : 1);

  const endTour = () => {
    if (!tour.on) return;
    tour.on = false;
    options.onTourEnd();
  };
  const leaveTour = () => {
    following = arriving = false;
    visited = null;
    endTour();
  };
  const join = (seconds: number) => {
    const moment = planned().at(seconds);
    Object.assign(tour, { time: seconds, shown: seconds, flow: 0, at: moment.progress });
    engine.pointAt(tour.at, here);
    for (const key of ['zoom', 'heading', 'tilt'] as const) own[key] = applied[key] = 0;
    placed = null;
    visited = null;
    following = arriving = true;
    rig.fly({ x: moment.x, z: moment.z, distance: moment.distance * roomy(), heading: rig.shown.heading + turnTo(rig.shown.heading, moment.heading), tilt: moment.tilt }, clock(), 1.6);
  };

  /** Keeps the camera on the planned flight, and says whether it moves. */
  const steerTour = (now: number, delta: number): boolean => {
    const plan = planned();
    if (arriving) {
      if (rig.flying) return rig.step(now, delta);
      arriving = false;
      lift = rig.level - plan.at(tour.time).y;
    }
    // Starts and pauses roll in and out, as they do for anything with weight.
    tour.flow += ((tour.on ? 1 : 0) - tour.flow) * (1 - Math.exp(-delta / 0.7));
    if (calm) {
      const stop = plan.stopFrom(tour.time);
      if (tour.on && !stop) endTour();
      if (tour.on && stop) {
        tour.time = Math.max(tour.time, stop.from) + delta;
        tour.shown = (stop.from + stop.to) / 2;
      }
    } else {
      const left = plan.seconds - tour.time;
      tour.time += Math.min(left, delta * SPEED * Math.min(tour.flow, left / 1.2 + 0.02));
      if (tour.on && left < 0.02) endTour();
      tour.shown += (tour.time - tour.shown) * (1 - Math.exp(-delta / 0.15));
    }
    const moment = plan.at(tour.shown);
    tour.at = moment.progress;
    engine.pointAt(tour.at, here);
    if (placed) {
      const changed = [Math.log(rig.goal.distance / placed.distance), rig.goal.heading - placed.heading, rig.goal.tilt - placed.tilt] as const;
      if (Math.abs(changed[1]) + Math.abs(changed[2]) > 1e-6) steered = now;
      own.zoom = clamp(own.zoom + changed[0], -2.5, 3);
      own.heading += changed[1];
      own.tilt = clamp(own.tilt + changed[2], 4 - moment.tilt, 86 - moment.tilt);
    }
    // After a look around, the camera goes back to the view it was filming. The zoom chosen stays.
    if (tour.on && !held && now - steered > 5) {
      own.heading = turnTo(0, own.heading) * Math.exp(-delta / 2);
      own.tilt *= Math.exp(-delta / 2);
    }
    const soon = calm ? 1 : 1 - Math.exp(-delta / 0.11);
    let settling = 0;
    for (const key of ['zoom', 'heading', 'tilt'] as const) {
      settling += Math.abs(own[key] - applied[key]);
      applied[key]! += (own[key] - applied[key]) * soon;
    }
    lift *= Math.exp(-delta / 0.8);
    rig.put({ x: moment.x, z: moment.z, distance: clamp(moment.distance * roomy() * Math.exp(applied.zoom), 0.02, 30), heading: moment.heading + applied.heading, tilt: clamp(moment.tilt + applied.tilt, 4, 86) }, moment.y + lift);
    placed = { ...rig.goal };
    return tour.on || tour.flow > 0.005 || Math.abs(tour.time - tour.shown) > 0.005 || settling > 0.002;
  };

  // --- hands: dragging turns the view. The wheel and vertical swipes stay with the page.
  let busyUntil = 0;
  let held: { x: number; y: number } | null = null;
  const wake = (seconds = AWAKE) => {
    busyUntil = Math.max(busyUntil, clock() + seconds);
    play();
  };
  const down = (event: PointerEvent) => {
    canvas.setPointerCapture(event.pointerId);
    held = { x: event.clientX, y: event.clientY };
    wake();
  };
  const move = (event: PointerEvent) => {
    if (!held) return;
    rig.turn((event.clientX - held.x) * 0.28, event.pointerType === 'touch' ? 0 : (event.clientY - held.y) * 0.22);
    held = { x: event.clientX, y: event.clientY };
    wake();
  };
  const up = () => { held = null; };

  // --- names
  const sizes = new Map<string, [number, number]>();
  const covered = new Map<string, boolean>();
  const RANK = { summit: 0, shelter: 1, valley: 1, trailhead: 1, rest: 2 } as const;
  const order = [...terrain.places].sort((a, b) => RANK[a.kind] - RANK[b.kind]).map(({ id, at, kind }) => {
    const [x, z] = [at[0] * METRE, at[1] * METRE];
    return { id, tag: tags.get(id)!, anchor: new Vector3(x, terrain.heightAt(x, z) + (kind === 'rest' ? 0.006 : 0.011), z) };
  });
  let round = 0;
  const seen = new Vector3();
  const placeTags = () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const { camera } = engine;
    // Standing in a camp, names from the other side of the valley only get in the way.
    const reach = rig.shown.distance < 0.06 ? 0.02 : 60;
    const taken: [number, number, number, number][] = [];
    round++;
    order.forEach(({ id, tag, anchor }, i) => {
      const away = anchor.distanceTo(camera.position);
      seen.copy(anchor);
      // From afar the name floats over the treetops.
      seen.y += Math.min(0.16, away * 0.022);
      if ((round + i) % 8 === 0 || !covered.has(id)) covered.set(id, hidden(terrain, camera.position, seen));
      seen.project(camera);
      const size = sizes.get(id) ?? [tag.offsetWidth, tag.offsetHeight];
      if (size[0]) sizes.set(id, size);
      const [x, y] = [(seen.x * 0.5 + 0.5) * w, (0.5 - seen.y * 0.5) * h];
      const box: [number, number, number, number] = [x - size[0] / 2 - 4, y - size[1] - 4, x + size[0] / 2 + 4, y + 4];
      const free = taken.every(([l, t, r, b]) => box[2] < l || box[0] > r || box[3] < t || box[1] > b);
      const visible = seen.z < 1 && away < reach && away > 0.009 && !covered.get(id) && free && box[0] > 0 && box[2] < w && box[1] > 0 && y < h;
      if (visible) taken.push(box);
      tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      tag.toggleAttribute('data-shown', visible);
    });
  };

  // --- the clock
  let request = 0;
  let visible = true;
  let lost = false;
  let last = clock();
  let drawn = 0;
  const pace = new Pace((share) => engine.lowerQuality(share));
  const tick = () => {
    request = 0;
    const now = clock();
    const delta = Math.min(0.1, now - last);
    last = now;
    light.now += (light.goal - light.now) * (calm ? 1 : 1 - Math.exp(-delta / 0.9));
    const moving = (following ? steerTour(now, delta) : rig.step(now, delta)) || Math.abs(light.goal - light.now) > 0.002;
    const { distance } = rig.shown;
    // Air clears as you rise, or the far side of the park would never show.
    const open = clamp(Math.log2(Math.max(0.5, distance) / 0.5) / 5.5, 0, 1);
    // At dawn the valleys fill with cloud, and the summit stays above it.
    const sea = lite ? 0 : CLOUDS * Math.max(0, 1 - Math.abs(light.now - HOURS.dawn) / 0.06);
    engine.render(rig.view(canvas.clientWidth / Math.max(1, canvas.clientHeight), { hour: light.now, clouds: sea, cloudBase: 1650, cloudTop: 2250, progress: tour.at, haze: 0.42 - 0.35 * open, line: 1 }), now % 3600);
    placeTags();
    options.onFrame({ progress: tour.at, altitude: here.y * 1000, place: following ? (arriving ? null : planned().placeAt(tour.shown)) : visited });
    if (!document.hidden) pace.frame(now - drawn);
    drawn = now;
    // From afar neither the flag nor the river can be seen moving.
    if (moving || held || (now < busyUntil && (distance < 3 || now < busyUntil - AWAKE + 1))) play();
  };
  const play = () => {
    if (request || !visible || document.hidden || lost) return;
    if (clock() - last > 0.2) last = clock() - 0.016;
    request = requestAnimationFrame(tick);
  };
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    if (!visible) {
      endTour();
      cancelAnimationFrame(request);
      request = 0;
    }
    play();
  });
  const resizer = new ResizeObserver(() => {
    engine.resize();
    sizes.clear();
    wake(0.5);
  });
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    options.onLost();
  };
  const controller = new AbortController();
  const { signal } = controller;
  canvas.addEventListener('pointerdown', down, { signal });
  canvas.addEventListener('pointermove', move, { signal });
  canvas.addEventListener('pointerup', up, { signal });
  canvas.addEventListener('pointercancel', up, { signal });
  canvas.addEventListener('webglcontextlost', onLost, { signal });
  document.addEventListener('visibilitychange', play, { signal });
  watcher.observe(canvas);
  resizer.observe(canvas);
  play();

  return {
    /** The whole route from high above. */
    whole() {
      leaveTour();
      tour.at = 1;
      engine.pointAt(1, here);
      rig.fly(whole(), clock());
      wake();
    },
    visit(id: string) {
      const place = places.get(id)!;
      leaveTour();
      visited = id;
      tour.at = stops.find((stop) => stop.id === id)?.progress ?? tour.at;
      engine.pointAt(tour.at, here);
      const pose = { ...CAMP, ...ARRIVAL[id]! };
      rig.fly({ ...pose, distance: pose.distance * roomy(), x: place.at[0] * METRE, z: place.at[1] * METRE }, clock());
      wake();
    },
    startTour() {
      const again = following ? tour.time >= planned().seconds - 0.05 : tour.at >= 0.999;
      tour.on = true;
      if (again || !following) join(again ? 0 : planned().timeOf(tour.at));
      wake();
    },
    pauseTour() {
      tour.on = false;
    },
    seek(at: number) {
      const seconds = planned().timeOf(clamp(at, 0, 1));
      // Close by, the camera slides along its flight. Farther away that would be a blur, so it flies straight there.
      if (!following || arriving || Math.abs(seconds - tour.shown) > SCRUB) join(seconds);
      else {
        tour.time = seconds;
        if (calm) tour.shown = seconds;
      }
      wake();
    },
    setHour(hour: Hour) {
      light.goal = HOURS[hour];
      wake();
    },
    /** Below 1 comes closer. */
    zoomBy(factor: number) {
      rig.zoom(factor);
      wake();
    },
    turnBy(degrees: number) {
      rig.turn(degrees, 0);
      wake();
    },
    dispose() {
      cancelAnimationFrame(request);
      watcher.disconnect();
      resizer.disconnect();
      controller.abort();
      engine.dispose();
    },
  };
}
export type Pilot = Awaited<ReturnType<typeof createPilot>>;
