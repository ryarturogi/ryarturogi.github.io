import { useState, type CSSProperties } from 'react';
import coast from '../assets/map/coast.json';
import type { Lang } from '../i18n/content';
import { FIELDS, leg } from './airfields';
import { BASE, NAMES, useBook, type Code } from './logbook';
import { PLANE } from './plane';

interface Props { lang: Lang; satellite: { src: string; srcSet: string }; relief: string }
const VIEWS = ['satellite', 'cockpit', 'chart'] as const;
type View = (typeof VIEWS)[number];

/** The part of the world in the pictures and the coastline, and the part of them that is on screen, in drawing units. */
const FRAME = { west: -72.6, east: -67.6, north: 20.3, south: 17.1 };
const [LEFT, TOP, WIDTH, HEIGHT] = [95, 52, 815, 540];
const at = (lat: number, lon: number): [number, number] => [((lon - FRAME.west) / (FRAME.east - FRAME.west)) * 1000, ((FRAME.north - lat) / (FRAME.north - FRAME.south)) * coast.height];
const place = (code: Code) => at(...(FIELDS[code].at as readonly [number, number]));
const spot = (x: number, y: number) => ({ left: `${((x - LEFT) / WIDTH) * 100}%`, top: `${((y - TOP) / HEIGHT) * 100}%` });
/** The pictures cover the whole frame, so they are larger than the box that shows them. */
const PICTURE = { ...spot(0, 0), width: `${100000 / WIDTH}%`, height: `${(coast.height / HEIGHT) * 100}%` };

/** Invented: the flights of the last months, and one that was saved without a route. */
const PAST: [Code[], number][] = [[['MDST', 'MDPP'], 9], [['MDST', 'MDCY'], 6], [['MDST', 'MDJB'], 5], [['MDST', 'MDCY', 'MDPC', 'MDST'], 2]];
const LOST = { tail: 'HI-103', hobbs: 2.1, bill: 378 };
const STOPS = (Object.keys(FIELDS) as Code[]).filter((code) => code !== BASE);

/** Both ways are one line, and a round trip counts as one flight. The line starts at the base when it touches it. */
function legsOf(flights: [Code[], number][]) {
  const legs = new Map<string, { id: string; from: Code; to: Code; flights: number }>();
  for (const [route, count] of flights) {
    const pairs = new Set(route.slice(1).map((to, i) => [route[i]!, to].sort((a, b) => Number(b === BASE) - Number(a === BASE) || a.localeCompare(b)).join('-')));
    for (const id of pairs) {
      const [from, to] = id.split('-') as [Code, Code];
      legs.set(id, { id, from, to, flights: (legs.get(id)?.flights ?? 0) + count });
    }
  }
  return [...legs.values()].sort((a, b) => b.flights - a.flights || a.id.localeCompare(b.id));
}

const text = {
  en: {
    view: 'Map', views: { satellite: 'Satellite', cockpit: 'Cockpit', chart: 'Chart' }, routes: 'Routes flown', flights: (n: number) => (n === 1 ? '1 flight' : `${n} flights`), course: (out: string, back: string) => `Course ${out}°, back ${back}°`,
    lost: '1 flight is not on the map: it was saved without its route. Where did it go?', saved: (name: string) => `Route saved: Santiago, ${name}, Santiago. Only the map changed.`, undo: 'Remove its route', hours: 'on the Hobbs', bill: 'Student pays',
    notice: 'The lines join the airfields. They are not the path flown. Not for navigation.', credit: { satellite: 'Image: NASA, USGS, Landsat.', cockpit: 'Terrain: NASA, METI, ASTER.', chart: '' },
  },
  es: {
    view: 'Mapa', views: { satellite: 'Satélite', cockpit: 'Cabina', chart: 'Carta' }, routes: 'Rutas voladas', flights: (n: number) => (n === 1 ? '1 vuelo' : `${n} vuelos`), course: (out: string, back: string) => `Rumbo ${out}°, regreso ${back}°`,
    lost: '1 vuelo no está en el mapa: se guardó sin su ruta. ¿Adónde fue?', saved: (name: string) => `Ruta guardada: Santiago, ${name}, Santiago. Solo cambió el mapa.`, undo: 'Quitar su ruta', hours: 'en el Hobbs', bill: 'El estudiante paga',
    notice: 'Las líneas unen los aeropuertos. No son el recorrido volado. No usar para navegar.', credit: { satellite: 'Imagen: NASA, USGS, Landsat.', cockpit: 'Relieve: NASA, METI, ASTER.', chart: '' },
  },
};
const degrees = (course: number) => String(Math.round(course) % 360 || 360).padStart(3, '0');

