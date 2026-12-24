import type { Lang } from '../i18n/content';

/** Loads the editor and the 3D scene once the page is readable, and each only where it can run. */
const html = document.documentElement;
const canvas = document.querySelector<HTMLCanvasElement>('[data-scene]');
const panel = document.querySelector<HTMLElement>('[data-editor]');

/** Falls back to the layout that needs no scene. */
const plain = () => {
  html.classList.remove('gl', 'has-gl');
  document.querySelector<HTMLElement>('[data-card-face]')?.removeAttribute('style');
};

function canRender() {
  if (!window.WebGL2RenderingContext) return false;
  const probe = document.createElement('canvas').getContext('webgl2');
  probe?.getExtension('WEBGL_lose_context')?.loseContext();
  return probe !== null;
}

async function boot() {
  const scene = canvas && canRender() ? import('./stage') : null;
  if (!scene) plain();
  // The card shows its back while the editor swaps in the old job title, so nobody sees the change.
  const intro = scene !== null && scrollY < innerHeight * 0.5 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (panel) {
    const { startEditor } = await import('../live/editor');
    startEditor(panel, html.lang as Lang, intro);
  }
  if (!scene) return;
  try {
    const { startStage } = await scene;
    await document.fonts.ready;
    startStage(canvas!);
  } catch {
    plain();
  }
}

const start = () => void boot();
if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 });
else setTimeout(start, 200);
