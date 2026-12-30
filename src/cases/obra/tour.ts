import { decorOf, type Decor } from "./design";
import { heightAt, toWater, type Lie } from "./places";
import { lieOf } from "./land";
import { entranceOf, planOfHouse, type Door, type Plan, type Post, type Room } from "./plan";
import { arrange, lampOf, postsOf } from "./rooms";
import type { Moment } from "./renderer";
import { boundsOf, cameraAt, distanceTo, LENS, shapeOf, sightOf, type Eyes, type Vector, type View } from "./view";

/** Height of the eyes over the feet, and half of the width of a body. */
const [EYES, BODY] = [1.6, 0.18];
/** Metres in a second, in a room and on the land. */
const [INDOORS, OUTDOORS] = [1.5, 2.8];
/** How high one steps without stairs, and how far one goes in each check for walls. */
const [STEP, STRIDE] = [0.45, 0.06];
/** Metres from the door where the visitor stops to look at it. */
const APPROACH = 4.2;

/** What the buttons need to know. */
export interface Whereabouts {
  mode: "entering" | "walk";
  isInside: boolean;
  isUp: boolean;
  night: boolean;
}

interface Look {
  yaw: number;
  pitch: number;
  lens: number;
}

const { PI } = Math;
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
/** The shortest way from one direction to another. */
const turnTo = (from: number, to: number) => ((((to - from + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
const lookAt = ([x, y, z]: Vector, to: Vector) => {
  const [dx, dy, dz] = [to[0] - x, to[1] - y, to[2] - z];
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
};

/** A visit to one house on foot, from where the reader sees it to its rooms. It knows nothing of the page. */
export class Visit {
  private entrance: Door | null;
  readonly hasUpstairs: boolean;
  /** How hard the visitor pushes to walk, from -1 to 1. */
  push = { forward: 0, side: 0 };
  onChange: (at: Whereabouts) => void = () => {};
  /** What the rooms are furnished with. The reader can change it at any moment. */
  decor: Decor | undefined;

  private plan: Plan;
  private lie: Lie;
  /** What stands in the way, by the square metre where it is. */
  private posts = new Map<string, Post[]>();
  private mode: Whereabouts["mode"] = "entering";
  /** From where the house was seen before. */
  private orbit: { turn: number; lift: number; zoom: number };
  /** Each `to` is where the smooth movement goes. */
  private look: Look = { yaw: 0, pitch: 0, lens: 1 };
  private toLook: Look = { yaw: 0, pitch: 0, lens: 1 };
  private feet: Vector = [0, 0, 0];
  private pace = [0, 0];
  private goal: { x: number; z: number; still: number } | null = null;
  private flight: { eyes: Look & { eye: Vector }; time: number; long: number } | null = null;
  private eyes!: Look & { eye: Vector };
  private size = [1, 1];
  private last = -1;
  /** How much of the house is finished since the visit started. */
  private finished = 0;
  private open = 0;
  private inside = 0;
  private lamp: Vector;
  private light: { hour: number; glow: number };
  private told = "";

  /** `quick` arrives at once, and nothing changes little by little. */
  constructor(private start: View, size: [number, number], private quick: boolean, private night = start.hour > 0.9) {
    this.size = size;
    const { design, turn, tilt, zoom } = start;
    this.decor = decorOf(design);
    this.plan = planOfHouse(design);
    this.entrance = entranceOf(this.plan);
    this.hasUpstairs = !!this.plan.upstairs;
    for (const post of [...this.plan.posts, ...postsOf(arrange(this.plan))]) {
      const reach = post.r + BODY;
      for (let i = Math.floor(post.x - reach); i <= post.x + reach; i++) for (let k = Math.floor(post.z - reach); k <= post.z + reach; k++) {
        const here = this.posts.get(`${i} ${k}`);
        if (here) here.push(post);
        else this.posts.set(`${i} ${k}`, [post]);
      }
    }
    this.lie = lieOf(start, distanceTo(design));
    this.orbit = { turn, lift: tilt * (design.kind === "dome" || design.kind === "oven" ? 1 : 0.45), zoom };
    this.light = { hour: start.hour, glow: start.glow };
    this.lamp = this.lampAt(0, 0, 0);
    this.eyes = this.fromAround();
    this.enter();
  }

  get whereabouts(): Whereabouts {
    const [x, y, z] = this.feet;
    return { mode: this.mode, isInside: this.mode === "walk" && this.isIndoors(x, y, z), isUp: this.mode === "walk" && y > 1.5, night: this.night };
  }

  /** The picture of this moment. */
  moment(now: number, width: number, height: number): Moment {
    const elapsed = this.last < 0 ? 16 : clamp(now - this.last, 0, 80);
    this.last = now;
    this.size = [width, height];
    const before = JSON.stringify([this.look, this.eyes.eye, this.feet, this.finished, this.open, this.inside, this.lamp, this.light]);
    const near = 1 - Math.exp(-elapsed / 110);
    const slowly = (share: number) => (this.quick ? 1 : near / share);
    this.finished = Math.min(1, this.finished + elapsed / 1100);
    const isWalking = this.mode === "walk";

    if (this.flight) this.fly(elapsed);
    if (isWalking) {
      this.walk(elapsed / 1000);
      for (const name of ["yaw", "pitch", "lens"] as const) this.look[name] = this.near(this.look[name], this.toLook[name], 1 - Math.exp(-elapsed / 60));
      const [x, y, z] = this.feet;
      this.eyes = { ...this.look, eye: [x, this.near(this.eyes.eye[1], y + EYES, near), z] };
    }

    const { eye, ...look } = this.eyes;
    this.inside = this.near(this.inside, this.isIndoors(eye[0], eye[1] - EYES, eye[2]) ? 1 : 0, slowly(2));
    this.open = this.near(this.open, 1, slowly(3));
    this.lamp = this.lampAt(eye[0], eye[1] - EYES, eye[2]).map((to, i) => this.near(this.lamp[i]!, to, slowly(1))) as Vector;
    this.light.hour = this.near(this.light.hour, this.night ? 1.6 : Math.min(0.5, this.start.hour), slowly(2));
    this.light.glow = this.near(this.light.glow, this.night ? 1 : 0, slowly(2));
    this.tell();

    const { start } = this;
    const done = ease(this.finished);
    const { open, inside, lamp } = this;
    const tour: Eyes = { eye, ...look, open, inside, lamp };
    return {
      // From a room one hardly sees the grass, so nothing is drawn until somebody moves.
      alive: this.inside < 1,
      moving: this.mode === "entering" || !!this.goal || !!this.push.forward || !!this.push.side || before !== JSON.stringify([this.look, this.eyes.eye, this.feet, this.finished, this.open, this.inside, this.lamp, this.light]),
      next: { design: start.design, place: start.place },
      view: {
        ...start, ...this.light, tour,
        design: { ...start.design, decor: this.decor },
        // A fire is always burning in an oven.
        glow: start.design.kind === "oven" ? Math.max(0.8, this.light.glow) : this.light.glow,
        footing: mix(start.footing, 1, done), rise: mix(start.rise, 1, done), roof: mix(start.roof, 1, done), coat: mix(start.coat, 1, done),
        tools: mix(start.tools, 0, done), shiftX: mix(start.shiftX, 0, done), shiftY: mix(start.shiftY, 0, done), stretch: undefined,
      },
    };
  }

  /** A finger that moves over the picture, in pixels. The picture goes with it. */
  drag(x: number, y: number) {
    if (this.mode !== "walk") return;
    const turn = 0.0042 / this.look.lens;
    this.toLook.yaw += x * turn;
    this.toLook.pitch = clamp(this.toLook.pitch + y * turn, -1.2, 1.2);
  }

  /** Comes closer when `times` is more than 1. */
  zoom(times: number) {
    this.toLook.lens = clamp(this.toLook.lens * times, 0.8, 3);
  }

  changeLight() {
    this.night = !this.night;
    this.tell();
  }

  /** Goes to the door and through it. */
  private enter() {
    if (!this.entrance) return;
    if (this.quick) {
      this.finished = 1;
      return this.stand(...this.insideOf(this.entrance));
    }
    const angle = Math.abs(turnTo(this.orbit.turn, this.angleOf(this.approach(this.entrance))));
    this.flight = { eyes: this.eyes, time: 0, long: Math.min(5200, 3400 + 700 * angle) };
    this.tell();
  }

  /** Changes to the other floor. */
  climb() {
    const { upstairs } = this.plan;
    if (!upstairs || !this.entrance) return;
    if (this.whereabouts.isUp) return this.stand(...this.insideOf(this.entrance));
    const { x, z, yaw } = upstairs;
    const floor = Math.max(...this.plan.floorsAt(x, z));
    this.stand([...this.free(x, z, floor), floor], yaw);
  }

  /** Walks to the place under a point of the screen, from -1 to 1 on each side. */
  walkTo(u: number, v: number) {
    if (this.mode !== "walk") return;
    const [width, height] = this.size;
    const { yaw, pitch, lens } = this.look;
    const sight = sightOf(width!, height!) / lens;
    const [side, up] = [(u * sight * width!) / height!, v * sight];
    const rises = up * Math.cos(pitch) + Math.sin(pitch);
    const ahead = Math.cos(pitch) - up * Math.sin(pitch);
    const [x, y, z] = this.eyes.eye;
    const long = Math.hypot(side, ahead);
    // Over the horizon there is no floor, so one walks a little in that direction.
    const far = rises < -0.02 ? clamp((long * (y - this.feet[1])) / -rises, 0, 9) : 2.5;
    const [dx, dz] = [(side * Math.cos(yaw) - ahead * Math.sin(yaw)) / long, (-side * Math.sin(yaw) - ahead * Math.cos(yaw)) / long];
    this.goal = { x: x + dx * far, z: z + dz * far, still: 0 };
  }

  /** Whether somebody can be at a point, coming from a floor of that height. It gives the height of the floor there. */
  floorAt(x: number, z: number, from: number): number | null {
    const floors = [...this.plan.floorsAt(x, z), heightAt(this.lie, x, z)].filter((floor) => floor <= from + STEP);
    const floor = Math.max(...floors);
    if (floor < from - STEP * 1.5 || toWater(this.lie, x, z) < 1 || Math.hypot(x, z) > this.lie.room + 9) return null;
    return this.postsAt(x, z).some((post) => this.touches(post, x, z, floor) > 0.012) ? null : floor;
  }

  /** Moves the feet, sliding along the walls. */
  go(dx: number, dz: number) {
    const count = Math.ceil(Math.hypot(dx, dz) / STRIDE);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = this.feet;
      const [nx, nz] = this.free(x + dx / count, z + dz / count, y);
      const floor = this.floorAt(nx, nz, y);
      if (floor === null) return;
      this.feet = [nx, floor, nz];
    }
  }

  private near = (from: number, to: number, part: number) => (Math.abs(to - from) < 0.0005 ? to : from + (to - from) * part);

  private postsAt = (x: number, z: number) => this.posts.get(`${Math.floor(x)} ${Math.floor(z)}`) ?? [];

  private touches = ({ x, z, r, low, high }: Post, px: number, pz: number, floor: number) =>
    floor > low && floor < high && Math.abs(px - x) < r + BODY && Math.abs(pz - z) < r + BODY ? r + BODY - Math.hypot(px - x, pz - z) : 0;

  /** The closest point where a body fits. */
  private free(x: number, z: number, floor: number): [number, number] {
    for (let round = 0; round < 4; round++) {
      let isFree = true;
      for (const post of this.postsAt(x, z)) {
        const inside = this.touches(post, x, z, floor);
        if (inside <= 0) continue;
        isFree = false;
        const away = Math.hypot(x - post.x, z - post.z) || 1;
        x += ((x - post.x) / away) * inside;
        z += ((z - post.z) / away) * inside;
      }
      if (isFree) break;
    }
    return [x, z];
  }

  private walk(seconds: number) {
    const { forward, side } = this.push;
    const { yaw } = this.look;
    let [x, z] = [side * Math.cos(yaw) - forward * Math.sin(yaw), -side * Math.sin(yaw) - forward * Math.cos(yaw)];
    if (x || z) this.goal = null;
    else if (this.goal) {
      const [dx, dz] = [this.goal.x - this.feet[0], this.goal.z - this.feet[2]];
      const left = Math.hypot(dx, dz);
      if (left < 0.12) this.goal = null;
      else [x, z] = [(dx / left) * Math.min(1, left * 1.6 + 0.2), (dz / left) * Math.min(1, left * 1.6 + 0.2)];
    }
    const speed = (this.inside > 0.5 ? INDOORS : OUTDOORS) / Math.max(1, Math.hypot(x, z));
    const quick = 1 - Math.exp(-seconds / 0.11);
    this.pace = [this.near(this.pace[0]!, x * speed, quick), this.near(this.pace[1]!, z * speed, quick)];
    const [ox, , oz] = this.feet;
    this.go(this.pace[0]! * seconds, this.pace[1]! * seconds);
    if (!this.goal) return;
    // A wall is in the way.
    const moved = Math.hypot(this.feet[0] - ox, this.feet[2] - oz);
    this.goal.still = moved < 0.25 * seconds ? this.goal.still + seconds : 0;
    if (this.goal.still > 0.35) this.goal = null;
  }

  private fromAround(): Look & { eye: Vector } {
    const [width, height] = this.size;
    const { design } = this.start;
    const { turn, lift, zoom } = this.orbit;
    const { wide, high } = boundsOf(design);
    const whole = cameraAt({ design, turn: 0, tilt: 0, zoom: 1 }, width!, height!).distance;
    const middle = high * 0.46;
    const distance = Math.max(whole / zoom, wide + 1);
    const [x, z] = [Math.sin(turn) * Math.cos(lift) * distance, Math.cos(turn) * Math.cos(lift) * distance];
    const eye: Vector = [x, Math.max(heightAt(this.lie, x, z) + 0.35, middle + Math.sin(lift) * distance), z];
    // What is left of the zoom, when the camera cannot come closer, is for the lens.
    const lens = ((sightOf(width!, height!) * LENS * Math.min(width!, height!)) / height!) * ((distance * zoom) / whole);
    return { eye, ...lookAt(eye, [0, middle, 0]), lens };
  }

  /** Where one stops in front of a door. It is outside, even when the door is at the end of a garden. */
  private approach({ x, z, out }: Door): [number, number] {
    const far = Math.max(APPROACH, shapeOf(this.start.design)[1] + 2 - z);
    return [x + out[0] * far, z + out[1] * far];
  }
  private angleOf = ([x, z]: [number, number]) => Math.atan2(x, z);

  /** The first place inside a door from which the room is seen, and where one looks. */
  private insideOf({ x, z, out, floor }: Door): [[number, number, number], number] {
    const yaw = Math.atan2(out[0], out[1]);
    let found: [number, number, number] = [x - out[0] * 0.5, z - out[1] * 0.5, floor + 0.1];
    for (let far = 0.5; far <= 1.1; far += 0.1) {
      const at = [x - out[0] * far, z - out[1] * far] as const;
      const height = this.floorAt(...at, floor + 0.1);
      if (height === null) break;
      found = [...at, height];
    }
    return [found, yaw];
  }

  /** A tall screen shows a narrow strip of the room, so it starts with a wider lens. */
  private get wide() {
    return this.size[0]! < this.size[1]! ? 0.8 : 1;
  }

  private stand([x, z, floor]: [number, number, number], yaw: number) {
    this.feet = [x, floor, z];
    this.look = { yaw, pitch: -0.06, lens: this.wide };
    this.toLook = { ...this.look };
    this.eyes = { ...this.look, eye: [x, floor + EYES, z] };
    this.pace = [0, 0];
    this.goal = null;
    this.flight = null;
    this.open = this.mode === "entering" ? this.open : 1;
    this.mode = "walk";
    this.tell();
  }

  private fly(elapsed: number) {
    const { eyes: from, long } = this.flight!;
    const door = this.entrance!;
    const time = (this.flight!.time += elapsed);
    const [[ix, iz, floor], yaw] = this.insideOf(door);
    if (time >= long) return this.stand([ix, iz, floor], yaw);
    const front = this.approach(door);
    const [r1, r2] = [Math.hypot(from.eye[0], from.eye[2]), Math.hypot(...front)];
    const [a1, turn] = [this.angleOf([from.eye[0], from.eye[2]]), turnTo(this.angleOf([from.eye[0], from.eye[2]]), this.angleOf(front))];
    // First around the house to the front of the door, and then straight in, without stopping.
    const first = Math.hypot(((r1 + r2) / 2) * turn, r1 - r2, from.eye[1] - EYES) * 0.5;
    const second = Math.hypot(front[0] - ix, front[1] - iz);
    const gone = ease(time / long) * (first + second);
    const t = Math.min(1, gone / first);
    const smooth = Math.sin((t * PI) / 2);
    const goal: Vector = [door.x, 1.45, door.z];
    let eye: Vector;
    if (gone < first) {
      const [angle, r] = [a1 + turn * smooth, mix(r1, r2, t)];
      const [x, z] = [Math.sin(angle) * r, Math.cos(angle) * r];
      eye = [x, Math.max(heightAt(this.lie, x, z) + 0.5, mix(from.eye[1], EYES + 0.05, smooth)), z];
    } else {
      const s = (gone - first) / second;
      eye = [mix(front[0], ix, s), mix(EYES + 0.05, floor + EYES, s), mix(front[1], iz, s)];
    }
    const wanted = gone < first ? lookAt(eye, goal) : { yaw, pitch: -0.06 };
    const s = clamp((gone - first) / second);
    if (s > 0) wanted.pitch = mix(lookAt([front[0], EYES + 0.05, front[1]], goal).pitch, -0.06, s);
    const turned = ease(Math.min(1, t * 1.6));
    this.eyes = {
      eye, yaw: from.yaw + turnTo(from.yaw, wanted.yaw) * turned, pitch: mix(from.pitch, wanted.pitch, turned),
      lens: mix(from.lens, this.wide, ease(gone / (first + second))),
    };
  }

  /** Under a roof. Upstairs there is also a terrace. */
  private isIndoors = (x: number, y: number, z: number) => this.plan.isInside(x, z) && (y < 1.5 || this.plan.rooms.some((room) =>
    room.floor > 1.5 && Math.abs(x - room.x) < room.w + 0.5 && Math.abs(z - room.z) < room.d + 0.5));

  /** The lamp of the closest room. */
  private lampAt(x: number, y: number, z: number): Vector {
    const far = (room: Room) => Math.hypot(room.x - x, room.z - z) + 4 * Math.abs(room.floor - y);
    const [room] = this.plan.rooms.toSorted((one, other) => far(one) - far(other));
    return room ? [room.x, room.floor + lampOf(room.high) - 0.08, room.z] : [0, 1, 0];
  }

  private tell() {
    const now = this.whereabouts;
    const name = JSON.stringify(now);
    if (name === this.told) return;
    this.told = name;
    this.onChange(now);
  }
}
