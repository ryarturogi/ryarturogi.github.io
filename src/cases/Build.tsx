import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Lang } from '../i18n/content';
import { changeKind, decorOf, FIRST_DESIGN, KIND_OPTIONS, KINDS, WALLS, writeDesign, type Decor, type Design, type Kind, type Wall } from './obra/design';
import { Joystick } from './obra/Joystick';
import { PLACES, type Place } from './obra/places';
import type { BuildingRenderer, Moment } from './obra/renderer';
import type { Visit, Whereabouts } from './obra/tour';
import { coatOf, restOf, type Scene, type View } from './obra/view';

type Pictures<Name extends string> = Record<Name, string>;
interface Props { lang: Lang; pictures: { kinds: Pictures<Kind>; walls: Pictures<Wall>; places: Pictures<Place>; decors: Pictures<Decor> } }

const STILLS = import.meta.glob<string>('../assets/oconuco/obra/still/*.webp', { eager: true, query: '?url', import: 'default' });
/** The picture of a finished house, for devices that cannot draw it. */
const stillOf = ({ kind, wall }: Design) => STILLS[`../assets/oconuco/obra/still/${kind}-${wall.toLowerCase()}${KIND_OPTIONS[kind].hasRoof ? '-thatch' : ''}.webp`]!;

/** Seconds from the bare ground to the finished house, and the point of the work where it is finished. */
const PACE = 7;
const DONE = 0.75;
const LADDER_TURN = 0.6;
/** Milliseconds of darkness when the reader changes floor or leaves. */
const DARK = 220;
/** Keys that walk. The letters are where the arrows would be for the left hand. */
const KEYS: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
/** A finger that moves less than this, in pixels, and for a shorter time, has touched one point. */
const [STILL, SHORT] = [8, 350];

