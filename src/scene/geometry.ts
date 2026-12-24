import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { measureOutline, POLISH, type Outline } from './optics';
import { DEPTH, type PartSpec } from './parts';

export interface PartGeometry {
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

export function buildPart(spec: PartSpec): PartGeometry {
  const parsed = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${spec.path}"/></svg>`);
  const source = parsed.paths[0]!.toShapes()[0]!;
  const drawn: THREE.Vector2[] = [];
  for (const point of source.getPoints(40)) {
    const flipped = new THREE.Vector2(point.x, -point.y);
    const last = drawn.at(-1);
    if (!last || last.distanceTo(flipped) > 0.9) drawn.push(flipped);
  }
  if (drawn[0]!.distanceTo(drawn.at(-1)!) < 0.9) drawn.pop();
  const outline = grind(drawn, 15);

  const shape = new THREE.Shape(outline);
  const box = new THREE.Box2().setFromPoints(outline);
  const center = box.getCenter(new THREE.Vector2());
  let geometry: THREE.BufferGeometry = extrude(shape, DEPTH, POLISH);
  geometry.translate(-center.x, -center.y, -DEPTH / 2 + POLISH);
  geometry = toCreasedNormals(geometry, 0.4);
  const centered = outline.map((point) => point.clone().sub(center));
  return {
    geometry,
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
