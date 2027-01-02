import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { Figure, House, Owl, Signpost, type Way } from './sierre/Art';
import { moonOn } from './sierre/chart';
import { createRelief, toScreen, type Camera, type View } from './sierre/relief';
import { LENGTH, pointAt, STOPS, TRAIL } from './sierre/trail';

interface Props { lang: Lang }
/** Minutes to the top, and seconds that the climb takes here. */
const WAYS: Record<Way, { minutes: number; seconds: number }> = { walk: { minutes: 120, seconds: 18 }, mule: { minutes: 100, seconds: 15 }, moto: { minutes: 35, seconds: 8 }, jeep: { minutes: 45, seconds: 9 } };
/** Everybody leaves at six, and it is fully dark an hour and three quarters later. */
const [LEAVE, DARK] = [18 * 60, 105];
const MIDDLE = { x: 368, y: 250, m: 1100 };
const SCENES = [{ id: 'turnoff', x: 30, y: -40, Art: Signpost }, { id: 'pines', x: 54, y: -44, Art: Owl }];

const text = {
  en: {
    picture: 'The mountain in terraces, with the trail from Mata Grande to Sierrecity', failed: 'The mountain could not be loaded. The trail still works below.',
    climb: 'Climb', pause: 'Pause', again: 'Climb again', whole: 'See the whole trail', close: 'Back to the climber', slide: 'Where you are on the trail', stops: 'Stops on the trail',
    way: 'How you go up', ways: { walk: 'On foot', mule: 'By mule', moto: 'By motorcycle', jeep: 'By 4x4' },
    height: 'Altitude', walked: 'Covered', clock: 'Time', moon: 'Tonight', at: (km: string, m: string, time: string) => `Kilometre ${km}, ${m} metres, ${time}`,
    arrive: (time: string) => `You leave at 6:00 pm and arrive at ${time}.`, note: 'The two hours on foot are the farm’s. The other times are estimates.',
  },
  es: {
    picture: 'La montaña en terrazas, con el camino de Mata Grande a Sierrecity', failed: 'No se pudo cargar la montaña. El camino sigue funcionando abajo.',
    climb: 'Subir', pause: 'Pausar', again: 'Subir otra vez', whole: 'Ver todo el camino', close: 'Volver a quien sube', slide: 'Dónde vas en el camino', stops: 'Paradas del camino',
    way: 'Cómo subes', ways: { walk: 'A pie', mule: 'En mulo', moto: 'En moto', jeep: 'En 4x4' },
    height: 'Altura', walked: 'Recorrido', clock: 'Hora', moon: 'Esta noche', at: (km: string, m: string, time: string) => `Kilómetro ${km}, ${m} metros, ${time}`,
    arrive: (time: string) => `Sales a las 6:00 p. m. y llegas a las ${time}`, note: 'Las dos horas a pie son de la finca. Los otros tiempos son estimados.',
  },
};

