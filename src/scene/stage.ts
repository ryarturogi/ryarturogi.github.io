import * as THREE from 'three';
import { live, onCardChange } from '../live/card';
import { map as menu } from '../live/map';
import { prismOf, WORLDS, type CaseId, type SectionId } from '../live/palette';
import { tableOf, type TableId } from '../live/table';
import { createKaleidoscope, hold, stand, swing, turn, type Loose } from './beside';
import { createCard } from './card';
import { createDock } from './dock';
import { createEye } from './eye';
import { createMap } from './map';
import { buildPart } from './geometry';
import { createBackdrop, createGlass, createGround, createShadow, createStudio, MAX_SPOTS, MAX_STOPS, SUN, type Glass, type Shadow } from './optics';
import { DEPTH, DOCK_TURN, PARTS, RG_CENTER, RG_LEAN, RG_SIZE, RG_TURN } from './parts';
import { createWash, layTables, reachOn, settle, type Stand, type Table } from './wash';

/** One fixed canvas behind the whole home page. */
interface Piece extends Stand, Loose {
  glass: Glass;
  shadow: Shadow;
  center: THREE.Vector2;
  /** The colors of its case. The glass keeps its own all the way to the finished RG. */
  world: (typeof WORLDS)[CaseId];
  /** From its place beside the case (0) to its place in the corner RG (1). */
  flight: number;
  id: CaseId;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
/** Progress of a stretch that starts at `from` and ends at `to`. */
const during = (t: number, from: number, to: number) => ease(clamp((t - from) / (to - from)));
/** Seconds the corner RG takes to become the large one. */
const GATHER = 1.7;
/** How long each piece waits for the one before it, as a share of that time. */
const STAGGER = 0.36 / (PARTS.length - 1);

const worldOf = (element: Element) => WORLDS[element.closest<HTMLElement>('[data-section]')!.dataset['section'] as CaseId] as (typeof WORLDS)[CaseId] | undefined;

export function startStage(canvas: HTMLCanvasElement) {
  const html = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const backdrop = createBackdrop();
  const eye = createEye(canvas, backdrop);
  const { renderer, camera, view, place, onScreen } = eye;

  const scene = new THREE.Scene();
  const studio = createStudio(renderer);

  // Only the metal mark on the back of the card needs it; the glass finds its own light.
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.copy(SUN);
  scene.add(sun);

  scene.add(createGround(backdrop));

  const finale = document.querySelector<HTMLElement>('[data-stage="finale"]')!;
  const closingSection = finale.closest<HTMLElement>('[data-section]')!;
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-section]')].slice(0, MAX_STOPS);
  /** Only the cases on dark paper have a lamp. */
  const lit = [...document.querySelectorAll<HTMLElement>('[data-slot]')].filter((slot) => worldOf(slot)?.lamp).slice(-MAX_SPOTS);
  /** The words of the last section, which take the ink of the paper under them. */
  const words = [...closingSection.querySelectorAll<HTMLElement>('h2, a, button, .sign')];
  const wash = createWash(backdrop);
  let tables: Record<TableId, Table>;
  const card = createCard(scene, studio, backdrop);

  const parts = PARTS.map((spec) => {
    const slot = document.querySelector<HTMLElement>(`[data-slot="${spec.id}"]`)!;
    const world = worldOf(slot)!;
    const part = buildPart(spec.path);
    part.center.add(new THREE.Vector2(...spec.apart));
    const id = slot.closest<HTMLElement>('[data-section]')!.dataset['section'] as CaseId;
    return { id, spec, slot, world, tint: world.glass, ...part };
  });
  const dock = createDock(scene, studio.sharp, parts);
  const map = createMap(studio.sharp, backdrop, parts);
  /** What the page's scene looked like when the menu took the canvas. It lies under the page meanwhile. */
  const photo = document.querySelector<HTMLCanvasElement>('[data-still]')!;
  const pieces: Piece[] = parts.map(({ id, spec, slot, world, tint, ...part }) => {
    const glass = createGlass(studio.sharp, backdrop, part.distances);
    glass.uniforms.uTint.value.set(tint);
    const body = new THREE.Mesh(part.geometry, glass);
    const shadow = createShadow(body, glass);
    scene.add(body, shadow.mesh);
    return {
      id,
      spec,
      own: 0,
      dark: 0,
      body,
      glass,
      shadow,
      center: part.center,
      size: part.size,
      slot,
      world,
      flight: 0,
      spin: new THREE.Vector2(),
      velocity: new THREE.Vector2(),
      lift: 0,
      prism: prismOf(tint),
    };
  });

