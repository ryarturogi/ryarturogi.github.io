import * as THREE from 'three';
import { live, onCardChange } from '../live/card';
import { mix, type SectionId } from '../live/palette';
import { createCard } from './card';
import { createDock, DOCK_LAYER, DOCK_TURN, gradientAt } from './dock';
import { buildInclusions, buildPart } from './geometry';
import { createGlass, createGlassShadow, createGround, createStudio, GLASS_THICKNESS, MAX_STOPS, type Glass } from './materials';
import { LOGO_CENTER, PARTS, type PartSpec } from './parts';

/**
 * One fixed canvas behind the whole page. The camera is set so that one world
 * unit at z = 0 is one CSS pixel, so every piece can follow an element in the
 * document: the CSS owns the layout, the scene only draws it.
 */
const FOV = 24;
/** Gap between the pieces and the paper; smaller screens get smaller pieces and a closer paper. */
const PAPER_GAP = 120;
const LIGHT = new THREE.Vector3(-0.5, 0.62, 1).normalize();

interface Piece {
  spec: PartSpec;
  body: THREE.Mesh;
  glass: Glass;
  shadow: ReturnType<typeof createGlassShadow>;
  center: THREE.Vector2;
  size: THREE.Vector2;
  slot: HTMLElement | null;
  /** From its place beside the case (0) to its place in the corner R (1). */
  flight: number;
  /** Rotation added by the visitor's hand, and its speed. */
  spin: THREE.Vector2;
  velocity: THREE.Vector2;
  lift: number;
}

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
/** Progress of a stretch that starts at `from` and ends at `to`. */
const during = (t: number, from: number, to: number) => ease(clamp((t - from) / (to - from)));
/** Seconds the corner R takes to become the large one. */
const GATHER = 1.7;

