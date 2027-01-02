import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { CYCLE, FIRES, RISE, rpm, startEngine, type Engine } from './moto/engine';
import type { ShotId, Stage } from './moto/stage';

interface Props { lang: Lang; crest: string; still: { src: string; srcSet: string } }
const VIEWS: ShotId[] = ['whole', 'tank', 'engine', 'behind', 'front'];
/** Seconds of engine that the strip shows, and its size. */
const SPAN = 0.6;
const [WIDE, TALL] = [600, 90];

const text = {
  en: {
    alt: 'A black motorcycle in a dark garage, under a red neon sign that says Amazonas RC', opening: 'Turning on the garage', failed: 'This browser cannot draw the garage in 3D, so you see a picture of it. The engine still sounds.',
    start: 'Start the engine', stop: 'Stop the engine', on: 'Engine running', gas: 'Throttle', hold: 'Hold to rev', views: 'Where to look from', names: { whole: 'The garage', tank: 'The tank', engine: 'The engine', behind: 'The pipes', front: 'The headlight' },
    left: 'Walk to the left', right: 'Walk to the right', turns: 'revolutions per minute', off: 'Engine off',
    strip: 'Each peak is an explosion. The second cylinder fires 315 degrees after the first, and then it waits 405. That uneven wait is the limp you hear.',
  },
  es: {
    alt: 'Una moto negra en un garaje a oscuras, bajo un letrero de neón rojo que dice Amazonas RC', opening: 'Encendiendo el garaje', failed: 'Este navegador no puede dibujar el garaje en 3D, así que ves una imagen. El motor sí suena.',
    start: 'Encender el motor', stop: 'Apagar el motor', on: 'Motor encendido', gas: 'Acelerador', hold: 'Mantén y dale gas', views: 'Desde dónde mirar', names: { whole: 'El garaje', tank: 'El tanque', engine: 'El motor', behind: 'Los escapes', front: 'El faro' },
    left: 'Caminar a la izquierda', right: 'Caminar a la derecha', turns: 'revoluciones por minuto', off: 'Motor apagado',
    strip: 'Cada pico es una explosión. El segundo cilindro dispara 315 grados después del primero y luego espera 405. Esa espera desigual es la cojera que oyes.',
  },
};

/** The explosions that fit in the strip at this speed. */
function peaks(gas: number) {
  const cycle = CYCLE / (1 + RISE * gas);
  let path = `M0 ${TALL}`;
  for (let start = 0.01; start < SPAN; start += cycle) for (const [phase, force] of FIRES) {
    const x = ((start + phase * cycle) / SPAN) * WIDE;
    if (x > WIDE - 12) continue;
    path += `L${x.toFixed(1)} ${TALL}L${(x + 1.5).toFixed(1)} ${(TALL * (1 - force * (0.72 + gas * 0.26))).toFixed(1)}Q${(x + 4).toFixed(1)} ${TALL - 6} ${(x + 12).toFixed(1)} ${TALL}`;
  }
  return `${path}L${WIDE} ${TALL}`;
}

