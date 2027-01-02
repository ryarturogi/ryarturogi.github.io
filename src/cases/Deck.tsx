import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { BY_ELEMENT, CARDS, type CardId } from './sierre/cards';
import { birthSky, BODIES, SIGNS, type Sky } from './sierre/chart';
import { Back, Face } from './sierre/Tarot';

interface Props { lang: Lang }
const COUNTED = 7;
const FIRST = '1900-01-01';

const text = {
  en: {
    deck: 'The deck', draw: 'Let the mountain choose', again: 'Another card', date: 'Your date of birth', turn: 'Turn over my card', clear: 'Clear the date',
    start: 'Seven cards, seven reasons to climb', startText: 'Pick one, let the mountain choose, or ask the sky of the day you were born.', shuffling: 'The mountain is choosing', wrong: 'Write a full date, from 1900 to today.',
    page: 'On the site, this card is the page', elements: ['Fire', 'Earth', 'Air', 'Water'], or: 'or', signs: 'The sky of that day',
    why: (element: string, n: number, all: number) => `${element} weighs ${n} of ${all}, more than any other element.`, tie: 'Two elements weigh the same, so the Chariot takes you.',
    weigh: 'The Sun and the Moon count for three. The planets, up to Saturn, for one.',
    unsure: (names: string) => `Without the hour and the place, not certain: ${names}. The count uses noon.`, open: 'At another hour, another card could come out.', sure: 'No sign changed that day, so the hour does not matter.',
  },
  es: {
    deck: 'La baraja', draw: 'Que escoja el monte', again: 'Otra carta', date: 'Tu fecha de nacimiento', turn: 'Voltear mi carta', clear: 'Borrar la fecha',
    start: 'Siete cartas, siete razones para subir', startText: 'Escoge una, deja que escoja el monte o pregúntale al cielo del día en que naciste.', shuffling: 'El monte está escogiendo', wrong: 'Escribe una fecha completa, de 1900 a hoy.',
    page: 'En el sitio, esta carta es la página', elements: ['Fuego', 'Tierra', 'Aire', 'Agua'], or: 'o', signs: 'El cielo de ese día',
    why: (element: string, n: number, all: number) => `${element} pesa ${n} de ${all}, más que los otros elementos.`, tie: 'Dos elementos pesan lo mismo, así que te lleva El Carro.',
    weigh: 'El Sol y la Luna valen tres. Los planetas, hasta Saturno, valen uno.',
    unsure: (names: string) => `Sin la hora y el lugar no es seguro: ${names}. La cuenta usa el mediodía.`, open: 'A otra hora podría salir otra carta.', sure: 'Ningún signo cambió ese día, así que la hora no importa.',
  },
};

export default function Deck({ lang }: Props) {
  const t = text[lang];
  const [card, setCard] = useState<CardId | null>(null);
  const [sky, setSky] = useState<Sky | null>(null);
  const [turning, setTurning] = useState(false);
  const [wrong, setWrong] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Every card goes face down, and then only one turns over. */
  const reveal = (id: CardId, from: Sky | null) => {
    clearTimeout(timer.current);
    setWrong(false);
    const land = () => {
      setCard(id);
      setSky(from);
      setTurning(false);
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return land();
    setTurning(true);
    timer.current = setTimeout(land, 750);
  };
  const draw = () => {
    const others = CARDS.filter(({ id }) => id !== card);
    reveal(others[Math.floor(Math.random() * others.length)]!.id, null);
  };
  const ask = (event: React.SyntheticEvent) => {
    event.preventDefault();
    const born = field.current!.value;
    // Written by hand, a year can arrive half done: 0019 is a valid date for the browser.
    if (!born || born < FIRST || Date.parse(born) > Date.now()) {
      setWrong(true);
      return field.current!.focus();
    }
    const found = birthSky(born);
    reveal(found.element === null ? 'chariot' : BY_ELEMENT[found.element]!, found);
  };
  const clear = () => {
    clearTimeout(timer.current);
    field.current!.value = '';
    setCard(null);
    setSky(null);
    setTurning(false);
    setWrong(false);
  };

  const chosen = CARDS.find(({ id }) => id === card);
  const named = (signs: number[]) => signs.map((sign) => SIGNS[sign]![lang]).join(` ${t.or} `);
  const unsure = sky ? BODIES.slice(0, COUNTED).filter((_, i) => sky.signs[i]!.length > 1) : [];
  const total = sky?.elements.reduce((sum, n) => sum + n, 0) ?? 0;

  return (
    <div className="deck" data-solid data-turning={turning}>
      <ul className="deck-fan" aria-label={t.deck} data-drawn={card !== null && !turning}>
        {CARDS.map(({ id, numeral, name }, i) => (
          <li key={id} style={{ '--i': i - (CARDS.length - 1) / 2 } as React.CSSProperties} data-up={turning ? false : card === null || card === id} data-chosen={!turning && card === id}>
            <button type="button" aria-pressed={card === id} onClick={() => reveal(id, null)}><span className="sr-only">{name[lang]}</span><span className="deck-back"><Back /></span><span className="deck-face"><Face id={id} numeral={numeral} name={name[lang]} /></span></button>
          </li>
        ))}
      </ul>
      <div className="deck-desk">
        <div className="deck-hands">
          <button type="button" className="button deck-draw" onClick={draw}>{card ? t.again : t.draw}</button>
          <form className="deck-born" noValidate onSubmit={ask}>
            <label htmlFor="deck-date">{t.date}</label>
            <input ref={field} id="deck-date" type="date" min={FIRST} autoComplete="bday" aria-invalid={wrong} aria-describedby="deck-wrong" />
            <button type="submit" className="button quiet">{t.turn}</button>
            <p id="deck-wrong" role="alert">{wrong && t.wrong}</p>
          </form>
        </div>
        <div className="deck-says" aria-live="polite" aria-busy={turning}>
          <h4>{turning ? t.shuffling : chosen ? chosen.name[lang] : t.start}</h4>
          {!turning && !chosen && <p>{t.startText}</p>}
          {!turning && chosen && <>
            <p>{chosen.says[lang]}</p>
            <p className="deck-page">{t.page} <b>{chosen.page[lang]}</b></p>
          </>}
          {!turning && sky && <div className="deck-why">
            <p><b>{sky.element === null ? t.tie : t.why(t.elements[sky.element]!, sky.elements[sky.element]!, total)}</b> {t.weigh}</p>
            <dl className="deck-elements">{t.elements.map((name, i) => <div key={name} data-top={i === sky.element}><dt>{name}</dt><dd><span aria-hidden="true">{Array.from({ length: sky.elements[i]! }, (_, k) => <i key={k} data-element={i} />)}</span>{sky.elements[i]}</dd></div>)}</dl>
            <dl className="deck-signs" aria-label={t.signs}>{BODIES.slice(0, COUNTED).map((body, i) => <div key={body.en}><dt>{body[lang]}</dt><dd>{named(sky.signs[i]!)}</dd></div>)}</dl>
            <p>{unsure.length ? t.unsure(unsure.map((body) => body[lang]).join(', ')) : t.sure} {sky.open && t.open}</p>
            <button type="button" className="text-button" onClick={clear}>{t.clear}</button>
          </div>}
        </div>
      </div>
    </div>
  );
}
