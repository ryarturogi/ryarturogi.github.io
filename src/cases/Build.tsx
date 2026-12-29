import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Lang } from '../i18n/content';
import { changeKind, FIRST_DESIGN, KIND_OPTIONS, KINDS, WALLS, writeDesign, type Design, type Kind, type Wall } from './obra/design';
import { PLACES, type Place } from './obra/places';
import type { BuildingRenderer, Moment } from './obra/renderer';
import { coatOf, restOf, type View } from './obra/view';

type Pictures<Name extends string> = Record<Name, string>;
interface Props { lang: Lang; pictures: { kinds: Pictures<Kind>; walls: Pictures<Wall>; places: Pictures<Place> } }

const STILLS = import.meta.glob<string>('../assets/oconuco/obra/still/*.webp', { eager: true, query: '?url', import: 'default' });
/** The picture of a finished house, for devices that cannot draw it. */
const stillOf = ({ kind, wall }: Design) => STILLS[`../assets/oconuco/obra/still/${kind}-${wall.toLowerCase()}${KIND_OPTIONS[kind].hasRoof ? '-thatch' : ''}.webp`]!;

/** Seconds from the bare ground to the finished house, and the point of the work where it is finished. */
const PACE = 7;
const DONE = 0.75;
const LADDER_TURN = 0.6;

const text = {
  en: {
    kinds: { dome: 'Dome', domes: 'Joined domes', curve: 'Curved house', patio: 'Inner garden', terrace: 'Terrace above', loft: 'Two floors', flat: 'Straight lines', cabin: 'Cabin', oven: 'Clay oven' },
    walls: { superadobe: 'Superadobe', quincha: 'Quincha', coB: 'Cob', adobe: 'Adobe', madera: 'Wood', piedra: 'Stone' },
    places: { 'valle-nuevo': 'Valle Nuevo', constanza: 'Constanza', 'rancho-arriba': 'Rancho Arriba', 'mata-grande': 'Mata Grande', tetero: 'Valle del Tetero', samana: 'Samaná' },
    base: 'First, the stones', raise: { superadobe: 'Sack over sack', quincha: 'Canes, then clay', coB: 'Earth and straw, by hand', adobe: 'Brick over brick', madera: 'Plank over plank', piedra: 'Stone over stone' },
    close: { dome: 'The dome closes', roof: 'The roof goes up' }, coat: 'A skin of clay', bare: 'The wall stays in sight', light: 'And someone turns on the light', fire: 'And someone lights the fire',
    steps: ['Ground', 'Walls', 'Roof', 'Finish', 'Night'], work: 'Progress of the work', raiseIt: 'Raise it', pause: 'Pause', hint: 'Drag the house to turn it.', left: 'Turn left', right: 'Turn right',
    kind: 'Shape', wall: 'Walls', place: 'Landscape', size: 'Size', cannot: 'The walls that are crossed out do not work for this shape.', all: 'Any of these walls works.', open: 'Open this house in Oconuco', note: 'It is a drawing to start talking, not a plan.', house: (kind: string, wall: string, place: string) => `${kind}, walls: ${wall}, in ${place}`,
  },
  es: {
    kinds: { dome: 'Domo', domes: 'Domos unidos', curve: 'Casa curva', patio: 'Patio interior', terrace: 'Terraza arriba', loft: 'Dos niveles', flat: 'Líneas rectas', cabin: 'Cabaña', oven: 'Horno de barro' },
    walls: { superadobe: 'Superadobe', quincha: 'Quincha', coB: 'Cob', adobe: 'Adobe', madera: 'Madera', piedra: 'Piedra' },
    places: { 'valle-nuevo': 'Valle Nuevo', constanza: 'Constanza', 'rancho-arriba': 'Rancho Arriba', 'mata-grande': 'Mata Grande', tetero: 'Valle del Tetero', samana: 'Samaná' },
    base: 'Primero, las piedras', raise: { superadobe: 'Saco sobre saco', quincha: 'Cañas y después barro', coB: 'Tierra y paja, a mano', adobe: 'Ladrillo sobre ladrillo', madera: 'Tabla sobre tabla', piedra: 'Piedra sobre piedra' },
    close: { dome: 'La cúpula se cierra', roof: 'Sube el techo' }, coat: 'Una piel de barro', bare: 'La pared queda a la vista', light: 'Y alguien enciende la luz', fire: 'Y alguien enciende el fuego',
    steps: ['Suelo', 'Paredes', 'Techo', 'Acabado', 'Noche'], work: 'Avance de la obra', raiseIt: 'Levantarla', pause: 'Pausar', hint: 'Arrastra la casa para girarla.', left: 'Girar a la izquierda', right: 'Girar a la derecha',
    kind: 'Forma', wall: 'Paredes', place: 'Paisaje', size: 'Tamaño', cannot: 'Las paredes tachadas no sirven para esta forma.', all: 'Cualquiera de estas paredes sirve.', open: 'Abrir esta casa en Oconuco', note: 'Es un dibujo para empezar a conversar, no un plano.', house: (kind: string, wall: string, place: string) => `${kind}, paredes: ${wall}, en ${place}`,
  },
};

