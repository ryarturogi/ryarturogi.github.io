import * as THREE from 'three';
import { mix } from '../live/palette';
import { dress, type TableId } from '../live/table';
import { createBackdrop, createGlass, createGround, createShadow, type Backdrop, type Glass, type Outline, type Shadow } from './optics';
import { DEPTH, DOCK_TURN, DOCK_VIEW, RG_CENTER, type PartSpec } from './parts';
import { createWash, reachOn, settle, type Stand, type Table } from './wash';

/** The dock's objects share the scene, and so its lights and compiled shaders, but only the dock's camera sees this layer. */
export const DOCK_LAYER = 1;
const DENSITY = 2;
/** Drawn twice as large and halved, which the browser averages exactly. */
const OVERSAMPLE = 2;
/** At this size the edges of the glass are thinner than a pixel, so once it rests it is drawn from these offsets and averaged. */
const JITTER = [[-0.375, -0.125], [0.125, -0.375], [0.375, 0.125], [-0.125, 0.375], [-0.2, -0.45], [0.45, -0.2], [0.2, 0.45], [-0.45, 0.2]] as const;
/** The tile's surface, just behind the farthest corner of the tilted letters. */
const PAPER = -250;

export interface DockSource {
  spec: PartSpec;
  geometry: THREE.BufferGeometry;
  outline: THREE.Vector2[];
  center: THREE.Vector2;
  distances: Outline;
  /** The glass color of its case. */
  tint: string;
  id: TableId;
}

interface DockPiece extends Stand {
  id: TableId;
  body: THREE.Mesh;
  glass: Glass;
  place: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial>;
  tint: string;
  shadow: Shadow;
  span: number;
  home: THREE.Vector3;
  /** 0 is an empty place, 1 is the piece set in it. */
  landed: number;
}

/**
 * The RG that stays in the corner. It has to sit above the page while the scene
 * sits below it, so the one renderer draws it first, it is copied to a small
 * canvas of its own, and the scene is drawn over it.
 */
export function createDock(scene: THREE.Scene, studio: THREE.CubeTexture, sources: DockSource[]) {
  const element = document.querySelector<HTMLElement>('[data-dock] .dock-r')!;
  const canvas = element.querySelector('canvas')!;
  const context = canvas.getContext('2d')!;
  const camera = new THREE.PerspectiveCamera(24, 1, 1, 6000);
  camera.layers.set(DOCK_LAYER);

  const group = new THREE.Group();
  group.rotation.set(...DOCK_TURN);
  const tile: Backdrop = createBackdrop();
  tile.uPaperZ.value = PAPER;
  const wash = createWash(tile);
  const backdrop = createGround(tile);
  scene.add(group, backdrop);

  const pieces: DockPiece[] = sources.map(({ geometry, outline, center, distances, tint, id }) => {
    const home = new THREE.Vector3(center.x - RG_CENTER[0], RG_CENTER[1] - center.y, 0);
    geometry.computeBoundingSphere();
    const place = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline)), new THREE.MeshBasicMaterial({ toneMapped: false }));
    place.position.copy(home).setZ(-DEPTH / 2 - 2);
    const glass = createGlass(studio, tile, distances);
    glass.uniforms.uTint.value.set(tint);
    const body = new THREE.Mesh(geometry, glass);
    const shadow = createShadow(body, glass);
    shadow.mesh.layers.set(DOCK_LAYER);
    scene.add(shadow.mesh);
    group.add(place, body);
    const span = geometry.boundingSphere!.radius * 2.3;
    return { id, body, glass, place, tint, shadow, span, home, landed: 0, own: 0, dark: 0 };
  });
  for (const root of [group, backdrop]) root.traverse((object) => object.layers.set(DOCK_LAYER));

  // Under the pointer the small RG opens a little and turns, the way the menu will.
  let near = 0;
  let bloom = 0;
  let wake = () => {};
  const button = element.closest('button')!;
  for (const [type, goal] of [['pointerenter', 1], ['pointerleave', 0], ['focus', 1], ['blur', 0]] as const) {
    button.addEventListener(type, () => {
      near = goal;
      wake();
    });
  }

  let stale = true;
  let rough = false;
  let unit = 1;
  /** Where the next color comes from: the piece of the case being read. */
  let source: readonly [number, number] = [0, 0];
  const shade = new THREE.Color();
  const spotOf = ({ x, y }: THREE.Vector3) => [tile.uSize.value.x / 2 + x * unit, tile.uSize.value.y / 2 - y * unit] as const;

  return {
    wash,
    element,
    button,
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
      unit = height / DOCK_VIEW[3];
      camera.aspect = width / height;
      camera.position.z = height / unit / 2 / Math.tan(THREE.MathUtils.degToRad(12));
      camera.updateProjectionMatrix();
      tile.uSize.value.set(width, height);
      tile.uLamp.value.set(width / 2, height / 2, width * 0.62, -1e6);
      stale = true;
    },
    repaint(table: Table) {
      wash.lay(table);
      stale = true;
    },
    /** Moves the small pieces and brings in the paper of the case being read; true while something is still moving. */
    update(delta: number, landed: number[], table: Table, still: boolean) {
      const reader = pieces.find((piece) => piece.id === table.id);
      if (reader) source = spotOf(reader.home);
      let moving = wash.want(table, source, delta, still);
      dress(button, wash.at(tile.uSize.value.x / 2, tile.uSize.value.y).id);
      for (const piece of pieces) {
        const under = wash.at(...spotOf(piece.home));
        if (settle(piece, piece.glass, piece.shadow, under, delta, still)) moving = true;
        piece.glass.uniforms.uReach.value = reachOn(piece);
        piece.place.material.color.lerp(shade.set(mix(under.ground, piece.tint, 0.4)), moving && !still ? 1 - Math.exp(-delta * 12) : 1);
      }
      if (moving) stale = true;
      if (bloom !== near) {
        moving = true;
        stale = true;
        bloom += (near - bloom) * (1 - Math.exp(-delta * 9));
        if (Math.abs(near - bloom) < 0.004) bloom = near;
        group.rotation.y = DOCK_TURN[1] - bloom * 0.72;
      }
      pieces.forEach((piece, i) => {
        if (piece.landed !== landed[i]) stale = true;
        piece.landed = landed[i]!;
        const above = 1 - piece.landed;
        piece.body.visible = piece.shadow.mesh.visible = piece.landed > 0;
        piece.place.visible = piece.landed < 1;
        // It drops in from just above the tile.
        piece.body.position.copy(piece.home).multiplyScalar(1 + bloom * 0.09).setZ(above * 900 + bloom * (i % 2 ? 70 : 10));
        piece.body.rotation.set(above * -0.7, above * 0.9, above * 0.5);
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
