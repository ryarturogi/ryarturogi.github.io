import DOMPurify from 'dompurify';
import { DEFAULT_FROM, DEFAULT_TO, makePalette, paletteVars, type Palette } from './palette';
import { scoped } from './source';

/** The physical facts of the card, read back from whatever CSS is in the editor. */
export interface CardShape {
  width: number;
  height: number;
  radius: number;
  depth: number;
}

const host = document.querySelector<HTMLElement>('[data-card]');
const shadow = host?.shadowRoot ?? null;
const sheet = shadow?.querySelector<HTMLStyleElement>('style[data-user]') ?? null;
const root = shadow?.querySelector<HTMLElement>('[data-root]') ?? null;

export const live = {
  host,
  shadow,
  shape: { width: 340, height: 600, radius: 32, depth: 40 } as CardShape,
  palette: makePalette(DEFAULT_FROM, DEFAULT_TO) as Palette,
};

const listeners = new Set<() => void>();
export const onCardChange = (listener: () => void) => void listeners.add(listener);

/** Updates the card in place, so images don't reload and focus survives a keystroke. */
function morph(current: Node, next: Node) {
  const from = [...current.childNodes];
  const to = [...next.childNodes];
  to.forEach((node, i) => {
    const old = from[i];
    if (!old) return void current.appendChild(node);
    if (old.nodeType !== node.nodeType || old.nodeName !== node.nodeName) return void current.replaceChild(node, old);
    if (!(old instanceof Element) || !(node instanceof Element)) {
      if (old.nodeValue !== node.nodeValue) old.nodeValue = node.nodeValue;
      return;
    }
    for (const { name } of [...old.attributes]) if (!node.hasAttribute(name)) old.removeAttribute(name);
    for (const { name, value } of [...node.attributes]) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
    morph(old, node);
  });
  from.slice(to.length).forEach((node) => node.remove());
}

const painter = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
/** Any CSS color to hex; keeps the last good one while a value is half typed. */
function toHex(value: string, fallback: string): string {
  const color = value.trim();
  if (!painter || !color || !CSS.supports('color', color)) return fallback;
  painter.clearRect(0, 0, 1, 1);
  painter.fillStyle = color;
  painter.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = painter.getImageData(0, 0, 1, 1).data;
  return a! < 255 ? fallback : `#${[r, g, b].map((c) => c!.toString(16).padStart(2, '0')).join('')}`;
}

export function measure() {
  if (!host || !root) return;
  const style = getComputedStyle(host);
  const from = toHex(style.getPropertyValue('--from'), live.palette.from);
  const to = toHex(style.getPropertyValue('--to'), live.palette.to);
  if (from !== live.palette.from || to !== live.palette.to) {
    live.palette = makePalette(from, to);
    for (const [name, value] of Object.entries(paletteVars(live.palette))) document.documentElement.style.setProperty(name, value);
  }
  const card = root.firstElementChild;
  if (card instanceof HTMLElement && card.offsetWidth > 20 && card.offsetHeight > 20) {
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const corner = getComputedStyle(card).borderTopLeftRadius;
    const radius = corner.endsWith('%') ? (parseFloat(corner) / 100) * Math.min(width, height) : parseFloat(corner) || 0;
    const depth = parseFloat(style.getPropertyValue('--thickness'));
    live.shape = {
      width,
      height,
      radius: Math.min(radius, width / 2, height / 2),
      depth: Math.min(90, Math.max(4, Number.isFinite(depth) ? depth : 40)),
    };
  }
  listeners.forEach((listener) => listener());
}

/** Runs what the visitor wrote as markup and styles only: scripts and forms never reach the page. */
export function renderCard(html: string, css: string) {
  if (!root || !sheet) return;
  const clean = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'textarea', 'iframe', 'object', 'embed'],
  });
  if (!clean) return;
  for (const node of [...clean.childNodes]) if (!(node instanceof Element)) node.remove();
  const next = document.createElement('div');
  next.append(clean);
  for (const node of [...root.childNodes]) if (!(node instanceof Element)) node.remove();
  morph(root, next);
  const style = scoped(css);
  if (sheet.textContent !== style) sheet.textContent = style;
  measure();
}

if (root) new ResizeObserver(measure).observe(root);
