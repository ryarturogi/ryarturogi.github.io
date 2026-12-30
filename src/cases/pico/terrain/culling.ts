// What falls outside the picture is never sent to be drawn. On a phone held upright that is most of the forest.
import { BufferAttribute, BufferGeometry, type Frustum, InstancedBufferAttribute, InstancedBufferGeometry, Sphere, type Vector2, Vector3 } from 'three';
import type { Terrain } from './load';

/** One plant, to be repeated over a tile of `cells` x `cells` places. `slot` says which place a corner belongs to. */
export function tileOf(plant: { index: number[]; attributes: Record<string, [values: number[], size: number]> }, cells: number): InstancedBufferGeometry {
  const geometry = new InstancedBufferGeometry();
  const corners = plant.attributes['position']![0].length / 3;
  const many = cells * cells;
  for (const [name, [values, size]] of Object.entries(plant.attributes)) {
    const all = new Float32Array(values.length * many);
    for (let i = 0; i < many; i++) all.set(values, i * values.length);
    geometry.setAttribute(name, new BufferAttribute(all, size));
  }
  const slot = new Float32Array(many * corners * 2);
  const index: number[] = [];
  for (let i = 0; i < many; i++) {
    for (let k = 0; k < corners; k++) slot.set([i % cells, Math.floor(i / cells)], (i * corners + k) * 2);
    for (const k of plant.index) index.push(i * corners + k);
  }
  geometry.setAttribute('slot', new BufferAttribute(slot, 2));
  geometry.setIndex(index);
  return geometry;
}

/** A square of planted tiles that travels with the camera. The shader decides what stands in each place. */
export class Tiles {
  private readonly tile: InstancedBufferAttribute;
  private readonly heights = new Map<number, [low: number, high: number]>();
  private readonly corner = new Vector3();
  private readonly found: { x: number; z: number; away: number }[] = [];

  constructor(
    readonly geometry: InstancedBufferGeometry,
    private readonly terrain: Pick<Terrain, 'heightAt'>,
    /** Places along one side of a tile, and of the whole square. */
    private readonly cells: number,
    side: number,
    /** km between places. */
    private readonly spacing: number,
    /** How far plants reach over the edge of their tile, and above the ground, km. */
    private readonly over: number,
  ) {
    this.reach = (side * spacing) / 2;
    this.tile = new InstancedBufferAttribute(new Float32Array((Math.ceil(side / cells) + 1) ** 2 * 2), 2);
    geometry.setAttribute('tile', this.tile);
    geometry.instanceCount = 0;
  }
  private readonly reach: number;

  /** Without a frustum, every tile counts. */
  update(center: Vector2, frustum?: Frustum, eye?: Vector3) {
    const { cells, spacing, reach, found } = this;
    const size = cells * spacing;
    found.length = 0;
    for (let z = Math.floor((center.y - reach) / size); z * size < center.y + reach; z++) {
      for (let x = Math.floor((center.x - reach) / size); x * size < center.x + reach; x++) {
        if (frustum && !this.inside(frustum, x, z, size)) continue;
        found.push({ x, z, away: eye ? Math.hypot((x + 0.5) * size - eye.x, (z + 0.5) * size - eye.z) : 0 });
      }
    }
    // Nearest first: what they hide is then never coloured.
    if (eye) found.sort((a, b) => a.away - b.away);
    const count = Math.min(found.length, this.tile.count);
    for (let i = 0; i < count; i++) this.tile.setXY(i, found[i]!.x * cells, found[i]!.z * cells);
    this.geometry.instanceCount = count;
    this.tile.clearUpdateRanges();
    this.tile.addUpdateRange(0, count * 2);
    this.tile.needsUpdate = true;
  }

  private inside(frustum: Frustum, x: number, z: number, size: number): boolean {
    const [low, high] = this.range(x, z, size);
    const { over, corner } = this;
    return frustum.planes.every((plane) => {
      const { normal } = plane;
      corner.set((x + (normal.x > 0 ? 1 : 0)) * size + Math.sign(normal.x) * over, normal.y > 0 ? high : low, (z + (normal.z > 0 ? 1 : 0)) * size + Math.sign(normal.z) * over);
      return plane.distanceToPoint(corner) >= 0;
    });
  }

