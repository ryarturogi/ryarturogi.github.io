import * as THREE from 'three';
import { looks, type Backdrop } from './optics';

/**
 * The camera of every page with glass. It is set so that one world unit at z = 0 is one CSS
 * pixel, so every piece can follow an element in the document: the CSS owns the layout, the
 * scene only draws it.
 */
const FOV = 24;
/** Gap between the pieces and the paper; smaller screens get smaller pieces and a closer paper. */
const PAPER_GAP = 120;
/** Rays per pixel for a page at rest, as many as four of its moving frames would take. */
const fine = (rays: number) => Math.min(14, rays * 4);

export function createEye(canvas: HTMLCanvasElement, backdrop: Backdrop) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 9000);
  const view = { width: 0, height: 0, distance: 1 };
  let ratio = 1;
  let behind = '';
  let slow = 0;

  return {
    renderer,
    camera,
    view,
    /** A point of the screen, in CSS pixels, as a place in the scene. */
    place: (x: number, y: number) => new THREE.Vector3(x - view.width / 2, view.height / 2 - y, 0),
    onScreen({ x, y, z }: THREE.Vector3) {
      const near = view.distance / (view.distance - z);
      return [view.width / 2 + x * near, view.height / 2 - y * near] as const;
    },
    resize() {
      const width = (view.width = document.documentElement.clientWidth);
      // What the canvas covers, which on a phone is more than `innerHeight` while the browser shows its bar.
      const height = (view.height = canvas.clientHeight);
      ratio = Math.min(window.devicePixelRatio || 1, width < 760 ? 1.5 : 1.75);
      looks.value = ratio < 1.25 ? 4 : 3;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const distance = (view.distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
      camera.position.set(0, 0, distance);
      camera.near = distance * 0.3;
      camera.far = distance * 1.5;
      camera.updateProjectionMatrix();
      backdrop.uPaperZ.value = -PAPER_GAP * Math.min(1, Math.max(0.6, width / 1240));
      backdrop.uSize.value.set(width, height);
    },
    /** Safari on iPhone shows the page behind the clock, where no canvas reaches: it takes the paper at the top of the screen, or the one given. */
    continuePaper(given?: string) {
      const { uTops, uColors } = backdrop;
      // A link to a section can stop a fraction of a pixel short of it.
      const first = Math.max(0, uTops.value.findLastIndex((top) => top < 2));
      const paper = given ?? `#${uColors.value[first]!.getHexString()}`;
      if (paper !== behind) document.documentElement.style.backgroundColor = behind = paper;
    },
    /** Drops rays, then resolution, before dropping frames. */
    pace(elapsed: number) {
      if (elapsed > 26 && elapsed < 200) slow++;
      else slow = Math.max(0, slow - 0.5);
      if (slow <= 24 || (looks.value <= 1 && ratio <= 1)) return;
      if (looks.value > 2 || (looks.value > 1 && ratio <= 1.25)) looks.value--;
      else renderer.setPixelRatio((ratio = Math.max(1, ratio - 0.25)));
      slow = 0;
    },
    /** Draws a frame: a finer one when all is `still`. True when a finer one would add nothing. */
    draw(scene: THREE.Scene, still: boolean): boolean {
      const rays = looks.value;
      if (still) looks.value = fine(rays);
      renderer.render(scene, camera);
      looks.value = rays;
      return still || (rays === 1 && ratio <= 1);
    },
  };
}
export type Eye = ReturnType<typeof createEye>;
