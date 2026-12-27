import { useEffect, useId, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { PLANE } from './plane';

/** Real airfields: latitude, longitude, and the side of the mark where the name goes. */
const FIELDS = {
  MDST: { name: 'Santiago', at: [19.406, -70.605], side: 'left' },
  MDPP: { name: 'Puerto Plata', at: [19.758, -70.57], side: 'right' },
  MDCY: { name: 'Samaná', at: [19.267, -69.742], side: 'right' },
  MDJB: { name: 'La Isabela', at: [18.573, -69.986], side: 'right' },
  MDPC: { name: 'Punta Cana', at: [18.567, -68.363], side: 'under' },
  MDBH: { name: 'Barahona', at: [18.251, -71.12], side: 'right' },
} as const;
type Code = keyof typeof FIELDS;
const BASE: Code = 'MDST';
const STOPS = (Object.keys(FIELDS) as Code[]).filter((code) => code !== BASE);

/** The chart: the corner at the top left, its size in drawing units, and units per degree of latitude. */
const [TOP, LEFT, WIDTH, HEIGHT, SCALE] = [19.95, -71.45, 1000, 560, 311];
const SHRINK = Math.cos((19 * Math.PI) / 180);
const plot = (lat: number, lon: number): [number, number] => [(lon - LEFT) * SHRINK * SCALE, (TOP - lat) * SCALE];
const place = (code: Code) => plot(...(FIELDS[code].at as readonly [number, number]));

/** Invented: how the airplane flies, what the hours cost, and where the accounts start. */
const KNOTS = 95;
const PRICE = 180;
const PAY = 30;
const START = { hobbs: 2418.6, tach: 1932.4, student: 5.6, inspection: 11.4 };
const tenth = (value: number) => Math.round(value * 10) / 10;

type Reason = 0 | 1 | 2;
interface Entry { id: number; route: Code[]; solo: boolean; hobbs: number; tach: number; from: number; voided?: Reason }

const text = {
  en: {
    chart: 'Chart of the airfields. Choose up to two stops.', nm: 'nautical miles', kind: 'Who is on board', dual: 'With an instructor', solo: 'Student alone', log: 'Log the flight', flying: 'In the air', local: 'Around Santiago',
    hobbs: 'Hobbs', tach: 'Tach', charges: 'Moves the money', wears: 'Moves the engine', student: 'Student, hours left', bill: 'Student pays', pay: 'Instructor earns', inspection: 'Hours to inspection',
    book: 'Logbook', empty: 'No flights yet. Log one and it is written here.', void: 'Void', why: 'Why is it void?', keep: 'Keep it', reasons: ['Wrong student', 'Wrong airplane', 'Wrong reading'], voided: 'Void', h: 'h',
    said: (e: Entry, left: string, due: string) => `${e.hobbs.toFixed(1)} h on the Hobbs, ${e.tach.toFixed(1)} h on the Tach. The student has ${left} h left, and the inspection is in ${due} h.`,
    undone: 'The flight stays in the book, and it no longer counts in any account.',
    debt: 'The flight is saved even when the student has no hours left. The balance goes below zero, where everyone can see it.',
  },
  es: {
    chart: 'Carta de los aeropuertos. Elige hasta dos paradas.', nm: 'millas náuticas', kind: 'Quién va a bordo', dual: 'Con instructor', solo: 'Estudiante solo', log: 'Registrar el vuelo', flying: 'En el aire', local: 'Cerca de Santiago',
    hobbs: 'Hobbs', tach: 'Tach', charges: 'Mueve el dinero', wears: 'Mueve el motor', student: 'Horas del estudiante', bill: 'El estudiante paga', pay: 'El instructor gana', inspection: 'Horas para la inspección',
    book: 'Bitácora', empty: 'Todavía no hay vuelos. Registra uno y se anota aquí.', void: 'Anular', why: '¿Por qué se anula?', keep: 'Dejarlo', reasons: ['Estudiante equivocado', 'Avión equivocado', 'Lectura equivocada'], voided: 'Anulado', h: 'h',
    said: (e: Entry, left: string, due: string) => `${e.hobbs.toFixed(1)} h en el Hobbs, ${e.tach.toFixed(1)} h en el Tach. Al estudiante le quedan ${left} h y faltan ${due} h para la inspección.`,
    undone: 'El vuelo se queda en la bitácora y ya no suma en ninguna cuenta.',
    debt: 'El vuelo se guarda aunque al estudiante no le queden horas. El saldo baja de cero, donde todos lo ven.',
  },
};

const rad = (degrees: number) => (degrees * Math.PI) / 180;
/** Nautical miles and true course between two airfields. */
function leg(from: Code, to: Code) {
  const [[a, b], [c, d]] = [FIELDS[from].at, FIELDS[to].at];
  const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
  const course = Math.atan2(Math.sin(rad(d - b)) * Math.cos(rad(c)), Math.cos(rad(a)) * Math.sin(rad(c)) - Math.sin(rad(a)) * Math.cos(rad(c)) * Math.cos(rad(d - b)));
  return { miles: 6880.1 * Math.asin(Math.sqrt(h)), course: ((course * 180) / Math.PI + 360) % 360 };
}
const legsOf = (route: Code[]) => route.slice(1).map((to, i) => ({ from: route[i]!, to, ...leg(route[i]!, to) }));

/** The Hobbs runs whenever the engine does. The Tach runs slower than a clock, because the engine seldom works at full power. */
function hoursOf(route: Code[]) {
  const legs = legsOf(route);
  const hobbs = legs.length ? tenth(0.3 + legs.reduce((sum, { miles }) => sum + miles / KNOTS + 0.1, 0)) : 1;
  return { hobbs, tach: tenth(hobbs * 0.8) };
}

/** Every account is the sum of the flights that still count. Nothing is stored, so nothing has to be put back. */
function accountsOf(book: Entry[]) {
  const live = book.filter((entry) => entry.voided === undefined);
  const sum = (of: (entry: Entry) => number) => live.reduce((total, entry) => total + of(entry), 0);
  return {
    student: tenth(START.student - sum((e) => e.hobbs)),
    inspection: tenth(START.inspection - sum((e) => e.tach)),
    bill: sum((e) => e.hobbs) * PRICE,
    pay: sum((e) => (e.solo ? 0 : e.hobbs)) * PAY,
  };
}

/** A counter of printed wheels, as in the airplane. The last wheel of an hour meter has the other color. */
function Drum({ value, digits, decimals = 0, label, money = false }: { value: number; digits: number; decimals?: number; label: string; money?: boolean }) {
  const shown = value.toFixed(decimals);
  const wheels = shown.replace('.', '').padStart(digits, '0').split('');
  return (
    <span className="drum" role="img" aria-label={`${label}: ${money ? 'US$' : ''}${shown}`}>
      {money && <i>US$</i>}
      {wheels.map((digit, i) => (
        <span key={wheels.length - i} className="drum-wheel" data-tenth={(decimals > 0 && i === wheels.length - 1) || undefined}>
          <span style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>{'0123456789'.split('').map((n) => <b key={n}>{n}</b>)}</span>
        </span>
      ))}
    </span>
  );
}

const SWEEP = 135;
/** A round instrument. The colored arcs mean what they mean in a cockpit: yellow is caution, red is the limit. */
function Dial({ value, low, high, step, red, yellow, label }: { value: number; low: number; high: number; step: number; red: number; yellow: number; label: string }) {
  const id = useId();
  const turn = (n: number) => -SWEEP + ((Math.min(high, Math.max(low, n)) - low) / (high - low)) * SWEEP * 2;
  const point = (n: number, r: number) => { const a = rad(turn(n) - 90); return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; };
  const arc = (from: number, to: number) => `M${point(from, 79)}A79 79 0 ${turn(to) - turn(from) > 180 ? 1 : 0} 1 ${point(to, 79)}`;
  const marks = Array.from({ length: Math.round(high - low) + 1 }, (_, i) => low + i);
  return (
    <svg className="dial" viewBox="-108 -108 216 216" role="img" aria-label={`${label}: ${value.toFixed(1)}`}>
      <defs>
        <linearGradient id={`${id}rim`} x1=".15" y1="0" x2=".85" y2="1"><stop stopColor="#a4adb7" /><stop offset=".28" stopColor="#4a525c" /><stop offset=".55" stopColor="#1d2228" /><stop offset=".85" stopColor="#4d5660" /><stop offset="1" stopColor="#87919c" /></linearGradient>
        <linearGradient id={`${id}lip`} x1=".15" y1="0" x2=".85" y2="1"><stop stopColor="#050607" /><stop offset=".6" stopColor="#23292f" /><stop offset="1" stopColor="#7d8792" /></linearGradient>
        <radialGradient id={`${id}face`} cy=".62"><stop stopColor="#1c2127" /><stop offset=".72" stopColor="#0c0e11" /><stop offset="1" stopColor="#020203" /></radialGradient>
        <linearGradient id={`${id}shine`} x1="0" y1="0" x2=".3" y2="1"><stop stopColor="#fff" stopOpacity=".34" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id={`${id}hub`} x2="0" y2="1"><stop stopColor="#6b747e" /><stop offset="1" stopColor="#14171b" /></linearGradient>
      </defs>
      <circle r="106" fill={`url(#${id}rim)`} /><circle r="97" fill={`url(#${id}lip)`} /><circle r="92" fill={`url(#${id}face)`} />
      <path d={arc(low, red)} className="dial-red" /><path d={arc(red, yellow)} className="dial-yellow" />
      {marks.map((n) => <path key={n} d={`M${point(n, 86)}L${point(n, (n - low) % step === 0 ? 70 : 78)}`} className="dial-mark" data-long={(n - low) % step === 0 || undefined} />)}
      {marks.filter((n) => (n - low) % step === 0).map((n) => { const [x, y] = point(n, 54).split(' '); return <text key={n} x={x} y={y} dy=".36em">{n}</text>; })}
      <g className="dial-needle" style={{ transform: `rotate(${turn(value)}deg)` }}><path d="M-3.4 16L-2.2 -66L0 -78L2.2 -66L3.4 16z" /><circle r="10" fill={`url(#${id}hub)`} /></g>
      <path d="M-86 -14A87 87 0 0 1 58 -65C20 -58 -44 -44 -86 -14z" fill={`url(#${id}shine)`} />
    </svg>
  );
}

export default function Flight({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [stops, setStops] = useState<Code[]>(['MDCY']);
  const [solo, setSolo] = useState(false);
  const [book, setBook] = useState<Entry[]>([]);
  /** From 0 to 1 while the airplane is in the air. */
  const [flown, setFlown] = useState<number | null>(null);
  const [asking, setAsking] = useState<number | null>(null);
  const [says, setSays] = useState('');
  const frame = useRef(0);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const route: Code[] = stops.length ? [BASE, ...stops, BASE] : [BASE];
  const legs = legsOf(route);
  const hours = hoursOf(route);
  const miles = legs.reduce((sum, { miles }) => sum + miles, 0);
  const accounts = accountsOf(book);
  // The clocks are in the airplane, so voiding a flight on paper does not turn them back.
  const clock = book.reduce((at, entry) => ({ hobbs: at.hobbs + entry.hobbs, tach: at.tach + entry.tach }), { hobbs: START.hobbs, tach: START.tach });

  const land = () => {
    const entry: Entry = { id: book.length + 1, route, solo, ...hours, from: tenth(clock.hobbs) };
    const next = [...book, entry];
    const after = accountsOf(next);
    setBook(next);
    setFlown(null);
    setSays(`${t.said(entry, after.student.toFixed(1), after.inspection.toFixed(1))}${after.student < 0 && accounts.student >= 0 ? ` ${t.debt}` : ''}`);
  };
  const fly = () => {
    setAsking(null);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land();
    const began = performance.now();
    const turn = (now: number) => {
      const at = Math.max(0, now - began) / (1500 + miles * 9);
      if (at >= 1) return land();
      setFlown(at);
      frame.current = requestAnimationFrame(turn);
    };
    setFlown(0);
    frame.current = requestAnimationFrame(turn);
  };
  const choose = (code: Code) => setStops(stops.includes(code) ? stops.filter((stop) => stop !== code) : [...stops, code].slice(-2));
  const voidFlight = (id: number, reason: Reason) => {
    setBook(book.map((entry) => (entry.id === id ? { ...entry, voided: reason } : entry)));
    setAsking(null);
    setSays(t.undone);
    list.current?.focus();
  };

  /** Where the airplane is, and which way it points. A local flight is a circle beside the airfield. */
  const plane = (() => {
    const [x, y] = place(BASE);
    if (flown === null) return { x, y, turn: legs[0]?.course ?? 45 };
    if (!legs.length) { const a = flown * Math.PI * 2; return { x: x + 46 - Math.cos(a) * 46, y: y - Math.sin(a) * 46, turn: (a * 180) / Math.PI }; }
    let left = flown * miles;
    const now = legs.find((one, i) => left <= one.miles || i === legs.length - 1 || ((left -= one.miles), false))!;
    const [[ax, ay], [bx, by]] = [place(now.from), place(now.to)];
    const share = Math.min(1, left / now.miles);
    return { x: ax + (bx - ax) * share, y: ay + (by - ay) * share, turn: now.course };
  })();
  const air = flown ?? 0;
  const line = legs.length ? `M${route.map((code) => place(code).map((n) => n.toFixed(1)).join(' ')).join('L')}` : `M${place(BASE).join(' ')}a46 46 0 1 1 92 0a46 46 0 1 1 -92 0`;
  const names = (way: Code[]) => (way.length > 1 ? way.map((code) => FIELDS[code].name).join(', ') : t.local);

  return (
    <div className="flight" data-solid>
      <div className="flight-chart" role="group" aria-label={t.chart}>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          {[19.5, 19, 18.5].map((lat) => { const [, y] = plot(lat, LEFT); return <g key={lat}><path className="grid" d={`M0 ${y}H${WIDTH}`} />{lat % 1 === 0 && <text className="grid-name" x="8" y={y - 7}>{lat}°N</text>}</g>; })}
          {[-71, -70.5, -70, -69.5, -69, -68.5].map((lon) => { const [x] = plot(TOP, lon); return <g key={lon}><path className="grid" d={`M${x} 0V${HEIGHT}`} />{lon % 1 === 0 && <text className="grid-name" x={x + 7} y="20">{-lon}°W</text>}</g>; })}
          <g transform={`translate(${place('MDJB').join(' ')})`} className="rose">
            <circle r="118" />{Array.from({ length: 72 }, (_, i) => <path key={i} transform={`rotate(${i * 5})`} d={`M0 -118V${i % 6 === 0 ? -100 : i % 2 === 0 ? -106 : -111}`} />)}
          </g>
          {STOPS.map((code) => <path key={code} className="airway" d={`M${place(BASE).join(' ')}L${place(code).join(' ')}`} />)}
          <path className="course" d={line} /><path className="course flown" d={line} pathLength={1} strokeDasharray={`${air} 2`} />
          {legs.filter((one, i) => !legs.slice(0, i).some((other) => other.from === one.to && other.to === one.from)).map((one) => {
            const [[ax, ay], [bx, by]] = [place(one.from), place(one.to)];
            return <text key={one.to} className="leg" x={(ax + bx) / 2} y={(ay + by) / 2} dy="-1em">{String(Math.round(one.course)).padStart(3, '0')}°, {Math.round(one.miles)} NM</text>;
          })}
        </svg>
        <span className="airfield" data-side={FIELDS[BASE].side} data-base style={spot(BASE)}><i /><span><b>{BASE}</b>{FIELDS[BASE].name}</span></span>
        {STOPS.map((code) => (
          <button key={code} type="button" className="airfield" data-side={FIELDS[code].side} style={spot(code)} aria-pressed={stops.includes(code)} disabled={flown !== null} onClick={() => choose(code)}><i /><span><b>{code}</b>{FIELDS[code].name}</span></button>
        ))}
        {/* Above the marks, so the airplane passes over the field where it lands. */}
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true"><g transform={`translate(${plane.x.toFixed(1)} ${plane.y.toFixed(1)}) rotate(${plane.turn.toFixed(1)})`}><path className="plane" d={PLANE} /></g></svg>
      </div>

      <div className="flight-plan">
        <p className="flight-route"><b>{names(route)}</b><span>{legs.length > 0 && `${Math.round(miles)} ${t.nm}`}</span></p>
        <fieldset className="choice"><legend>{t.kind}</legend><div className="segments">
          {[false, true].map((alone) => <label key={String(alone)}><input type="radio" name="flight-kind" checked={solo === alone} disabled={flown !== null} onChange={() => setSolo(alone)} /><span>{alone ? t.solo : t.dual}</span></label>)}
        </div></fieldset>
        <button type="button" className="button" aria-disabled={flown !== null} onClick={() => flown === null && fly()}>{flown === null ? t.log : t.flying}</button>
        <p className="flight-says" role="status">{says}</p>
      </div>

      <div className="flight-panel">
        <section data-clock="hobbs">
          <header><h4>{t.hobbs}</h4><p>{t.charges}</p><Drum value={tenth(clock.hobbs + hours.hobbs * air)} digits={5} decimals={1} label={t.hobbs} /></header>
          <figure><Dial value={accounts.student} low={-4} high={10} step={2} red={0} yellow={5} label={t.student} /><figcaption>{t.student}<b>{accounts.student.toFixed(1)}</b></figcaption></figure>
          <div className="flight-sums">
            <p><span>{t.bill}</span><Drum value={Math.round(accounts.bill)} digits={5} label={t.bill} money /></p>
            <p><span>{t.pay}</span><Drum value={Math.round(accounts.pay)} digits={5} label={t.pay} money /></p>
          </div>
        </section>
        <section data-clock="tach">
          <header><h4>{t.tach}</h4><p>{t.wears}</p><Drum value={tenth(clock.tach + hours.tach * air)} digits={5} decimals={1} label={t.tach} /></header>
          <figure><Dial value={accounts.inspection} low={-2} high={12} step={2} red={0} yellow={10} label={t.inspection} /><figcaption>{t.inspection}<b>{accounts.inspection.toFixed(1)}</b></figcaption></figure>
        </section>
      </div>

      <div className="flight-book">
        <h4>{t.book}</h4>
        {book.length === 0 && <p>{t.empty}</p>}
        <ol ref={list} tabIndex={-1}>
          {[...book].reverse().map((entry) => (
            <li key={entry.id} data-void={entry.voided !== undefined || undefined}>
              <span className="flight-number">{entry.id}</span>
              <span className="flight-entry">{names(entry.route)}<small>{entry.solo ? t.solo : t.dual}, Hobbs {entry.from.toFixed(1)} + {entry.hobbs.toFixed(1)}</small></span>
              {entry.voided !== undefined ? <strong>{t.voided}: {t.reasons[entry.voided]}</strong>
                : asking === entry.id ? <span className="flight-why" role="group" aria-label={t.why}><span>{t.why}</span>{t.reasons.map((reason, i) => <button key={reason} type="button" autoFocus={i === 0} onClick={() => voidFlight(entry.id, i as Reason)}>{reason}</button>)}<button type="button" onClick={() => setAsking(null)}>{t.keep}</button></span>
                : <button type="button" disabled={flown !== null} aria-label={`${t.void} ${entry.id}: ${names(entry.route)}`} onClick={() => setAsking(entry.id)}>{t.void}</button>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function spot(code: Code) {
  const [x, y] = place(code);
  return { left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` };
}
