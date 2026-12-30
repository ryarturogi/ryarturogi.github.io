import * as THREE from 'three';
import { live } from '../live/card';
import { mix } from '../live/palette';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { blockPolish, buildBlock, buildPart } from './geometry';
import { createGlass, createShadow, type Backdrop } from './optics';
import { LOGO, LOGO_SIZE } from './parts';

/** How far the glass reaches past the printed card on every side. */
const RIM = 9;
const REST = { yaw: -0.36, pitch: 0.09, roll: 0.03 };
const TURN = Math.PI;

/**
 * The card is two things in one place: a glass block drawn by WebGL and the
 * visitor's own HTML laid over its front face. Both use the same matrix, so the
 * HTML stays selectable, linkable and editable while it turns in space.
 */
export function createCard(scene: THREE.Scene, studio: { sharp: THREE.CubeTexture; blurred: THREE.Texture }, backdrop: Backdrop) {
  const face = document.querySelector<HTMLElement>('[data-card-face]')!;
  const slot = document.querySelector<HTMLElement>('[data-card-slot]')!;
  const group = new THREE.Group();
  const glass = createGlass(studio.sharp, backdrop, null);
  const block = new THREE.Mesh(new THREE.BufferGeometry(), glass);
  const shadow = createShadow(block, glass, true);
  const mark = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({ envMap: studio.blurred, metalness: 1, roughness: 0.16, envMapIntensity: 1.1 });
  for (const path of LOGO) {
    const part = buildPart(path);
    const mesh = new THREE.Mesh(toCreasedNormals(part.geometry, 0.4), metal);
    mesh.position.set(part.center.x - LOGO_SIZE[0] / 2, LOGO_SIZE[1] / 2 - part.center.y, 0);
    mark.add(mesh);
  }
  group.add(block, mark);
  scene.add(group, shadow.mesh);

  let built = '';
  function rebuild() {
    const { width, height, radius, depth } = live.shape;
    const { from, to } = live.palette;
    const key = [width, height, radius, depth, from, to].join();
    if (key === built) return;
    built = key;
    block.geometry.dispose();
    block.geometry = buildBlock(width + RIM * 2, height + RIM * 2, radius + RIM * 0.8, depth);
    const { uBlock, uPrint, uPrintTop, uPrintBottom, uPolish, uTint, uReach } = glass.uniforms;
    uBlock.value.set(width / 2 + RIM, height / 2 + RIM, radius + RIM * 0.8, depth / 2);
    uPolish.value = blockPolish(radius + RIM * 0.8, depth);
    uPrint.value.set(width / 2, height / 2, radius, depth / 2 - uPolish.value - 1);
    uPrintTop.value.set(mix(from, to, 0.35));
    uPrintBottom.value.set(to);
    uTint.value.set(live.palette.glass(0.25));
    uReach.value = 90;
    metal.color.set(live.palette.pale);

    const scale = Math.min((width * 0.72) / LOGO_SIZE[0], (height * 0.4) / LOGO_SIZE[1]);
    mark.scale.set(-scale, scale, scale * 0.6);
    mark.position.z = -depth / 2 - 3;
    face.style.setProperty('--card-radius', `${radius}px`);
  }

  /** Free rotation; the springs settle it on the nearest side. */
  const angle = { yaw: 0, pitch: 0 };
  const speed = { yaw: 0, pitch: 0 };
  let side = 0;
  let lift = 0;
  let front = true;
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const normal = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const e = new THREE.Matrix4();

  return {
    group,
    block,
    face,
    slot,
    rebuild,
    /** Starts on its back, one half turn from the front. */
    enter() {
      angle.yaw = -TURN;
    },
    flip(reduced: boolean) {
      side += 1;
      if (reduced) angle.yaw = side * TURN;
    },
    drag(dx: number, dy: number) {
      angle.yaw += dx * 0.0085;
      angle.pitch = THREE.MathUtils.clamp(angle.pitch + dy * 0.006, -0.9, 0.9);
      speed.yaw = dx * 0.42;
      speed.pitch = dy * 0.2;
    },
    release() {
      side = Math.round((angle.yaw + speed.yaw * 0.16) / TURN);
    },
    /** Returns true while it is still moving. */
    update(delta: number, view: { width: number; height: number; distance: number }, lean: THREE.Vector2, held: boolean, near: boolean) {
      const box = slot.getBoundingClientRect();
      const visible = box.bottom > -120 && box.top < view.height + 120;
      group.visible = shadow.mesh.visible = visible;
      face.style.visibility = visible ? '' : 'hidden';
      if (!visible) return false;
      rebuild();

      if (!held) {
        // Fixed small steps keep the spring stable on slow frames.
        for (let t = delta; t > 0; t -= 1 / 120) {
          const dt = Math.min(t, 1 / 120);
          speed.yaw += ((side * TURN - angle.yaw) * 26 - speed.yaw * 6.2) * dt;
          speed.pitch += (-angle.pitch * 34 - speed.pitch * 7) * dt;
          angle.yaw += speed.yaw * dt;
          angle.pitch += speed.pitch * dt;
        }
      }
      const wanted = held || near ? 1 : 0;
      lift += (wanted - lift) * (1 - Math.exp(-delta * 8));
      const { width, height, depth } = live.shape;
      const scale = Math.min(1.1 * Math.max(1, view.height / 900), box.width / (width + 80), box.height / (height + 118));
      group.position.set(box.left + box.width / 2 - view.width / 2, view.height / 2 - box.top - box.height / 2, 18 + lift * 26);
      euler.set(REST.pitch + angle.pitch + lean.y * 0.12, REST.yaw + angle.yaw + lean.x * 0.24, REST.roll, 'YXZ');
      group.quaternion.copy(quaternion.setFromEuler(euler));
      group.scale.setScalar(scale);
      group.updateMatrixWorld();
      shadow.follow(backdrop.uPaperZ.value, Math.hypot(width, height) * scale * 1.15);

      // The same matrix for the HTML: CSS points y down, so the y row and column change sign.
      e.copy(group.matrixWorld);
      const m = e.elements;
      for (const i of [1, 4, 6, 9, 13]) m[i] = -m[i]!;
      face.style.transform = `translate(${view.width / 2}px,${view.height / 2}px) perspective(${view.distance}px) matrix3d(${m.map((n) => +n.toFixed(6)).join()}) translate3d(${-width / 2}px,${-height / 2}px,${depth / 2 + 0.6}px)`;
      normal.set(0, 0, 1).applyQuaternion(group.quaternion);
      toCamera.set(-group.position.x, -group.position.y, view.distance - group.position.z);
      const facing = normal.dot(toCamera) > 0;
      if (facing !== front) {
        front = facing;
        face.inert = !front;
      }
      face.style.setProperty('--sheen', `${((normal.x * 1.5 - normal.y * 0.7) * 100).toFixed(1)}%`);
      return (
        Math.abs(side * TURN - angle.yaw) > 0.0006 || Math.abs(speed.yaw) > 0.002 || Math.abs(angle.pitch) > 0.0006 || Math.abs(speed.pitch) > 0.002 || Math.abs(wanted - lift) > 0.002
      );
    },
  };
}
