import * as THREE from 'three';
import { tube, type P3 } from './shapes';
import { seeded } from './textures';

type P2 = [number, number];
/** Letters of a single stroke, the way a neon tube is bent: how wide each one is, and its strokes on a height of 1. */
const LETTERS: Record<string, [width: number, strokes: P2[][]]> = {
  A: [0.66, [[[0, 0], [0.27, 1], [0.39, 1], [0.66, 0]], [[0.12, 0.3], [0.54, 0.3]]]],
  M: [0.76, [[[0, 0], [0, 1], [0.38, 0.34], [0.76, 1], [0.76, 0]]]],
  Z: [0.56, [[[0, 1], [0.56, 1], [0, 0], [0.56, 0]]]],
  O: [0.56, [[[0.27, 1], [0, 1], [0, 0], [0.56, 0], [0.56, 1], [0.29, 1]]]],
  R: [0.56, [[[0, 0], [0, 1], [0.54, 1], [0.54, 0.48], [0.04, 0.48]], [[0.26, 0.46], [0.56, 0]]]],
  C: [0.54, [[[0.54, 0.76], [0.54, 1], [0, 1], [0, 0], [0.54, 0], [0.54, 0.24]]]],
  N: [0.58, [[[0, 0], [0, 1], [0.58, 0], [0.58, 1]]]],
  S: [0.54, [[[0.54, 0.78], [0.54, 1], [0, 1], [0, 0.52], [0.54, 0.52], [0.54, 0], [0, 0], [0, 0.22]]]],
};

/** Rounds the corners and spreads the points: glass does not bend at a sharp angle. */
function bend(points: P2[], scale: number): P3[] {
  const v = points.map(([x, y]) => new THREE.Vector2(x * scale, y * scale));
  const out = [v[0]!];
  const straight = (to: THREE.Vector2) => {
    const from = out.at(-1)!;
    const steps = Math.max(1, Math.round(from.distanceTo(to) / 0.04));
    for (let i = 1; i <= steps; i++) out.push(from.clone().lerp(to, i / steps));
  };
  for (let i = 1; i < v.length - 1; i++) {
    const corner = v[i]!;
    const [before, after] = [v[i - 1]!.clone().sub(corner), v[i + 1]!.clone().sub(corner)];
    const k = Math.min(0.09 * scale, before.length() * 0.45, after.length() * 0.45);
    const [p, q] = [corner.clone().add(before.setLength(k)), corner.clone().add(after.setLength(k))];
    straight(p);
    for (let j = 1; j <= 6; j++) {
      const t = j / 6;
      out.push(p.clone().multiplyScalar((1 - t) ** 2).addScaledVector(corner, 2 * t * (1 - t)).addScaledVector(q, t * t));
    }
  }
  straight(v.at(-1)!);
  return out.map((p) => [p.x, p.y, 0]);
}

/** AMAZONAS RC in neon on the wall. Each letter lights up on its own, and hesitates before it stays on. */
export function createSign() {
  const sign = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: '#0b090b', metalness: 0.7, roughness: 0.5 });
  const end = new THREE.SphereGeometry(0.018, 12, 10);
  const random = seeded(31);
  const letters: { glass: THREE.MeshBasicMaterial; tray: THREE.MeshStandardMaterial; red: boolean; starts: number }[] = [];
  const write = (text: string, tall: number, air: number, x: number, y: number, red: boolean) => {
    for (const letter of text) {
      const [width, strokes] = LETTERS[letter]!;
      const glass = new THREE.MeshBasicMaterial();
      const tray = new THREE.MeshStandardMaterial({ color: '#2a0a0a', metalness: 0.55, roughness: 0.42, emissive: '#ff1a12', emissiveIntensity: 0 });
      const holder = new THREE.Group();
      holder.position.set(x, y, 0);
      for (const stroke of strokes) {
        const path = bend(stroke, tall);
        const back = new THREE.Mesh(tube(path, 0.044, { nu: path.length * 2, nv: 14 }), tray);
        back.position.z = -0.045;
        back.scale.z = 0.45;
        back.castShadow = true;
        holder.add(new THREE.Mesh(tube(path, 0.0125, { nu: path.length * 2, nv: 12 }), glass), back);
        for (const tip of [path[0]!, path.at(-1)!]) {
          const cap = new THREE.Mesh(end, black);
          cap.position.set(...tip);
          holder.add(cap);
        }
      }
      sign.add(holder);
      letters.push({ glass, tray, red, starts: 0.1 + letters.length * 0.07 + random() * 0.22 });
      x += width * tall + air;
    }
    return x - air;
  };
  const width = write('AMAZONAS', 0.8, 0.14, 0, 0, true);
  write('RC', 0.4, 0.09, width - 0.56, -0.56, false);
  // Rails, and the pieces that hold them off the wall
  const block = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const made = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), black);
    made.position.set(x, y, z);
    made.castShadow = true;
    sign.add(made);
  };
  for (const y of [0.16, 0.64]) block(width + 0.24, 0.028, 0.028, width / 2, y, -0.1);
  for (const t of [0.04, 0.34, 0.66, 0.96]) block(0.03, 0.56, 0.12, width * t, 0.4, -0.17);
  const lights = [0.08, 0.36, 0.64, 0.92].map((t) => {
    const light = new THREE.PointLight('#ff3a22', 0, 7, 1.7);
    light.position.set(width * t, 0.45, 0.3);
    sign.add(light);
    return light;
  });
  sign.position.set(-width / 2 - 0.2, 1.89, -2.06);
  return {
    sign,
    /** `seconds` since the switch. */
    light(seconds: number) {
      let sum = 0;
      for (const { glass, tray, red, starts } of letters) {
        const t = seconds - starts;
        const f = t < 0 ? 0 : t < 0.05 ? 0.9 : t < 0.13 ? 0.08 : t < 0.17 ? 0.7 : t < 0.24 ? 0.2 : 1;
        sum += f;
        if (red) glass.color.setRGB(0.05 + 6 * f, 0.02 + 0.5 * f, 0.02 + 0.36 * f);
        else glass.color.setRGB(0.05 + 3 * f, 0.05 + 2.5 * f, 0.05 + 2.1 * f);
        tray.emissiveIntensity = 0.2 * f;
      }
      for (const light of lights) light.intensity = (2.5 * sum) / letters.length;
    },
  };
}
