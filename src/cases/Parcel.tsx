import { useState } from 'react';
import { sort, sum } from 'ts-array-utilities';
import { mergeDeep } from 'ts-object-utilities';
import { reverse, slugify, truncate } from 'ts-string-utilities';
import type { Lang } from '../i18n/content';

type Id = 'reverse' | 'truncate' | 'slugify' | 'sum' | 'sort' | 'merge';
interface Shipment {
  id: Id;
  pack: 'string' | 'array' | 'object';
  start: Record<Lang, string>;
  hand: string;
  library: string;
  /** The same contents, sent both ways. Throws when the contents are not of the right kind. */
  send(contents: string): [hand: string, library: string];
}

const LENGTH = 8;
const DEFAULTS = { box: { size: 'M', tape: true }, fragile: false };
/** Half an emoji, as the page shows it. The server and the browser write it in the same way only like this. */
const shown = (text: string) => text.replace(/\p{Surrogate}/gu, '\uFFFD');
const numbers = (contents: string) => {
  const list = contents.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!list.length || list.some(Number.isNaN)) throw new Error('not numbers');
  return list;
};
const object = (contents: string) => {
  const value: unknown = JSON.parse(contents);
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('not an object');
  return value;
};

const SHIPMENTS: Shipment[] = [
  { id: 'reverse', pack: 'string', start: { en: 'Café 👩‍🚀 Zoë', es: 'Señor 👩‍🚀 José' }, hand: "text.split('').reverse().join('')", library: 'reverse(text)', send: (text) => [text.split('').reverse().join(''), reverse(text)] },
  { id: 'truncate', pack: 'string', start: { en: 'We land 👨‍👩‍👧 soon', es: 'Pronto 👨‍👩‍👧 llegan' }, hand: `text.slice(0, ${LENGTH}) + '...'`, library: `truncate(text, ${LENGTH})`, send: (text) => [text.length > LENGTH ? `${text.slice(0, LENGTH)}...` : text, truncate(text, LENGTH)] },
  { id: 'slugify', pack: 'string', start: { en: 'Crème brûlée, 50% more!', es: 'Piñata y café: ¡50% más!' }, hand: "text.toLowerCase().replace(/[^a-z0-9]+/g, '-')", library: 'slugify(text)', send: (text) => [text.toLowerCase().replace(/[^a-z0-9]+/g, '-'), slugify(text)] },
  { id: 'sum', pack: 'array', start: { en: '0.1, 0.2, 0.3', es: '0.1, 0.2, 0.3' }, hand: 'list.reduce((a, b) => a + b, 0)', library: 'sum(list)', send: (contents) => [String(numbers(contents).reduce((a, b) => a + b, 0)), String(sum(numbers(contents)))] },
  { id: 'sort', pack: 'array', start: { en: '10, 9, 1, 100', es: '10, 9, 1, 100' }, hand: '[...list].sort()', library: 'sort(list)', send: (contents) => [[...numbers(contents)].sort().join(', '), sort(numbers(contents)).join(', ')] },
  { id: 'merge', pack: 'object', start: { en: '{ "box": { "size": "L" } }', es: '{ "box": { "size": "L" } }' }, hand: '{ ...defaults, ...order }', library: 'mergeDeep(defaults, order)', send: (contents) => [JSON.stringify({ ...DEFAULTS, ...object(contents) }), JSON.stringify(mergeDeep(DEFAULTS, object(contents)))] },
];

const text = {
  en: {
    what: 'What are you shipping?', names: { reverse: 'Reverse a text', truncate: 'Cut a text', slugify: 'Make a URL', sum: 'Add numbers', sort: 'Sort numbers', merge: 'Merge objects' },
    contents: { string: 'Contents: any text', array: 'Contents: numbers', object: 'Contents: an object, in JSON' }, hand: 'By hand', library: 'With the library', arrives: 'It arrives as',
    stamp: { same: 'Intact', broken: 'Damaged' }, same: 'With these contents, both arrive the same. Try an accent, an emoji or a decimal.', broken: 'The line of code broke the contents on the way.',
    wrong: { array: 'Write numbers with commas between them.', object: 'Write an object in JSON, like { "fragile": true }.' }, defaults: 'The defaults',
  },
  es: {
    what: '¿Qué vas a enviar?', names: { reverse: 'Invertir un texto', truncate: 'Cortar un texto', slugify: 'Hacer una URL', sum: 'Sumar números', sort: 'Ordenar números', merge: 'Unir objetos' },
    contents: { string: 'Contenido: cualquier texto', array: 'Contenido: números', object: 'Contenido: un objeto, en JSON' }, hand: 'A mano', library: 'Con la librería', arrives: 'Llega así',
    stamp: { same: 'Intacto', broken: 'Dañado' }, same: 'Con este contenido, los dos llegan igual. Prueba un acento, un emoji o un decimal.', broken: 'La línea de código dañó el contenido en el camino.',
    wrong: { array: 'Escribe números separados por comas.', object: 'Escribe un objeto en JSON, como { "fragile": true }.' }, defaults: 'Los valores iniciales',
  },
};

export default function Parcel({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [shipment, setShipment] = useState(SHIPMENTS[0]!);
  const [contents, setContents] = useState(shipment.start[lang]);
  let arrived: [string, string] | null = null;
  try {
    arrived = shipment.send(contents);
  } catch {
    // The field below says what to write.
  }
  const broken = arrived !== null && arrived[0] !== arrived[1];

  return (
    <div className="parcel" data-solid>
      <div className="parcel-order">
        <fieldset><legend>{t.what}</legend>
          {SHIPMENTS.map((item) => <label key={item.id}><input type="radio" name="parcel" checked={item === shipment} onChange={() => { setShipment(item); setContents(item.start[lang]); }} /><span>{t.names[item.id]}</span></label>)}
        </fieldset>
        <label className="parcel-contents"><span>{t.contents[shipment.pack]}</span><input value={contents} maxLength={70} spellCheck={false} autoComplete="off" aria-invalid={!arrived} aria-describedby="parcel-says" onChange={(event) => setContents(event.target.value)} /></label>
        <p id="parcel-says" className="parcel-says" aria-live="polite">{arrived ? (broken ? t.broken : t.same) : shipment.pack !== 'string' && t.wrong[shipment.pack]}</p>
        {shipment.id === 'merge' && <p className="parcel-defaults">{t.defaults}: <code>{JSON.stringify(DEFAULTS)}</code></p>}
      </div>
      {(['hand', 'library'] as const).map((way, i) => {
        const state = way === 'hand' && broken ? 'broken' : 'same';
        return (
          <article key={way} className="label" data-way={way} data-state={state}>
            <header><h4>{t[way]}</h4><svg viewBox="0 0 60 40" aria-hidden="true"><path d="M15 34V8M5 17 15 6l10 11M45 34V8M35 17 45 6l10 11M4 38h52" /></svg></header>
            <p className="label-code"><code>{shipment[way]}</code></p>
            <p className="label-out"><span>{t.arrives}</span><output>{arrived && shown(arrived[i]!)}</output></p>
            <footer>
              <svg viewBox="0 0 120 30" preserveAspectRatio="none" aria-hidden="true">{[...`${shipment[way]}${shipment.id}`].slice(0, 30).map((letter, n) => <rect key={n} x={n * 4} width={0.8 + (letter.charCodeAt(0) % 5) * 0.55} height="30" />)}</svg>
              {arrived && <strong>{t.stamp[state]}</strong>}
            </footer>
          </article>
        );
      })}
    </div>
  );
}
