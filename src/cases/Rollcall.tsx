import { useEffect, useState } from 'react';
import type { Lang } from '../i18n/content';

type Words = Record<Lang, string>;
type Field = 'left' | 'arrived';
type Viewer = 'companion' | 'board';
type Ride = 'ready' | 'road' | 'closed';
interface Mark { rider: string; field: Field; at: string | null }
type Sheet = Record<string, Partial<Record<Field, string | null>>>;

/** Invented riders with invented cards. */
const RIDERS: { id: string; blood: string; allergy: Words; call: Words }[] = [
  { id: 'Candela', blood: 'O+', allergy: { en: 'Penicillin', es: 'Penicilina' }, call: { en: 'Her sister', es: 'Su hermana' } },
  { id: 'Brisa', blood: 'A+', allergy: { en: 'None', es: 'Ninguna' }, call: { en: 'Her mother', es: 'Su mamá' } },
  { id: 'Marea', blood: 'B+', allergy: { en: 'Shellfish', es: 'Mariscos' }, call: { en: 'Her partner', es: 'Su pareja' } },
  { id: 'Centella', blood: 'O−', allergy: { en: 'Dust', es: 'Polvo' }, call: { en: 'Her son', es: 'Su hijo' } },
  { id: 'Canela', blood: 'A−', allergy: { en: 'None', es: 'Ninguna' }, call: { en: 'Her cousin', es: 'Su prima' } },
  { id: 'Zafiro', blood: 'AB+', allergy: { en: 'Bee stings', es: 'Picadura de abeja' }, call: { en: 'Her daughter', es: 'Su hija' } },
];
const START: Sheet = {
  Candela: { left: '7:02', arrived: '10:04' }, Brisa: { left: '7:02', arrived: '10:06' }, Marea: { left: '7:03' }, Centella: { left: '7:03', arrived: '10:09' }, Canela: { left: '7:04' },
};
/** Minutes since midnight when the page opens. Each mark takes a few. */
const OPENS = 10 * 60 + 12;
const clock = (minutes: number) => `${Math.floor(minutes / 60) % 24}:${String(minutes % 60).padStart(2, '0')}`;
const VIEWERS: Viewer[] = ['companion', 'board'];

const text = {
  en: {
    phone: 'The road captain’s phone', board: 'What the board sees', card: 'Medical card', ride: 'Ride to Jarabacoa', invented: 'Invented riders and cards.',
    signal: 'Signal', left: 'Left', arrived: 'Arrived', markLeft: (who: string) => `${who} left`, markArrived: (who: string) => `${who} arrived`,
    sent: 'Everything is sent.', sending: 'Sending…', none: 'No signal. Keep marking.', waiting: (n: number) => `${n} ${n === 1 ? 'mark' : 'marks'} waiting to be sent`, pending: 'waiting to be sent',
    start: 'Start the ride', close: 'Close the ride', again: 'Start over', missing: (who: string) => `The ride cannot be closed. Still to arrive: ${who}.`, needs: 'Closing the ride needs signal.',
    states: { ready: 'It has not started', road: 'On the road', closed: 'Ride closed' },
    lack: (n: number) => (n === 1 ? 'is still to arrive' : 'are still to arrive'), all: 'Everyone who left has arrived', nobody: 'Nobody has left yet', last: (at: string) => `Last word from the road, at ${at}`, road: 'On the road', home: 'Has not left', rider: 'Rider',
    viewer: 'Who is looking', viewers: { companion: 'A companion', board: 'The board' }, choose: 'Whose card', pick: 'Choose a rider to open her card.',
    locked: (who: string, ride: Ride) => `${who}’s card is closed. Her companions can open it only while the ride is on the road${ride === 'ready' ? ', and it has not started' : ', and it is over'}.`,
    blood: 'Blood', allergy: 'Allergies', call: 'Who to tell', seen: 'Who opened it', seenBy: { companion: 'A companion', board: 'The board' }, at: (at: string) => `at ${at}`, hers: 'She sees this list too.',
  },
  es: {
    phone: 'El teléfono de la capitana de ruta', board: 'Lo que ve la directiva', card: 'Ficha médica', ride: 'Rodada a Jarabacoa', invented: 'Socias y fichas inventadas.',
    signal: 'Señal', left: 'Salió', arrived: 'Llegó', markLeft: (who: string) => `${who} salió`, markArrived: (who: string) => `${who} llegó`,
    sent: 'Todo está enviado.', sending: 'Enviando…', none: 'Sin señal. Sigue marcando.', waiting: (n: number) => `${n} ${n === 1 ? 'marca espera' : 'marcas esperan'} para enviarse`, pending: 'espera para enviarse',
    start: 'Empezar la rodada', close: 'Cerrar la rodada', again: 'Empezar de nuevo', missing: (who: string) => `No se puede cerrar. Faltan por llegar: ${who}.`, needs: 'Para cerrar la rodada hace falta señal.',
    states: { ready: 'No ha empezado', road: 'En camino', closed: 'Rodada cerrada' },
    lack: (n: number) => (n === 1 ? 'falta por llegar' : 'faltan por llegar'), all: 'Llegaron todas las que salieron', nobody: 'Todavía no sale nadie', last: (at: string) => `Último dato de la carretera, a las ${at}`, road: 'En camino', home: 'No ha salido', rider: 'Socia',
    viewer: 'Quién mira', viewers: { companion: 'Una compañera', board: 'La directiva' }, choose: 'De quién', pick: 'Elige a una socia para abrir su ficha.',
    locked: (who: string, ride: Ride) => `La ficha de ${who} está cerrada. Sus compañeras la abren solo con la rodada en camino${ride === 'ready' ? ', y todavía no empieza' : ', y esta ya terminó'}.`,
    blood: 'Sangre', allergy: 'Alergias', call: 'A quién avisar', seen: 'Quién la abrió', seenBy: { companion: 'Una compañera', board: 'La directiva' }, at: (at: string) => `a las ${at}`, hers: 'Ella también ve esta lista.',
  },
};