export function startStage(canvas: HTMLCanvasElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const studio = createStudio(renderer);
  scene.environment = studio;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 9000);

  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.castShadow = true;
  // Three filters lights by layer too, and the corner R is lit by the same sun.
  sun.layers.enable(DOCK_LAYER);
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 16;
  sun.shadow.blurSamples = 25;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  const ground = createGround();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.4 }));
  paper.receiveShadow = true;
  scene.add(ground, paper);

  const finale = document.querySelector<HTMLElement>('[data-stage="finale"]')!;
  const closingSection = finale.closest<HTMLElement>('[data-section]')!;
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-section]')].slice(0, MAX_STOPS);
  const card = createCard(scene, studio);

  const parts = PARTS.map((spec) => ({ spec, ...buildPart(spec) }));
  const dock = createDock(scene, studio, parts);
  const pieces: Piece[] = parts.map(({ spec, ...part }) => {
    const glass = createGlass(studio);
    const body = new THREE.Mesh(part.geometry, glass.material);
    if (spec.id === 'bowl') body.add(buildInclusions(part));
    const shadow = createGlassShadow(spec.path, {
      x: part.center.x - part.size.x / 2,
      y: part.center.y - part.size.y / 2,
      w: part.size.x,
      h: part.size.y,
    });
    scene.add(body, shadow);
    return {
      spec,
      body,
      glass,
      shadow,
      center: part.center,
      size: part.size,
      slot: document.querySelector<HTMLElement>(`[data-slot="${spec.id}"]`),
      flight: 0,
      spin: new THREE.Vector2(),
      velocity: new THREE.Vector2(),
      lift: 0,
    };
  });

  const view = { width: 0, height: 0, distance: 1 };
  let ratio = 1;
  let paperZ = -PAPER_GAP;
  const pointer = new THREE.Vector2(0, 0);
  const lean = new THREE.Vector2(0, 0);
  let hovered: Piece | null = null;
  let nearCard = false;
  let dragging: Piece | 'card' | null = null;
  let running = false;
  let last = 0;

  const place = (x: number, y: number) => new THREE.Vector3(x - view.width / 2, view.height / 2 - y, 0);

  /** Pose of a piece inside the assembled monogram. */
  function assembled(piece: Piece, box: DOMRect, unit: number, turn: THREE.Euler) {
    const rotation = new THREE.Quaternion().setFromEuler(turn);
    const offset = new THREE.Vector3(piece.center.x - LOGO_CENTER[0], LOGO_CENTER[1] - piece.center.y, 0)
      .multiplyScalar(unit)
      .applyQuaternion(rotation);
    return { position: place(box.left + box.width / 2, box.top + box.height / 2).add(offset), rotation };
  }

  function repaint() {
    const { palette } = live;
    dock.repaint();
    chapters.forEach((chapter, i) => {
      (ground.material.uniforms['uColors']!.value as THREE.Color[])[i]!.set(palette.sections[chapter.dataset['section'] as SectionId].ground);
    });
    paper.material.color.set(palette.deep);
    wake();
  }

  function resize() {
    const width = (view.width = document.documentElement.clientWidth);
    const height = (view.height = window.innerHeight);
    ratio = Math.min(window.devicePixelRatio || 1, width < 760 ? 1.5 : 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const distance = (view.distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.position.set(0, 0, distance);
    camera.near = distance * 0.3;
    camera.far = distance * 1.5;
    camera.updateProjectionMatrix();
    paperZ = -PAPER_GAP * clamp(width / 1240, 0.6, 1);
    paper.position.z = paperZ;
    const spread = 1 - paperZ / distance + 0.02;
    paper.scale.set(width * spread * 1.5, height * spread * 1.5, 1);
    (ground.material.uniforms['uSize']!.value as THREE.Vector2).set(width, height);
    const reach = Math.max(width, height) * 0.72;
    sun.position.copy(LIGHT).multiplyScalar(1600);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 200, far: 3200 });
    sun.shadow.camera.updateProjectionMatrix();
    dock.resize();
    wake();
  }

  function layGround() {
    const tops = ground.material.uniforms['uTops']!.value as number[];
    chapters.forEach((chapter, i) => {
      tops[i] = chapter.getBoundingClientRect().top;
    });
    const slot = card.slot.getBoundingClientRect();
    (ground.material.uniforms['uPool']!.value as THREE.Vector3).set(slot.left + slot.width * 0.42, slot.top + slot.height * 0.36, view.height * 0.62);
  }

  const euler = new THREE.Euler();
  const hand = new THREE.Quaternion();
  const tint = new THREE.Color();
  const finalTurn = new THREE.Euler();
  /** 0 while the R lives in the corner, 1 once it stands in the last section. It runs on time, not on scroll. */
  let gathered = 0;
  function pose(delta: number) {
    const { height, width } = view;
    const finaleBox = finale.getBoundingClientRect();
    const dockBox = dock.element.getBoundingClientRect();
    const narrow = finaleBox.width > width * 0.7;
    const finalScale = Math.min(finaleBox.width / 430, finaleBox.height / 580);
    finalTurn.set(-0.26 + lean.y * 0.1, 0.42 + lean.x * 0.16, 0.05);

    const gathering = closingSection.getBoundingClientRect().top < height * 0.3 ? 1 : 0;
    const step = reduced.matches ? 1 : delta / GATHER;
    gathered = gathering ? Math.min(1, gathered + step) : Math.max(0, gathered - step * 1.4);
    let moving = gathered !== gathering;
    dock.element.toggleAttribute('data-away', gathered > 0.3);
    const landed: number[] = [];

    for (const [order, piece] of pieces.entries()) {
      const { spec, body } = piece;
      const slot = piece.slot?.getBoundingClientRect();
      if (!slot) continue;
      const middle = slot.top + slot.height / 2;

      // As its case scrolls away, the piece leaves for the corner.
      const goal = reduced.matches ? Number(middle < 0) : clamp((height * 0.2 - middle) / (height * 0.4));
      piece.flight = reduced.matches ? goal : piece.flight + (goal - piece.flight) * (1 - Math.exp(-delta * 6));
      if (Math.abs(goal - piece.flight) < 0.002) piece.flight = goal;
      else moving = true;
      const { flight } = piece;
      const large = during(gathered, order * 0.12, order * 0.12 + 0.64);
      landed.push(large > 0 ? 0 : during(flight, 0.7, 1));

      // Beside its case.
      const travel = clamp((height - slot.top) / (height + slot.height));
      const twist = reduced.matches ? 0 : (0.5 - travel) * 1.5;
      const rotation = new THREE.Quaternion().setFromEuler(euler.set(spec.rest[0] + twist * 0.3 + lean.y * 0.12, spec.rest[1] + twist + lean.x * 0.2, spec.rest[2]));
      const position = place(slot.left + slot.width / 2, middle);
      let scale = Math.min(slot.width / (piece.size.x + 110), slot.height / (piece.size.y + 110));
      let at = spec.tint;
      let shine = spec.tint < 0.5 ? 1.5 : 0.9;

      if (flight > 0) {
        // It moves to the edge first, so it passes beside the text and not behind it.
        const corner = assembled(piece, dockBox, dock.unit, DOCK_TURN);
        position.x = lerp(position.x, corner.position.x, during(flight, 0, 0.6));
        position.y = lerp(position.y, corner.position.y, during(flight, 0.1, 1));
        rotation.slerp(corner.rotation, ease(flight));
        scale = lerp(scale, dock.unit, during(flight, 0, 0.75));
        position.x += Math.sin(flight * Math.PI) * piece.size.x * scale * 0.55;
        at = lerp(at, gradientAt(piece.center.y), ease(flight));
        shine = lerp(shine, 2.4, ease(flight));
      }
      if (large > 0) {
        // Out of the corner and into the large R, small until it is clear of the text.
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
      body.visible = piece.shadow.visible = shown;
      if (!shown) continue;

      const wantsLift = hovered === piece || dragging === piece ? 1 : 0;
      piece.lift += (wantsLift - piece.lift) * (1 - Math.exp(-delta * 9));
      if (dragging !== piece) {
        piece.velocity.addScaledVector(piece.spin, -46 * delta).multiplyScalar(Math.exp(-delta * 6.5));
        piece.spin.addScaledVector(piece.velocity, delta);
      }
      if (Math.abs(wantsLift - piece.lift) > 0.002 || piece.spin.lengthSq() > 1e-6 || piece.velocity.lengthSq() > 1e-5) moving = true;

      hand.setFromEuler(euler.set(piece.spin.y, piece.spin.x, 0));
      position.z += piece.lift * 46;
      body.position.copy(position);
      body.quaternion.copy(hand.multiply(rotation));
      body.scale.setScalar(scale);

      tint.set(mix(live.palette.from, live.palette.to, at));
      const { material, glow } = piece.glass;
      material.attenuationColor.copy(tint);
      material.attenuationDistance = GLASS_THICKNESS * scale * 0.75;
      glow.copy(tint).multiplyScalar(shine);

      (piece.shadow.material.uniforms['uTint']!.value as THREE.Color).copy(tint);
      const drop = (position.z - paperZ) / LIGHT.z;
      piece.shadow.position.set(position.x - LIGHT.x * drop, position.y - LIGHT.y * drop, paperZ + 1);
      const turned = new THREE.Euler().setFromQuaternion(body.quaternion, 'ZYX');
      piece.shadow.rotation.z = turned.z;
      piece.shadow.scale.set(scale * Math.max(0.35, Math.cos(turned.y)), scale * Math.max(0.35, Math.cos(turned.x)), 1);
    }
    if (dock.update(delta, landed)) moving = true;
    return moving;
  }

  let slow = 0;
  function frame(now: number) {
    const elapsed = now - last;
    const delta = Math.min(elapsed / 1000, 0.05);
    last = now;

    // Drop resolution before dropping frames.
    if (elapsed > 26 && elapsed < 200) slow++;
    else slow = Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.25);
      renderer.setPixelRatio(ratio);
      slow = 0;
    }

    const goalX = reduced.matches ? 0 : pointer.x;
    const goalY = reduced.matches ? 0 : pointer.y;
    lean.x += (goalX - lean.x) * (1 - Math.exp(-delta * 4));
    lean.y += (goalY - lean.y) * (1 - Math.exp(-delta * 4));
    let moving = Math.abs(goalX - lean.x) + Math.abs(goalY - lean.y) > 0.002 || dragging !== null;

    layGround();
    if (pose(delta)) moving = true;
    if (card.update(delta, view, lean, dragging === 'card', nearCard)) moving = true;
    dock.draw(renderer);
    renderer.render(scene, camera);

    if (moving) requestAnimationFrame(frame);
    else running = false;
  }

  function wake() {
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

  const html = document.documentElement;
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
        dragging.spin.x += dx * 0.009;
        dragging.spin.y += dy * 0.009;
        dragging.velocity.set(dx * 0.5, dy * 0.5);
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
    const section = over && over !== 'card' ? over.slot?.closest<HTMLElement>('[data-section]') : null;
    if (section) location.hash = section.id;
  });

  dock.onWake(wake);
  window.addEventListener('scroll', wake, { passive: true });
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
}