  const pointer = new THREE.Vector2(0, 0);
  const lean = new THREE.Vector2(0, 0);
  let hovered: Piece | null = null;
  let nearCard = false;
  let dragging: Piece | 'card' | null = null;
  let running = false;
  /** When something last asked for a frame, and whether this one is the finer picture drawn once all is still. */
  let woken = 0;
  let resting = false;
  let last = 0;

  /** Pose of a piece inside the assembled monogram. */
  function assembled(piece: Piece, box: DOMRect, unit: number, turn: THREE.Euler) {
    const rotation = new THREE.Quaternion().setFromEuler(turn);
    const offset = new THREE.Vector3(piece.center.x - RG_CENTER[0], RG_CENTER[1] - piece.center.y, 0)
      .multiplyScalar(unit)
      .applyQuaternion(rotation);
    return { position: place(box.left + box.width / 2, box.top + box.height / 2).add(offset), rotation };
  }

  /** The case in the middle of the screen, or green between them. */
  function reading(): TableId {
    const middle = window.innerHeight / 2;
    return tableOf(chapters.find((chapter) => {
      const { top, bottom } = chapter.getBoundingClientRect();
      return top <= middle && bottom > middle;
    })?.dataset['section']);
  }

  function repaint() {
    const { palette } = live;
    tables = layTables(palette, closingSection.dataset['section'] as SectionId);
    wash.lay(tables.contact);
    dock.repaint(tables[reading()]);
    chapters.forEach((chapter, i) => {
      backdrop.uColors.value[i]!.set(palette.sections[chapter.dataset['section'] as SectionId].ground);
    });
    lit.forEach((slot, i) => backdrop.uSpotColors.value[i]!.set(worldOf(slot)!.lamp!));
    wake();
  }

  function resize() {
    eye.resize();
    dock.resize();
    if (map.busy) photograph();
    wake();
  }

  function layGround() {
    chapters.forEach((chapter, i) => {
      backdrop.uTops.value[i] = chapter.getBoundingClientRect().top;
    });
    eye.continuePaper();
    // Dark paper gets a lamp behind its piece, the way dark-field photographs light glass.
    lit.forEach((slot, i) => {
      const box = slot.getBoundingClientRect();
      backdrop.uSpots.value[i]!.set(box.left + box.width / 2, box.top + box.height / 2, Math.min(view.height, Math.max(box.width, box.height)) * 0.5);
    });
    const box = finale.getBoundingClientRect();
    backdrop.uLamp.value.set(box.left + box.width / 2, box.top + box.height / 2, Math.max(box.height, box.width) * 0.92, closingSection.getBoundingClientRect().top);
  }

  let source: readonly [number, number] = [0, 0];
  /** The last section is green until a piece of the finished letters is pointed at. Then the paper of its case grows out of it. */
  function pour(delta: number, still: boolean): boolean {
    const { top } = closingSection.getBoundingClientRect();
    const chosen = gathered === 1 ? hovered : null;
    if (chosen) source = onScreen(chosen.body.position);
    const moving = wash.want(tables[chosen?.id ?? 'contact'], source, delta, still, top);
    wash.dress(words, top);
    return moving;
  }