const write = (sheet: Sheet, { rider, field, at }: Mark): Sheet => ({ ...sheet, [rider]: { ...sheet[rider], [field]: at } });
const missingIn = (sheet: Sheet) => RIDERS.filter(({ id }) => sheet[id]?.left && !sheet[id].arrived).map(({ id }) => id);

export default function Rollcall({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [ride, setRide] = useState<Ride>('road');
  const [signal, setSignal] = useState(true);
  const [board, setBoard] = useState(START);
  const [heard, setHeard] = useState('10:09');
  const [queue, setQueue] = useState<Mark[]>([]);
  const [now, setNow] = useState(OPENS);
  const [refused, setRefused] = useState('');
  const [viewer, setViewer] = useState<Viewer>('companion');
  const [open, setOpen] = useState<string | null>(null);
  const [views, setViews] = useState<{ rider: string; viewer: Viewer; at: number }[]>([]);

  /** With signal, the marks that wait on the phone go out one by one. */
  useEffect(() => {
    const [first] = queue;
    if (!signal || !first) return;
    const wait = setTimeout(() => {
      setBoard((sheet) => write(sheet, first));
      setHeard(clock(now));
      setQueue((marks) => marks.slice(1));
    }, 420);
    return () => clearTimeout(wait);
  }, [signal, queue, now]);

  const phone = queue.reduce(write, board);
  const [lackPhone, lack] = [missingIn(phone), missingIn(board)];
  const waits = (rider: string, field: Field) => queue.some((mark) => mark.rider === rider && mark.field === field);

  const mark = (rider: string, field: Field) => {
    const at = phone[rider]?.[field] ? null : clock(now);
    // Who did not leave cannot have arrived.
    const marks: Mark[] = [{ rider, field, at }, ...(field === 'left' && !at && phone[rider]?.arrived ? [{ rider, field: 'arrived' as const, at: null }] : [])];
    setQueue((old) => [...old.filter((one) => !marks.some((other) => other.rider === one.rider && other.field === one.field)), ...marks]);
    setNow(now + 3);
    setRefused('');
  };
  const next = () => {
    setRefused('');
    if (ride === 'ready') return setRide('road');
    if (ride === 'closed') {
      setBoard({});
      setViews([]);
      setOpen(null);
      return setRide('ready');
    }
    if (!signal || queue.length) return setRefused(t.needs);
    if (lackPhone.length) return setRefused(t.missing(lackPhone.join(', ')));
    setRide('closed');
  };
  const allowed = viewer === 'board' || ride === 'road';
  const look = (rider: string) => {
    setOpen(rider);
    // Several looks by the same person within an hour count as one.
    if (allowed && !views.some((view) => view.rider === rider && view.viewer === viewer && now - view.at < 60)) setViews([...views, { rider, viewer, at: now }]);
  };
  const card = RIDERS.find(({ id }) => id === open);

  return (
    <div className="roll" data-solid data-signal={signal ? 'on' : 'off'}>
      <section className="roll-phone" aria-label={t.phone}>
        <h4>{t.phone}</h4>
        <div className="roll-screen">
          <header><div><b>{t.ride}</b><span>{t.states[ride]}</span></div>
            <label className="switch"><span>{t.signal}</span><input type="checkbox" role="switch" checked={signal} onChange={() => { setSignal(!signal); setRefused(''); }} /></label></header>
          <p className="roll-state" role="status" data-waiting={queue.length > 0 || undefined}>{signal ? (queue.length ? t.sending : t.sent) : queue.length ? t.waiting(queue.length) : t.none}</p>
          <ul>{RIDERS.map(({ id }) => (
            <li key={id}><b>{id}</b>{(['left', 'arrived'] as const).map((field) => {
              const at = phone[id]?.[field];
              return (
                <button key={field} type="button" aria-pressed={Boolean(at)} aria-label={`${field === 'left' ? t.markLeft(id) : t.markArrived(id)}${at ? `, ${at}` : ''}${waits(id, field) ? `, ${t.pending}` : ''}`}
                  data-waiting={waits(id, field) || undefined} disabled={ride !== 'road' || (field === 'arrived' && !phone[id]?.left)} onClick={() => mark(id, field)}>{at ?? t[field]}</button>
              );
            })}</li>
          ))}</ul>
          <button type="button" className="roll-next" onClick={next}>{ride === 'ready' ? t.start : ride === 'road' ? t.close : t.again}</button>
          <p className="roll-refused" role="alert">{refused}</p>
        </div>
      </section>

      <section className="roll-board" aria-label={t.board}>
        <h4>{t.board}</h4>
        <p className="roll-lack" role="status" data-lack={lack.length > 0 || undefined}>
          {lack.length > 0 ? <><b>{lack.length}</b> <span>{t.lack(lack.length)} <strong>{lack.join(', ')}</strong></span></> : <span>{Object.values(board).some(({ left }) => left) ? t.all : t.nobody}</span>}
        </p>
        <table>
          <thead><tr><th scope="col">{t.rider}</th><th scope="col">{t.left}</th><th scope="col">{t.arrived}</th></tr></thead>
          <tbody>{RIDERS.map(({ id }) => {
            const { left, arrived } = board[id] ?? {};
            return <tr key={id} data-lack={(left && !arrived) || undefined}><th scope="row">{id}</th>{left ? <><td>{left}</td><td>{arrived ?? t.road}</td></> : <td colSpan={2}>{t.home}</td>}</tr>;
          })}</tbody>
        </table>
        <p className="roll-heard">{t.last(heard)}</p>
      </section>

      <section className="roll-card" aria-label={t.card}>
        <h4>{t.card}</h4>
        <fieldset className="roll-who"><legend>{t.viewer}</legend>{VIEWERS.map((id) => (
          <label key={id}><input type="radio" name="roll-viewer" checked={viewer === id} onChange={() => { setViewer(id); setOpen(null); }} /><span>{t.viewers[id]}</span></label>
        ))}</fieldset>
        <div className="roll-names" role="group" aria-label={t.choose}>{RIDERS.map(({ id }) => <button key={id} type="button" aria-pressed={open === id} onClick={() => look(id)}>{id}</button>)}</div>
        <div className="roll-paper" aria-live="polite" data-open={(card && allowed) || undefined}>
          {!card ? <p>{t.pick}</p> : !allowed ? <p>{t.locked(card.id, ride)}</p> : (
            <>
              <h5>{card.id}</h5>
              <dl>
                <div className="roll-blood"><dt>{t.blood}</dt><dd>{card.blood}</dd></div>
                <div><dt>{t.allergy}</dt><dd>{card.allergy[lang]}</dd></div>
                <div><dt>{t.call}</dt><dd>{card.call[lang]}</dd></div>
              </dl>
              <div className="roll-seen"><b>{t.seen}</b><ul>{views.filter(({ rider }) => rider === card.id).map((view) => <li key={`${view.viewer}${view.at}`}>{t.seenBy[view.viewer]}, {t.at(clock(view.at))}</li>)}</ul><p>{t.hers}</p></div>
            </>
          )}
        </div>
        <p className="roll-invented">{t.invented}</p>
      </section>
    </div>
  );
}
