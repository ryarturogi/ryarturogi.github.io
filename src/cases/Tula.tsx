import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';
import { DAYS, readNumber, readStay, TODAY, type Said } from './sentence';

type Moment = 'morning' | 'sunset' | 'night';
interface Props { lang: Lang; photos: Record<Moment, { src: string; srcSet: string }> }
interface Stay { from?: number; to?: number; adults: number; children: number; /** Whether the visitor said how many they are. */ told: boolean }
interface Line { you?: boolean; words: string }

/** People that fit in one night, adding up every booking. */
const ROOM = 30;
/** Invented: who already booked each night, and a retreat that takes the whole farm. */
const BOOKED: Record<number, number> = { 8: 6, 9: 11, 15: 24, 16: 24, 27: 9, 29: 27, 30: 27 };
const RETREAT = [22, 23];
/** Invented prices, in Dominican pesos: a place for your own tent and a meal plan, per person and night. */
const TENT = 750;
const FOOD = [0, 450, 1400];
/** Ways to arrive: the smallest group, and the invented price of the whole trip for a group of that size. */
const ARRIVALS = [
  { least: 1, price: () => 0 },
  { least: 2, price: () => 3600 },
  { least: 2, price: (people: number) => people * 1200 },
  { least: 3, price: (people: number) => people * 900 },
];
const NOBODY: Stay = { adults: 2, children: 0, told: false };