  const kaleidoscope = createKaleidoscope(backdrop, eye);
  /** Opens the kaleidoscope behind the piece that is up, only beside its case: the finished letters are read whole. One piece has to come down before the next one gets it. */
  function shine(delta: number): boolean {
    const piece = pieces.reduce((a, b) => (b.lift > a.lift ? b : a));
    return kaleidoscope(piece, clamp(1 - gathered * 4), hovered === piece || dragging === piece ? previous : null, delta, reduced.matches);
  }

  const finalTurn = new THREE.Euler();
  const dockTurn = new THREE.Euler(...DOCK_TURN);
  /** 0 while the RG lives in the corner, 1 once it stands in the last section. It runs on time, not on scroll. */
  let gathered = 0;
  let landed: number[] = PARTS.map(() => 0);
  /** `settled` puts every piece where it was going, for a page that was moved out of sight. */
  function pose(delta: number, settled = false) {
    const { height, width } = view;
    const finaleBox = finale.getBoundingClientRect();
    const dockBox = dock.element.getBoundingClientRect();
    const narrow = finaleBox.width > width * 0.7;
    const finalScale = Math.min(finaleBox.width / (RG_SIZE[0] + 58), finaleBox.height / (RG_SIZE[1] + 68));
    finalTurn.set(RG_TURN[0] + lean.y * RG_LEAN[0], RG_TURN[1] + lean.x * RG_LEAN[1], RG_TURN[2]);

    const gathering = closingSection.getBoundingClientRect().top < height * 0.3 ? 1 : 0;
    const still = reduced.matches || settled;
    const step = reduced.matches ? 1 : delta / GATHER;
    gathered = gathering ? Math.min(1, gathered + step) : Math.max(0, gathered - step * 1.4);
    let moving = gathered !== gathering;
    dock.button.toggleAttribute('data-away', gathered > 0.3);
    landed = [];
    if (pour(delta, still)) moving = true;
    const { top } = closingSection.getBoundingClientRect();

    for (const [order, piece] of pieces.entries()) {
      const { body } = piece;
      const slot = piece.slot.getBoundingClientRect();
      const middle = slot.top + slot.height / 2;

      // As its case scrolls away, the piece leaves for the corner.
      const goal = reduced.matches ? Number(middle < 0) : clamp((height * 0.2 - middle) / (height * 0.4));
      piece.flight = still ? goal : piece.flight + (goal - piece.flight) * (1 - Math.exp(-delta * 6));
      if (Math.abs(goal - piece.flight) < 0.002) piece.flight = goal;
      else moving = true;
      const { flight } = piece;
      const large = during(gathered, order * STAGGER, order * STAGGER + 0.64);
      landed.push(large > 0 ? 0 : during(flight, 0.7, 1));

      // Beside its case.
      const { position, rotation, scale: own } = stand(piece, eye, lean, reduced.matches);
      let scale = own;

      if (flight > 0) {
        // It moves to the edge first, so it passes beside the text and not behind it.
        const corner = assembled(piece, dockBox, dock.unit, dockTurn);
        position.x = lerp(position.x, corner.position.x, during(flight, 0, 0.6));
        position.y = lerp(position.y, corner.position.y, during(flight, 0.1, 1));
        rotation.slerp(corner.rotation, ease(flight));
        scale = lerp(scale, dock.unit, during(flight, 0, 0.75));
        position.x += Math.sin(flight * Math.PI) * piece.size.x * scale * 0.55;
      }
      if (large > 0) {
        // Out of the corner and into the large RG, small until it is clear of the text.
        const whole = assembled(piece, finaleBox, finalScale, finalTurn);
        position.x = lerp(position.x, whole.position.x, narrow ? during(large, 0.35, 1) : during(large, 0, 0.8));
        position.y = lerp(position.y, whole.position.y, narrow ? during(large, 0, 0.65) : during(large, 0.35, 1));
        position.z = Math.sin(large * Math.PI) * finalScale * 140;
        rotation.slerp(whole.rotation, large);
        scale = lerp(scale, finalScale, during(large, 0.35, 1));
      }

      const hidden = flight === 1 && large === 0;
      const reach = Math.max(piece.size.x, piece.size.y) * scale;
      const shown = !hidden && Math.abs(position.y) < height / 2 + reach && Math.abs(position.x) < width / 2 + reach;
      body.visible = piece.shadow.mesh.visible = shown;
      if (!shown) {
        // Off screen nothing is held up, or it would keep the kaleidoscope from the next piece.
        piece.lift = 0;
        continue;
      }

      if (swing(piece, hovered === piece, dragging === piece, delta)) moving = true;
      hold(piece, position, rotation, scale);

      // The glass clears as its kaleidoscope opens, or every color in it would turn into the glass's own.
      piece.glass.uniforms.uReach.value = lerp(DEPTH * (piece.world.lamp ? 2.6 : 1.6), reachOn(piece), flight) * (1 + piece.lift * (1 - flight) * 1.6);
      if (large > 0) {
        if (settle(piece, piece.glass, piece.shadow, wash.at(...onScreen(position), top), delta, still, large)) moving = true;
      } else {
        piece.glass.uniforms.uWhite.value = 0;
        piece.shadow.alone();
      }
      piece.shadow.follow(backdrop.uPaperZ.value, Math.hypot(piece.size.x, piece.size.y) * scale * 1.15);
    }
    if (shine(delta)) moving = true;
    if (dock.update(delta, landed, tables[reading()], still)) moving = true;
    return moving;
  }