export default function Garage({ lang, crest, still }: Props) {
  const t = text[lang];
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const engine = useRef<Engine | null>(null);
  const [state, setState] = useState<'still' | 'loading' | 'ready' | 'failed'>('still');
  const [view, setView] = useState<ShotId | null>('whole');
  const [running, setRunning] = useState(false);
  const [grip, setGrip] = useState(0);
  const [held, setHeld] = useState(false);
  const gas = held ? 1 : grip;

  const turnKey = (on: boolean) => {
    if (on === (engine.current !== null)) return;
    if (on) engine.current = startEngine();
    else { engine.current?.stop(); engine.current = null; }
    stage.current?.run(on);
    setRunning(on);
  };

  /** The garage is built when someone gets to it. Out of view nothing is drawn, and the engine stops. */
  useEffect(() => {
    let [alive, seen, asked] = [true, false, false];
    const open = async () => {
      asked = true;
      setState('loading');
      try {
        const { createStage } = await import('./moto/stage');
        if (!alive) return;
        const made = await createStage({
          canvas: canvas.current!, crest,
          lite: matchMedia('(max-width: 760px), (pointer: coarse)').matches,
          calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
          onTurn: () => setView(null),
          onLost: () => setState('failed'),
        });
        if (!alive) return made.dispose();
        stage.current = made;
        made.run(engine.current !== null);
        made.show(seen);
        setState('ready');
      } catch (cause) {
        console.warn(cause);
        if (alive) setState('failed');
      }
    };
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry!.isIntersecting;
      if (seen && !asked) void open();
      stage.current?.show(seen);
      if (!seen) turnKey(false);
    });
    watcher.observe(root.current!);
    const hide = () => { if (document.hidden) turnKey(false); };
    document.addEventListener('visibilitychange', hide);
    return () => {
      alive = false;
      watcher.disconnect();
      document.removeEventListener('visibilitychange', hide);
      engine.current?.stop();
      engine.current = null;
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.gas(gas);
    stage.current?.gas(gas);
  }, [gas, running, state]);

  const press = () => { turnKey(true); setHeld(true); };
  const letGo = () => setHeld(false);

  return (
    <div ref={root} className="garage" data-solid data-state={state} data-running={running || undefined}>
      <div className="garage-view">
        <img src={still.src} srcSet={still.srcSet} sizes="100vw" width={1920} height={1080} alt={t.alt} loading="lazy" />
        <canvas ref={canvas} aria-hidden="true" />
        {state === 'loading' && <p className="garage-wait" role="status">{t.opening}</p>}
      </div>
      <div className="garage-desk">
        <div className="garage-walk">
          <fieldset><legend className="sr-only">{t.views}</legend>{VIEWS.map((id) => (
            <label key={id}><input type="radio" name="garage-view" checked={view === id} disabled={state !== 'ready'} onChange={() => { setView(id); stage.current?.view(id); }} /><span>{t.names[id]}</span></label>
          ))}</fieldset>
          <div>{([['←', t.left, 18], ['→', t.right, -18]] as const).map(([sign, name, degrees]) => (
            <button key={sign} type="button" aria-label={name} disabled={state !== 'ready'} onClick={() => { stage.current?.turn(degrees); setView(null); }}>{sign}</button>
          ))}</div>
        </div>
        <button type="button" className="garage-key" aria-pressed={running} onClick={() => turnKey(!running)}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle className="key-ring" cx="60" cy="60" r="56" />
            <path className="key-marks" d="M60 9V20M96 24L88.5 32" />
            <g className="key-body"><circle cx="60" cy="60" r="36" /><path d="M56 32H64V88H56z" /></g>
          </svg>
          <span>{running ? t.stop : t.start}</span>
        </button>
        <div className="garage-gas">
          <label style={{ '--gas': gas } as React.CSSProperties}><span>{t.gas}</span><input type="range" min={0} max={1} step={0.01} value={gas} disabled={!running} aria-valuetext={`${Math.round(rpm(gas))} ${t.turns}`} onChange={(event) => setGrip(Number(event.target.value))} /></label>
          <button type="button" className="garage-hold" data-held={held || undefined}
            onPointerDown={(event) => { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); press(); }} onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo} onBlur={letGo} onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => { if (event.key !== ' ' && event.key !== 'Enter') return; event.preventDefault(); if (!event.repeat) press(); }} onKeyUp={letGo}>{t.hold}</button>
        </div>
        <div className="garage-beat">
          <p className="garage-rpm" aria-live="off"><b>{running ? Math.round(rpm(gas) / 10) * 10 : 0}</b> {t.turns}</p>
          <svg viewBox={`0 0 ${WIDE} ${TALL + 2}`} preserveAspectRatio="none" aria-hidden="true"><path d={running ? peaks(gas) : `M0 ${TALL}L${WIDE} ${TALL}`} /></svg>
          <p>{t.strip}</p>
        </div>
        <p className="sr-only" role="status">{state === 'failed' ? '' : running ? t.on : t.off}</p>
        {state === 'failed' && <p className="garage-failed" role="status">{t.failed}</p>}
      </div>
    </div>
  );
}
