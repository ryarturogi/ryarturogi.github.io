import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';
import { Counter, Gauge, Sign } from './Glass';
import { accountsOf, balanceTone, BASE, clocksOf, LOW, NAMES, STUDENT, TAIL, tenth, useBook, write, type Code, type Entry, type Reason } from './logbook';
import { PLANE } from './plane';

/** Real airfields: latitude, longitude, and the side of the mark where the name goes. */
const FIELDS = {
  MDST: { at: [19.406, -70.605], side: 'left' },
  MDPP: { at: [19.758, -70.57], side: 'right' },
  MDCY: { at: [19.267, -69.742], side: 'right' },
  MDJB: { at: [18.573, -69.986], side: 'right' },
  MDPC: { at: [18.567, -68.363], side: 'under' },
  MDBH: { at: [18.251, -71.12], side: 'right' },
} as const satisfies Record<Code, unknown>;
const STOPS = (Object.keys(FIELDS) as Code[]).filter((code) => code !== BASE);

/** The chart: the corner at the top left, its size in drawing units, and units per degree of latitude. */
const [TOP, LEFT, WIDTH, HEIGHT, SCALE] = [19.95, -71.45, 1000, 560, 311];
const SHRINK = Math.cos((19 * Math.PI) / 180);
const plot = (lat: number, lon: number): [number, number] => [(lon - LEFT) * SHRINK * SCALE, (TOP - lat) * SCALE];
const place = (code: Code) => plot(...(FIELDS[code].at as readonly [number, number]));

/** Invented: how fast the airplane flies. */
const KNOTS = 95;
/** The student's balance is drawn on a bar of this many hours. */
const FULL = 10;

