import * as THREE from 'three';
import { live, onCardChange } from '../live/card';
import { mix, type SectionId } from '../live/palette';
import { createCard } from './card';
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
  /** Rotation added by the visitor's hand, and its speed. */
  spin: THREE.Vector2;
  velocity: THREE.Vector2;
  lift: number;
}

/** How the R comes together: when each piece sets off and how long it takes, in shares of the whole build. */
const STAGGER = 0.2;
const FLIGHT = 0.28;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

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
  const pin = finale.parentElement!;
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-section]')].slice(0, MAX_STOPS);
  const card = createCard(scene, studio);

  const pieces: Piece[] = PARTS.map((spec) => {
    const part = buildPart(spec);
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

  /** How much of the R is built, from 0 to 1. It trails the scroll a little, so jumping to the end still shows it being built. */
  let built = 0;
  function build(delta: number) {
    const track = closingSection.getBoundingClientRect();
    if (track.top > view.height) {
      built = 0;
      return false;
    }
    if (reduced.matches) {
      built = 1;
      return false;
    }
    // The first piece rides in with the section; the last one lands just before the section lets go.
    const lead = view.height * 0.45;
    const pinned = track.height - pin.offsetHeight;
    const goal = clamp((lead - track.top) / (lead + pinned * 0.93));
    built += (goal - built) * (1 - Math.exp(-delta * 5));
    if (Math.abs(goal - built) < 0.0005) built = goal;
    return built !== goal;
  }

  /** Where a piece waits before its turn, relative to its place in the R: off screen, on a side with no text. */
  function offstage(piece: Piece, home: THREE.Vector3, box: DOMRect, scale: number) {
    const reach = Math.hypot(piece.size.x, piece.size.y) * scale * 0.75;
    const left = -view.width / 2 - reach - home.x;
    switch (piece.spec.id) {
      case 'bowl':
        return new THREE.Vector3(scale * 40, scale * -70, scale * 120);
      case 'cap':
        return new THREE.Vector3(left, scale * 120, scale * 160);
      case 'stem':
        return new THREE.Vector3(left, scale * -160, scale * 160);
      case 'leg':
        // On a phone the text is below the R, so the last piece comes from the right.
        return box.width > view.width * 0.7
          ? new THREE.Vector3(view.width / 2 + reach - home.x, scale * 60, scale * 160)
          : new THREE.Vector3(scale * 60, -view.height / 2 - reach - home.y, scale * 160);
    }
  }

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
  function pose(delta: number) {
    const { height, width } = view;
    const finaleBox = finale.getBoundingClientRect();
    const closing = finaleBox.top < height * 1.05;
    let moving = build(delta);
    // Once the four are in place, they turn to the reader and their colors run together.
    const joined = ease(clamp((built - 0.84) / 0.16));

    for (const [order, piece] of pieces.entries()) {
      const { spec, body } = piece;
      let position: THREE.Vector3;
      let rotation: THREE.Quaternion;
      let scale: number;
      let at = spec.tint;
      let shine = spec.tint < 0.5 ? 1.5 : 0.9;
      let waiting = false;

      if (closing) {
        // The pieces come back in the order of their cases, posed and colored as they were there.
        const arrived = ease(clamp((built - order * STAGGER) / FLIGHT));
        waiting = arrived === 0 && order > 0;
        scale = Math.min(finaleBox.width / 430, finaleBox.height / 580);
        euler.set(-0.26 + lean.y * 0.1, lerp(-0.34, 0.42, ease(built)) + lean.x * 0.16, 0.05);
        const whole = assembled(piece, finaleBox, scale, euler);
        const away = offstage(piece, whole.position, finaleBox, scale).multiplyScalar(1 - arrived);
        position = whole.position.add(away);
        rotation = new THREE.Quaternion().setFromEuler(euler.set(spec.rest[0], spec.rest[1], spec.rest[2])).slerp(whole.rotation, arrived);
        // The darkest glass is lightened a little to show against this ground. The finished monogram carries the gradient from top to bottom.
        at = lerp(Math.min(spec.tint, 0.78), (piece.center.y / 512) * 0.42, joined);
        shine = lerp(spec.tint < 0.5 ? 1.5 : 2.6, 2.4, joined) + Math.sin(joined * Math.PI) * 1.6;
      } else {
        const slot = piece.slot?.getBoundingClientRect();
        if (!slot) continue;
        const travel = clamp((height - slot.top) / (height + slot.height));
        const twist = reduced.matches ? 0 : (0.5 - travel) * 1.5;
        rotation = new THREE.Quaternion().setFromEuler(euler.set(spec.rest[0] + twist * 0.3 + lean.y * 0.12, spec.rest[1] + twist + lean.x * 0.2, spec.rest[2]));
        position = place(slot.left + slot.width / 2, slot.top + slot.height / 2);
        scale = Math.min(slot.width / (piece.size.x + 110), slot.height / (piece.size.y + 110));
      }

      const reach = Math.max(piece.size.x, piece.size.y) * scale;
      const shown = !waiting && Math.abs(position.y) < height / 2 + reach && Math.abs(position.x) < width / 2 + reach;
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
  function pick(event: PointerEvent): Piece | 'card' | null {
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
    const over = pick(event);
    // Touch turns the card; everything else on a phone is for scrolling.
    if (!over || (event.pointerType === 'touch' && over !== 'card')) return;
    dragging = over;
    travelled = 0;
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
