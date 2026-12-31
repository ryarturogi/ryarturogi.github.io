import * as THREE from 'three';
import type { Eye } from './eye';
import type { Backdrop } from './optics';
import type { PartSpec } from './parts';

/** How a piece of glass behaves beside its case: where it stands, how a hand turns it, and the kaleidoscope behind it. */
export interface Loose {
  spec: PartSpec;
  size: THREE.Vector2;
  slot: HTMLElement;
  /** Rotation added by the visitor's hand, and its speed. */
  spin: THREE.Vector2;
  velocity: THREE.Vector2;
  lift: number;
  /** What light splits into behind it. */
  prism: string[];
  body: THREE.Mesh;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const euler = new THREE.Euler();

/** In the middle of its slot. It turns a little as the page scrolls and as the pointer moves. */
export function stand({ spec, size, slot }: Loose, { view, place }: Eye, lean: THREE.Vector2, still: boolean) {
  const box = slot.getBoundingClientRect();
  const travel = clamp((view.height - box.top) / (view.height + box.height));
  const twist = still ? 0 : (0.5 - travel) * 1.5;
  return {
    rotation: new THREE.Quaternion().setFromEuler(euler.set(spec.rest[0] + twist * 0.3 + lean.y * 0.12, spec.rest[1] + twist + lean.x * 0.2, spec.rest[2])),
    position: place(box.left + box.width / 2, box.top + box.height / 2),
    scale: Math.min(box.width / (size.x + 110), box.height / (size.y + 110)),
  };
}

/** Lifts a piece that is `wanted`, and lets it swing back when no hand is on it. True while it moves. */
export function swing(piece: Loose, wanted: boolean, held: boolean, delta: number): boolean {
  const goal = Number(wanted || held);
  piece.lift += (goal - piece.lift) * (1 - Math.exp(-delta * 9));
  if (!held) {
    piece.velocity.addScaledVector(piece.spin, -46 * delta).multiplyScalar(Math.exp(-delta * 6.5));
    piece.spin.addScaledVector(piece.velocity, delta);
  }
  return Math.abs(goal - piece.lift) > 0.002 || piece.spin.lengthSq() > 1e-6 || piece.velocity.lengthSq() > 1e-5;
}

/** Turns a piece by as far as the pointer moved. */
export function turn({ spin, velocity }: Loose, dx: number, dy: number) {
  spin.x += dx * 0.009;
  spin.y += dy * 0.009;
  velocity.set(dx * 0.5, dy * 0.5);
}

const hand = new THREE.Quaternion();
/** Puts the glass where it stands, with the turn of the hand on top. */
export function hold({ body, spin, lift }: Loose, position: THREE.Vector3, rotation: THREE.Quaternion, scale: number) {
  hand.setFromEuler(euler.set(spin.y, spin.x, 0));
  position.z += lift * 46;
  body.position.copy(position);
  body.quaternion.copy(hand.multiply(rotation));
  body.scale.setScalar(scale);
}

export function createKaleidoscope(backdrop: Backdrop, { onScreen }: Eye) {
  /** Where its middle is: it comes after the cursor. */
  const aim = new THREE.Vector2();
  const goal = new THREE.Vector2();
  /** Opens it behind a piece as far as the piece is lifted. `cursor` is null when the pointer is elsewhere. True while it is still coming after the cursor. */
  return (piece: Loose, share: number, cursor: { x: number; y: number } | null, delta: number, still: boolean): boolean => {
    const power = piece.body.visible ? clamp(piece.lift * 2 - 1) * share : 0;
    const opening = backdrop.uPrism.value.w === 0;
    backdrop.uPrism.value.w = power;
    if (!power) return false;
    const { position, scale } = piece.body;
    const box = piece.slot.getBoundingClientRect();
    const middle = new THREE.Vector2(...onScreen(position));
    const reach = Math.min(Math.max(piece.size.x, piece.size.y, 210) * scale.x * 1.15, box.width * 0.56);
    let following = false;
    if (still) aim.copy(middle);
    else if (cursor) {
      // Never so far that the light leaves the glass.
      goal.set(cursor.x, cursor.y).sub(middle).clampLength(0, reach * 0.6).add(middle);
      aim.lerp(goal, opening ? 1 : 1 - Math.exp(-delta * 10));
      following = aim.distanceTo(goal) > 0.3;
    }
    backdrop.uPrism.value.set(aim.x, aim.y, reach * (0.7 + power * 0.3), power);
    backdrop.uPrismBox.value.set(box.left, box.top, box.right, box.bottom);
    // It turns with the hand and stops with it.
    backdrop.uPrismTurn.value.copy(aim).multiplyScalar(still ? 0 : 0.03);
    piece.prism.forEach((color, i) => backdrop.uPrismColors.value[i]!.set(color));
    return following;
  };
}
