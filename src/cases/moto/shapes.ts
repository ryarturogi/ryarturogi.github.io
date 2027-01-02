import * as THREE from 'three';

export type P3 = [number, number, number];
export const RAD = Math.PI / 180;

/** Mesh from a parametric function. u and v go from 0 to 1. */
export function surface(nu: number, nv: number, at: (u: number, v: number) => P3, closed = false) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    position.push(...at(i / nu, j / nv));
    uv.push(i / nu, j / nv);
  }
  const row = nv + 1;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * row + j;
    const b = a + row;
    index.push(a, b, b + 1, a, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute('normal') as THREE.BufferAttribute;
  healNormals(normals, row);
  if (closed) {
    // Average the normals along the seam, so it does not show as an edge.
    const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i <= nu; i++) {
      const [a, b] = [i * row, i * row + nv];
      p.fromBufferAttribute(normals, a).add(q.fromBufferAttribute(normals, b)).normalize();
      normals.setXYZ(a, p.x, p.y, p.z);
      normals.setXYZ(b, p.x, p.y, p.z);
    }
  }
  return geometry;
}

/** At closed tips the triangles have no area and the normal is null. In the shader that is NaN, and bloom spreads one NaN pixel over the whole screen. */
function healNormals(normals: THREE.BufferAttribute, row: number) {
  const v = new THREE.Vector3();
  for (let i = 0; i < normals.count; i++) {
    if (v.fromBufferAttribute(normals, i).lengthSq() > 0.25) continue;
    for (const j of [i + row, i - row, i + 1, i - 1, i + 2 * row, i - 2 * row]) {
      if (j < 0 || j >= normals.count) continue;
      if (v.fromBufferAttribute(normals, j).lengthSq() > 0.25) break;
    }
    if (v.lengthSq() < 0.25) v.set(0, 1, 0);
    normals.setXYZ(i, v.x, v.y, v.z);
  }
}

/** Where along x, height of the widest point, half width, and how far it reaches up and down. */
export type Section = [x: number, y: number, half: number, up: number, down: number];

/** Closed body through several sections along x: the tank, the seat. */
export function loft(sections: Section[], exponent = 2.5, nu = 72, nv = 72) {
  const curves = ([0, 1, 2, 3, 4] as const).map((k) => new THREE.CatmullRomCurve3(sections.map((section) => new THREE.Vector3(section[k], 0, 0)), false, 'catmullrom', 0.5));
  const rings: P3[][] = [];
  for (let i = 0; i <= nu; i++) {
    const [x, y, half, up, down] = curves.map((curve) => curve.getPoint(i / nu).x) as Section;
    const fine: P3[] = [];
    for (let j = 0; j <= 240; j++) {
      const a = -Math.PI / 2 + (j / 240) * Math.PI * 2;
      const [c, s, e] = [Math.cos(a), Math.sin(a), 2 / exponent];
      fine.push([x, y + Math.sign(s) * Math.abs(s) ** e * Math.max(s > 0 ? up : down, 1e-4), Math.sign(c) * Math.abs(c) ** e * Math.max(half, 1e-4)]);
    }
    // Spread the points by arc length, so the texture does not stretch in the corners.
    const length = [0];
    for (let j = 1; j < fine.length; j++) length.push(length[j - 1]! + Math.hypot(fine[j]![1] - fine[j - 1]![1], fine[j]![2] - fine[j - 1]![2]));
    const ring: P3[] = [];
    let k = 0;
    for (let j = 0; j <= nv; j++) {
      const goal = (j / nv) * length.at(-1)!;
      while (k < length.length - 2 && length[k + 1]! < goal) k++;
      const t = (goal - length[k]!) / (length[k + 1]! - length[k]! || 1);
      const [A, B] = [fine[k]!, fine[k + 1]!];
      ring.push([x, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
    }
    rings.push(ring);
  }
  return surface(nu, nv, (u, v) => rings[Math.round(u * nu)]![Math.round(v * nv)]!, true);
}

/** Tube along a curve, with a radius that can change. */
export function tube(points: P3[], radius: number | ((t: number) => number), { nu = 90, nv = 16, tension = 0.5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension);
  const frames = curve.computeFrenetFrames(nu, false);
  const centres = Array.from({ length: nu + 1 }, (_, i) => curve.getPointAt(i / nu));
  return surface(nu, nv, (u, v) => {
    const i = Math.round(u * nu);
    const a = -v * Math.PI * 2;
    const r = typeof radius === 'number' ? radius : radius(u);
    const [c, n, b] = [centres[i]!, frames.normals[i]!, frames.binormals[i]!];
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    return [c.x + x * n.x + y * b.x, c.y + x * n.y + y * b.y, c.z + x * n.z + y * b.z];
  }, true);
}

/** Mudguard: an arc around the axle. Angles in degrees, 90 is up. */
export const mudguard = (radius: number, half: number, from: number, to: number, depth: number) => surface(80, 28, (u, v) => {
  const a = (from + (to - from) * u) * RAD;
  const s = v * 2 - 1;
  const tip = Math.min(1, Math.min(u, 1 - u) * 14) ** 0.5;
  const r = radius - depth + depth * (1 - Math.abs(s) ** 3.2);
  return [Math.cos(a) * r, Math.sin(a) * r, half * Math.sign(s) * Math.abs(s) ** 0.72 * (0.8 + 0.2 * tip)];
});

/** Flat plate with a bevel, cut from a 2D outline. */
export function plate(shape: THREE.Shape, thickness: number, bevel = 0.004) {
  const depth = Math.max(thickness - bevel * 2, 0.0005);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 28 }).translate(0, 0, -depth / 2);
}

export function rounded(w: number, h: number, r: number) {
  const shape = new THREE.Shape();
  const [x, y] = [-w / 2, -h / 2];
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  shape.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** Outline of a belt around two pulleys. */
export function belt(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number) {
  const shape = new THREE.Shape();
  const a = Math.atan2(y2 - y1, x2 - x1);
  const b = Math.acos((r1 - r2) / Math.hypot(x2 - x1, y2 - y1));
  shape.absarc(x1, y1, r1, a + b, a - b + Math.PI * 2, false);
  shape.absarc(x2, y2, r2, a - b, a + b, false);
  shape.closePath();
  return shape;
}

/** Disc with rows of holes: radius of the row, how many, and their size. */
export function disc(outer: number, inner: number, rows: P3[]) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = (x: number, y: number, r: number) => {
    const path = new THREE.Path();
    path.absarc(x, y, r, 0, Math.PI * 2, true);
    shape.holes.push(path);
  };
  hole(0, 0, inner);
  rows.forEach(([radius, count, size], row) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + row * 0.33) / count) * Math.PI * 2;
      hole(Math.cos(a) * radius, Math.sin(a) * radius, size);
    }
  });
  return shape;
}

/** Turned piece. LatheGeometry faces out only when the profile goes up; otherwise the graphics card would not draw it. */
export function turned(points: [number, number][], segments = 72) {
  const profile = points.map(([r, y]) => new THREE.Vector2(r, y));
  if (profile.at(-1)!.y < profile[0]!.y) profile.reverse();
  return new THREE.LatheGeometry(profile, segments);
}