const text = {
  en: {
    farm: 'at the farm', hello: { morning: 'Good morning', afternoon: 'Good afternoon', night: 'Good evening' }, talk: 'Conversation with Tula', write: 'Write to Tula', send: 'Send', month: 'January', week: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    ask: 'What days would you like to come, and how many are you? Say it your way, or pick the days on the calendar.',
    until: (from: number) => `You arrive on January ${from}. Until what day will you stay?`, who: 'How many of you are coming?',
    food: (days: string, people: string) => `January ${days}, ${people}. You bring your own tent. Shall we cook for you?`,
    arrive: 'Written down. How will you get up here?', few: (way: string, least: number) => `“${way}” goes from ${least} people on. Choose another way.`,
    done: 'Your sheet is complete, with its price. On the real site you book from it, send it by WhatsApp or keep it as a PDF. You can still change anything.',
    lost: 'I did not find the days or the people in that. Say it like “January 18 to 20, 4 of us”.', bad: `Those days do not work. Choose nights between January ${TODAY + 1} and ${DAYS}.`, many: `The farm takes ${ROOM} people a night. How many of you are coming?`,
    left: (night: number, left: number, people: number) => `On the night of January ${night} there is only room for ${left}, and you are ${people}. Choose other days.`,
    retreat: (night: number) => `On the night of January ${night} a retreat has the whole farm. Choose other days.`,
    first: ['Next weekend, 4 of us', 'January 15 to 17, 8 people', 'January 22 to 24, two adults and a child'], days: ['January 18 to 20', 'Next weekend'], nights: ['1 night', '2 nights'], people: ['2 of us', '6 of us'], after: ['Now we are 8', 'Better January 15 to 17'],
    meals: ['No, we bring our food', 'Only breakfast', 'All the meals'], ways: ['In our own 4x4', 'Shared transfer', 'By motorbike', 'Guided hike'], adults: 'Adults', children: 'Children', fewer: 'One less', more: 'One more', use: 'Use these dates',
    day: (day: number, left: number) => `January ${day}, ${left ? `room for ${left}` : 'full'}`, wrote: (s: Required<Stay>) => `January ${s.from} to ${s.to}, ${s.adults} adult${s.adults === 1 ? '' : 's'} and ${s.children || 'no'} child${s.children === 1 ? '' : 'ren'}`,
    group: (n: number) => (n === 1 ? '1 person' : `${n} people`), span: (n: number) => (n === 1 ? '1 night' : `${n} nights`), bill: 'Your visit', rows: { days: 'Days', people: 'People', food: 'Meals', way: 'How you arrive' }, blank: 'Not yet', dates: (from: number, to: number) => `January ${from} to ${to}`, total: 'Total', taxed: 'Taxes included', none: 'It needs your days', again: 'Start again',
  },
  es: {
    farm: 'en la finca', hello: { morning: 'Buenos días', afternoon: 'Buenas tardes', night: 'Buenas noches' }, talk: 'Conversación con Tula', write: 'Escríbele a Tula', send: 'Enviar', month: 'Enero', week: ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'],
    ask: '¿Qué días quieren venir y cuántas personas son? Dímelo como te salga, o elige los días en el calendario.',
    until: (from: number) => `Llegan el ${from} de enero. ¿Hasta qué día se quedan?`, who: '¿Cuántas personas vienen?',
    food: (days: string, people: string) => `Del ${days} de enero, ${people}. Ustedes traen su tienda. ¿Les cocinamos?`,
    arrive: 'Anotado. ¿Cómo suben hasta acá?', few: (way: string, least: number) => `«${way}» es para ${least} personas o más. Elige otra forma.`,
    done: 'Tu hoja está completa, con su precio. En el sitio real reservas desde ella, la envías por WhatsApp o la guardas en PDF. Todavía puedes cambiar lo que quieras.',
    lost: 'No encontré ahí los días ni las personas. Dímelo como «del 18 al 20 de enero, somos 4».', bad: `Esos días no sirven. Elige noches entre el ${TODAY + 1} y el ${DAYS} de enero.`, many: `En la finca caben ${ROOM} personas por noche. ¿Cuántas vienen?`,
    left: (night: number, left: number, people: number) => `La noche del ${night} de enero solo queda lugar para ${left} y ustedes son ${people}. Elige otros días.`,
    retreat: (night: number) => `La noche del ${night} de enero un retiro tiene toda la finca. Elige otros días.`,
    first: ['El próximo fin de semana, somos 4', 'Del 15 al 17 de enero, 8 personas', 'Del 22 al 24 de enero, dos adultos y un niño'], days: ['Del 18 al 20 de enero', 'El próximo fin de semana'], nights: ['1 noche', '2 noches'], people: ['Somos 2', 'Somos 6'], after: ['Ahora somos 8', 'Mejor del 15 al 17 de enero'],
    meals: ['No, llevamos comida', 'Solo el desayuno', 'Todas las comidas'], ways: ['En nuestro 4x4', 'Transporte compartido', 'En moto', 'Caminata guiada'], adults: 'Adultos', children: 'Niños', fewer: 'Uno menos', more: 'Uno más', use: 'Usar estas fechas',
    day: (day: number, left: number) => `${day} de enero, ${left ? `caben ${left}` : 'sin lugar'}`, wrote: (s: Required<Stay>) => `Del ${s.from} al ${s.to} de enero, ${s.adults} ${s.adults === 1 ? 'adulto' : 'adultos'} y ${s.children ? `${s.children} ${s.children === 1 ? 'niño' : 'niños'}` : 'sin niños'}`,
    group: (n: number) => (n === 1 ? '1 persona' : `${n} personas`), span: (n: number) => (n === 1 ? '1 noche' : `${n} noches`), bill: 'Tu visita', rows: { days: 'Días', people: 'Personas', food: 'Comidas', way: 'Cómo llegan' }, blank: 'Falta', dates: (from: number, to: number) => `Del ${from} al ${to} de enero`, total: 'Total', taxed: 'Impuestos incluidos', none: 'Le faltan los días', again: 'Empezar de nuevo',
  },
};
const money = (amount: number) => `RD$${amount.toLocaleString('en-US')}`;
const leftOn = (night: number) => (RETREAT.includes(night) ? 0 : ROOM - (BOOKED[night] ?? 0));
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const sizeOf = ({ adults, children }: Stay) => adults + children;

/** Adds what a sentence says to what was already known. */
function add(stay: Stay, said: Said): Stay {
  const next = { ...stay };
  // An arrival first and one more day later: the second is the departure.
  if (said.from !== undefined && said.to === undefined && !said.nights && stay.from && !stay.to && said.from > stay.from) next.to = said.from;
  else if (said.from !== undefined) [next.from, next.to] = [said.from, said.to];
  if (said.nights && next.from) next.to = next.from + said.nights;
  if (said.children !== undefined) next.children = said.children;
  if (said.adults !== undefined) next.adults = said.adults;
  else if (said.people !== undefined) { next.children = said.children ?? 0; next.adults = Math.max(1, said.people - next.children); }
  next.told ||= said.adults !== undefined || said.people !== undefined;
  return next;
}

/** The one place where a price is made. The conversation only fills in the sheet. */
function priceOf(stay: Stay, food = 0, way = 0) {
  const nights = stay.from && stay.to ? stay.to - stay.from : 0;
  const people = sizeOf(stay);
  return nights && people * nights * (TENT + FOOD[food]!) + ARRIVALS[way]!.price(people);
}