  /** Draws the page's scene once and leaves the picture under the page, so the canvas is free for the menu. */
  function photograph() {
    layGround();
    pose(0, true);
    card.update(0, view, lean, false, false);
    dock.draw(renderer);
    renderer.render(scene, camera);
    photo.width = canvas.width;
    photo.height = canvas.height;
    photo.getContext('2d')!.drawImage(canvas, 0, 0);
  }

  function frame(now: number) {
    // A frame can carry a time from before `wake`, and going back in time would hide the corner tile.
    const elapsed = Math.max(0, now - last);
    const delta = Math.min(elapsed / 1000, 0.05);
    last = now;

    eye.pace(elapsed);

    const goalX = reduced.matches ? 0 : pointer.x;
    const goalY = reduced.matches ? 0 : pointer.y;
    lean.x += (goalX - lean.x) * (1 - Math.exp(-delta * 4));
    lean.y += (goalY - lean.y) * (1 - Math.exp(-delta * 4));
    let moving = Math.abs(goalX - lean.x) + Math.abs(goalY - lean.y) > 0.002 || dragging !== null;

    if (map.busy) {
      const { button, element, unit } = dock;
      const open = map.update(delta, view, lean, { tile: button.getBoundingClientRect(), box: element.getBoundingClientRect(), unit, landed, table: dock.wash.table }, tables, canvas, reduced.matches);
      if (open) {
        eye.continuePaper(map.paper);
        renderer.render(map.scene, camera);
        requestAnimationFrame(frame);
        return;
      }
      html.classList.remove('map-open');
      canvas.style.clipPath = '';
      photo.width = photo.height = 0;
      moving = true;
    }

    layGround();
    if (pose(delta)) moving = true;
    if (card.update(delta, view, lean, dragging === 'card', nearCard)) moving = true;
    if (dock.draw(renderer)) moving = true;
    const done = eye.draw(scene, resting);
    resting = !moving && now - woken > 150;
    if (resting && done) resting = running = false;
    else requestAnimationFrame(frame);
  }

  function wake() {
    woken = performance.now();
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  const ray = new THREE.Raycaster();
  const cursor = new THREE.Vector2();
  function pick(event: MouseEvent): Piece | 'card' | null {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-card-face]')) return 'card';
    if (target?.closest('a,button,input,select,textarea,label,[data-solid]')) return null;
    cursor.set((event.clientX / view.width) * 2 - 1, 1 - (event.clientY / view.height) * 2);
    ray.setFromCamera(cursor, camera);
    const bodies: THREE.Object3D[] = pieces.filter((piece) => piece.body.visible).map((piece) => piece.body);
    if (card.group.visible) bodies.push(card.block);
    const hit = ray.intersectObjects(bodies, false)[0]?.object;
    if (hit === card.block) return 'card';
    return pieces.find((piece) => piece.body === hit) ?? null;
  }