const text = {
  en: {
    chart: 'Chart of the airfields. Choose up to two stops.', nm: 'nautical miles', kind: 'Who is on board', dual: 'With an instructor', solo: 'Student alone', log: 'Log the flight', flying: 'In the air', local: 'Around Santiago',
    hobbs: 'Hobbs', tach: 'Tach', charges: 'Moves the money', wears: 'Moves the engine', light: 'Light', day: 'Day', night: 'Night', airplane: 'Airplane', account: 'Account', left: 'Hours left', next: 'After this flight', bill: 'Student pays', pay: 'Instructor earns', inspection: 'Hours to inspection', due: 'Due in', over: 'Overdue by', hours: 'hours', states: { ok: 'Enough hours', warn: 'Running low', bad: 'Below zero' },
    book: 'Logbook', empty: 'No flights yet. Log one and it is written here.', void: 'Void', why: 'Why is it void?', keep: 'Keep it', reasons: ['Wrong student', 'Wrong airplane', 'Wrong reading'], voided: 'Void', h: 'h',
    said: (e: Entry, left: string, due: string) => `${e.hobbs.toFixed(1)} h on the Hobbs, ${e.tach.toFixed(1)} h on the Tach. The student has ${left} h left, and the inspection is in ${due} h.`,
    undone: 'The flight stays in the book, and it no longer counts in any account.',
    debt: 'The flight is saved even when the student has no hours left. The balance goes below zero, where everyone can see it.',
  },
  es: {
    chart: 'Carta de los aeropuertos. Elige hasta dos paradas.', nm: 'millas náuticas', kind: 'Quién va a bordo', dual: 'Con instructor', solo: 'Estudiante solo', log: 'Registrar el vuelo', flying: 'En el aire', local: 'Cerca de Santiago',
    hobbs: 'Hobbs', tach: 'Tach', charges: 'Mueve el dinero', wears: 'Mueve el motor', light: 'Luz', day: 'Día', night: 'Noche', airplane: 'Aeronave', account: 'Cuenta', left: 'Horas disponibles', next: 'Después de este vuelo', bill: 'El estudiante paga', pay: 'El instructor gana', inspection: 'Horas para la inspección', due: 'Faltan', over: 'Pasada por', hours: 'horas', states: { ok: 'Tiene horas', warn: 'Quedan pocas', bad: 'Bajo cero' },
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

export default function Flight({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [stops, setStops] = useState<Code[]>(['MDCY']);
  const [solo, setSolo] = useState(false);
  const { entries: book, night } = useBook();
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
  const planned = accountsOf([...book, { solo, ...hours }]);
  const clock = clocksOf(book);

  const land = () => {
    const entry: Entry = { id: book.length + 1, route, solo, ...hours, from: clock.hobbs };
    const next = [...book, entry];
    const after = accountsOf(next);
    write({ entries: next });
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
    write({ entries: book.map((entry) => (entry.id === id ? { ...entry, voided: reason } : entry)) });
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
  const names = (way: Code[]) => (way.length > 1 ? way.map((code) => NAMES[code]).join(', ') : t.local);

  return (
    <div className="flight" data-night={night || undefined} data-solid>
      <div className="flight-chart" role="group" aria-label={t.chart}><div className="flight-map">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
          {[19.5, 19, 18.5].map((lat) => { const [, y] = plot(lat, LEFT); return <g key={lat}><path className="grid" d={`M0 ${y}H${WIDTH}`} />{lat % 1 === 0 && <text className="grid-name" x="8" y={y - 7}>{lat}°N</text>}</g>; })}
          {[-71, -70.5, -70, -69.5, -69, -68.5].map((lon) => { const [x] = plot(TOP, lon); return <g key={lon}><path className="grid" d={`M${x} ${-HEIGHT}V${HEIGHT * 2}`} />{lon % 1 === 0 && <text className="grid-name" x={x + 7} y="20">{-lon}°W</text>}</g>; })}
          <g transform={`translate(${place('MDJB').join(' ')})`} className="rose">
            <circle r="118" />{Array.from({ length: 72 }, (_, i) => <path key={i} transform={`rotate(${i * 5})`} d={`M0 -118V${i % 6 === 0 ? -100 : i % 2 === 0 ? -106 : -111}`} />)}
          </g>
          {STOPS.map((code) => <path key={code} className="airway" d={`M${place(BASE).join(' ')}L${place(code).join(' ')}`} />)}
          <path className="course" d={line} /><path className="course flown" d={line} pathLength={1} strokeDasharray={`${air} 2`} />
          {legs.filter((one, i) => !legs.slice(0, i).some((other) => other.from === one.to && other.to === one.from)).map((one, i) => {
            const [[ax, ay], [bx, by]] = [place(one.from), place(one.to)];
            return <text key={one.to} className="leg" x={(ax + bx) / 2} y={(ay + by) / 2} dy={i === 2 ? '1.7em' : '-1em'}>{String(Math.round(one.course)).padStart(3, '0')}°, {Math.round(one.miles)} NM</text>;
          })}
        </svg>
        <span className="airfield" data-side={FIELDS[BASE].side} data-base style={spot(BASE)}><i /><span><b>{BASE}</b>{NAMES[BASE]}</span></span>
        {STOPS.map((code) => (
          <button key={code} type="button" className="airfield" data-side={FIELDS[code].side} style={spot(code)} aria-pressed={stops.includes(code)} disabled={flown !== null} onClick={() => choose(code)}><i /><span><b>{code}</b>{NAMES[code]}</span></button>
        ))}
        {/* Above the marks, so the airplane passes over the field where it lands. */}
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true"><g transform={`translate(${plane.x.toFixed(1)} ${plane.y.toFixed(1)}) rotate(${plane.turn.toFixed(1)})`}><path className="plane" d={PLANE} /></g></svg>
      </div></div>

      <div className="flight-plan">
        <p className="flight-route"><b>{names(route)}</b><span>{legs.length > 0 && `${Math.round(miles)} ${t.nm}`}</span></p>
        <fieldset className="choice"><legend>{t.kind}</legend><div className="segments">
          {[false, true].map((alone) => <label key={String(alone)}><input type="radio" name="flight-kind" checked={solo === alone} disabled={flown !== null} onChange={() => setSolo(alone)} /><span>{alone ? t.solo : t.dual}</span></label>)}
        </div></fieldset>
        <fieldset className="choice"><legend>{t.light}</legend><div className="segments">
          {[false, true].map((dark) => <label key={String(dark)}><input type="radio" name="flight-light" checked={night === dark} onChange={() => write({ night: dark })} /><span>{dark ? t.night : t.day}</span></label>)}
        </div></fieldset>
        <button type="button" className="button" aria-disabled={flown !== null} onClick={() => flown === null && fly()}>{flown === null ? t.log : t.flying}</button>
        <p className="flight-says" role="status">{says}</p>
      </div>

      <div className="flight-deck">
        <section>
          <h4>{t.airplane} <span>{TAIL}</span></h4>
          <p className="deck-clock"><span><b>{t.hobbs}</b>{t.charges}</span><Counter value={tenth(clock.hobbs + hours.hobbs * air)} label={t.hobbs} /></p>
          <p className="deck-clock"><span><b>{t.tach}</b>{t.wears}</span><Counter value={tenth(clock.tach + hours.tach * air)} label={t.tach} /></p>
        </section>
        <section data-tone={balanceTone(accounts.student)}>
          <h4>{t.account} <span>{STUDENT}</span></h4>
          <p className="deck-balance"><span>{t.left}</span><b data-account="student">{accounts.student.toFixed(1)}<small> h</small></b></p>
          {/* The blue part is what this flight will take. */}
          <div className="deck-bar" aria-hidden="true" style={{ '--now': `${share(accounts.student)}%`, '--next': `${share(planned.student)}%`, '--low': `${share(LOW)}%` } as CSSProperties}><i /><u /><s /></div>
          <p className="deck-state"><Sign tone={balanceTone(accounts.student)} />{t.states[balanceTone(accounts.student)]}</p>
          <dl>
            <div data-next><dt>{t.next}</dt><dd>{planned.student.toFixed(1)} h</dd></div>
            <div><dt>{t.bill}</dt><dd data-account="bill">US${accounts.bill}</dd></div>
            <div><dt>{t.pay}</dt><dd data-account="pay">US${accounts.pay}</dd></div>
          </dl>
        </section>
        <section>
          <h4>{t.inspection}</h4>
          <Gauge left={accounts.inspection} next={planned.inspection} words={{ due: t.due, over: t.over, hours: t.hours, label: t.inspection }} />
          <dl><div data-next><dt>{t.next}</dt><dd>{planned.inspection.toFixed(1)} h</dd></div></dl>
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

const share = (hours: number) => Math.min(100, Math.max(0, (hours / FULL) * 100));
function spot(code: Code) {
  const [x, y] = place(code);
  return { left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` };
}