export default function Tula({ lang, photos }: Props) {
  const t = text[lang];
  const [lines, setLines] = useState<Line[]>([]);
  const [stay, setStay] = useState<Stay>(NOBODY);
  const [food, setFood] = useState<number>();
  const [way, setWay] = useState<number>();
  /** What the calendar shows. It becomes a sentence when the visitor uses it. */
  const [pick, setPick] = useState<Stay>(NOBODY);
  const [draft, setDraft] = useState('');
  /** The time at the farm now. It decides the greeting and the photograph, and only the visitor's browser knows it. */
  const [clock, setClock] = useState('');
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tell = () => setClock(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santo_Domingo', hour: '2-digit', minute: '2-digit' }).format());
    tell();
    const timer = setInterval(tell, 20_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines]);

  const hour = clock ? Number(clock.slice(0, 2)) : 17;
  const moment: Moment = hour >= 6 && hour < 16 ? 'morning' : hour >= 16 && hour < 19 ? 'sunset' : 'night';
  const hello = t.hello[hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 19 ? 'afternoon' : 'night'];

  /** What Tula says about a stay, and the stay without what cannot be. */
  const answer = (next: Stay, meal: number | undefined, arrival: number | undefined): [string, Stay] => {
    const { from, to } = next;
    const people = sizeOf(next);
    const free = { ...next, from: undefined, to: undefined };
    if (people > ROOM) return [t.many, { ...next, adults: 2, children: 0, told: false }];
    if (from !== undefined && (from <= TODAY || from >= DAYS || (to !== undefined && (to <= from || to > DAYS)))) return [t.bad, free];
    const full = from === undefined ? undefined : range(from, to ?? from + 1).find((night) => leftOn(night) < (next.told ? people : 1));
    if (full) return [RETREAT.includes(full) ? t.retreat(full) : t.left(full, leftOn(full), people), free];
    if (from === undefined) return [t.ask, next];
    if (to === undefined) return [t.until(from), next];
    if (!next.told) return [t.who, next];
    if (meal === undefined) return [t.food(lang === 'en' ? `${from} to ${to}` : `${from} al ${to}`, t.group(people)), next];
    return [arrival === undefined ? t.arrive : t.done, next];
  };

  const say = (words: string) => {
    if (!words.trim()) return;
    const said = readStay(words);
    const alone = readNumber(words);
    if (!Object.keys(said).length && alone !== undefined) said[stay.from && !stay.to ? 'from' : 'people'] = alone;
    let [meal, arrival] = [food, way];
    const named = t.ways.indexOf(words);
    if (named >= 0) arrival = named;
    else if (!Object.keys(said).length && stay.to && stay.told) {
      const chosen = t.meals.indexOf(words);
      if (chosen >= 0) meal = chosen;
      else if (/desayuno|breakfast/i.test(words)) meal = 1;
      else if (/toda|complet|\ball\b|full/i.test(words)) meal = 2;
      else if (/^no\b|comida|\bfood/i.test(words)) meal = 0;
    }
    const heard = Object.keys(said).length > 0 || meal !== food || arrival !== way;
    let [reply, next] = heard ? answer(add(stay, said), meal, arrival) : [t.lost, stay];
    // A smaller group can lose the way to arrive that it had.
    if (arrival !== undefined && sizeOf(next) < ARRIVALS[arrival]!.least) {
      reply = t.few(t.ways[arrival]!, ARRIVALS[arrival]!.least);
      arrival = undefined;
    }
    setLines([...lines, { you: true, words }, { words: reply }]);
    setFood(meal);
    setWay(arrival);
    setStay(next);
    setPick(next);
    setDraft('');
  };
  const submit = (event: { preventDefault(): void }) => { event.preventDefault(); say(draft); };

  const people = sizeOf(pick);
  const fits = (from: number, to: number) => range(from, to).every((night) => leftOn(night) >= people);
  const leaves = (day: number) => pick.from !== undefined && pick.to === undefined && day > pick.from && fits(pick.from, day);
  const touch = (day: number) => setPick(leaves(day) ? { ...pick, to: day } : { ...pick, from: day, to: undefined });
  const ready = pick.from !== undefined && pick.to !== undefined && fits(pick.from, pick.to);
  const price = priceOf(ready ? pick : NOBODY, food, way !== undefined && people >= ARRIVALS[way]!.least ? way : 0);

  const complete = Boolean(stay.to && stay.told);
  const quick = complete ? (food === undefined ? t.meals : way === undefined ? t.ways.filter((_, i) => sizeOf(stay) >= ARRIVALS[i]!.least) : t.after) : !lines.length ? t.first : !stay.from ? t.days : !stay.to ? t.nights : t.people;
  const sheet = [
    [t.rows.days, ready && t.dates(pick.from!, pick.to!)], [t.rows.people, (stay.told || ready) && t.group(people)],
    [t.rows.food, food !== undefined && t.meals[food]], [t.rows.way, way !== undefined && t.ways[way]],
  ] as const;
  const step = (who: 'adults' | 'children', by: number) => setPick({ ...pick, [who]: pick[who] + by });

  return (
    <div className="tula" data-solid>
      <div className="tula-farm">
        <img {...photos[moment]} sizes="(max-width: 980px) 100vw, 60vw" alt="" loading="lazy" />
        <p className="tula-name">Tula<span>{clock ? `${clock} ${t.farm}` : ' '}</span></p>
        <div className="tula-sheet"><p>{t.bill}</p><dl>
          {sheet.map(([name, value]) => <div key={name}><dt>{name}</dt><dd key={String(value)} data-blank={!value || undefined}>{value || t.blank}</dd></div>)}
          <div data-total><dt>{t.total}<small>{t.taxed}</small></dt><dd>{ready ? money(price) : t.none}</dd></div>
        </dl></div>
      </div>

      <div className="tula-talk">
        <div ref={log} className="tula-log" role="log" tabIndex={0} aria-label={t.talk}><ol>
          <li><b>{hello}.</b> {t.ask}</li>
          {lines.map(({ you, words }, i) => <li key={i} data-you={you}>{words}</li>)}
        </ol></div>

        <div className="tula-pick">
          <div role="group" aria-label={t.month}>
            <p className="tula-month">{t.month}</p>
            <div className="tula-days">
              {t.week.map((name) => <span key={name} aria-hidden="true">{name}</span>)}
              {range(1, DAYS + 1).map((day) => {
                const chosen = day === pick.from || day === pick.to;
                const past = day <= TODAY;
                const inside = pick.from !== undefined && pick.to !== undefined && day > pick.from && day < pick.to;
                return (
                  <button key={day} type="button" aria-label={t.day(day, past ? 0 : leftOn(day))} aria-pressed={chosen} data-inside={inside || undefined} data-full={(!past && leftOn(day) < people) || undefined}
                    disabled={past || (!chosen && !leaves(day) && (leftOn(day) < people || day === DAYS))} onClick={() => touch(day)} style={{ gridColumnStart: day === 1 ? 5 : undefined, '--taken': `${past ? 0 : ((ROOM - leftOn(day)) / ROOM) * 100}%` } as CSSProperties}>{day}</button>
                );
              })}
            </div>
          </div>
          <div className="tula-who">
            {(['adults', 'children'] as const).map((who) => (
              <div key={who} role="group" aria-label={t[who]}><span>{t[who]}</span>
                <button type="button" aria-label={`${t[who]}: ${t.fewer}`} disabled={pick[who] <= (who === 'adults' ? 1 : 0)} onClick={() => step(who, -1)}>−</button><output>{pick[who]}</output><button type="button" aria-label={`${t[who]}: ${t.more}`} disabled={people >= ROOM} onClick={() => step(who, 1)}>+</button></div>
            ))}
            <button type="button" className="button" disabled={!ready} onClick={() => say(t.wrote(pick as Required<Stay>))}>{t.use}</button>
          </div>
        </div>

        <div className="tula-quick">
          {quick.map((words) => <button key={words} type="button" onClick={() => say(words)}>{words}</button>)}
          {lines.length > 0 && <button type="button" onClick={() => { setLines([]); setStay(NOBODY); setPick(NOBODY); setFood(undefined); setWay(undefined); }}>{t.again}</button>}
        </div>
        <form onSubmit={submit}>
          <input value={draft} onChange={(event) => setDraft(event.target.value)} aria-label={t.write} placeholder={t.write} autoComplete="off" maxLength={120} />
          <button type="submit" className="button">{t.send}</button>
        </form>
      </div>
    </div>
  );
}
