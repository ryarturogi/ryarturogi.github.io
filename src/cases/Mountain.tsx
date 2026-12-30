import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { HEIGHTS, LENGTH, STOPS } from './pico/route';
import type { Hour, Pilot } from './pico/terrain/pilot';

interface Props { lang: Lang; still: { src: string; srcSet: string } }
const HOURS: Hour[] = ['day', 'dawn', 'night'];
const [LOW, HIGH] = [900, 3300];
const [WIDE, TALL] = [1000, 190];
const SUMMIT = STOPS.at(-1)!;

const text = {
  en: {
    alt: 'The summit of Pico Duarte above the clouds, with its flag', open: 'Open the mountain in 3D', opening: 'Building the mountain', failed: 'This browser cannot show the mountain in 3D, so you see a picture of it.',
    fly: 'Fly the route', pause: 'Pause', summit: 'The summit up close', whole: 'See the whole route', hour: 'Light', hours: { day: 'Day', dawn: 'Sunrise', night: 'Night' },
    way: 'Where you are on the climb', closer: 'Closer', farther: 'Farther', left: 'Turn left', right: 'Turn right', view: 'Move the view', stops: 'Stops on the way', height: 'Altitude', walked: 'From La Ciénaga', at: (km: string, metres: string) => `${km} km from La Ciénaga, at ${metres} metres`,
    help: 'Drag the picture to look around.',
  },
  es: {
    alt: 'La cumbre del Pico Duarte sobre las nubes, con su bandera', open: 'Abrir la montaña en 3D', opening: 'Levantando la montaña', failed: 'Este navegador no puede mostrar la montaña en 3D, así que ves una imagen.',
    fly: 'Volar la ruta', pause: 'Pausar', summit: 'La cumbre de cerca', whole: 'Ver toda la ruta', hour: 'Luz', hours: { day: 'Día', dawn: 'Amanecer', night: 'Noche' },
    way: 'Dónde estás en la subida', closer: 'Acercar', farther: 'Alejar', left: 'Girar a la izquierda', right: 'Girar a la derecha', view: 'Mover la vista', stops: 'Paradas del camino', height: 'Altura', walked: 'Desde La Ciénaga', at: (km: string, metres: string) => `A ${km} km de La Ciénaga, a ${metres} metros de altura`,
    help: 'Arrastra la imagen para mirar alrededor.',
  },
};

const heightAt = (progress: number) => {
  const at = Math.min(HEIGHTS.length - 1.001, progress * (HEIGHTS.length - 1));
  const i = Math.floor(at);
  return HEIGHTS[i]! + (HEIGHTS[i + 1]! - HEIGHTS[i]!) * (at - i);
};
const y = (height: number) => TALL * (1 - (height - LOW) / (HIGH - LOW));
const ridge = HEIGHTS.map((height, i) => `${((i / (HEIGHTS.length - 1)) * WIDE).toFixed(1)} ${y(height).toFixed(1)}`).join('L');
const metres = (value: number) => Math.round(value).toLocaleString('en-US');

