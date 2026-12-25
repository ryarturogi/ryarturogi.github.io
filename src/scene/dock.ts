import * as THREE from 'three';
import { live } from '../live/card';
import { mix } from '../live/palette';
import { createGlass, createShadow, createTile, type Backdrop, type Glass, type Outline, type Shadow } from './optics';
import { DEPTH, LOGO_CENTER, type PartId, type PartSpec } from './parts';

/** The dock's objects share the scene, and so its lights and compiled shaders, but only the dock's camera sees this layer. */
export const DOCK_LAYER = 1;
/** How the small R is held. A piece flying in turns to this. */
export const DOCK_TURN = new THREE.Euler(-0.26, 0.46, 0.04);
const DENSITY = 2;
/** Drawn twice as large and halved, which the browser averages exactly. */
const OVERSAMPLE = 2;
/** At this size the edges of the glass are thinner than a pixel, so once the R rests it is drawn from these offsets and averaged. */
const JITTER = [[-0.375, -0.125], [0.125, -0.375], [0.375, 0.125], [-0.125, 0.375], [-0.2, -0.45], [0.45, -0.2], [0.2, 0.45], [-0.45, 0.2]] as const;
/** The tile's surface, just behind the farthest corner of the tilted R. */
const PAPER = -180;

export interface DockSource {
  spec: PartSpec;
  geometry: THREE.BufferGeometry;
  outline: THREE.Vector2[];
  center: THREE.Vector2;
  distances: Outline;
}

interface DockPiece {
  id: PartId;
  body: THREE.Mesh;
  glass: Glass;
  place: THREE.Mesh;
  shadow: Shadow;
  span: number;
  home: THREE.Vector3;
  /** 0 is an empty place, 1 is the piece set in it. */
  landed: number;
  lift: number;
}

/**
 * The R that stays in the corner. It has to sit above the page while the scene
 * sits below it, so the one renderer draws it first, it is copied to a small
 * canvas of its own, and the scene is drawn over it.
 */
