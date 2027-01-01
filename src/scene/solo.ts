import * as THREE from 'three';
import { DEFAULT_FROM, DEFAULT_TO, makePalette, prismOf, WORLDS, type CaseId, type SectionId } from '../live/palette';
import { createKaleidoscope, hold, stand, swing, turn, type Loose } from './beside';
import { createEye } from './eye';
import { buildPart } from './geometry';
import { createBackdrop, createGlass, createGround, createShadow, createStudio } from './optics';
import { DEPTH, PARTS } from './parts';

/** The page of one case: its piece of glass in its slot, on the paper of the page. */
export function startSolo(canvas: HTMLCanvasElement) {
  const html = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const slot = document.querySelector<HTMLElement>('[data-slot]')!;
  const world = WORLDS[slot.closest<HTMLElement>('[data-section]')!.dataset['section'] as CaseId];
  const spec = PARTS.find((part) => part.id === slot.dataset['slot'])!;

  const backdrop = createBackdrop();
  // Here no section has the green table of the finished letters.
  backdrop.uLamp.value.w = 1e6;
  const eye = createEye(canvas, backdrop);
  const { camera, view } = eye;
  const scene = new THREE.Scene();
  scene.add(createGround(backdrop));

  const chapters = [...document.querySelectorAll<HTMLElement>('[data-section]')];
  const { sections } = makePalette(DEFAULT_FROM, DEFAULT_TO);
  chapters.forEach((chapter, i) => backdrop.uColors.value[i]!.set(sections[chapter.dataset['section'] as SectionId].ground));
  if (world.lamp) backdrop.uSpotColors.value[0]!.set(world.lamp);

  const { geometry, distances, size } = buildPart(spec.path);
  const glass = createGlass(createStudio(eye.renderer).sharp, backdrop, distances);
  glass.uniforms.uTint.value.set(world.glass);
  const body = new THREE.Mesh(geometry, glass);
  const shadow = createShadow(body, glass);
  scene.add(body, shadow.mesh);
  const piece: Loose = { spec, size, slot, body, spin: new THREE.Vector2(), velocity: new THREE.Vector2(), lift: 0, prism: prismOf(world.glass) };
  const kaleidoscope = createKaleidoscope(backdrop, eye);

  const pointer = new THREE.Vector2();
  const lean = new THREE.Vector2();
  let hovered = false;
  let held = false;
  let previous = { x: 0, y: 0 };
  let running = false;
  /** When something last asked for a frame, and whether this one is the finer picture drawn once all is still. */
  let woken = 0;
  let resting = false;
  let last = 0;

  function pose(delta: number): boolean {
    chapters.forEach((chapter, i) => {
      backdrop.uTops.value[i] = chapter.getBoundingClientRect().top;
    });
    eye.continuePaper();
    const box = slot.getBoundingClientRect();
    if (world.lamp) backdrop.uSpots.value[0]!.set(box.left + box.width / 2, box.top + box.height / 2, Math.min(view.height, Math.max(box.width, box.height)) * 0.5);

    const { position, rotation, scale } = stand(piece, eye, lean, reduced.matches);
    const reach = Math.max(size.x, size.y) * scale;
    body.visible = shadow.mesh.visible = Math.abs(position.y) < view.height / 2 + reach;
    if (!body.visible) piece.lift = 0;
    let moving = body.visible && swing(piece, hovered, held, delta);
    hold(piece, position, rotation, scale);
    // The glass clears as its kaleidoscope opens, or every color in it would turn into the glass's own.
    glass.uniforms.uReach.value = DEPTH * (world.lamp ? 2.6 : 1.6) * (1 + piece.lift * 1.6);
    shadow.follow(backdrop.uPaperZ.value, Math.hypot(size.x, size.y) * scale * 1.15);
    if (kaleidoscope(piece, 1, hovered || held ? previous : null, delta, reduced.matches)) moving = true;
    return moving;
  }

  function frame(now: number) {
    const elapsed = Math.max(0, now - last);
    const delta = Math.min(elapsed / 1000, 0.05);
    last = now;
    eye.pace(elapsed);
    const goal = reduced.matches ? { x: 0, y: 0 } : pointer;
    lean.x += (goal.x - lean.x) * (1 - Math.exp(-delta * 4));
    lean.y += (goal.y - lean.y) * (1 - Math.exp(-delta * 4));
    const leaning = Math.abs(goal.x - lean.x) + Math.abs(goal.y - lean.y) > 0.002;
    const moving = pose(delta) || leaning || held;
    const done = eye.draw(scene, resting);
    resting = !moving && now - woken > 150;
    if (resting && done) resting = running = false;
    else requestAnimationFrame(frame);
  }
  function wake() {
    woken = performance.now();
    if (running) return;
    running = true;
    last = woken;
    requestAnimationFrame(frame);
  }

  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  function over(event: PointerEvent): boolean {
    if (!body.visible || (event.target instanceof Element && event.target.closest('a,button,input,select,textarea,label,[data-solid]'))) return false;
    ray.setFromCamera(cursor.set((event.clientX / view.width) * 2 - 1, 1 - (event.clientY / view.height) * 2), camera);
    return ray.intersectObject(body, false).length > 0;
  }

  // A finger scrolls the page, so only a mouse or a pen turns the glass.
  window.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    pointer.set((event.clientX / view.width) * 2 - 1, (event.clientY / view.height) * 2 - 1);
    if (held) turn(piece, event.clientX - previous.x, event.clientY - previous.y);
    else html.classList.toggle('can-grab', (hovered = over(event)));
    previous = { x: event.clientX, y: event.clientY };
    wake();
  }, { passive: true });
  window.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.pointerType === 'touch' || !over(event)) return;
    held = true;
    previous = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    html.classList.add('is-grabbing');
    wake();
  });
  const release = () => {
    held = false;
    html.classList.remove('is-grabbing');
    wake();
  };
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, release);
  window.addEventListener('scroll', () => {
    // The page moved under the pointer: the next move says what is there now.
    hovered = false;
    wake();
  }, { passive: true });
  const resize = () => {
    eye.resize();
    wake();
  };
  window.addEventListener('resize', resize);
  new ResizeObserver(wake).observe(document.body);
  reduced.addEventListener('change', wake);
  canvas.addEventListener('webglcontextlost', () => html.classList.remove('gl', 'has-gl'));
  resize();
  html.classList.add('gl');
}
