import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Lang } from '../i18n/content';
import { DISHES, mark, MEALS, PaperSound, planMenu, TABLE, type Dish } from './menu';
import type { PaperTurn } from './obra/turn/paper-turn';

interface Props { lang: Lang; art: { inks: Record<string, string>; bow: string[]; corner: string; sprig: string } }
/** The raffia comes loose, and then the cover turns. */
const UNTIE = 1350;
/** On a slow connection the cover waits this long for the paper that bends, at most. */
const WAIT = 700;
const TURN = 1000;
/** The same with paper that bends: the cover, and a page. Thick paper takes its time. */
const [HEAVY, LIGHT] = [1500, 1250];
const LAST = MEALS.length;

const text = {
  en: {
    cover: 'The farm’s menu', from: 'Breakfasts, lunches and dinners with what the mountain gives', open: 'Untie it and open', sound: 'Sound of paper', pages: 'Pages of the menu', titles: ['Breakfast', 'Lunch', 'Dinner', 'Your menu'], to: 'Turn to',
    each: 'per adult', table: 'for the whole table', needs: `Needs ${TABLE} adults or more`, nights: 'Nights', adults: 'Adults', fewer: 'One less', more: 'One more', day: 'Day', missing: 'Still to choose', total: 'All the food',
    nothing: 'You have not marked any dish yet. Go back a page and use the pencil.', waiting: 'Marked, but not served', few: `needs ${TABLE} adults or more`, full: 'no free meal is left, so add a night', marked: (n: number) => (n === 1 ? '1 dish marked' : `${n} dishes marked`),
  },
  es: {
    cover: 'Carta de la finca', from: 'Desayunos, almuerzos y cenas con lo que da la montaña', open: 'Desatar y abrir', sound: 'Sonido de papel', pages: 'Páginas de la carta', titles: ['Desayuno', 'Almuerzo', 'Cena', 'Tu menú'], to: 'Pasar a',
    each: 'por adulto', table: 'para toda la mesa', needs: `Necesita ${TABLE} adultos o más`, nights: 'Noches', adults: 'Adultos', fewer: 'Uno menos', more: 'Uno más', day: 'Día', missing: 'Falta elegir', total: 'Toda la comida',
    nothing: 'Todavía no has marcado ningún plato. Vuelve una página y usa el lápiz.', waiting: 'Marcados, pero sin servir', few: `necesita ${TABLE} adultos o más`, full: 'no quedan comidas libres; añade una noche', marked: (n: number) => (n === 1 ? '1 plato marcado' : `${n} platos marcados`),
  },
};
const money = (amount: number) => `RD$${amount.toLocaleString('en-US')}`;

