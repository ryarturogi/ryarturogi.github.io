import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CUT, measureOutline, RIDGE, type Outline } from './optics';
import { DEPTH } from './parts';

export interface PartGeometry {
  /** Without normals: the shader of the glass takes them from the shape itself. */
  geometry: THREE.BufferGeometry;
  outline: THREE.Vector2[];
  /** Centre of the piece in logo coordinates (y down). */
  center: THREE.Vector2;
  size: THREE.Vector2;
  /** The same shape as distances, for the shader that traces it. */
  distances: Outline;
}

function extrude(shape: THREE.Shape, depth: number, bevel: number) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 6,
    curveSegments: 40,
  });
  return geometry;
}

/** The outline moved inwards. Where a corner is tighter than the move, its points would cross to the other side, so they gather in the corner. */
function inset(outline: THREE.Vector2[], by: number): THREE.Vector2[] {
  if (!by) return outline;
  const n = outline.length;
  const at = (i: number) => outline[(i + n) % n]!;
  const moved = outline.map((point, i) => {
    const along = at(i + 1).clone().sub(at(i - 1)).normalize();
    return new THREE.Vector2(-along.y, along.x).multiplyScalar(by).add(point);
  });
  const free = moved.map(({ x, y }, i) => {
    // Only the outline near the point can be in its way.
    for (let k = i - 45; k < i + 45; k++) {
      const a = at((k + n) % n);
      const b = at((k + 1 + n) % n);
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const t = Math.min(1, Math.max(0, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey)));
      if (Math.hypot(x - a.x - ex * t, y - a.y - ey * t) < by - 0.12) return false;
    }
    return true;
  });
  return moved.map((_, i) => {
    let far = 0;
    while (!free[(i + far) % n] && !free[(i - far + n) % n] && far < n / 2) far++;
    return moved[free[(i + far) % n] ? (i + far) % n : (i - far + n) % n]!;
  });
}

/** A flat outline with thickness, and a facet cut along both of its edges. */
function cutSolid(drawn: THREE.Vector2[], depth: number): THREE.BufferGeometry {
  const outline = THREE.ShapeUtils.isClockWise(drawn) ? [...drawn].reverse() : drawn;
  const n = outline.length;
  const half = depth / 2;
  // Each ridge is polished round, so the facet starts and ends a little apart from where the flat sides would meet.
  const flat = RIDGE * Math.tan(Math.PI / 8);
  const slope = flat * Math.SQRT1_2;
  const front = [[CUT + flat, half], [CUT - slope, half - slope], [slope, half - CUT + slope], [0, half - CUT - flat]] as const;
  const upper = front.map(([by, z]) => ({ ring: inset(outline, by), z }));
  const rings = [...upper, ...[...upper].reverse().map(({ ring, z }) => ({ ring, z: -z }))];
  const spots: number[] = [];
  const put = (point: THREE.Vector2, z: number) => spots.push(point.x, point.y, z);
  for (let k = 0; k < rings.length - 1; k++) {
    const above = rings[k]!;
    const below = rings[k + 1]!;
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      for (const [{ ring, z }, index] of [[above, i], [below, i], [below, next], [above, i], [below, next], [above, next]] as const) put(ring[index]!, z);
    }
  }
  const face = upper[0]!.ring.filter((point, i, ring) => point !== ring[(i + 1) % n]);
  for (const triangle of THREE.ShapeUtils.triangulateShape(face, [])) {
    for (const index of triangle) put(face[index]!, half);
    for (const index of [...triangle].reverse()) put(face[index]!, -half);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  return geometry;
}

/** Grinds sharp corners round: no polisher leaves a knife edge, and light catches on a round one. */
function grind(points: THREE.Vector2[], reach: number): THREE.Vector2[] {
  const n = points.length;
  const at = (i: number) => points[((i % n) + n) % n]!;
  const sharp = points.map((point, i) => {
    const before = point.clone().sub(at(i - 1)).normalize();
    const after = at(i + 1).clone().sub(point).normalize();
    return before.dot(after) < 0.8;
  });
  /** The point `reach` away from a corner, measured along the outline, and how many points that skips. */
  const walk = (from: number, step: 1 | -1) => {
    let left = reach;
    for (let i = from; ; i += step) {
      const length = at(i).distanceTo(at(i + step));
      if (length >= left) return { spot: at(i).clone().lerp(at(i + step), left / length), skipped: Math.abs(i - from) };
      left -= length;
    }
  };
  const keep = points.map(() => true);
  const arcs = new Map<number, THREE.Vector2[]>();
  sharp.forEach((isSharp, i) => {
    if (!isSharp) return;
    const back = walk(i, -1);
    const ahead = walk(i, 1);
    for (let k = -back.skipped; k <= ahead.skipped; k++) keep[(((i + k) % n) + n) % n] = false;
    arcs.set(i, new THREE.QuadraticBezierCurve(back.spot, at(i), ahead.spot).getPoints(10));
  });
  const ground = points.flatMap((point, i) => arcs.get(i) ?? (keep[i] ? [point] : []));
  // Two points in the same place would leave a hole in the face.
  return ground.filter((point, i) => point.distanceTo(ground[(i + 1) % ground.length]!) > 0.05);
}

export function buildPart(path: string): PartGeometry {
  const parsed = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`);
  const source = parsed.paths[0]!.toShapes()[0]!;
  const drawn: THREE.Vector2[] = [];
  for (const point of source.getPoints(110)) {
    const flipped = new THREE.Vector2(point.x, -point.y);
    const last = drawn.at(-1);
    if (!last || last.distanceTo(flipped) > 0.9) drawn.push(flipped);
  }
  if (drawn[0]!.distanceTo(drawn.at(-1)!) < 0.9) drawn.pop();
  const outline = grind(drawn, 13);

  const box = new THREE.Box2().setFromPoints(outline);
  const center = box.getCenter(new THREE.Vector2());
  const centered = outline.map((point) => point.clone().sub(center));
  return {
    geometry: cutSolid(centered, DEPTH),
    outline: centered,
    distances: measureOutline(centered),
    center: new THREE.Vector2(center.x, -center.y),
    size: box.getSize(new THREE.Vector2()),
  };
}

export const blockPolish = (radius: number, depth: number) => Math.min(5, depth / 4, Math.max(1, radius) * 0.9);

/** A rounded block, centered, sized in CSS pixels to match the card. */
export function buildBlock(width: number, height: number, radius: number, depth: number): THREE.BufferGeometry {
  const w = width / 2;
  const h = height / 2;
  const r = Math.max(1, Math.min(radius, w, h));
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, h - r);
  shape.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, h);
  shape.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -h + r);
  shape.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  const bevel = blockPolish(radius, depth);
  const geometry = extrude(shape, depth, bevel);
  geometry.translate(0, 0, -depth / 2 + bevel);
  return toCreasedNormals(geometry, 0.35);
}