export default function Routes({ lang, satellite, relief }: Props) {
  const t = text[lang];
  const { entries, night } = useBook();
  const [view, setView] = useState<View>('satellite');
  const [chosen, setChosen] = useState('MDST-MDCY');
  const [found, setFound] = useState<Code>();

  const logged = entries.filter((entry) => entry.voided === undefined && entry.route.length > 1).map((entry): [Code[], number] => [entry.route, 1]);
  const legs = legsOf([...PAST, ...logged, ...(found ? [[[BASE, found, BASE], 1] as [Code[], number]] : [])]);
  const now = legs.find(({ id }) => id === chosen) ?? legs[0]!;
  const most = legs[0]!.flights;
  const way = leg(now.from, now.to);
  const [[ax, ay], [bx, by]] = [place(now.from), place(now.to)];
  const visited = new Set(legs.flatMap(({ from, to }) => [from, to]));

  return (
    <div className="routes" data-solid data-view={view} data-night={(night && view !== 'satellite') || undefined}>
      <div className="routes-map">
        {view === 'satellite' && <img {...satellite} sizes="(max-width: 980px) 125vw, 80vw" alt="" style={PICTURE} loading="lazy" />}
        <svg viewBox={`${LEFT} ${TOP} ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          {view === 'cockpit' && <><path className="routes-abroad" d={coast.neighbors} /><path className="routes-land" d={coast.home} /><path className="routes-border" d={coast.border} /></>}
        </svg>
        {view === 'cockpit' && <img className="routes-relief" src={relief} alt="" style={PICTURE} loading="lazy" />}
        <svg viewBox={`${LEFT} ${TOP} ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          {[18, 18.5, 19, 19.5].map((lat) => (view === 'chart' || lat % 1 === 0) && <path key={lat} className="routes-grid" d={`M0 ${at(lat, 0)[1]}H1000`} />)}
          {[-72, -71.5, -71, -70.5, -70, -69.5, -69, -68.5].map((lon) => (view === 'chart' || lon % 1 === 0) && <path key={lon} className="routes-grid" d={`M${at(0, lon)[0]} 0V${coast.height}`} />)}
          {view === 'chart' && <g className="routes-rose" transform={`translate(${place(BASE).join(' ')})`}><circle r="96" />{Array.from({ length: 72 }, (_, i) => <path key={i} transform={`rotate(${i * 5})`} d={`M0 -96V${i % 6 === 0 ? -80 : i % 2 === 0 ? -86 : -90}`} />)}</g>}
          {legs.map(({ id, from, to, flights }) => {
            const d = `M${place(from).join(' ')}L${place(to).join(' ')}`;
            return <g key={id} className="routes-leg" data-on={id === now.id || undefined} style={{ '--w': 2.2 + 4.2 * Math.sqrt(flights / most) } as CSSProperties} onClick={() => setChosen(id)}><path d={d} /><path d={d} /><path d={d} /></g>;
          })}
          <g className="routes-plane" transform={`translate(${ax + (bx - ax) * 0.5} ${ay + (by - ay) * 0.5}) rotate(${way.course})`}><path d={PLANE} /></g>
        </svg>
        {(Object.keys(FIELDS) as Code[]).map((code) => (
          <span key={code} className="routes-field" data-side={code === 'MDST' ? 'left' : code === 'MDPC' ? 'under' : FIELDS[code].side} data-flown={visited.has(code) || undefined} style={spot(...place(code))}><i /><span><b>{code}</b>{NAMES[code]}</span></span>
        ))}
      </div>
      <fieldset className="choice"><legend className="sr-only">{t.view}</legend><div className="segments">
        {VIEWS.map((one) => <label key={one}><input type="radio" name="routes-view" checked={view === one} onChange={() => setView(one)} /><span>{t.views[one]}</span></label>)}
      </div></fieldset>

      <div className="routes-side">
        <h4>{t.routes}</h4>
        <ul>
          {legs.map(({ id, from, to, flights }) => {
            const { miles, course } = leg(from, to);
            return <li key={id}><button type="button" aria-pressed={id === now.id} onClick={() => setChosen(id)}><b>{NAMES[from]}, {NAMES[to]}</b><b>{t.flights(flights)}</b><span>{Math.round(miles)} NM. {t.course(degrees(course), degrees(course + 180))}</span></button></li>;
          })}
        </ul>
      </div>
      <div className="routes-lost">
        <p role="status">{found ? t.saved(NAMES[found]) : t.lost}</p>
        <div>{found ? <button type="button" onClick={() => setFound(undefined)}>{t.undo}</button>
          : STOPS.map((code) => <button key={code} type="button" onClick={() => { setFound(code); setChosen(`${BASE}-${code}`); }}>{NAMES[code]}</button>)}</div>
        <p><b>{LOST.tail}</b>, {LOST.hobbs.toFixed(1)} h {t.hours}. {t.bill} <b>US${LOST.bill}</b>.</p>
      </div>
      <p className="routes-credit">{t.notice} {t.credit[view]}</p>
    </div>
  );
}