  private range(x: number, z: number, size: number): [low: number, high: number] {
    const key = (x + 32768) * 65536 + z + 32768;
    const known = this.heights.get(key);
    if (known) return known;
    let [low, high] = [Infinity, -Infinity];
    for (let j = 0; j <= 4; j++) {
      for (let i = 0; i <= 4; i++) {
        const y = this.terrain.heightAt((x + i / 4) * size, (z + j / 4) * size);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    }
    const slack = size * 0.14 + 0.001;
    const range: [number, number] = [low - slack, high + slack + this.over];
    if (this.heights.size > 20_000) this.heights.clear();
    this.heights.set(key, range);
    return range;
  }
}

/**
 * The same shape for looking at from afar: corners closer together than `grain` become one, and what collapses is left out.
 * Corners are shared with the original, so it costs no more than a list of numbers.
 */
export function fromAfar(shape: BufferGeometry, grain: number, surface: string): BufferGeometry {
  const [position, look] = [shape.getAttribute('position'), shape.getAttribute(surface)];
  const first = new Map<number, number>();
  const step = (v: number) => Math.round(v / grain) + 512;
  const stand = Array.from({ length: position.count }, (_, i) => {
    const key = ((step(position.getX(i)) * 1024 + step(position.getY(i))) * 1024 + step(position.getZ(i))) * 64 + look.getX(i);
    const known = first.get(key);
    if (known === undefined) first.set(key, i);
    return known ?? i;
  });
  const index: number[] = [];
  const corners = shape.index?.array ?? stand.map((_, i) => i);
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [stand[corners[i]!]!, stand[corners[i + 1]!]!, stand[corners[i + 2]!]!];
    if (a !== b && b !== c && c !== a) index.push(a, b, c);
  }
  const far = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) far.setAttribute(name, attribute);
  far.setIndex(index);
  far.boundingSphere = shape.boundingSphere;
  return far;
}

/** Of many copies of a model, the ones in the picture. The full set still casts shadows. */
export class InView {
  readonly geometry = new InstancedBufferGeometry();
  private readonly own: [from: InstancedBufferAttribute, to: InstancedBufferAttribute][] = [];
  private readonly ball = new Sphere();
  private readonly middle: number;
  private readonly radius: number;

  constructor(
    private readonly all: InstancedBufferGeometry,
    /** Kilometres per unit of the model, for copy number i. */
    private readonly scale: (i: number) => number,
  ) {
    for (const [name, attribute] of Object.entries(all.attributes)) {
      if (attribute instanceof InstancedBufferAttribute) {
        const mine = new InstancedBufferAttribute(new Float32Array(attribute.array.length), attribute.itemSize);
        this.own.push([attribute, mine]);
        this.geometry.setAttribute(name, mine);
      } else this.geometry.setAttribute(name, attribute);
    }
    this.geometry.setIndex(all.index);
    this.geometry.instanceCount = 0;
    all.computeBoundingSphere();
    const { center, radius } = all.boundingSphere!;
    this.middle = center.y;
    // Copies turn around their root, and the breeze moves them a little.
    this.radius = (radius + Math.hypot(center.x, center.z)) * 1.1;
  }

  /** `spot` holds the place of every copy, km. */
  update(frustum: Frustum) {
    const spot = this.all.getAttribute('spot');
    let count = 0;
    for (let i = 0; i < this.all.instanceCount; i++) {
      const scale = this.scale(i);
      this.ball.center.set(spot.getX(i), spot.getY(i) + this.middle * scale, spot.getZ(i));
      this.ball.radius = this.radius * scale;
      if (!frustum.intersectsSphere(this.ball)) continue;
      for (const [from, to] of this.own) to.copyAt(count, from, i);
      count++;
    }
    this.geometry.instanceCount = count;
    for (const [, to] of this.own) {
      to.clearUpdateRanges();
      to.addUpdateRange(0, count * to.itemSize);
      to.needsUpdate = count > 0;
    }
  }
}
