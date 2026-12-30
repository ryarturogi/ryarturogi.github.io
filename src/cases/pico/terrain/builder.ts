import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { Model } from './models';

type Rgb = [number, number, number];
export type Point = [x: number, y: number, z: number];

/** What a surface is made of. `layer` indexes materials.webp; see SURFACE for the rest. */
export interface Finish {
  layer: number;
  tint: Rgb;
  /** Share of the surface that shines after dark. */
  glow?: number;
  /** Metres covered by one repeat of the texture. */
  repeat?: number;
}
/** Surfaces that are not photographs. */
export const SURFACE = { plain: 20, print: 21, bronze: 22, flag: 23, leaf: 24, cloth: 25, scan: 40 } as const;

/** Collects simple shapes into one mesh. Metres, relative to an origin on the ground. */
export class Builder {
  readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly tint: number[] = [];
  private readonly look: number[] = [];
  readonly index: number[] = [];
  private turn: [cos: number, sin: number] = [1, 0];
  private move: Point = [0, 0, 0];

  /** Later shapes are placed at `at` with their x axis turned by `angle`. */
  frame(at: Point, angle: number): this {
    this.move = at;
    this.turn = [Math.cos(angle), Math.sin(angle)];
    return this;
  }

  /** Draws in a frame of its own inside this one: along a wall, on a porch. */
  inner([x, y, z]: Point, angle: number, draw: () => void): this {
    const [move, turn] = [this.move, this.turn];
    const [c, s] = turn;
    this.move = [move[0] + x * c - z * s, move[1] + y, move[2] + x * s + z * c];
    this.turn = [c * Math.cos(angle) - s * Math.sin(angle), s * Math.cos(angle) + c * Math.sin(angle)];
    draw();
    [this.move, this.turn] = [move, turn];
    return this;
  }