export function createDock(scene: THREE.Scene, studio: THREE.CubeTexture, page: Backdrop, sources: DockSource[]) {
  const element = document.querySelector<HTMLElement>('[data-dock]')!;
  const canvas = element.querySelector('canvas')!;
  const context = canvas.getContext('2d')!;
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 6000);
  camera.layers.set(DOCK_LAYER);

  const group = new THREE.Group();
  group.rotation.copy(DOCK_TURN);
  const { mesh: backdrop, plain } = createTile(page);
  backdrop.position.z = PAPER - 5;
  const tile: Backdrop = { ...page, uPaperZ: { value: PAPER } };
  const hollow = new THREE.MeshBasicMaterial({ toneMapped: false });
  scene.add(group, backdrop);

  const pieces: DockPiece[] = sources.map(({ spec, geometry, outline, center, distances }) => {
    const home = new THREE.Vector3(center.x - LOGO_CENTER[0], LOGO_CENTER[1] - center.y, 0);
    geometry.computeBoundingSphere();
    const place = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline)), hollow);
    place.position.copy(home).setZ(-DEPTH / 2 - 2);
    const glass = createGlass(studio, tile, distances);
    const body = new THREE.Mesh(geometry, glass);
    const shadow = createShadow(body, glass);
    shadow.mesh.layers.set(DOCK_LAYER);
    scene.add(shadow.mesh);
    group.add(place, body);
    const span = geometry.boundingSphere!.radius * 2.3;
    return { id: spec.id, body, glass, place, shadow, span, home, landed: 0, lift: 0 };
  });
  for (const root of [group, backdrop]) root.traverse((object) => object.layers.set(DOCK_LAYER));

  let hovered: PartId | null = null;
  let wake = () => {};
  for (const link of element.querySelectorAll<SVGAElement>('[data-piece]')) {
    const set = (id: PartId | null) => () => {
      hovered = id;
      wake();
    };
    const id = link.dataset['piece'] as PartId;
    link.addEventListener('pointerenter', set(id));
    link.addEventListener('pointerleave', set(null));
    link.addEventListener('focus', set(id));
    link.addEventListener('blur', set(null));
  }

  let stale = true;
  let rough = false;
  let unit = 1;
  const paint = new THREE.Color();

  return {
    element,
    /** Size of one logo unit in CSS pixels. */
    get unit() {
      return unit;
    },
    onWake(callback: () => void) {
      wake = callback;
    },
    resize() {
      const { clientWidth: width, clientHeight: height } = element;
      canvas.width = width * DENSITY;
      canvas.height = height * DENSITY;
      unit = (height * 0.74) / 512;
      camera.aspect = width / height;
      camera.position.z = height / unit / 2 / Math.tan(THREE.MathUtils.degToRad(12));
      camera.updateProjectionMatrix();
      stale = true;
    },
    repaint() {
      const { from, sections } = live.palette;
      const { ground } = sections.contact;
      hollow.color.set(mix(ground, from, 0.48));
      paint.set(ground);
      plain.value.set(paint.r, paint.g, paint.b, 1);
      for (const piece of pieces) {
        piece.glass.uniforms.uTint.value.set(live.palette.glass(gradientAt(256 - piece.home.y)));
        piece.glass.uniforms.uReach.value = DEPTH * 2.6;
        piece.glass.uniforms.uPlain.value.copy(plain.value);
      }
      stale = true;
    },
    /** Moves the small pieces; true while something is still moving. */
    update(delta: number, landed: number[]) {
      let moving = false;
      pieces.forEach((piece, i) => {
        const lift = hovered === piece.id ? 1 : 0;
        if (piece.landed !== landed[i] || piece.lift !== lift) stale = true;
        piece.landed = landed[i]!;
        piece.lift += (lift - piece.lift) * (1 - Math.exp(-delta * 12));
        if (Math.abs(lift - piece.lift) < 0.004) piece.lift = lift;
        else moving = true;
        const above = 1 - piece.landed;
        piece.body.visible = piece.shadow.mesh.visible = piece.landed > 0;
        piece.place.visible = piece.landed < 1;
        // It drops in from just above the tile.
        piece.body.position.copy(piece.home).multiplyScalar(1 + piece.lift * 0.05).setZ(above * 900 + piece.lift * 60);
        piece.body.rotation.set(above * -0.7, above * 0.9, above * 0.5);
        piece.body.scale.setScalar(1 + piece.lift * 0.05);
        if (piece.body.visible) piece.shadow.follow(PAPER, piece.span);
      });
      return moving;
    },
    /** Draws what changed; true while a finer drawing is still owed. */
    draw(renderer: THREE.WebGLRenderer): boolean {
      if ((!stale && !rough) || !canvas.width) return false;
      rough = stale;
      stale = false;
      const ratio = renderer.getPixelRatio();
      const width = Math.min(canvas.width * OVERSAMPLE, renderer.domElement.width);
      const height = Math.min(canvas.height * OVERSAMPLE, renderer.domElement.height);
      const view = renderer.getViewport(new THREE.Vector4());
      renderer.setViewport(0, 0, width / ratio, height / ratio);
      (rough ? JITTER.slice(0, 1) : JITTER).forEach(([x, y], pass) => {
        camera.setViewOffset(width, height, x * OVERSAMPLE, y * OVERSAMPLE, width, height);
        renderer.render(scene, camera);
        // Each pass weighs the same in the end: all of the first, half of the second, a third of the third.
        context.globalAlpha = 1 / (pass + 1);
        context.drawImage(renderer.domElement, 0, renderer.domElement.height - height, width, height, 0, 0, canvas.width, canvas.height);
      });
      context.globalAlpha = 1;
      renderer.setViewport(view);
      return rough;
    },
  };
}

/** The finished R carries the page's gradient from top to bottom; `y` is in logo coordinates. */
export const gradientAt = (y: number) => (y / 512) * 0.42;
