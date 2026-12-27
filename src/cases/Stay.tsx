import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';

type Step = 'guests' | 'nights' | 'food' | 'bed';
type Answers = Partial<Record<Step, number>>;
interface Props { lang: Lang; photos: { src: string; srcSet: string }[] }

const STEPS: Step[] = ['guests', 'nights', 'food', 'bed'];
/** Each step has its hour at the farm, and the last one is for the summary. */
const HOURS = ['6:10', '10:00', '13:00', '21:00', '21:50'];
/** From this size on, a person answers and not Tula. */
const GROUP = 10;
/** Invented prices, in Dominican pesos: a meal plan per person and day, a bed per person or per tent for two. */
const FOOD = [0, 450, 1400];
const BED = [{ price: 750, sleeps: 1 }, { price: 3200, sleeps: 2 }];
const TAX = 0.18;

const text = {
  en: {
    places: ['The valley', 'The river', 'The lookout', 'The tents', 'The sky over the farm'],
    ask: { guests: 'Good morning, I am Tula. How many of you are coming?', nights: 'And how many nights are you staying?', food: 'Shall we cook for you?', bed: 'Last one. Where do you want to sleep?' },
    food: ['No, we bring our food', 'Only breakfast', 'All the meals'], bed: ['In our own tent', 'In a tent with beds'],
    people: (n: number) => (n === 1 ? 'Just me' : `${n} people`), nights: (n: number) => (n === 1 ? '1 night' : `${n} nights`),
    fewer: 'One person less', more: 'One person more', send: 'That is all of us', change: 'Change', log: 'Talk with Tula', done: 'It is ready. Look at the sky and check the numbers.',
    group: `From ${GROUP} people on, someone from the farm plans the stay with you. I will pass them your message.`,
    bill: 'Your stay', rows: { bed: 'Sleeping', food: 'Food', tax: 'Taxes, 18%' }, total: 'Total', later: 'The farm sets the price', again: 'Start again',
  },
  es: {
    places: ['El valle', 'El río', 'El mirador', 'Las carpas', 'El cielo de la finca'],
    ask: { guests: 'Buenos días, soy Tula. ¿Cuántos vienen?', nights: '¿Y cuántas noches se quedan?', food: '¿Les cocinamos?', bed: 'La última. ¿Dónde quieren dormir?' },
    food: ['No, llevamos comida', 'Solo el desayuno', 'Todas las comidas'], bed: ['En nuestra carpa', 'En una carpa con camas'],
    people: (n: number) => (n === 1 ? 'Solo yo' : `${n} personas`), nights: (n: number) => (n === 1 ? '1 noche' : `${n} noches`),
    fewer: 'Una persona menos', more: 'Una persona más', send: 'Somos todos', change: 'Cambiar', log: 'Conversación con Tula', done: 'Está lista. Mira el cielo y revisa las cuentas.',
    group: `Desde ${GROUP} personas, alguien de la finca planifica la estadía contigo. Le paso tu mensaje.`,
    bill: 'Tu estadía', rows: { bed: 'Dormir', food: 'Comida', tax: 'Impuestos, 18%' }, total: 'Total', later: 'La finca pone el precio', again: 'Empezar de nuevo',
  },
};
const money = (amount: number) => `RD$${amount.toLocaleString('en-US')}`;

/** The one place where a price is made. The conversation only fills in the answers. */
function priceOf({ guests = 2, nights = 1, food = 0, bed = 0 }: Answers) {
  const { price, sleeps } = BED[bed]!;
  const rows = { bed: Math.ceil(guests / sleeps) * price * nights, food: guests * FOOD[food]! * nights };
  const tax = Math.round((rows.bed + rows.food) * TAX);
  return { ...rows, tax, total: rows.bed + rows.food + tax };
}

export default function Stay({ lang, photos }: Props) {
  const t = text[lang];
  const [answers, setAnswers] = useState<Answers>({});
  const [guests, setGuests] = useState(2);
  const [changing, setChanging] = useState<Step | null>(null);
  const log = useRef<HTMLOListElement>(null);

  const isGroup = (answers.guests ?? 0) >= GROUP;
  const next = changing ?? (isGroup ? null : STEPS.find((step) => answers[step] === undefined) ?? null);
  const hour = isGroup && !changing ? 0 : next ? STEPS.indexOf(next) : 4;
  const price = priceOf({ ...answers, guests: answers.guests ?? guests });

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [next, isGroup]);

  const answer = (step: Step, value: number) => {
    setAnswers({ ...answers, [step]: value });
    setChanging(null);
  };
  const said = (step: Step) => {
    const value = answers[step]!;
    return step === 'guests' ? t.people(value) : step === 'nights' ? t.nights(value) : t[step][value]!;
  };
  const told = STEPS.filter((step) => answers[step] !== undefined && step !== changing && !(isGroup && step !== 'guests'));

  return (
    <div className="stay" data-solid>
      <figure className="stay-view">
        {photos.map((photo, i) => (i <= hour + 1 || i === 4) && <img key={photo.src} {...photo} sizes="(max-width: 980px) 100vw, 66vw" alt="" data-shown={i === hour} loading="lazy" />)}
        <figcaption><b>{HOURS[hour]}</b> <span>{t.places[hour]}</span></figcaption>
      </figure>
      <div className="stay-talk">
        <ol ref={log} tabIndex={0} aria-label={t.log} aria-live="polite">
          {told.map((step) => (
            <li key={step}><p>{t.ask[step]}</p><p className="stay-said"><span>{said(step)}</span> <button type="button" onClick={() => setChanging(step)} aria-label={`${t.change}: ${said(step)}`}>{t.change}</button></p></li>
          ))}
          {next ? <li key="now"><p>{t.ask[next]}</p></li> : <li key="end"><p>{isGroup ? t.group : t.done}</p></li>}
        </ol>
        <div className="stay-answers">
          {next === 'guests' && <>
            <div className="stay-count"><button type="button" aria-label={t.fewer} disabled={guests === 1} onClick={() => setGuests(guests - 1)}>−</button><output aria-live="polite">{t.people(guests)}</output><button type="button" aria-label={t.more} disabled={guests === 14} onClick={() => setGuests(guests + 1)}>+</button></div>
            <button type="button" className="button" onClick={() => answer('guests', guests)}>{t.send}</button>
          </>}
          {next === 'nights' && [1, 2, 3].map((n) => <button key={n} type="button" className="button" onClick={() => answer('nights', n)}>{t.nights(n)}</button>)}
          {(next === 'food' || next === 'bed') && t[next].map((name, i) => <button key={name} type="button" className="button" onClick={() => answer(next, i)}>{name}</button>)}
          {!next && <button type="button" className="button" onClick={() => { setAnswers({}); setGuests(2); }}>{t.again}</button>}
        </div>
      </div>
      <dl className="stay-bill" aria-label={t.bill}>
        {(['bed', 'food', 'tax'] as const).map((row) => <div key={row}><dt>{t.rows[row]}</dt><dd>{isGroup ? '' : money(price[row])}</dd></div>)}
        <div data-total><dt>{t.total}</dt><dd>{isGroup ? t.later : money(price.total)}</dd></div>
      </dl>
    </div>
  );
}