/** The menu as a paper card: untie it, mark dishes with a pencil, and see them spread over the days. */
export default function Carta({ lang, art }: Props) {
  const t = text[lang];
  const [cover, setCover] = useState<'tied' | 'loose' | 'turning' | 'open'>('tied');
  const [page, setPage] = useState(0);
  const [left, setLeft] = useState<number>();
  const [marked, setMarked] = useState<string[]>([]);
  const [stay, setStay] = useState({ nights: 2, adults: 4 });
  const [hearing, setHearing] = useState(false);
  const sound = useRef<PaperSound | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const card = useRef<HTMLDivElement>(null);
  /** The page in the air is a drawing, and the real one waits for it without being seen. */
  const [air, setAir] = useState(false);
  const paper = useRef<PaperTurn | null>(null);
  const closed = useRef(false);

  useEffect(() => { closed.current = false; return () => { closed.current = true; clearTimeout(timer.current); sound.current?.close(); paper.current?.dispose(); paper.current = null; }; }, []);
  const hear = () => {
    sound.current ??= new PaperSound();
    if (!hearing) sound.current.play('page');
    setHearing(!hearing);
  };
  const play = (name: Parameters<PaperSound['play']>[0]) => { if (hearing) sound.current?.play(name); };
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Reading goes on at the title of the page, for the eyes and for a screen reader. */
  useEffect(() => {
    if (cover !== 'open') return;
    card.current!.querySelector<HTMLElement>(`[data-page="${page}"] h4`)!.focus({ preventScroll: true });
    if (card.current!.getBoundingClientRect().top < 0) card.current!.scrollIntoView({ block: 'start' });
  }, [page, cover]);

  const find = (name: string) => card.current!.querySelector<HTMLElement>(name)!;
  /** What bends the paper arrives when somebody is about to open the card. Without it the pages turn as flat cards. */
  const ready = useRef<Promise<void> | null>(null);
  const prepare = () => (ready.current ??= still() ? Promise.resolve() : bend());
  const bend = async () => {
    for (const image of card.current!.querySelectorAll('img')) image.loading = 'eager';
    const made = await import('./obra/turn/paper-turn').then(({ createPaperTurn }) => createPaperTurn(find('.carta-card'))).catch(() => null);
    if (closed.current) made?.dispose(); else paper.current = made;
  };
  const open = () => {
    if (cover !== 'tied') return;
    play('raffia');
    if (still()) { setCover('open'); return; }
    const isReady = prepare();
    setCover('loose');
    timer.current = setTimeout(async () => {
      await Promise.race([isReady, new Promise((resolve) => setTimeout(resolve, WAIT))]);
      if (closed.current) return;
      play('page');
      if (paper.current?.start({ first: find('.carta-cover'), second: find(`[data-page="${page}"]`), isForward: true, milliseconds: HEAVY, onEnd: () => {} })) { flushSync(() => setCover('open')); return; }
      setCover('turning');
      timer.current = setTimeout(() => setCover('open'), TURN);
    }, UNTIE);
  };
  const goTo = (next: number) => {
    if (next === page) return;
    clearTimeout(timer.current);
    play('page');
    const calm = still();
    // Both pages have to be there to be drawn, before anything is seen to change.
    flushSync(() => { setCover('open'); setPage(next); setLeft(calm ? undefined : page); setAir(!calm && !!paper.current); });
    if (calm) return;
    const end = () => { setLeft(undefined); setAir(false); };
    const [first, second] = [Math.min(page, next), Math.max(page, next)].map((i) => find(`[data-page="${i}"]`));
    if (paper.current?.start({ first: first!, second: second!, isForward: next > page, milliseconds: LIGHT, onEnd: () => flushSync(end) })) return;
    setAir(false);
    timer.current = setTimeout(end, TURN);
  };

  const line = (dish: Dish) => (
    <li key={dish.id}>
      <label className="carta-dish">
        <input type="checkbox" checked={marked.includes(dish.id)} aria-describedby={`carta-${dish.id}`} aria-label={dish.name[lang]} onChange={() => { play('pencil'); setMarked(mark(marked, dish)); }} />
        <img src={art.inks[dish.ink]} alt="" width="320" height="320" loading="lazy" />
        <span className="carta-name">
          <svg aria-hidden="true" viewBox="0 0 34 34"><path strokeWidth="1.7" d="M7 8.4c6-.9 13-1 19.4-.4.3 6 .2 12.4-.5 18.6-6 .7-12.3.8-18.6.2C6.7 20.8 6.6 14.6 7.2 7.6" /><path data-tick pathLength="1" strokeWidth="3" d="M9.5 17.5c2.3 2.4 4 4.7 5.4 7.3C18.6 16 24 8.6 32 2.5" /></svg>
          <span>{dish.name[lang]}</span>
        </span>
        <span className="carta-about" id={`carta-${dish.id}`}>{dish.about[lang]}{dish.course === 'special' && <b> {t.needs}.</b>}<span className="carta-price"><span>{dish.course === 'special' ? t.table : t.each}</span><i /><b>{money(dish.price)}</b></span></span>
      </label>
    </li>
  );

  const plan = planMenu(marked, stay.nights, stay.adults);
  const limits = { nights: 3, adults: 8 };
  const finished = (
    <div className="carta-plan">
      <div>
        {(['nights', 'adults'] as const).map((what) => (
          <div key={what} className="carta-count" role="group" aria-label={t[what]}><span>{t[what]}</span>
            <button type="button" aria-label={`${t[what]}: ${t.fewer}`} disabled={stay[what] === 1} onClick={() => setStay({ ...stay, [what]: stay[what] - 1 })}>−</button><output>{stay[what]}</output><button type="button" aria-label={`${t[what]}: ${t.more}`} disabled={stay[what] === limits[what]} onClick={() => setStay({ ...stay, [what]: stay[what] + 1 })}>+</button></div>
        ))}
        <p className="carta-total"><span>{t.total}</span><i /><output>{money(plan.total)}</output></p>
        <div role="status">{plan.waiting.length > 0 && <><b>{t.waiting}</b><ul>{plan.waiting.map(({ dish, few }) => <li key={dish.id}>{dish.name[lang]}: {few ? t.few : t.full}.</li>)}</ul></>}</div>
      </div>
      {marked.length === 0 ? <p>{t.nothing}</p> : (
        <ol>{plan.days.map((meals, day) => (
          <li key={day}><h5>{t.day} {day + 1}</h5><dl>{meals.map(({ meal, dishes }) => (
            <div key={meal}><dt>{t.titles[MEALS.indexOf(meal)]}</dt><dd data-missing={!dishes.length || undefined}>{dishes.map(({ name }) => name[lang]).join(' + ') || t.missing}</dd></div>
          ))}</dl></li>
        ))}</ol>
      )}
    </div>
  );

  const tied = cover === 'tied' || cover === 'loose';
  return (
    <div className="carta" data-solid>
      <button type="button" className="carta-sound" aria-pressed={hearing} onClick={hear}>{t.sound}</button>
      <div ref={card} className="carta-stage">
        <nav aria-label={t.pages} data-hidden={tied || undefined} inert={tied}>
          {t.titles.map((title, i) => <button key={title} type="button" aria-current={i === page ? 'page' : undefined} onClick={() => goTo(i)}>{title}</button>)}
        </nav>
        <div className="carta-card">
          <i className="carta-under" /><i className="carta-under" />
          {t.titles.map((title, i) => {
            const upper = left !== undefined && i === Math.min(left, page);
            return (
              <section key={title} className="carta-sheet" data-page={i} hidden={(i !== page || cover === 'tied') && i !== left} inert={i !== page || tied}
                data-leaving={i === left || undefined} data-air={air && (i === page || i === left) ? (upper ? 'up' : 'under') : undefined} data-turn={upper && !air ? (left < page ? 'on' : 'back') : undefined} data-folded={i !== LAST || undefined}>
                <img className="carta-corner" src={art.corner} alt="" width="640" height="600" /><img className="carta-corner" src={art.corner} alt="" width="640" height="600" />
                <h4 tabIndex={-1}>{title}</h4>
                <img className="carta-sprig" src={art.sprig} alt="" width="420" height="150" />
                {i === LAST ? finished : <ul className="carta-dishes">{DISHES.filter(({ meal }) => meal === MEALS[i]).map(line)}</ul>}
                <p className="carta-turn">
                  {i > 0 && <button type="button" onClick={() => goTo(i - 1)}>{t.titles[i - 1]}</button>}
                  {i < LAST && <button type="button" className="button" onClick={() => goTo(i + 1)}>{t.to}: {t.titles[i + 1]}</button>}
                </p>
              </section>
            );
          })}
          {cover !== 'open' && (
            // The whole card can be pressed. The button is there for the keyboard, and says what happens.
            <div className="carta-sheet carta-cover" data-state={cover} data-turn={cover === 'turning' ? 'on' : undefined} onPointerEnter={() => void prepare()} onFocus={() => void prepare()} onClick={open}>
              <img className="carta-corner" src={art.corner} alt="" width="640" height="600" /><img className="carta-corner" src={art.corner} alt="" width="640" height="600" />
              <p className="carta-title">{t.cover}</p>
              <p>{t.from}</p>
              <div className="carta-raffia" aria-hidden="true"><i /><i /><span>{art.bow.map((src) => <img key={src} src={src} alt="" width="760" height="520" />)}</span></div>
              <button type="button" className="button">{t.open}</button>
            </div>
          )}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{marked.length > 0 && t.marked(marked.length)}</p>
    </div>
  );
}
