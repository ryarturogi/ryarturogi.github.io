import { useEffect, useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { online: 'Connection', on: 'On', off: 'Off', placeholder: 'Write to the care team', send: 'Send', waiting: 'Waiting for connection', sending: 'Sending', delivered: 'Delivered', queue: (n: number) => `${n} waiting`, team: 'Care team', you: 'You', log: 'Conversation', typing: 'The care team is writing',
    flow: 'Conversation flow', start: 'It starts with', says: 'If they choose', answers: 'It answers', again: 'Start again', any: 'Anything else', anyAnswer: 'Thank you. Someone on the team will read this and write back.',
    greeting: 'Good morning. How is everything today?', steps: [['Confirm the visit', 'Your visit is confirmed for 10:30. See you soon.'], ['Change the time', 'Of course. We have 2:00 and 4:15 free this afternoon.'], ['Talk to a person', 'I’ll pass you to the team. They will write to you here.']] },
  es: { online: 'Conexión', on: 'Activa', off: 'Apagada', placeholder: 'Escribe al equipo de cuidado', send: 'Enviar', waiting: 'Esperando conexión', sending: 'Enviando', delivered: 'Entregado', queue: (n: number) => `${n} en espera`, team: 'Equipo de cuidado', you: 'Tú', log: 'Conversación', typing: 'El equipo de cuidado está escribiendo',
    flow: 'Flujo de la conversación', start: 'Empieza con', says: 'Si eligen', answers: 'Responde', again: 'Empezar de nuevo', any: 'Cualquier otra cosa', anyAnswer: 'Gracias. Alguien del equipo leerá esto y te responderá.',
    greeting: 'Buenos días. ¿Cómo va todo hoy?', steps: [['Confirmar la visita', 'Tu visita está confirmada para las 10:30. Nos vemos pronto.'], ['Cambiar la hora', 'Claro. Esta tarde tenemos libres las 2:00 y las 4:15.'], ['Hablar con alguien', 'Te paso con el equipo. Te escribirán por aquí.']] },
};
type Status = 'waiting' | 'sending' | 'delivered';
/** `step` is the branch that answers it; the last branch takes whatever the flow didn't foresee. */
interface Message { id: number; mine: boolean; body: string; status: Status; step?: number; answered?: boolean }

export function Bubble({ mine, status, note, who, children }: { mine: boolean; status?: Status; note?: string | undefined; who?: string; children: ReactNode }) {
  return (
    <div className="bubble" data-mine={mine} data-status={status}>
      {who ? <span className="sr-only">{who}: </span> : null}
      <p>{children}</p>
      {note ? <small>{note}</small> : null}
    </div>
  );
}
export function Typing({ label }: { label?: string }) {
  return <div className="bubble typing" data-mine="false"><p>{label ? <span className="sr-only">{label}</span> : null}<i /><i /><i /></p></div>;
}
/** `inert` draws it for the component shelf, where there is nothing to answer. */
export function Reply({ inert = false, onClick, children }: { inert?: boolean; onClick?: () => void; children: ReactNode }) {
  return inert ? <span className="reply">{children}</span> : <button type="button" className="reply" onClick={onClick}>{children}</button>;
}

export default function Care({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [greeting, setGreeting] = useState(t.greeting);
  const [steps, setSteps] = useState(() => t.steps.map(([label, answer]) => ({ label: label!, answer: answer! })));
  const [online, setOnline] = useState(true);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const nextId = useRef(1);
  const log = useRef<HTMLDivElement>(null);
  const other = steps.length;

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

  // Once the queue is empty, answer the oldest message that still has none.
  const pending = headId === undefined && online ? messages.find((message) => message.mine && !message.answered) : undefined;
  const pendingId = pending?.id;
  const pendingStep = pending?.step;
  const answer = pendingStep === undefined ? '' : pendingStep === other ? t.anyAnswer : steps[pendingStep]!.answer;
  const latest = useRef(answer);
  latest.current = answer;
  useEffect(() => {
    if (pendingId === undefined) return;
    const timer = setTimeout(() => {
      setMessages((all) => [
        ...all.map((message) => (message.id === pendingId ? { ...message, answered: true } : message)),
        { id: nextId.current++, mine: false, body: latest.current, status: 'delivered' },
      ]);
    }, 1100);
    return () => clearTimeout(timer);
  }, [pendingId]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages.length, pendingId]);

  function push(body: string, step: number) {
    const clean = body.trim();
    if (!clean) return;
    setMessages((all) => [...all, { id: nextId.current++, mine: true, body: clean, status: 'waiting', step }]);
    setDraft('');
  }
  const edit = (index: number, part: Partial<{ label: string; answer: string }>) => setSteps((all) => all.map((step, i) => (i === index ? { ...step, ...part } : step)));

  const waiting = messages.filter((message) => message.status !== 'delivered').length;
  const lastMine = messages.findLast((message) => message.mine);
  const active = lastMine?.step;

  return (
    <div className="care" data-online={online} data-solid>
      <div className="flow" role="group" aria-label={t.flow}>
        <label className="node node-start" data-active={active === undefined}>
          <span>{t.start}</span>
          <textarea rows={2} maxLength={120} value={greeting} onChange={(event) => setGreeting(event.target.value)} />
        </label>
        <ol>
          {steps.map((step, index) => (
            <li key={index} className="node" data-active={active === index}>
              <label><span>{t.says}</span><input maxLength={32} value={step.label} onChange={(event) => edit(index, { label: event.target.value })} /></label>
              <label><span>{t.answers}</span><textarea rows={2} maxLength={140} value={step.answer} onChange={(event) => edit(index, { answer: event.target.value })} /></label>
            </li>
          ))}
          <li className="node node-other" data-active={active === other}><span>{t.any}</span><p>{t.anyAnswer}</p></li>
        </ol>
      </div>
      <div className="chat">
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
            <li><Bubble mine={false} who={t.team}>{greeting}</Bubble></li>
            {messages.map(({ id, mine, body, status }) => (
              <li key={id}><Bubble mine={mine} status={status} who={mine ? t.you : t.team} note={mine ? t[status] : undefined}>{body}</Bubble></li>
            ))}
            {pending ? <li><Typing label={t.typing} /></li> : null}
          </ol>
        </div>
        <div className="chat-suggestions">
          {steps.map((step, index) => (step.label.trim() ? <Reply key={index} onClick={() => push(step.label, index)}>{step.label}</Reply> : null))}
          {messages.length > 0 ? <button type="button" className="text-button" onClick={() => setMessages([])}>{t.again}</button> : null}
        </div>
        <form className="chat-form" onSubmit={(event: SubmitEvent<HTMLFormElement>) => { event.preventDefault(); push(draft, other); }}>
          <input aria-label={t.placeholder} placeholder={t.placeholder} value={draft} maxLength={160} onChange={(event) => setDraft(event.target.value)} />
          <button className="button small" disabled={!draft.trim()}>{t.send}</button>
        </form>
      </div>
    </div>
  );
}