const text = {
  en: {
    kinds: { dome: 'Dome', domes: 'Joined domes', curve: 'Curved house', patio: 'Inner garden', terrace: 'Terrace above', loft: 'Two floors', flat: 'Straight lines', cabin: 'Cabin', oven: 'Clay oven' },
    walls: { superadobe: 'Superadobe', quincha: 'Quincha', coB: 'Cob', adobe: 'Adobe', madera: 'Wood', piedra: 'Stone' },
    places: { 'valle-nuevo': 'Valle Nuevo', constanza: 'Constanza', 'rancho-arriba': 'Rancho Arriba', 'mata-grande': 'Mata Grande', tetero: 'Valle del Tetero', samana: 'Samaná' },
    base: 'First, the stones', raise: { superadobe: 'Sack over sack', quincha: 'Canes, then clay', coB: 'Earth and straw, by hand', adobe: 'Brick over brick', madera: 'Plank over plank', piedra: 'Stone over stone' },
    close: { dome: 'The dome closes', roof: 'The roof goes up' }, coat: 'A skin of clay', bare: 'The wall stays in sight', light: 'And someone turns on the light', fire: 'And someone lights the fire',
    steps: ['Ground', 'Walls', 'Roof', 'Finish', 'Night'], work: 'Progress of the work', raiseIt: 'Raise it', pause: 'Pause', hint: 'Drag the house to turn it.', left: 'Turn left', right: 'Turn right',
    kind: 'Shape', wall: 'Walls', place: 'Landscape', size: 'Size', cannot: 'The walls that are crossed out do not work for this shape.', all: 'Any of these walls works.', open: 'Open this house in Oconuco', note: 'It is a drawing to start talking, not a plan.', house: (kind: string, wall: string, place: string) => `${kind}, walls: ${wall}, in ${place}`,
    decor: 'Rooms', decors: { campo: 'Countryside', montana: 'Mountain', mar: 'Seaside', calma: 'Calm', artesania: 'Handmade' }, decorNote: 'You see the furniture when you go inside.', furnish: 'Change the rooms',
    enter: 'Go inside', opening: 'Opening the door', leave: 'Leave the house', up: 'Go upstairs', down: 'Go downstairs', night: 'By night', day: 'By day', near: 'Closer', far: 'Farther', eyes: 'View from inside the house. Walk with the arrow keys and leave with Escape.',
    entering: 'You are walking to the door', inside: 'You are inside the house', above: 'You are on the upper floor', outside: 'You are in front of the house', look: 'Drag to look around. To walk, use the arrow keys or click the floor.', touch: 'Drag to look around. To walk, use the round control or tap the floor.',
  },
  es: {
    kinds: { dome: 'Domo', domes: 'Domos unidos', curve: 'Casa curva', patio: 'Patio interior', terrace: 'Terraza arriba', loft: 'Dos niveles', flat: 'Líneas rectas', cabin: 'Cabaña', oven: 'Horno de barro' },
    walls: { superadobe: 'Superadobe', quincha: 'Quincha', coB: 'Cob', adobe: 'Adobe', madera: 'Madera', piedra: 'Piedra' },
    places: { 'valle-nuevo': 'Valle Nuevo', constanza: 'Constanza', 'rancho-arriba': 'Rancho Arriba', 'mata-grande': 'Mata Grande', tetero: 'Valle del Tetero', samana: 'Samaná' },
    base: 'Primero, las piedras', raise: { superadobe: 'Saco sobre saco', quincha: 'Cañas y después barro', coB: 'Tierra y paja, a mano', adobe: 'Ladrillo sobre ladrillo', madera: 'Tabla sobre tabla', piedra: 'Piedra sobre piedra' },
    close: { dome: 'La cúpula se cierra', roof: 'Sube el techo' }, coat: 'Una piel de barro', bare: 'La pared queda a la vista', light: 'Y alguien enciende la luz', fire: 'Y alguien enciende el fuego',
    steps: ['Suelo', 'Paredes', 'Techo', 'Acabado', 'Noche'], work: 'Avance de la obra', raiseIt: 'Levantarla', pause: 'Pausar', hint: 'Arrastra la casa para girarla.', left: 'Girar a la izquierda', right: 'Girar a la derecha',
    kind: 'Forma', wall: 'Paredes', place: 'Paisaje', size: 'Tamaño', cannot: 'Las paredes tachadas no sirven para esta forma.', all: 'Cualquiera de estas paredes sirve.', open: 'Abrir esta casa en Oconuco', note: 'Es un dibujo para empezar a conversar, no un plano.', house: (kind: string, wall: string, place: string) => `${kind}, paredes: ${wall}, en ${place}`,
    decor: 'Decoración', decors: { campo: 'Campo', montana: 'Montaña', mar: 'Mar', calma: 'Calma', artesania: 'Artesanía' }, decorNote: 'Los muebles se ven cuando entras.', furnish: 'Cambiar la decoración',
    enter: 'Entrar en la casa', opening: 'Abriendo la puerta', leave: 'Salir de la casa', up: 'Subir', down: 'Bajar', night: 'De noche', day: 'De día', near: 'Acercar', far: 'Alejar', eyes: 'Vista desde dentro de la casa. Camina con las flechas y sal con Escape.',
    entering: 'Vas hacia la puerta', inside: 'Estás dentro de la casa', above: 'Estás en el segundo nivel', outside: 'Estás delante de la casa', look: 'Arrastra para mirar. Para caminar, usa las flechas o haz clic en el piso.', touch: 'Arrastra para mirar. Para caminar, usa el control redondo o toca el piso.',
  },
};

