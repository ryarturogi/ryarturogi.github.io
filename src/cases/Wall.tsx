import { useState } from 'react';
import type { Lang } from '../i18n/content';
import { Gauge, Sign } from './Glass';
import { accountsOf, balanceTone, inspectionTone, INSTRUCTOR, NAMES, STUDENT, TAIL, useBook } from './logbook';

const text = {
  en: {
    who: 'Who is looking', wall: 'Everyone, on the wall', office: 'The office, signed in', fleet: 'Fleet', today: 'Flights today', attention: 'Needs attention', due: 'Due in', over: 'Overdue by', hours: 'hours', inspection: 'Hours to inspection',
    local: 'Around Santiago', dueIn: (n: string) => `inspection in ${n} h`, overBy: (n: string) => `inspection overdue by ${n} h`, balance: (n: string) => `has ${n} h left`, student: 'Student',
    note: { wall: 'Airplanes and instructors only. The page never asks the database for a student.', office: 'The same flights, with the student and the hours each one has left.' },
  },
  es: {
    who: 'Quién mira', wall: 'Todos, en la pared', office: 'La oficina, con su cuenta', fleet: 'Flota', today: 'Vuelos de hoy', attention: 'Requiere atención', due: 'Faltan', over: 'Pasada por', hours: 'horas', inspection: 'Horas para la inspección',
    local: 'Cerca de Santiago', dueIn: (n: string) => `inspección en ${n} h`, overBy: (n: string) => `inspección pasada por ${n} h`, balance: (n: string) => `tiene ${n} h`, student: 'Estudiante',
    note: { wall: 'Solo aeronaves e instructores. La página nunca le pide un estudiante a la base de datos.', office: 'Los mismos vuelos, con el estudiante y las horas que le quedan.' },
  },
};

/** Invented, like everything on this screen. */
const EARLIER = { at: 7.5, tail: 'HI-101', route: `${NAMES.MDST}, ${NAMES.MDPP}, ${NAMES.MDST}`, instructor: 'Inés Mota', student: 'Luis Peña', hours: 1.2, left: 3.4 };
const OTHERS = [{ tail: 'HI-101', model: 'Cessna 152', left: 8.3 }, { tail: 'HI-103', model: 'Piper Archer', left: 37.9 }];
const clock = (hours: number) => `${String(Math.floor(hours) % 24).padStart(2, '0')}:${String(Math.floor((hours % 1) * 60)).padStart(2, '0')}`;

export default function Wall({ lang }: { lang: Lang }) {
  const t = text[lang];
  const { entries, night } = useBook();
  const [office, setOffice] = useState(false);

  const words = { due: t.due, over: t.over, hours: t.hours, label: t.inspection };
  const fleet = [OTHERS[0]!, { tail: TAIL, model: 'Cessna 172', left: accountsOf(entries).inspection }, OTHERS[1]!];
  let now = 9;
  const flights = [EARLIER, ...entries.map((entry, i) => {
    const at = now;
    now += entry.hobbs + 0.4;
    return { at, tail: TAIL, route: entry.route.length > 1 ? entry.route.map((code) => NAMES[code]).join(', ') : t.local, instructor: INSTRUCTOR, student: STUDENT, hours: entry.hobbs, left: accountsOf(entries.slice(0, i + 1)).student, voided: entry.voided };
  }).filter((flight) => flight.voided === undefined)].reverse();
  const students = [{ name: STUDENT, left: accountsOf(entries).student }, { name: EARLIER.student, left: EARLIER.left }].filter(({ left }) => balanceTone(left) !== 'ok');
  const alerts = fleet.filter(({ left }) => inspectionTone(left) !== 'ok').sort((a, b) => a.left - b.left);

  return (
    <div className="wall" data-solid>
      <div className="wall-ask">
        <fieldset className="choice"><legend>{t.who}</legend><div className="segments">
          {[false, true].map((one) => <label key={String(one)}><input type="radio" name="wall-who" checked={office === one} onChange={() => setOffice(one)} /><span>{one ? t.office : t.wall}</span></label>)}
        </div></fieldset>
        <p role="status">{office ? t.note.office : t.note.wall}</p>
      </div>
      <div className="tv" data-night={night || undefined}>
        <div className="tv-screen">
          <header><b>Flight Log</b><b>{clock(now)}</b></header>
          <ul className="tv-fleet" aria-label={t.fleet}>
            {fleet.map(({ tail, model, left }) => <li key={tail}><h4>{tail}</h4><p>{model}</p><Gauge left={left} words={words} /></li>)}
          </ul>
          <section>
            <h4>{t.today}</h4>
            <ul className="tv-rows">
              {flights.slice(0, 4).map((flight) => (
                <li key={flight.at}><b>{clock(flight.at)}</b><b>{flight.tail}</b><span>{flight.instructor}, {flight.route}{office && <em>{t.student}: {flight.student}, {t.balance(flight.left.toFixed(1))}</em>}</span><b>{flight.hours.toFixed(1)} h</b></li>
              ))}
            </ul>
          </section>
          <section>
            <h4>{t.attention}</h4>
            <ul className="tv-rows tv-alerts">
              {alerts.map(({ tail, left }) => <li key={tail}><Sign tone={inspectionTone(left)} /><span><b>{tail}</b> {left < 0 ? t.overBy(Math.abs(left).toFixed(1)) : t.dueIn(left.toFixed(1))}</span></li>)}
              {office && students.map(({ name, left }) => <li key={name}><Sign tone={balanceTone(left)} /><span><em><b>{name}</b> {t.balance(left.toFixed(1))}</em></span></li>)}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