  private vertex(p: Vector3, n: Vector3, u: number, v: number, finish: Finish): number {
    const [c, s] = this.turn;
    this.position.push(this.move[0] + p.x * c - p.z * s, this.move[1] + p.y, this.move[2] + p.x * s + p.z * c);
    this.normal.push(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
    this.uv.push(u, v);
    this.tint.push(...finish.tint);
    this.look.push(finish.layer, finish.glow ?? 0);
    return this.position.length / 3 - 1;
  }

  /** Corners run counter-clockwise seen from outside. With a `centre` the face is shaded as part of a round shape about it. */
  quad(a: Point, b: Point, c: Point, d: Point, finish: Finish, uv?: [number, number, number, number], upright = false, centre?: Point): this {
    const [p, q, r, s] = [new Vector3(...a), new Vector3(...b), new Vector3(...c), new Vector3(...d)];
    const n = new Vector3().crossVectors(q.clone().sub(p), s.clone().sub(p));
    if (n.lengthSq() < 1e-12) n.crossVectors(r.clone().sub(q), s.clone().sub(q));
    n.normalize();
    const scale = 1 / (finish.repeat ?? 2);
    const [wide, tall] = [p.distanceTo(q) * scale, q.distanceTo(r) * scale];
    const offset = (Math.abs(p.x * 3.1 + p.y * 1.7 + p.z * 2.3) * 0.37) % 1;
    const [u0, v0, u1, v1] = uv ?? [offset, offset, offset + wide, offset + tall];
    const middle = centre && new Vector3(...centre);
    const corner = (point: Vector3, u: number, v: number) => {
      const facing = middle ? point.clone().sub(middle).normalize() : n;
      return upright ? this.vertex(point, facing, v, u, finish) : this.vertex(point, facing, u, v, finish);
    };
    const at = corner(p, u0, v0);
    corner(q, u1, v0);
    corner(r, u1, v1);
    corner(s, u0, v1);
    this.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
    return this;
  }

  /** A flat shape of any outline, counter-clockwise from outside. Its picture is laid out from `start` along `along`, never stretched. */
  panel(points: Point[], finish: Finish, start: Point, along: Point): this {
    const all = points.map((point) => new Vector3(...point));
    const n = new Vector3();
    for (let i = 2; i < all.length; i++) n.add(new Vector3().crossVectors(all[i - 1]!.clone().sub(all[0]!), all[i]!.clone().sub(all[0]!)));
    n.normalize();
    const u = new Vector3(...along).normalize();
    const v = new Vector3().crossVectors(n, u);
    const scale = 1 / (finish.repeat ?? 2);
    const zero = new Vector3(...start);
    const first = all.map((point) => {
      const from = point.clone().sub(zero);
      return this.vertex(point, n, from.dot(u) * scale, from.dot(v) * scale, finish);
    })[0]!;
    for (let i = 2; i < all.length; i++) this.index.push(first, first + i - 1, first + i);
    return this;
  }

  /** Boards run along the longest side: up a post, across a wall. */
  box([x, y, z]: Point, [w, h, d]: Point, finish: Finish, top: Finish = finish): this {
    const [x0, x1, y0, y1, z0, z1] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    const post = h > w * 1.2 && h > d * 1.2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], finish, undefined, post);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], finish, undefined, post);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], finish, undefined, post);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], finish, undefined, post);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
    return this;
  }

  /** A round bar from a to b. Bark wraps around it; `sawn` wood has its grain along it. */
  rod(a: Point, b: Point, r0: number, r1: number, sides: number, finish: Finish, sawn = false): this {
    const [from, to] = [new Vector3(...a), new Vector3(...b)];
    const way = to.clone().sub(from);
    const long = way.length();
    way.normalize();
    const side = new Vector3().crossVectors(way, Math.abs(way.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize();
    const other = new Vector3().crossVectors(way, side);
    const scale = 1 / (finish.repeat ?? 2);
    for (let i = 0; i <= sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const n = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      const [round, up] = [(i / sides) * r0 * 6.3 * scale, long * scale];
      const at = this.vertex(from.clone().addScaledVector(n, r0), n, sawn ? 0 : round, sawn ? round : 0, finish);
      this.vertex(to.clone().addScaledVector(n, r1), n, sawn ? up : round, sawn ? round : up, finish);
      if (i) this.index.push(at - 2, at, at - 1, at - 1, at, at + 1);
    }
    const cap = this.vertex(to, way, 0, 0, finish);
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * Math.PI * 2;
      const n = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      this.vertex(to.clone().addScaledVector(n, r1), way, Math.cos(angle) * r1 * scale, Math.sin(angle) * r1 * scale, finish);
    }
    for (let i = 0; i < sides; i++) this.index.push(cap, cap + 1 + i, cap + 1 + ((i + 1) % sides));
    return this;
  }

  /** A ready-made shape, scaled, leaned back by `lean` and turned by `yaw`. Scans bring their own pictures; `layer` covers them with something else. */
  model(model: Model, [x, y, z]: Point, scale: number | Point, yaw: number, tint: Rgb = [1, 1, 1], layer?: number, lean = 0): this {
    const start = this.position.length / 3;
    const size = typeof scale === 'number' ? [scale, scale, scale] : scale;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
    const [p, n] = [new Vector3(), new Vector3()];
    for (let i = 0, v = 0; i < model.position.length; i += 3, v++) {
      const [px, qy, qz] = [model.position[i]! * size[0]!, model.position[i + 1]! * size[1]!, model.position[i + 2]! * size[2]!];
      const [py, pz] = [qy * cl + qz * sl, qz * cl - qy * sl];
      p.set(x + px * c - pz * s, y + py, z + px * s + pz * c);
      const [nx, my, mz] = [model.normal[i]! / size[0]!, model.normal[i + 1]! / size[1]!, model.normal[i + 2]! / size[2]!];
      const [ny, nz] = [my * cl + mz * sl, mz * cl - my * sl];
      n.set(nx * c - nz * s, ny, nx * s + nz * c).normalize();
      this.vertex(p, n, model.uv[v * 2]!, model.uv[v * 2 + 1]!, { layer: layer ?? SURFACE.scan + model.layer[v]!, tint });
    }
    // A mirrored shape has its corners the other way round.
    const flip = size[0]! * size[1]! * size[2]! < 0;
    for (let i = 0; i < model.index.length; i += 3) this.index.push(start + model.index[i]!, start + model.index[i + (flip ? 2 : 1)]!, start + model.index[i + (flip ? 1 : 2)]!);
    return this;
  }

  geometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    for (const [name, values, size] of [
      ['position', this.position, 3],
      ['normal', this.normal, 3],
      ['uv', this.uv, 2],
      ['tint', this.tint, 3],
      ['look', this.look, 2],
    ] as const) {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    }
    geometry.setIndex(this.index);
    geometry.computeBoundingSphere();
    return geometry;
  }
}