const ease = (from: number, to: number, at: number) => { const t = Math.min(1, Math.max(0, (at - from) / (to - from))); return t * t * (3 - 2 * t); };
const straight = (from: number, to: number, at: number) => Math.min(1, Math.max(0, (at - from) / (to - from)));

/** The building at one point of the work, from 0, the bare ground, to 1, its first night. */
function workAt(at: number, kind: Kind): Pick<View, 'footing' | 'rise' | 'roof' | 'coat' | 'tools' | 'hour' | 'glow'> {
  const night = ease(0.79, 1, at);
  return {
    footing: 0.12 + 0.88 * ease(0, 0.12, at), rise: straight(0.1, 0.55, at), roof: straight(0.44, 0.62, at), coat: ease(0.58, 0.72, at), tools: 1 - ease(0.66, DONE, at),
    hour: 0.05 + 0.25 * ease(0, DONE, at) + 1.3 * night,
    // A fire is always burning in an oven that is finished.
    glow: Math.max(night, kind === 'oven' ? 0.8 * ease(0.66, DONE, at) : 0),
  };
}

/** A house of earth that the reader shapes, raises from the ground and turns. */
export default function Build({ lang, pictures }: Props) {
  const t = text[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const [design, setDesign] = useState<Design>(FIRST_DESIGN);
  /** The size that is built. The one of the slider is only stretched until the hand rests. */
  const [built, setBuilt] = useState(design.size);
  const [place, setPlace] = useState<Place>('rancho-arriba');
  const [at, setAt] = useState(DONE);
  const [playing, setPlaying] = useState(false);
  const [alive, setAlive] = useState(false);
  const renderer = useRef<BuildingRenderer | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const camera = useRef({ ...restOf('dome'), toTurn: restOf('dome').turn, toTilt: restOf('dome').tilt, last: 0 });
  const now = useRef({ design, built, place, at, playing });
  now.current = { design, built, place, at, playing };

  useEffect(() => {
    const view = canvas.current!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let [asked, seen, closed, drawn, close, risen] = [false, false, false, false, false, false];
    const stop = () => { closed = true; renderer.current?.destroy(); renderer.current = null; setAlive(false); };
    const read = (time: number): Moment => {
      const { design, built, place, playing } = now.current;
      let { at } = now.current;
      const eye = camera.current;
      const passed = Math.min(0.1, (time - eye.last) / 1000);
      eye.last = time;
      if (playing) {
        at = Math.min(DONE, at + (passed / PACE) * DONE);
        now.current.at = at;
        setAt(at);
        if (at === DONE) setPlaying(false);
      }
      const step = calm ? 1 : 1 - Math.exp(-passed / 0.16);
      eye.turn += (eye.toTurn - eye.turn) * step;
      eye.tilt += (eye.toTilt - eye.tilt) * step;
      const { clientWidth, clientHeight } = view;
      const tall = clientHeight > clientWidth;
      return {
        moving: playing || Math.abs(eye.toTurn - eye.turn) + Math.abs(eye.toTilt - eye.tilt) > 0.002,
        alive: !calm,
        view: {
          ...workAt(at, design.kind), design: { ...design, size: built }, place, stretch: (design.size / built) ** (design.kind === 'oven' ? 1 : 0.5),
          // While it rises, one walks a little around it.
          turn: eye.turn + LADDER_TURN * (1 - Math.min(1, at / DONE)), tilt: eye.tilt, zoom: tall ? 1 : 0.94, shiftX: tall ? 0 : 0.27, shiftY: tall ? 0.24 : 0.1,
        },
      };
    };
    /** The first time that the reader sees the house, it rises by itself. */
    const begin = () => {
      if (risen || !drawn || !close) return;
      risen = true;
      if (!calm) { setAt(0); setPlaying(true); }
    };
    // Three.js and the house arrive only when the reader comes near.
    const near = new IntersectionObserver(async ([entry]) => {
      if (!entry!.isIntersecting || asked) return;
      asked = true;
      try {
        const { BuildingRenderer } = await import('./obra/renderer');
        if (closed) return;
        renderer.current = new BuildingRenderer(view, read, () => { setAlive(true); drawn = true; begin(); }, stop);
        if (!seen) renderer.current.rest();
      } catch { closed = true; /* The still picture is already on the page. */ }
    }, { rootMargin: '80% 0px' });
    const watch = new IntersectionObserver(([entry]) => {
      seen = entry!.isIntersecting;
      if (entry!.intersectionRatio > 0.4) { close = true; begin(); }
      if (seen) renderer.current?.show(); else { renderer.current?.rest(); setPlaying(false); }
    }, { threshold: [0, 0.4, 0.6] });
    near.observe(view);
    watch.observe(view);
    const resize = () => renderer.current?.wake();
    addEventListener('resize', resize);
    return () => { closed = true; near.disconnect(); watch.disconnect(); removeEventListener('resize', resize); renderer.current?.destroy(); renderer.current = null; };
  }, []);

  useEffect(() => { renderer.current?.wake(); }, [design, built, place, at, playing]);
  useEffect(() => {
    const timer = setTimeout(() => setBuilt(design.size), 220);
    return () => clearTimeout(timer);
  }, [design.size]);

  const raise = (from = 0) => { if (!alive) return; setAt(from); setPlaying(!matchMedia('(prefers-reduced-motion: reduce)').matches); };
  const choose = (kind: Kind) => {
    const next = changeKind(design, kind);
    const { turn, tilt } = restOf(kind);
    Object.assign(camera.current, { toTurn: turn, toTilt: tilt });
    setDesign(next);
    setBuilt(next.size);
    raise();
  };
  const turnBy = (amount: number) => { camera.current.toTurn += amount; renderer.current?.wake(); };
  const onMove = (event: PointerEvent) => {
    if (!drag.current) return;
    const eye = camera.current;
    eye.toTurn -= (event.clientX - drag.current.x) * 0.009;
    // A finger that moves up or down is scrolling the page.
    if (event.pointerType === 'mouse') eye.toTilt = Math.min(0.62, Math.max(0.03, eye.toTilt + (event.clientY - drag.current.y) * 0.004));
    drag.current = { x: event.clientX, y: event.clientY };
    renderer.current?.wake();
  };
  const drop = () => { drag.current = null; };

  const { kind, wall, size } = design;
  const { walls, size: sizes } = KIND_OPTIONS[kind];
  const stage = Math.round(at * 4);
  const round = ['dome', 'domes', 'oven'].includes(kind);
  const title = [t.base, t.raise[wall], round ? t.close.dome : t.close.roof, coatOf(design) ? t.coat : t.bare, kind === 'oven' ? t.fire : t.light][stage]!;
  const measure = kind === 'oven' ? `${size} cm` : `${size} m²`;

  /** Pictures to choose one from. */
  const choice = <Name extends string>(name: string, all: readonly Name[], names: Pictures<Name>, images: Pictures<Name>, value: Name, onChoose: (name: Name) => void, can: readonly Name[] = all) => (
    <fieldset className="build-choice" data-many={all.length > 6 || undefined}>
      <legend>{name}</legend>
      <div>{all.map((one) => (
        <label key={one}><input type="radio" name={`build-${name}`} checked={one === value} disabled={!can.includes(one)} onChange={() => onChoose(one)} />
          <img src={images[one]} alt="" width="320" height="240" loading="lazy" /><span>{names[one]}</span></label>
      ))}</div>
    </fieldset>
  );

  return (
    <div className="build" data-solid data-alive={alive || undefined}>
      <div className="build-stage">
        <img src={stillOf(design)} alt={t.house(t.kinds[kind], t.walls[wall], t.places[place])} width="720" height="540" loading="lazy" />
        <canvas ref={canvas} aria-hidden="true" onPointerDown={(event) => { drag.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={onMove} onPointerUp={drop} onPointerCancel={drop} />
        <p className="build-title">{title}</p>
        <div className="build-desk" inert={!alive}>
          <button type="button" className="button" onClick={() => (playing ? setPlaying(false) : raise(at < DONE ? at : 0))}>{playing ? t.pause : t.raiseIt}</button>
          <label className="day-hour"><span className="sr-only">{t.work}</span>
            <input type="range" min={0} max={1} step={0.01} value={at} aria-valuetext={title} onChange={(event) => { setPlaying(false); setAt(Number(event.target.value)); }} />
            <span aria-hidden="true">{t.steps.map((step, i) => <i key={step} data-on={i === stage || undefined}>{step}</i>)}</span>
          </label>
          <p className="build-turn"><button type="button" aria-label={t.left} onClick={() => turnBy(-0.7)}>↻</button><button type="button" aria-label={t.right} onClick={() => turnBy(0.7)}>↺</button><span>{t.hint}</span></p>
        </div>
      </div>
      <div className="build-bench">
        {choice(t.kind, KINDS, t.kinds, pictures.kinds, kind, choose)}
        <div>
          {choice(t.wall, WALLS, t.walls, pictures.walls, wall, (next) => { setDesign({ ...design, wall: next }); raise(0.1); }, walls)}
          <p>{walls.length < WALLS.length ? t.cannot : t.all}</p>
        </div>
        <div>
          {choice(t.place, PLACES, t.places, pictures.places, place, setPlace)}
          <p>{t.note}</p>
        </div>
        <div className="build-size"><span aria-hidden="true">{t.size}<b>{measure}</b></span>
          <input type="range" min={sizes.min} max={sizes.max} step={sizes.step} value={size} aria-label={t.size} aria-valuetext={measure} onChange={(event) => setDesign({ ...design, size: Number(event.target.value) })} /></div>
        <a className="button" href={`https://oconuco.vercel.app/${lang}/${lang === 'en' ? 'bioconstruction' : 'bioconstruccion'}?obra=${writeDesign(design)}#solicitud`}>{t.open}</a>
      </div>
    </div>
  );
}