  let previous = { x: 0, y: 0 };
  let travelled = 0;
  window.addEventListener('pointermove', (event) => {
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    previous = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== 'touch') pointer.set((event.clientX / view.width) * 2 - 1, (event.clientY / view.height) * 2 - 1);
    if (dragging) {
      travelled += Math.abs(dx) + Math.abs(dy);
      if (dragging === 'card') {
        if (travelled > 5) card.drag(dx, event.pointerType === 'touch' ? 0 : dy);
      } else {
        turn(dragging, dx, dy);
      }
    } else if (event.pointerType !== 'touch') {
      const over = pick(event);
      nearCard = over === 'card';
      hovered = over === 'card' ? null : over;
      html.classList.toggle('can-grab', over !== null);
    }
    wake();
  }, { passive: true });
  window.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    travelled = 0;
    const over = pick(event);
    // Touch turns the card; everything else on a phone is for scrolling.
    if (!over || (event.pointerType === 'touch' && over !== 'card')) return;
    dragging = over;
    previous = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== 'touch') {
      event.preventDefault();
      html.classList.add('is-grabbing');
    }
    wake();
  });
  const release = () => {
    if (dragging === 'card' && travelled > 5) card.release();
    dragging = null;
    html.classList.remove('is-grabbing');
    wake();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  // A click that was really a turn must not follow a link; a real one opens its line of code.
  live.host?.addEventListener('dragstart', (event) => event.preventDefault());
  live.host?.addEventListener('click', (event) => {
    if (travelled > 5) return event.preventDefault();
    const path = event.composedPath().filter((node): node is Element => node instanceof Element);
    if (path.some((node) => node.matches('a'))) return;
    const source = path.find((node) => node.hasAttribute('data-at'))?.getAttribute('data-at');
    if (source) live.host!.dispatchEvent(new CustomEvent('card-click', { detail: Number(source) }));
  });

  // A piece is also a way back to its case. A turn by hand is not a click.
  window.addEventListener('click', (event) => {
    if (travelled > 5) return;
    const over = pick(event);
    const section = over && over !== 'card' ? over.slot.closest<HTMLElement>('[data-section]') : null;
    if (section) location.hash = section.id;
  });

  dock.onWake(wake);
  window.addEventListener('scroll', () => {
    // The page moved under the pointer: the next move says what is there now.
    hovered = null;
    wake();
  }, { passive: true });
  window.addEventListener('resize', resize);
  new ResizeObserver(() => wake()).observe(document.body);
  reduced.addEventListener('change', wake);
  document.querySelector('[data-flip]')?.addEventListener('click', () => {
    card.flip(reduced.matches);
    wake();
  });
  canvas.addEventListener('webglcontextlost', () => html.classList.remove('gl', 'has-gl'));

  onCardChange(repaint);
  if (!reduced.matches && window.scrollY < window.innerHeight * 0.5) card.enter();
  resize();
  repaint();
  html.classList.add('gl');
  menu.use({
    open() {
      photograph();
      html.classList.add('map-open');
      map.open(dock.wash.table);
      // Now and not in the next frame: Safari reads the color once, when the menu covers the page.
      eye.continuePaper(map.paper);
      wake();
    },
    shut(done) {
      // The page may have been moved behind the menu.
      photograph();
      map.shut(done);
      wake();
    },
    dive(part, arrive, done) {
      map.dive(part, () => {
        arrive();
        photograph();
      }, done);
      wake();
    },
    at: (x, y) => map.at(x, y, view, camera),
    wake,
  });
}