const ease = (from: number, to: number, at: number) => { const t = Math.min(1, Math.max(0, (at - from) / (to - from))); return t * t * (3 - 2 * t); };
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** The rooms change without raising the house again. */
const bodyOf = (design: Design) => writeDesign({ ...design, decor: undefined });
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
  /** The house on the screen. A new one takes its place when it is ready, and only then it rises. */
  const shown = useRef(design);
  /** Where the reader is while they are in the house. */
  const [where, setWhere] = useState<Whereabouts | null>(null);
  const [asked, setAsked] = useState(false);
  const [dark, setDark] = useState(false);
  /** The reader already knows how to walk. */
  const [known, setKnown] = useState(false);
  const [touch, setTouch] = useState(false);
  const visit = useRef<Visit | null>(null);
  const wanted = useRef(false);
  const door = useRef<HTMLButtonElement>(null);
  const eyes = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const first = useRef({ x: 0, y: 0, time: 0, tap: false });
  const pressed = useRef(new Set<string>());

  useEffect(() => {
    const view = canvas.current!;
    const calm = isStill();
    let tour: typeof import('./obra/tour') | undefined;
    let [asked, seen, closed, drawn, close, risen] = [false, false, false, false, false, false];
    const stop = () => { closed = true; renderer.current?.destroy(); renderer.current = null; visit.current = null; setWhere(null); setAlive(false); };
    const go = (from: number) => {
      now.current.at = calm ? DONE : from;
      now.current.playing = !calm;
      setAt(now.current.at);
      setPlaying(!calm);
    };
    const read = (time: number, scene?: Scene): Moment => {
      const { clientWidth, clientHeight } = view;
      const { design, built, place } = now.current;
      if (visit.current) {
        visit.current.decor = decorOf(design);
        const moment = visit.current.moment(time, clientWidth, clientHeight);
        return { ...moment, alive: !!moment.alive && !calm };
      }
      const next: Scene = { design: { ...design, size: built }, place };
      const { design: house, place: land } = scene ?? next;
      const eye = camera.current;
      if (shown.current.kind !== house.kind) {
        const { turn, tilt } = restOf(house.kind);
        Object.assign(eye, { toTurn: turn, toTilt: tilt });
        go(0);
      } else if (shown.current.wall !== house.wall) go(0.1);
      shown.current = house;
      const passed = Math.min(0.1, (time - eye.last) / 1000);
      eye.last = time;
      if (now.current.playing) {
        now.current.at = Math.min(DONE, now.current.at + (passed / PACE) * DONE);
        setAt(now.current.at);
        if (now.current.at === DONE) setPlaying(false);
      }
      const { at, playing } = now.current;
      const step = calm ? 1 : 1 - Math.exp(-passed / 0.16);
      eye.turn += (eye.toTurn - eye.turn) * step;
      eye.tilt += (eye.toTilt - eye.tilt) * step;
      const tall = clientHeight > clientWidth;
      const seen: View = {
        ...workAt(at, house.kind), design: { ...house, decor: design.decor }, place: land, stretch: house.kind === design.kind ? (design.size / house.size) ** (house.kind === 'oven' ? 1 : 0.5) : 1,
        // While it rises, one walks a little around it.
        turn: eye.turn + LADDER_TURN * (1 - Math.min(1, at / DONE)), tilt: eye.tilt, zoom: tall ? 1 : 0.94, shiftX: tall ? 0 : 0.27, shiftY: tall ? 0.24 : 0.1,
      };
      // Whoever asked to go in waits for the house that they chose, and without movement for its furniture too.
      if (wanted.current && tour && land === place && design.size === built && bodyOf(house) === bodyOf(next.design) && (!calm || renderer.current?.hasRooms(decorOf(design)))) {
        wanted.current = false;
        setAsked(false);
        visit.current = new tour.Visit(seen, [clientWidth, clientHeight], calm);
        visit.current.onChange = setWhere;
        setWhere(visit.current.whereabouts);
        return read(time, scene);
      }
      return { moving: playing || Math.abs(eye.toTurn - eye.turn) + Math.abs(eye.toTilt - eye.tilt) > 0.002, alive: !calm, visited: wanted.current, next, view: seen };
    };
    /** The first time that the reader sees the house, it rises by itself. */
    const begin = () => {
      if (risen || !drawn || !close) return;
      risen = true;
      if (!calm) go(0);
    };
    // Three.js and the house arrive only when the reader comes near.
    const near = new IntersectionObserver(async ([entry]) => {
      if (!entry!.isIntersecting || asked) return;
      asked = true;
      try {
        const [{ BuildingRenderer }, visits] = await Promise.all([import('./obra/renderer'), import('./obra/tour')]);
        if (closed) return;
        tour = visits;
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

  useEffect(() => { renderer.current?.wake(); }, [design, built, place, at, playing, asked, where]);
  /** The keys arrive where the reader is, and go back to the door when they leave. */
  const isIn = !!where;
  const wasIn = useRef(false);
  useEffect(() => {
    if (isIn) {
      setTouch(matchMedia('(pointer: coarse)').matches);
      eyes.current!.focus({ preventScroll: true });
      // React listens to the wheel without being able to stop the page. Without a pinch or a held button, the page goes on.
      const view = eyes.current!;
      const onWheel = (event: WheelEvent) => {
        if (!event.ctrlKey && !fingers.current.size) return;
        event.preventDefault();
        zoom(Math.exp(-Math.max(-80, Math.min(80, event.deltaY)) * (event.ctrlKey ? 0.01 : 0.0022)));
      };
      view.addEventListener('wheel', onWheel, { passive: false });
      wasIn.current = true;
      return () => view.removeEventListener('wheel', onWheel);
    }
    if (wasIn.current) door.current?.focus({ preventScroll: true });
    wasIn.current = false;
    return undefined;
  }, [isIn]);
  useEffect(() => {
    const timer = setTimeout(() => setBuilt(design.size), 220);
    return () => clearTimeout(timer);
  }, [design.size]);

  const raise = (from: number) => { setAt(isStill() && at < DONE ? DONE : from); setPlaying(!isStill()); };
  /** Changes the place while the screen is dark. */
  const jump = (change: () => void) => {
    const go = () => { change(); setDark(false); renderer.current?.wake(); };
    if (isStill()) return go();
    setDark(true);
    setTimeout(go, DARK);
  };
  const enter = () => { wanted.current = true; setAsked(true); setPlaying(false); };
  const leave = () => {
    wanted.current = false;
    setAsked(false);
    if (!visit.current) return;
    jump(() => {
      if (!visit.current) return;
      const { night } = visit.current.whereabouts;
      visit.current = null;
      pressed.current.clear();
      fingers.current.clear();
      setWhere(null);
      setAt(night ? 1 : DONE);
    });
  };
  const change = (next: Design) => { leave(); setDesign(next); };
  const choose = (kind: Kind) => {
    const next = changeKind(design, kind);
    change(next);
    setBuilt(next.size);
  };
  const furnish = (decor: Decor) => setDesign({ ...design, decor });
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

  const zoom = (times: number) => { visit.current?.zoom(times); renderer.current?.wake(); };
  const push = (way: { forward: number; side: number }) => { if (!visit.current) return; visit.current.push = way; if (way.forward || way.side) setKnown(true); renderer.current?.wake(); };
  const walk = () => {
    const has = (way: string) => Number([...pressed.current].some((code) => KEYS[code] === way));
    push({ forward: has('up') - has('down'), side: has('right') - has('left') });
  };
  const onKey = (event: KeyboardEvent) => {
    if (!visit.current) return;
    if (event.key === 'Escape') { event.preventDefault(); leave(); }
    // The arrows go from one decoration to the next while one of them has the focus.
    if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLInputElement) return;
    if (event.key === '+' || event.key === '=') zoom(1.15);
    else if (event.key === '-') zoom(1 / 1.15);
    else if (KEYS[event.code]) {
      event.preventDefault();
      // The arrows turn the head, as one does along a street, and the letters go to the side.
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') { visit.current.drag(event.code === 'ArrowLeft' ? 42 : -42, 0); renderer.current?.wake(); } else { pressed.current.add(event.code); walk(); }
    }
  };
  const onLook = (event: PointerEvent) => {
    const before = fingers.current.get(event.pointerId);
    if (!before || !visit.current) return;
    const at = { x: event.clientX, y: event.clientY };
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, at);
    if (Math.hypot(at.x - first.current.x, at.y - first.current.y) > STILL) first.current.tap = false;
    if (other) visit.current.zoom(Math.hypot(at.x - other.x, at.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)));
    else visit.current.drag(at.x - before.x, at.y - before.y);
    renderer.current?.wake();
  };
  const onLift = (event: PointerEvent) => {
    const { tap, time } = first.current;
    if (event.type === 'pointerup' && fingers.current.has(event.pointerId) && tap && event.timeStamp - time < SHORT) {
      const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
      visit.current?.walkTo(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2);
      setKnown(true);
      renderer.current?.wake();
    }
    fingers.current.delete(event.pointerId);
    first.current.tap = false;
  };

  const { kind, wall, size } = design;
  const { walls, size: sizes, decors } = KIND_OPTIONS[kind];
  const decor = decorOf(design);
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
      <div className="build-stage" data-inside={where?.mode} data-dark={dark || undefined} onKeyDown={onKey} onKeyUp={(event) => { if (pressed.current.delete(event.code)) walk(); }} onBlur={() => { if (pressed.current.size) { pressed.current.clear(); walk(); } }}>
        <img src={stillOf(design)} alt={t.house(t.kinds[kind], t.walls[wall], t.places[place])} width="720" height="540" loading="lazy" />
        <canvas ref={canvas} aria-hidden="true" onPointerDown={(event) => { drag.current = { x: event.clientX, y: event.clientY }; event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={onMove} onPointerUp={drop} onPointerCancel={drop} />
        {where ? <>
          <div ref={eyes} className="build-eyes" role="application" aria-label={t.eyes} tabIndex={0}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
              first.current = { x: event.clientX, y: event.clientY, time: event.timeStamp, tap: fingers.current.size === 1 };
            }} onPointerMove={onLook} onPointerUp={onLift} onPointerCancel={onLift} />
          <p className="build-where"><b role="status">{where.mode === 'entering' ? t.entering : where.isUp ? t.above : where.isInside ? t.inside : t.outside}</b>{where.mode === 'walk' && !known && <span>{touch ? t.touch : t.look}</span>}</p>
          {where.mode === 'walk' && touch && <Joystick onPush={push} />}
          <div className="build-visit">
            <button type="button" className="button" onClick={leave}>{t.leave}</button>
            {where.mode === 'walk' && <>
              {visit.current?.hasUpstairs && <button type="button" onClick={() => jump(() => visit.current?.climb())}>{where.isUp ? t.down : t.up}</button>}
              <button type="button" onClick={() => { visit.current?.changeLight(); renderer.current?.wake(); }}>{where.night ? t.day : t.night}</button>
              <p className="build-zoom"><button type="button" aria-label={t.near} onClick={() => zoom(1.35)}>+</button><button type="button" aria-label={t.far} onClick={() => zoom(1 / 1.35)}>−</button></p>
              <fieldset><legend className="sr-only">{t.furnish}</legend>{decors.map((one) => <label key={one}><input type="radio" name="build-rooms" checked={one === decor} onChange={() => furnish(one)} />{t.decors[one]}</label>)}</fieldset>
            </>}
          </div>
        </> : <>
          <p className="build-title">{title}</p>
          <div className="build-desk" inert={!alive}>
            {decor && <button ref={door} type="button" className="button" aria-disabled={asked || undefined} onClick={enter}>{asked ? t.opening : t.enter}</button>}
            <button type="button" className={decor ? 'build-raise' : 'button'} onClick={() => (playing ? setPlaying(false) : raise(at < DONE ? at : 0))}>{playing ? t.pause : t.raiseIt}</button>
            <label className="day-hour"><span className="sr-only">{t.work}</span>
              <input type="range" min={0} max={1} step={0.01} value={at} aria-valuetext={title} onChange={(event) => { setPlaying(false); setAt(Number(event.target.value)); }} />
              <span aria-hidden="true">{t.steps.map((step, i) => <i key={step} data-on={i === stage || undefined}>{step}</i>)}</span>
            </label>
            <p className="build-turn"><button type="button" aria-label={t.left} onClick={() => turnBy(-0.7)}>↻</button><button type="button" aria-label={t.right} onClick={() => turnBy(0.7)}>↺</button><span>{t.hint}</span></p>
          </div>
        </>}
      </div>
      <div className="build-bench">
        {choice(t.kind, KINDS, t.kinds, pictures.kinds, kind, choose)}
        <div>
          {choice(t.wall, WALLS, t.walls, pictures.walls, wall, (next) => change({ ...design, wall: next }), walls)}
          <p>{walls.length < WALLS.length ? t.cannot : t.all}</p>
        </div>
        <div>
          {choice(t.place, PLACES, t.places, pictures.places, place, (next) => { leave(); setPlace(next); })}
          <p>{t.note}</p>
        </div>
        {decor && <div>
          {choice(t.decor, decors, t.decors, pictures.decors, decor, furnish)}
          <p>{t.decorNote}</p>
        </div>}
        <div className="build-end"><div className="build-size"><span aria-hidden="true">{t.size}<b>{measure}</b></span>
          <input type="range" min={sizes.min} max={sizes.max} step={sizes.step} value={size} aria-label={t.size} aria-valuetext={measure} onChange={(event) => change({ ...design, size: Number(event.target.value) })} /></div>
        <a className="button" href={`https://oconuco.vercel.app/${lang}/${lang === 'en' ? 'bioconstruction' : 'bioconstruccion'}?obra=${writeDesign(design)}#solicitud`}>{t.open}</a></div>
      </div>
    </div>
  );
}