export default function Mountain({ lang, still }: Props) {
  const t = text[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef(new Map<string, HTMLElement>());
  const pilot = useRef<Pilot | null>(null);
  const [state, setState] = useState<'still' | 'loading' | 'ready' | 'failed'>('still');
  const [share, setShare] = useState(0);
  const [hour, setHour] = useState<Hour>('day');
  const [flying, setFlying] = useState(false);
  const [progress, setProgress] = useState(1);
  const [place, setPlace] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      pilot.current?.dispose();
      pilot.current = null;
    };
  }, []);

  /** The files weigh a few megabytes, so nothing arrives until someone asks for the mountain. */
  const open = async (then?: (pilot: Pilot) => void) => {
    if (pilot.current) return then?.(pilot.current);
    if (state === 'loading') return;
    setState('loading');
    try {
      const { createPilot } = await import('./pico/terrain/pilot');
      const made = await createPilot({
        canvas: canvas.current!,
        lite: matchMedia('(max-width: 760px), (pointer: coarse)').matches,
        calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        tags: tags.current,
        onProgress: (value) => { if (alive.current) setShare(value); },
        onFrame: (reading) => {
          setProgress(Math.round(reading.progress * 1000) / 1000);
          setPlace(reading.place);
        },
        onTourEnd: () => setFlying(false),
        onLost: () => setState('failed'),
      });
      if (!alive.current) return made.dispose();
      pilot.current = made;
      setState('ready');
      then?.(made);
    } catch (cause) {
      console.warn(cause);
      if (alive.current) setState('failed');
    }
  };
  const fly = () => {
    if (flying) {
      pilot.current?.pauseTour();
      return setFlying(false);
    }
    void open((it) => {
      it.startTour();
      setFlying(true);
    });
  };
  const visit = (id: string) => void open((it) => it.visit(id));

  const stop = STOPS.find(({ id }) => id === place);
  const [km, up] = [(progress * LENGTH).toFixed(1), metres(stop?.height ?? (progress === 1 ? SUMMIT.height : heightAt(progress)))];
  const off = state === 'failed' || state === 'loading';

  return (
    <div className="peak" data-solid data-state={state}>
      <div className="peak-view">
        <img src={still.src} srcSet={still.srcSet} sizes="100vw" width={1920} height={1080} alt={t.alt} loading="lazy" />
        <canvas ref={canvas} aria-hidden="true" />
        <div className="peak-tags" aria-hidden="true">
          {STOPS.map(({ id, name, height }) => <span key={id} ref={(element) => { if (element) tags.current.set(id, element); }}><b>{name}</b> {metres(height)} m</span>)}
        </div>
        {state === 'still' && <button type="button" className="button peak-open" onClick={() => void open()}>{t.open}</button>}
        {state === 'loading' && <p className="peak-wait" role="status">{t.opening}<progress max={1} value={share * 0.9} aria-label={t.opening} /></p>}
      </div>
      <div className="peak-desk">
        <div className="peak-climb">
          <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="none" aria-hidden="true">
            <path className="peak-land" d={`M0 ${TALL}L${ridge}L${WIDE} ${TALL}z`} />
            <path className="peak-done" d={`M0 ${TALL}L${ridge}L${WIDE} ${TALL}z`} style={{ clipPath: `inset(0 ${((1 - progress) * 100).toFixed(2)}% 0 0)` }} />
          </svg>
          <i style={{ left: `clamp(.9rem, ${progress * 100}%, 100% - .9rem)`, top: `${(y(heightAt(progress)) / TALL) * 100}%` }} aria-hidden="true" />
          <input type="range" min={0} max={1} step={0.002} value={progress} disabled={off} aria-label={t.way} aria-valuetext={t.at(km, up)}
            onChange={(event) => {
              const at = Number(event.target.value);
              setProgress(at);
              void open((it) => it.seek(at));
            }} />
        </div>
        <ol className="peak-stops" aria-label={t.stops}>
          {STOPS.map(({ id, name, height }) => <li key={id}><button type="button" aria-pressed={place === id} disabled={off} onClick={() => visit(id)}>{name}<span>{metres(height)} m</span></button></li>)}
        </ol>
        <div className="peak-hands">
          <button type="button" className="button" disabled={off} onClick={fly}>{flying ? t.pause : t.fly}</button>
          <button type="button" className="button quiet" disabled={off} onClick={() => visit(SUMMIT.id)}>{t.summit}</button>
          <button type="button" className="text-button" disabled={off} onClick={() => void open((it) => it.whole())}>{t.whole}</button>
        </div>
        <fieldset className="peak-hours"><legend>{t.hour}</legend>{HOURS.map((id) => (
          <label key={id}><input type="radio" name="peak-hour" checked={id === hour} disabled={off} onChange={() => { setHour(id); void open((it) => it.setHour(id)); }} /><span>{t.hours[id]}</span></label>
        ))}</fieldset>
        <div className="peak-turns" role="group" aria-label={t.view}>
          {([['←', t.left, (it: Pilot) => it.turnBy(-20)], ['→', t.right, (it: Pilot) => it.turnBy(20)], ['+', t.closer, (it: Pilot) => it.zoomBy(0.7)], ['−', t.farther, (it: Pilot) => it.zoomBy(1.4)]] as const).map(([sign, name, act]) => (
            <button key={name} type="button" aria-label={name} disabled={state !== 'ready'} onClick={() => pilot.current && act(pilot.current)}>{sign}</button>
          ))}
        </div>
        <dl className="peak-read">
          <div><dt>{t.height}</dt><dd>{up} m</dd></div>
          <div><dt>{t.walked}</dt><dd>{km} km</dd></div>
        </dl>
        <p className="peak-says" aria-live="polite">{state === 'failed' ? t.failed : stop ? <><b>{stop.name}.</b> {stop.about[lang]}.</> : t.help}</p>
      </div>
    </div>
  );
}
