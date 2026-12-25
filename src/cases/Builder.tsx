import { useRef, useState } from 'react';
import type { Lang } from '../i18n/content';

type Kind = 'cover' | 'text' | 'services' | 'inquiry';
interface Block { id: number; kind: Kind; title: string }

const text = {
  en: { add: 'Add a block', cover: 'Cover', text: 'Text', services: 'Services', inquiry: 'Inquiry form', up: 'Move up', down: 'Move down', remove: 'Remove', title: 'Title', width: 'Preview width', desktop: 'Desktop', phone: 'Phone', none: 'The page is empty. Add a block to start.', page: 'Page preview',
    defaults: { cover: 'Find a plumber near you', text: 'How it works', services: 'Popular services', inquiry: 'Tell us what you need' }, copy: 'Describe the job, compare replies, and choose who to hire.', items: ['Plumbing', 'Painting', 'Moving'], send: 'Send request', name: 'Your name', moved: (title: string, n: number) => `${title}, position ${n}` },
  es: { add: 'Añadir un bloque', cover: 'Portada', text: 'Texto', services: 'Servicios', inquiry: 'Formulario', up: 'Subir', down: 'Bajar', remove: 'Quitar', title: 'Título', width: 'Ancho de la vista', desktop: 'Escritorio', phone: 'Móvil', none: 'La página está vacía. Añade un bloque para empezar.', page: 'Vista de la página',
    defaults: { cover: 'Plomeros cerca de ti', text: 'Cómo funciona', services: 'Servicios populares', inquiry: 'Cuéntanos qué necesitas' }, copy: 'Describe el trabajo, compara respuestas y elige a quién contratar.', items: ['Plomería', 'Pintura', 'Mudanza'], send: 'Enviar solicitud', name: 'Tu nombre', moved: (title: string, n: number) => `${title}, posición ${n}` },
};
const kinds: Kind[] = ['cover', 'text', 'services', 'inquiry'];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default function Builder({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [blocks, setBlocks] = useState<Block[]>([
    { id: 1, kind: 'cover', title: t.defaults.cover },
    { id: 2, kind: 'services', title: t.defaults.services },
    { id: 3, kind: 'inquiry', title: t.defaults.inquiry },
  ]);
  const [phone, setPhone] = useState(false);
  const [dragged, setDragged] = useState<number | null>(null);
  const [news, setNews] = useState('');
  const nextId = useRef(4);

  function move(from: number, to: number) {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = [...blocks];
    const [block] = next.splice(from, 1);
    next.splice(to, 0, block!);
    setBlocks(next);
    setNews(t.moved(block!.title, to + 1));
  }

  return (
    <div className="builder" data-solid>
      <div className="builder-tools">
        <p>{t.add}</p>
        <div className="builder-kinds">
          {kinds.map((kind) => (
            <button type="button" key={kind} disabled={blocks.length >= 6} onClick={() => setBlocks((all) => [...all, { id: nextId.current++, kind, title: t.defaults[kind] }])}>
              <Icon d="M10 4v12M4 10h12" />{t[kind]}
            </button>
          ))}
        </div>
        <label className="switch">
          <input type="checkbox" role="switch" checked={phone} onChange={(event) => setPhone(event.target.checked)} />
          <span>{t.width}: {phone ? t.phone : t.desktop}</span>
        </label>
        <p className="sr-only" role="status">{news}</p>
      </div>
      <div className="builder-canvas" data-phone={phone} role="region" aria-label={t.page}>
        {blocks.length === 0 ? <p className="builder-empty">{t.none}</p> : null}
        {blocks.map((block, index) => (
          <section key={block.id} className="block" data-kind={block.kind} data-dragged={dragged === index}
            onDragOver={(event) => { if (dragged === null) return; event.preventDefault(); if (dragged !== index) { move(dragged, index); setDragged(index); } }}
            onDrop={(event) => event.preventDefault()}>
            <div className="block-tools">
              <span className="block-grip" draggable aria-hidden="true" onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', block.title); setDragged(index); }} onDragEnd={() => setDragged(null)}>
                <Icon d="M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01" />
              </span>
              <button type="button" aria-label={`${t.up}: ${block.title}`} disabled={index === 0} onClick={() => move(index, index - 1)}><Icon d="M5 12l5-5 5 5" /></button>
              <button type="button" aria-label={`${t.down}: ${block.title}`} disabled={index === blocks.length - 1} onClick={() => move(index, index + 1)}><Icon d="M5 8l5 5 5-5" /></button>
              <button type="button" aria-label={`${t.remove}: ${block.title}`} onClick={() => setBlocks((all) => all.filter((item) => item.id !== block.id))}><Icon d="M5 5l10 10M15 5L5 15" /></button>
            </div>
            <input className="block-title" aria-label={`${t.title}: ${t[block.kind]}`} value={block.title} maxLength={48}
              onChange={(event) => setBlocks((all) => all.map((item) => (item.id === block.id ? { ...item, title: event.target.value } : item)))} />
            {block.kind === 'cover' || block.kind === 'text' ? <p>{t.copy}</p> : null}
            {block.kind === 'services' ? <ul>{t.items.map((item) => <li key={item}>{item}</li>)}</ul> : null}
            {block.kind === 'inquiry' ? <div className="block-form" aria-hidden="true"><span>{t.name}</span><b>{t.send}</b></div> : null}
          </section>
        ))}
      </div>
    </div>
  );
}
