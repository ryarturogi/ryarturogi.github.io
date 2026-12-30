import type { PartId } from '../scene/parts';
import { dress, tableOf } from './table';

/**
 * The menu inside the corner RG. Everything here works on real links in a real
 * dialog; the 3D scene, when there is one, only decides how it opens, how it
 * closes and how a piece takes the reader to its case.
 */
export interface MapStage {
  open(): void;
  /** Folds the RG back into its corner. */
  shut(done: () => void): void;
  /** Flies through a piece. `arrive` moves the page while the glass still covers it. */
  dive(part: PartId, arrive: () => void, done: () => void): void;
  /** The piece at a point on the screen. */
  at(x: number, y: number): PartId | null;
  wake(): void;
}

const button = document.querySelector<HTMLButtonElement>('[data-dock]');
const dialog = document.querySelector<HTMLDialogElement>('[data-map]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...(dialog?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? [])];
const partOf = (element: Element | null | undefined) => (element?.closest('[data-map-part]')?.getAttribute('data-map-part') ?? null) as PartId | null;
const linkOf = (part: PartId) => links.find((link) => partOf(link) === part)!;

let stage: MapStage | null = null;
let hovered: PartId | null = null;
let focused: PartId | null = null;
/** Closed, or on its way out: no more input counts. */
let busy = true;

export const map = {
  button,
  dialog,
  linkOf,
  get active() {
    return busy ? null : (hovered ?? focused);
  },
  use(next: MapStage) {
    stage = next;
    // A reader can be faster than the scene.
    if (!busy) stage.open();
  },
};

function show() {
  if (!dialog) return;
  const active = map.active;
  dialog.toggleAttribute('data-choosing', active !== null);
  for (const element of dialog.querySelectorAll('[data-map-part]')) element.toggleAttribute('data-active', partOf(element) === active);
  // With the scene, the color comes as a wave and the words change when it reaches them.
  if (!stage) dress(dialog, active ? tableOf(linkOf(active).hash.slice(1)) : 'contact');
  stage?.wake();
}

function open() {
  if (!dialog || dialog.open) return;
  hovered = focused = null;
  busy = false;
  dialog.showModal();
  dialog.dataset['state'] = 'open';
  (links.find((link) => link.hasAttribute('aria-current')) ?? links[0])?.focus({ preventScroll: true });
  show();
  stage?.open();
}

function finish() {
  delete dialog!.dataset['state'];
  if (dialog!.open) dialog!.close();
}

function close() {
  if (busy) return;
  busy = true;
  show();
  dialog!.dataset['state'] = 'closing';
  if (stage) stage.shut(finish);
  else finish();
}

function go(link: HTMLAnchorElement) {
  if (busy) return;
  const section = document.getElementById(link.hash.slice(1))!;
  const arrive = () => {
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    section.scrollIntoView({ behavior: 'instant' });
  };
  const land = () => {
    finish();
    const heading = section.querySelector<HTMLElement>('h1, h2')!;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  };
  const part = partOf(link);
  busy = true;
  show();
  dialog!.dataset['state'] = 'leaving';
  if (stage && part && !reduced.matches) return stage.dive(part, arrive, land);
  arrive();
  if (!stage) return land();
  stage.shut(land);
}

button?.addEventListener('click', (event) => {
  // The button also opens the dialog by itself, for pages where this script never ran.
  event.preventDefault();
  open();
});

if (dialog) {
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  // A second Escape closes it without asking.
  dialog.addEventListener('close', () => {
    if (!busy) stage?.shut(() => {});
    busy = true;
    delete dialog.dataset['state'];
  });
  dialog.addEventListener('submit', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as Element;
    const link = target.closest('a');
    if (link && !links.includes(link)) return;
    if (!link && target.closest('button')) return;
    const part = partOf(target) ?? stage?.at(event.clientX, event.clientY);
    const chosen = link ?? (part ? linkOf(part) : null);
    if (!chosen) return;
    event.preventDefault();
    go(chosen);
  });
  dialog.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || busy) return;
    const target = event.target as Element;
    const over = partOf(target) ?? (target.closest('a, button') ? null : (stage?.at(event.clientX, event.clientY) ?? null));
    dialog.style.cursor = over ? 'pointer' : '';
    if (over === hovered) return;
    hovered = over;
    show();
  });
  dialog.addEventListener('pointerleave', () => {
    hovered = null;
    show();
  });
  dialog.addEventListener('focusin', (event) => {
    const target = event.target as Element;
    focused = target.matches(':focus-visible') ? partOf(target) : null;
    show();
  });
  // The page behind stays where it was, unless the menu itself needs to scroll.
  const hold = (event: Event) => {
    if (dialog.scrollHeight <= dialog.clientHeight) event.preventDefault();
  };
  dialog.addEventListener('wheel', hold, { passive: false });
  dialog.addEventListener('touchmove', hold, { passive: false });
  dialog.addEventListener('keydown', (event) => {
    if (['PageDown', 'PageUp', 'Home', 'End'].includes(event.key) || (event.key === ' ' && !(event.target instanceof HTMLButtonElement))) return hold(event);
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const from = links.indexOf(document.activeElement as HTMLAnchorElement);
    hovered = null;
    links[from < 0 ? 0 : (from + step + links.length) % links.length]!.focus();
  });
}

// Where the reader is: its piece is outlined, its name is on the tile, and the pieces behind the reader are set in place.
const label = button?.querySelector<HTMLElement>('[data-dock-name]');
const menu = label?.textContent ?? '';
const stops = links.map((link) => ({ link, section: document.getElementById(link.hash.slice(1))!, piece: button?.querySelector(`[data-piece="${partOf(link)}"]`) }));
const locate = () => {
  const middle = innerHeight / 2;
  for (const { link, section, piece } of stops) {
    const { top, bottom } = section.getBoundingClientRect();
    const here = top <= middle && bottom > middle;
    piece?.toggleAttribute('data-collected', bottom <= middle);
    piece?.toggleAttribute('data-here', here);
    if (here) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
    const name = section.id === 'top' ? menu : link.dataset['name']!;
    if (here && label && label.textContent !== name) label.textContent = name;
    if (here && button && !stage) dress(button, tableOf(section.id));
  }
};
if (dialog) {
  addEventListener('scroll', locate, { passive: true });
  addEventListener('resize', locate);
  locate();
}
