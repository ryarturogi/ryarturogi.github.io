import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { search: 'What do you need?', none: 'Nobody does that yet. Try “paint”, “leak” or “move”.', found: (n: number) => (n === 1 ? '1 person' : `${n} people`), tab: 'Ask', ask: (name: string) => `Take a tab from ${name}`, form: (name: string) => `Request for ${name}`, name: 'Your name', job: 'What needs doing', send: 'Send request', missing: 'Write your name and what needs doing.', cancel: 'Cancel',
    inbox: 'Inbox', status: 'Status', states: { new: 'New', answered: 'Answered', hired: 'Hired' }, document: 'Stored document', job0: 'The kitchen tap has dripped since Monday.', arrived: (name: string) => `Request from ${name} received`,
    pros: [['Wilkin Tavárez', 'Plumber', 'Los Mina', 'leak pipe tap water bathroom plumber plumbing', 'Leaks fixed the same day'], ['Altagracia Núñez', 'Painter', 'Gazcue', 'paint wall house painter painting', 'Whole house or one wall'], ['Mudanzas El Rápido', 'Movers', 'Naco', 'move moving truck furniture movers', 'Truck and two helpers'], ['Ramón Ozuna', 'Electrician', 'Villa Mella', 'light power cable outlet electrician electric', 'Panels, outlets, fans']] },
  es: { search: '¿Qué necesitas?', none: 'Nadie hace eso todavía. Prueba con “pintar”, “fuga” o “mudanza”.', found: (n: number) => (n === 1 ? '1 persona' : `${n} personas`), tab: 'Pedir', ask: (name: string) => `Arrancar una tira de ${name}`, form: (name: string) => `Solicitud para ${name}`, name: 'Tu nombre', job: 'Qué hay que hacer', send: 'Enviar solicitud', missing: 'Escribe tu nombre y qué hay que hacer.', cancel: 'Cancelar',
    inbox: 'Bandeja', status: 'Estado', states: { new: 'Nueva', answered: 'Respondida', hired: 'Contratada' }, document: 'Documento guardado', job0: 'La llave de la cocina gotea desde el lunes.', arrived: (name: string) => `Solicitud de ${name} recibida`,
    pros: [['Wilkin Tavárez', 'Plomero', 'Los Mina', 'fuga tubo llave agua baño plomero plomería', 'Fugas el mismo día'], ['Altagracia Núñez', 'Pintora', 'Gazcue', 'pintar pared casa pintora pintor pintura', 'Casa entera o una pared'], ['Mudanzas El Rápido', 'Mudanza', 'Naco', 'mudar mudanza camión muebles', 'Camión y dos ayudantes'], ['Ramón Ozuna', 'Electricista', 'Villa Mella', 'luz cable tomacorriente electricista abanico', 'Paneles, tomas, abanicos']] },
};
type Status = 'new' | 'answered' | 'hired';
interface Inquiry { id: number; pro: number; client: string; job: string; status: Status }
const TABS = 7;
const plain = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export default function Market({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [query, setQuery] = useState('');
  const [taken, setTaken] = useState<number[]>(() => t.pros.map((_, i) => [2, 1, 3, 0][i]!));
  const [asking, setAsking] = useState<number | null>(null);
  const [client, setClient] = useState('');
  const [job, setJob] = useState('');
  const [error, setError] = useState('');
  const [inquiries, setInquiries] = useState<Inquiry[]>([{ id: 1, pro: 0, client: 'Rosa', job: t.job0, status: 'new' }]);
  const [open, setOpen] = useState(1);
  const [news, setNews] = useState('');
  const first = useRef<HTMLInputElement>(null);
  const cards = useRef<HTMLUListElement>(null);
  const words = plain(query).split(/\s+/).filter(Boolean);
  const found = t.pros.map((pro, index) => ({ pro, index })).filter(({ pro }) => words.every((word) => plain(pro.join(' ')).includes(word.length > 4 ? word.slice(0, -1) : word)));
  const shown = inquiries.find((inquiry) => inquiry.id === open) ?? inquiries[0]!;

  useEffect(() => {
    if (asking !== null) first.current?.focus({ preventScroll: true });
  }, [asking]);

  function take(index: number) {
    if (asking !== index) setTaken((all) => all.map((count, i) => (i === index ? (count + 1) % TABS : count)));
    setAsking(index);
    setError('');
  }
  function leave() {
    const button = cards.current?.querySelector<HTMLButtonElement>(`[data-pro="${asking}"] button`);
    setAsking(null);
    button?.focus({ preventScroll: true });
  }
  function send(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client.trim() || !job.trim()) return setError(t.missing);
    const id = inquiries.length + 1;
    setInquiries((all) => [{ id, pro: asking!, client: client.trim(), job: job.trim(), status: 'new' }, ...all]);
    setOpen(id);
    setNews(t.arrived(client.trim()));
    setClient('');
    setJob('');
    leave();
  }
  const setStatus = (status: Status) => setInquiries((all) => all.map((inquiry) => (inquiry.id === shown.id ? { ...inquiry, status } : inquiry)));

  return (
    <div className="market" data-solid>
      <div className="market-search">
        <label><span>{t.search}</span><input type="search" value={query} maxLength={40} onChange={(event) => setQuery(event.target.value)} /></label>
        <p role="status">{found.length ? t.found(found.length) : t.none}</p>
      </div>
      <ul className="flyers" ref={cards}>
        {found.map(({ pro: [name, trade, sector, , line], index }) => (
          <li key={name} data-pro={index} className="flyer">
            <h4>{trade}</h4>
            <p><strong>{name}</strong>{sector}</p>
            <p>{line}</p>
            <button type="button" aria-expanded={asking === index} onClick={() => take(index)}>
              <span className="sr-only">{t.ask(name!)}</span>
              {Array.from({ length: TABS }, (_, tab) => <i key={tab} aria-hidden="true" data-gone={tab >= TABS - taken[index]!}>{t.tab}</i>)}
            </button>
          </li>
        ))}
      </ul>
      {asking !== null ? (
        <form className="request" onSubmit={send} noValidate>
          <h4>{t.form(t.pros[asking]![0]!)}</h4>
          <label className="field"><span>{t.name}</span><input ref={first} autoComplete="off" value={client} maxLength={40} onChange={(event) => { setClient(event.target.value); setError(''); }} /></label>
          <label className="field"><span>{t.job}</span><input autoComplete="off" value={job} maxLength={120} onChange={(event) => { setJob(event.target.value); setError(''); }} /></label>
          <button className="button">{t.send}</button><button type="button" className="text-button" onClick={leave}>{t.cancel}</button>
          <p className="field-error" role="alert">{error}</p>
        </form>
      ) : null}
      <div className="inbox">
        <div>
          <h4>{t.inbox}</h4>
          <p className="sr-only" role="status">{news}</p>
          <ul>
            {inquiries.map(({ id, client: who, job: what, status, pro }) => (
              <li key={id}><button type="button" aria-pressed={id === shown.id} onClick={() => setOpen(id)}>
                <strong>{who}</strong><span>{what}</span><i>{t.pros[pro]![1]}</i><b data-status={status}>{t.states[status]}</b>
              </button></li>
            ))}
          </ul>
        </div>
          <div>
            <fieldset className="choice"><legend className="sr-only">{t.status}</legend>
              <div className="segments">
                {(['new', 'answered', 'hired'] as const).map((status) => (
                  <label key={status}><input type="radio" name="inquiry-status" checked={shown.status === status} onChange={() => setStatus(status)} /><span>{t.states[status]}</span></label>
                ))}
              </div>
            </fieldset>
            <pre role="region" aria-label={t.document} tabIndex={0}><code>{JSON.stringify({ _id: `65f0c2a9e4b0${String(shown.id).padStart(4, '0')}`, provider: { name: t.pros[shown.pro]![0], trade: t.pros[shown.pro]![1], area: t.pros[shown.pro]![2] }, client: shown.client, job: shown.job, status: shown.status }, null, 2)}</code></pre>
          </div>
      </div>
    </div>
  );
}