const clamp = (v: number) => Math.min(Math.max(v, 0), 1);
const ease = (v: number) => v * v * (3 - 2 * v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const metres = (m: number) => Math.round(m).toLocaleString('en-US');
const nightAt = (km: number, way: Way) => ease(clamp(((km / LENGTH) * WAYS[way].minutes) / DARK));
/** The stop the climber has reached or is about to reach. */
const stopAt = (km: number) => STOPS.findLastIndex((stop) => km >= stop.km - 0.12);
const clockAt = (minutes: number, lang: Lang) => {
  const at = LEAVE + Math.round(minutes);
  return `${Math.floor(at / 60) - 12}:${String(at % 60).padStart(2, '0')} ${lang === 'es' ? 'p. m.' : 'pm'}`;
};

/** `near` goes from 0, the whole trail, to 1, beside the climber. */
function cameraAt(km: number, near: number, v: View): Camera {
  const wide = v.width > 760;
  const over = { ...MIDDLE, scale: wide ? Math.min((v.width * 0.6) / 352, v.height / 262) : (v.width * 0.76) / 352, tilt: wide ? 1.16 : 1, ox: wide ? 0.64 : 0.5, oy: wide ? 0.64 : 0.7 };
  const [here, ahead] = [pointAt(km), pointAt(Math.min(km + 0.25, LENGTH))];
  const arrive = ease(clamp((km - LENGTH + 0.5) / 0.5));
  const by = { x: mix(here.x, ahead.x, 0.5), y: mix(here.y, ahead.y, 0.5), m: mix(here.m, ahead.m, 0.5), scale: wide ? Math.max(4, v.height / 145) : 2.9, tilt: mix(1.14, 1.18, arrive), ox: wide ? 0.6 : 0.5, oy: mix(0.72, 0.8, arrive) };
  const at = (key: 'x' | 'y' | 'm' | 'tilt' | 'ox' | 'oy') => mix(over[key], by[key], near);
  // The scale blends by proportion, so the approach feels even.
  return { x: at('x'), y: at('y'), m: at('m'), tilt: at('tilt'), ox: at('ox'), oy: at('oy'), scale: over.scale * (by.scale / over.scale) ** near };
}

export default function Climb({ lang }: Props) {
  const t = text[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const house = useRef<HTMLDivElement>(null);
  const tags = useRef<(HTMLSpanElement | null)[]>([]);
  const scenes = useRef<(HTMLDivElement | null)[]>([]);
  const goal = useRef({ km: 0, way: 'walk' as Way, whole: false, moon: 90 });
  const wake = useRef<() => void>(() => {});
  const [km, setKm] = useState(0);
  const [way, setWay] = useState<Way>('walk');
  const [whole, setWhole] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [moon, setMoon] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    // Today on the island, at UTC−4, wherever the reader is.
    const today = moonOn(new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10));
    goal.current.moon = today.phase;
    setMoon(today.name[lang]);
    wake.current();
  }, [lang]);

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d');
    if (!ctx) return setState('failed');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const shown = { km: 0, night: 0, near: 0 };
    let view: View = { width: 0, height: 0, dpr: 1 };
    let draw: ReturnType<typeof createRelief> | undefined;
    let [frame, last, dead] = [0, 0, false];

    const pin = (node: HTMLElement | null | undefined, { x, y }: { x: number; y: number }, scale = 1) => {
      if (!node) return;
      const inside = x > -260 && x < view.width + 260 && y > -60 && y < view.height + 260;
      node.style.visibility = inside ? '' : 'hidden';
      if (inside) node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;
    };
    const paint = (now: number) => {
      frame = 0;
      if (dead || !draw || !view.width) return;
      const want = goal.current;
      const aim = { km: want.km, night: nightAt(want.km, want.way), near: want.whole ? 0 : ease(clamp(want.km / 0.6)) };
      const keep = calm.matches ? 0 : Math.exp(-Math.min(now - last, 64) / 150);
      last = now;
      let still = true;
      for (const key of ['km', 'night', 'near'] as const) {
        shown[key] = mix(aim[key], shown[key], keep);
        if (Math.abs(aim[key] - shown[key]) < 0.0008) shown[key] = aim[key]; else still = false;
      }
      const cam = cameraAt(shown.km, shown.near, view);
      const you = toScreen(pointAt(shown.km), cam, view);
      const top = toScreen(TRAIL.at(-1)!, cam, view);
      const reach = Math.min(Math.max(view.width * 0.2, 130), 420);
      // The house always has its lights on. The lamp of the climber comes on as the sun goes.
      draw(ctx, cam, view, TRAIL, shown.km, { night: shown.night, moon: want.moon, lamps: [{ ...top, reach: Math.max(cam.scale * 30, 50) }, { ...you, reach: reach * clamp(shown.night * 2.2) * mix(0.45, 1, shown.near) }] });
      pin(marker.current, you);
      pin(house.current, top, Math.min(cam.scale / 8, 1.15) * mix(1.5, 1, shown.near));
      STOPS.forEach((stop, i) => pin(tags.current[i], toScreen(pointAt(stop.km), cam, view)));
      SCENES.forEach(({ id }, i) => pin(scenes.current[i], toScreen(pointAt(STOPS.find((stop) => stop.id === id)!.km), cam, view), Math.min(cam.scale / 4.6, 1.35)));
      if (!still) ask();
    };
    const ask = () => { if (!frame) frame = requestAnimationFrame(paint); };
    wake.current = ask;

    const size = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      view = { width: box.width, height: box.height, dpr: Math.min(devicePixelRatio || 1, box.width > 1600 ? 1.25 : 1.75) };
      el.width = Math.round(box.width * view.dpr);
      el.height = Math.round(box.height * view.dpr);
      ask();
    });
    size.observe(el);
    import('./sierre/land.json').then(({ default: land }) => {
      if (dead) return;
      draw = createRelief(land);
      setState('ready');
      ask();
    }, () => { if (!dead) setState('failed'); });
    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      size.disconnect();
    };
  }, []);

  const go = (to: number) => {
    goal.current.km = to;
    setKm(to);
    wake.current();
  };
  const look = (all: boolean) => {
    goal.current.whole = all;
    setWhole(all);
    wake.current();
  };
  const choose = (to: Way) => {
    goal.current.way = to;
    setWay(to);
    wake.current();
  };

  useEffect(() => {
    if (!playing) return;
    // With reduced motion the climb goes from stop to stop, without travelling.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const timer = setInterval(() => {
        const next = STOPS.find((stop) => stop.km > goal.current.km + 0.01);
        if (next) go(next.km);
        if (!next || next.km === LENGTH) setPlaying(false);
      }, 1600);
      return () => clearInterval(timer);
    }
    let [frame, last] = [0, performance.now()];
    const step = (now: number) => {
      const next = Math.min(goal.current.km + (Math.min(now - last, 100) / 1000) * (LENGTH / WAYS[way].seconds), LENGTH);
      last = now;
      go(next);
      if (next === LENGTH) setPlaying(false); else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing, way]);

  const play = () => {
    if (!playing && km === LENGTH) go(0);
    if (!playing) look(false);
    setPlaying(!playing);
  };
  const jump = (to: number) => {
    setPlaying(false);
    go(to);
  };

  const at = stopAt(km);
  const stop = STOPS[at]!;
  const { minutes } = WAYS[way];
  const [covered, up, time] = [km.toFixed(1), metres(pointAt(km).m), clockAt((km / LENGTH) * minutes, lang)];
  const all = whole || km === 0;

  return (
    <div className="climb" data-solid data-state={state} data-all={all}>
      <div className="climb-view">
        <canvas ref={canvas} role="img" aria-label={t.picture} />
        <div className="climb-things" aria-hidden="true">
          <div ref={house}><div className="climb-house"><House /></div></div>
          {SCENES.map(({ id, x, y, Art }, i) => <div key={id} className="climb-scene" ref={(node) => { scenes.current[i] = node; }}><div style={{ left: x, top: y }}><Art /></div></div>)}
          {STOPS.map(({ id, name, km: where }, i) => <span key={id} className="climb-tag" data-shown={all || i === at || i === at + 1} data-end={i === STOPS.length - 1} data-here={Math.abs(km - where) < 0.25} ref={(node) => { tags.current[i] = node; }}><i /><b>{name[lang]}</b></span>)}
          <div ref={marker}><span className="climb-you"><Figure way={way} /></span></div>
        </div>
        {state === 'failed' && <p className="climb-failed" role="status">{t.failed}</p>}
        <div className="climb-plate" aria-live="polite">
          <h4>{stop.name[lang]}</h4>
          <p className="climb-at">{metres(stop.height)} m <span>km {stop.km.toFixed(1)}</span></p>
          <p>{stop.says[lang]}</p>
        </div>
      </div>
      <div className="climb-desk">
        <div className="climb-slide">
          <input type="range" min={0} max={LENGTH} step={0.05} value={km} aria-label={t.slide} aria-valuetext={t.at(covered, up, time)} style={{ '--done': `${(km / LENGTH) * 100}%` } as React.CSSProperties} onChange={(event) => jump(Number(event.target.value))} />
          <ol aria-label={t.stops}>
            {STOPS.map(({ id, name, km: where, height }, i) => <li key={id} style={{ '--at': where / LENGTH } as React.CSSProperties}><button type="button" aria-current={i === at ? 'step' : undefined} onClick={() => jump(where)}>{name[lang]}<span>{metres(height)} m</span></button></li>)}
          </ol>
        </div>
        <div className="climb-hands">
          <button type="button" className="button climb-play" onClick={play}>{playing ? t.pause : km === LENGTH ? t.again : t.climb}</button>
          <button type="button" className="button quiet" disabled={km === 0} onClick={() => look(!whole)}>{whole ? t.close : t.whole}</button>
        </div>
        <fieldset className="climb-ways"><legend>{t.way}</legend>
          {(Object.keys(WAYS) as Way[]).map((id) => <label key={id}><input type="radio" name="climb-way" value={id} checked={id === way} onChange={() => choose(id)} /><span><Figure way={id} />{t.ways[id]}</span></label>)}
        </fieldset>
        <dl className="climb-read">
          <div><dt>{t.height}</dt><dd>{up} m</dd></div>
          <div><dt>{t.walked}</dt><dd>{covered} km</dd></div>
          <div><dt>{t.clock}</dt><dd>{time}</dd></div>
          <div><dt>{t.moon}</dt><dd className="climb-moon">{moon ?? '…'}</dd></div>
        </dl>
        <p className="climb-note" aria-live="polite"><b>{t.arrive(clockAt(minutes, lang))}</b> {t.note}</p>
      </div>
    </div>
  );
}
