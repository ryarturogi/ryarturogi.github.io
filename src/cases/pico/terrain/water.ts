import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { LAND_LIGHT, NOISE, PROJECT, SHADOW } from './glsl';
import { MATERIAL } from './ground';
import type { Terrain } from './load';
import { SKY } from './sky';
import { subdivide } from './trail';

/** km across a stretch of river that is drawn, or not, as one. */
const STRETCH = 3;

/** Rivers as ribbons that lie level across and only ever run downhill. */
export function riverGeometries(terrain: Terrain, step: number): BufferGeometry[] {
  const corner = new Vector3();
  const position: number[] = [];
  const flow: number[] = [];
  const stretches = new Map<string, number[]>();
  for (const { points, width } of terrain.rivers) {
    const line = subdivide(points, step);
    const ground = line.map(([x, z]) => terrain.heightAt(x, z));
    // The bed has bumps; the surface does not.
    const level = ground.map((_, i) => {
      let [sum, count] = [0, 0];
      for (let k = Math.max(0, i - 4); k <= Math.min(ground.length - 1, i + 4); k++, count++) sum += ground[k]!;
      return sum / count + 0.0004;
    });
    if (level[0]! >= level[level.length - 1]!) for (let i = 1; i < level.length; i++) level[i] = Math.min(level[i]!, level[i - 1]!);
    else for (let i = level.length - 2; i >= 0; i--) level[i] = Math.min(level[i]!, level[i + 1]!);
    // Water never sinks into its bed.
    for (let i = 0; i < level.length; i++) level[i] = Math.max(level[i]!, ground[i]! + 0.00025);
    let along = 0;
    line.forEach((point, i) => {
      const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (i) along += Math.hypot(point[0] - line[i - 1]![0], point[1] - line[i - 1]![1]);
      const drop = Math.abs(level[Math.min(level.length - 1, i + 1)]! - level[Math.max(0, i - 1)]!) / length;
      const at = position.length / 3;
      const half = (width / 2) * (0.8 + 0.35 * Math.sin(along * 21) * Math.sin(along * 8.3 + 1));
      for (const k of [-1, 1]) {
        position.push(point[0] - ((b[1] - a[1]) / length) * half * k, level[i]!, point[1] + ((b[0] - a[0]) / length) * half * k);
        flow.push(k, along, Math.min(1, drop * 4));
      }
      if (!i) return;
      const where = `${Math.floor(point[0] / STRETCH)} ${Math.floor(point[1] / STRETCH)}`;
      const index = stretches.get(where) ?? [];
      stretches.set(where, index);
      index.push(at - 2, at - 1, at, at, at - 1, at + 1);
    });
  }
  const shared = { position: new BufferAttribute(new Float32Array(position), 3), flow: new BufferAttribute(new Float32Array(flow), 3) };
  return [...stretches.values()].map((index) => {
    const geometry = new BufferGeometry();
    for (const [name, attribute] of Object.entries(shared)) geometry.setAttribute(name, attribute);
    geometry.setIndex(index);
    const box = new Box3();
    for (const i of index) box.expandByPoint(corner.fromBufferAttribute(shared.position, i));
    geometry.boundingSphere = box.getBoundingSphere(new Sphere());
    return geometry;
  });
}

export const riverVertex = /* glsl */ `
in vec3 flow;
out vec3 vFlow;
out vec3 vWorld;
uniform vec3 uCamera;
${PROJECT}
void main() {
  vFlow = flow;
  vWorld = position;
  gl_Position = project(mix(position, uCamera, 0.0025));
}`;

export const riverFragment = /* glsl */ `
precision highp float;
in vec3 vFlow;
in vec3 vWorld;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outRange;
uniform sampler2D uInfo;
uniform vec2 uExtent;
uniform float uTime;
${NOISE}
${SKY}
${LAND_LIGHT.replace('uSunDirection, uSunLight, ', '').replace(', uCamera', '')}
${SHADOW}
${MATERIAL}
float ripple(vec2 p) { return noise(p) * 0.6 + noise(p * 2.7 + 5.0) * 0.4; }
void main() {
  float range = distance(uCamera, vWorld);
  vec2 q = vec2(vFlow.x * 2.2, (vFlow.y * 1000.0 - uTime * (0.8 + vFlow.z * 2.0)) * 0.9);
  float shore = abs(vFlow.x) + (noise(vec2(vFlow.y * 420.0, sign(vFlow.x) * 9.0)) - 0.5) * 0.5;
  if (shore > 0.98 && range < 0.6) discard;
  float fine = smoothstep(0.35, 0.03, range), e = 0.09, here = ripple(q);
  vec2 slope = vec2(ripple(q + vec2(e, 0)) - here, ripple(q + vec2(0, e)) - here) / e;
  vec3 normal = normalize(vec3(-slope.x * 0.16 * fine, 1.0, -slope.y * 0.16 * fine));
  vec3 toLand = normalize(vWorld - uCamera), bounce = reflect(toLand, normal);
  bounce.y = abs(bounce.y);
  vec4 info = texture(uInfo, vWorld.xz / uExtent + 0.5);
  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(-toLand, normal), 0.0), 5.0);
  float sun = sunReach(info, vWorld.y) * shadowAt(vWorld, vec3(0, 1, 0));
  vec3 light = uSunLight * sun * max(uSunDirection.y, 0.0) + uSkyLight * info.w + uMoonLight * 0.6 * info.w + lampLight(vWorld);
  // Clear mountain water: green where it is deep, stones where it is not.
  vec3 deep = mix(vec3(0.032, 0.062, 0.048), vec3(0.12, 0.115, 0.085), smoothstep(0.3, 0.95, shore));
  // Broken water: froth torn by the current where the bed drops, never a drawn line.
  vec2 torn = q * vec2(3.2, 0.9) + (vec2(ripple(q * 1.7 + 9.0), ripple(q * 1.3)) - 0.5) * 2.2;
  float froth = noise(torn) * 0.42 + noise(torn * vec2(2.3, 2.9) + 3.0) * 0.3 + noise(torn * vec2(5.1, 6.7) + 7.0) * 0.18 + noise(torn * vec2(12.0, 15.0)) * 0.1;
  float rough = clamp(vFlow.z * 1.5 + (noise(q * vec2(0.5, 0.22) + 4.0) - 0.62) * 0.9, 0.0, 1.0);
  float foam = smoothstep(0.72 - rough * 0.32, 0.92 - rough * 0.2, froth) * (0.25 + rough);
  // From afar it all blends into paler water.
  foam = mix(foam, rough * 0.22, smoothstep(0.08, 0.4, range));
  // The stones of the bed show where it is shallow.
  float h;
  vec3 bed = grain(4, vWorld.xz * 1000.0 / 1.7 + slope * 0.03, h) * vec3(0.1, 0.092, 0.066);
  deep = mix(deep, mix(deep, bed, 0.85) * vec3(0.72, 0.85, 0.75), smoothstep(0.15, 0.9, shore) * fine);
  vec3 color = deep * light * (1.0 - fresnel) + skyAt(bounce) * fresnel * 0.75 * info.w;
  color += vec3(0.55, 0.6, 0.6) * light * clamp(foam, 0.0, 0.8);
  color += uSunLight * sun * pow(max(dot(bounce, uSunDirection), 0.0), 260.0) * 1.4 * fine;
  outColor = vec4(color, 1.0);
  outRange = vec4(range, 1.0, 0.0, 1.0);
}`;
