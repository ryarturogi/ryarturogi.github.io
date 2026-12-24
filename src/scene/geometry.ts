import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEPTH, type PartSpec } from './parts';

export interface PartGeometry {
  geometry: THREE.BufferGeometry;
  outline: THREE.Vector2[];
  /** Centre of the piece in logo coordinates (y down). */
  center: THREE.Vector2;
  size: THREE.Vector2;
}

function extrude(shape: THREE.Shape, depth: number, bevel: number) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 40,
  });
  return geometry;
}

export function buildPart(spec: PartSpec): PartGeometry {
  const parsed = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${spec.path}"/></svg>`);
  const source = parsed.paths[0]!.toShapes()[0]!;
  const outline: THREE.Vector2[] = [];
  for (const point of source.getPoints(40)) {
    const flipped = new THREE.Vector2(point.x, -point.y);
    const last = outline.at(-1);
    if (!last || last.distanceTo(flipped) > 0.9) outline.push(flipped);
  }
  if (outline[0]!.distanceTo(outline.at(-1)!) < 0.9) outline.pop();

  const shape = new THREE.Shape(outline);
  for (const [x, y, r] of spec.holes) {
    const hole = new THREE.Path();
    hole.absarc(x, -y, r, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const box = new THREE.Box2().setFromPoints(outline);
  const center = box.getCenter(new THREE.Vector2());
  let geometry: THREE.BufferGeometry = extrude(shape, DEPTH, 3);
  geometry.translate(-center.x, -center.y, -DEPTH / 2 + 3);
  geometry = toCreasedNormals(geometry, 0.2);
  return {
    geometry,
    outline: outline.map((point) => point.clone().sub(center)),
    center: new THREE.Vector2(center.x, -center.y),
    size: box.getSize(new THREE.Vector2()),
  };
}

function inside(point: THREE.Vector2, polygon: THREE.Vector2[]) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** What the glass caught: air, grit, and one mouse pointer. */
export function buildInclusions(part: PartGeometry): THREE.Group {
  const group = new THREE.Group();
  // A fixed seed keeps the same piece of glass on every visit.
  let seed = 20;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const place = (margin: number) => {
    for (;;) {
      const p = new THREE.Vector2((random() - 0.5) * part.size.x, (random() - 0.5) * part.size.y);
      const ring = [[margin, 0], [-margin, 0], [0, margin], [0, -margin]] as const;
      if (ring.every(([dx, dy]) => inside(new THREE.Vector2(p.x + dx, p.y + dy), part.outline))) return p;
    }
  };
  const matrix = new THREE.Matrix4();
  const scatter = (count: number, geometry: THREE.BufferGeometry, material: THREE.Material, radius: () => number, stretch: number) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
      const r = radius();
      const p = place(Math.min(r + 5, 16));
      matrix.compose(
        new THREE.Vector3(p.x, p.y, (random() - 0.5) * (DEPTH - 24)),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6)),
        new THREE.Vector3(r, r * (1 + random() * stretch), r),
      );
      mesh.setMatrixAt(i, matrix);
    }
    group.add(mesh);
  };
  scatter(
    90,
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({ color: '#eafff4', emissive: '#7fd9c0', emissiveIntensity: 0.3, roughness: 0.12 }),
    () => 0.5 + Math.pow(random(), 4) * 4.2,
    0.25,
  );
  scatter(
    34,
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: '#04263a', roughness: 0.9 }),
    () => 0.5 + random() * 1.3,
    2.6,
  );

  const arrow = (grow: number) => {
    const points = ([[0, 0], [0, -32], [7.4, -25.2], [12.2, -36.4], [17.4, -34.2], [12.6, -23.2], [22.6, -23.2]] as const).map(
      ([x, y]) => new THREE.Vector2((x - 9) * grow, (y + 18) * grow),
    );
    return new THREE.Shape(points);
  };
  const pointer = new THREE.Group();
  const rim = new THREE.Mesh(
    new THREE.ExtrudeGeometry(arrow(1.0), { depth: 3, bevelEnabled: true, bevelSize: 2, bevelThickness: 0.8, bevelSegments: 2 }),
    new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#d8fff0', emissiveIntensity: 0.4, roughness: 0.5 }),
  );
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(arrow(0.94), { depth: 6, bevelEnabled: false }),
    new THREE.MeshStandardMaterial({ color: '#ff4f9a', emissive: '#ff2f86', emissiveIntensity: 0.9, roughness: 0.4 }),
  );
  body.position.z = -0.4;
  pointer.add(rim, body);
  pointer.position.set(part.size.x / 2 - 29, 4, 8);
  pointer.rotation.set(0.12, 0.18, 0.24);
  pointer.scale.setScalar(1.02);
  group.add(pointer);
  return group;
}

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
  const bevel = Math.min(2.5, depth / 4, r * 0.9);
  const geometry = extrude(shape, depth, bevel);
  geometry.translate(0, 0, -depth / 2 + bevel);
  return toCreasedNormals(geometry, 0.35);
}
