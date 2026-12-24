import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { online: 'Connection', on: 'On', off: 'Off', placeholder: 'Write to the care team', send: 'Send', waiting: 'Waiting for connection', sending: 'Sending', delivered: 'Delivered', queue: (n: number) => `${n} waiting`, team: 'Care team', you: 'You', log: 'Conversation',
    start: ['Good morning. The nurse is confirmed for 10:30.', 'Thank you. Should he skip breakfast?'], suggestions: ['Is the visit still at 10:30?', 'He slept well last night.', 'Please bring the new chart.'], reply: 'Got it. I’ve added that to today’s visit.' },
  es: { online: 'Conexión', on: 'Activa', off: 'Apagada', placeholder: 'Escribe al equipo de cuidado', send: 'Enviar', waiting: 'Esperando conexión', sending: 'Enviando', delivered: 'Entregado', queue: (n: number) => `${n} en espera`, team: 'Equipo de cuidado', you: 'Tú', log: 'Conversación',
    start: ['Buenos días. La enfermera está confirmada para las 10:30.', 'Gracias. ¿Debe saltarse el desayuno?'], suggestions: ['¿La visita sigue a las 10:30?', 'Anoche durmió bien.', 'Traigan la ficha nueva, por favor.'], reply: 'Recibido. Lo añadí a la visita de hoy.' },
};
type Status = 'waiting' | 'sending' | 'delivered';
interface Message { id: number; mine: boolean; body: string; status: Status }

export default function Conversation({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [online, setOnline] = useState(true);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, mine: false, body: t.start[0]!, status: 'delivered' },
    { id: 2, mine: true, body: t.start[1]!, status: 'delivered' },
  ]);
  const nextId = useRef(3);
  const answered = useRef(false);
  const log = useRef<HTMLDivElement>(null);

  // One message at a time, oldest first: order is part of the meaning.
  const head = messages.find((message) => message.status !== 'delivered');
  const headId = head?.id;
  useEffect(() => {
    if (headId === undefined) return;
    if (!online) {
      setMessages((all) => all.map((message) => (message.status === 'sending' ? { ...message, status: 'waiting' } : message)));
      return;
    }
    setMessages((all) => all.map((message) => (message.id === headId ? { ...message, status: 'sending' } : message)));
    const timer = setTimeout(() => {
      setMessages((all) => all.map((message) => (message.id === headId ? { ...message, status: 'delivered' } : message)));
    }, 650);
    return () => clearTimeout(timer);
  }, [headId, online]);

  const waiting = messages.filter((message) => message.status !== 'delivered').length;
  const sent = messages.length > 2 && waiting === 0;
  useEffect(() => {
    if (!sent || !online || answered.current) return;
    const timer = setTimeout(() => {
      answered.current = true;
      setMessages((all) => [...all, { id: nextId.current++, mine: false, body: t.reply, status: 'delivered' }]);
    }, 900);
    return () => clearTimeout(timer);
  }, [sent, online, t.reply]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length]);

  function push(body: string) {
    const clean = body.trim();
    if (!clean) return;
    setMessages((all) => [...all, { id: nextId.current++, mine: true, body: clean, status: 'waiting' }]);
    setDraft('');
  }

  return (
    <div className="chat" data-online={online}>
      <div className="chat-bar">
        <strong>{t.team}</strong>
        <span className="chat-queue" role="status">{waiting > 0 && !online ? t.queue(waiting) : ''}</span>
        <label className="switch">
          <input type="checkbox" role="switch" checked={online} onChange={(event) => setOnline(event.target.checked)} />
          <span>{t.online}: {online ? t.on : t.off}</span>
        </label>
      </div>
      <div className="chat-log" ref={log} role="log" aria-label={t.log} tabIndex={0}>
        <ol>
        {messages.map((message) => (
          <li key={message.id} data-mine={message.mine} data-status={message.status}>
            <span className="sr-only">{message.mine ? t.you : t.team}: </span>
            <p>{message.body}</p>
            {message.mine ? <small>{t[message.status]}</small> : null}
          </li>
        ))}
        </ol>
      </div>
      <div className="chat-suggestions">
        {t.suggestions.map((suggestion) => <button type="button" key={suggestion} onClick={() => push(suggestion)}>{suggestion}</button>)}
      </div>
      <form className="chat-form" onSubmit={(event: SubmitEvent<HTMLFormElement>) => { event.preventDefault(); push(draft); }}>
        <input aria-label={t.placeholder} placeholder={t.placeholder} value={draft} maxLength={160} onChange={(event) => setDraft(event.target.value)} />
        <button className="button small" disabled={!draft.trim()}>{t.send}</button>
      </form>
    </div>
  );
}
