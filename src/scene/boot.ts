import type { Lang } from '../i18n/content';

/** Loads the editor and the 3D scene of the home page, or the one piece of glass of a case page, once the page is readable, and each only where it can run. */
const html = document.documentElement;
const canvas = document.querySelector<HTMLCanvasElement>('[data-scene]');
const panel = document.querySelector<HTMLElement>('[data-editor]');

/**
 * Falls back to the layout that needs no scene. The room saved for each piece of glass goes, thousands of pixels in all, so the
 * section being read is held in place. The browser would hold the one before it when its last pixel is still on screen.
 */
const plain = () => {
  const read = [...document.querySelectorAll('[data-section]')].findLast((section) => section.getBoundingClientRect().top < 2);
  const before = read?.getBoundingClientRect().top ?? 0;
  html.style.overflowAnchor = 'none';
  html.classList.remove('gl', 'has-gl');
  if (read && scrollY > 0) scrollBy({ top: read.getBoundingClientRect().top - before, behavior: 'instant' });
  requestAnimationFrame(() => html.style.removeProperty('overflow-anchor'));
  document.querySelector<HTMLElement>('[data-card-face]')?.removeAttribute('style');
};

/**
 * Needs a real GPU. Without one, browsers draw WebGL on the CPU, and this scene
 * would freeze the page for half a minute.
 */
function canRender() {
  if (!window.WebGL2RenderingContext) return false;
  const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!probe) return false;
  const info = probe.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(probe.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
}

async function boot() {
  const solo = canvas?.dataset['scene'] === 'solo';
  const scene = !canvas || !canRender() ? null : solo ? import('./solo').then(({ startSolo }) => startSolo) : import('./stage').then(({ startStage }) => startStage);
  if (!scene) plain();
  // The card shows its back while the editor swaps in the old job title, so nobody sees the change.
  const intro = scene !== null && scrollY < innerHeight * 0.5 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (panel) {
    const { startEditor } = await import('../live/editor');
    startEditor(panel, html.lang as Lang, intro);
  }
  if (!scene) return;
  try {
    const start = await scene;
    await document.fonts.ready;
    start(canvas!);
  } catch {
    plain();
  }
}

const start = () => void boot();
if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 });
else setTimeout(start, 200);
