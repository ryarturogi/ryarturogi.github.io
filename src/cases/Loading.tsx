import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { load: 'Load both pages', again: 'Load them again', loading: 'Loading', width: 'Page width', frames: ['Without saved space', 'With saved space'], score: 'Layout shift', good: 'Good', fair: 'Needs work', poor: 'Poor', jumped: (px: number) => (px ? `The button jumped ${px} px` : 'The button never moved'),
    over: { button: 'The pointer is still on the button', other: 'The pointer is no longer on the button' }, note: 'Measured here with the formula browsers use: how much of the screen moved, times how far. Under 0.1 is good.',
    page: { nav: ['Work', 'Prices', 'Contact'], notice: 'Free setup until Friday', title: 'Your whole team on one board', body: 'Plan the week, see who is stuck, and stop asking for updates by email.', button: 'Try it free', cards: ['Plan', 'Track', 'Report'] } },
  es: { load: 'Cargar las dos páginas', again: 'Cargarlas otra vez', loading: 'Cargando', width: 'Ancho de la página', frames: ['Sin espacio reservado', 'Con espacio reservado'], score: 'Salto de diseño', good: 'Bien', fair: 'Mejorable', poor: 'Mal', jumped: (px: number) => (px ? `El botón saltó ${px} px` : 'El botón no se movió'),
    over: { button: 'El puntero sigue sobre el botón', other: 'El puntero ya no está sobre el botón' }, note: 'Medido aquí con la fórmula de los navegadores: cuánta pantalla se movió, por la distancia. Menos de 0.1 está bien.',
    page: { nav: ['Trabajo', 'Precios', 'Contacto'], notice: 'Instalación gratis hasta el viernes', title: 'Todo tu equipo en un tablero', body: 'Planifica la semana, mira quién está atascado y deja de pedir avances por correo.', button: 'Probar gratis', cards: ['Planificar', 'Seguir', 'Reportar'] } },
};
/** What has arrived: the text, then the notice, then the image. */
const ARRIVALS = [900, 1900];
const HEIGHT = 480;
interface Result { score: number; jump: number; hit: boolean }

function Page({ lang, saved, stage, run, width, onResult }: { lang: Lang; saved: boolean; stage: number; run: number; width: number; onResult: (result: Result) => void }) {
  const { page } = text[lang];
  const body = useRef<HTMLDivElement>(null);
  const before = useRef<{ run: number; width: number; tops: number[]; aim: number; score: number; start: number } | null>(null);
  const [aim, setAim] = useState(0);

  useLayoutEffect(() => {
    const blocks = [...body.current!.children] as HTMLElement[];
    const tops = blocks.map((block) => block.offsetTop);
    const button = body.current!.querySelector<HTMLElement>('[data-goal]')!;
    const at = button.offsetTop;
    const last = before.current;
    if (!last || last.run !== run || last.width !== width) {
      const middle = at + button.offsetHeight / 2;
      before.current = { run, width, tops, aim: middle, score: 0, start: at };
      setAim(middle);
      onResult({ score: 0, jump: 0, hit: true });
      return;
    }
    const moved = blocks.flatMap((block, i) => (Math.abs(tops[i]! - last.tops[i]!) > 2 ? [{ from: Math.min(tops[i]!, last.tops[i]!), to: Math.max(tops[i]!, last.tops[i]!) + block.offsetHeight, by: Math.abs(tops[i]! - last.tops[i]!) }] : []));
    if (moved.length) {
      const from = Math.min(...moved.map((block) => block.from), HEIGHT);
      const to = Math.min(HEIGHT, Math.max(...moved.map((block) => block.to)));
      last.score += (Math.max(0, to - from) / HEIGHT) * (Math.max(...moved.map((block) => block.by)) / HEIGHT);
    }
    last.tops = tops;
    onResult({ score: last.score, jump: Math.round(Math.abs(at - last.start)), hit: last.aim >= at && last.aim <= at + button.offsetHeight });
  }, [stage, run, width, onResult]);

  return (
    <div className="load-page" style={{ height: HEIGHT }} aria-hidden="true">
      <div className="load-body" ref={body}>
        <div className="load-nav"><b />{page.nav.map((item) => <span key={item}>{item}</span>)}</div>
        <div className="load-notice" data-here={stage > 0} data-saved={saved}><span>{page.notice}</span></div>
        <p className="load-title">{page.title}</p>
        <p>{page.body}</p>
        <div className="load-image" data-here={stage > 1} data-saved={saved}><i /></div>
        <p data-goal><span className="load-button">{page.button}</span></p>
        <div className="load-cards">{page.cards.map((card) => <span key={card}>{card}</span>)}</div>
      </div>
      <svg className="load-pointer" viewBox="0 0 24 30" style={{ top: aim }}><path d="M2 2v21l5.4-5 3.6 9 4.3-1.8-3.6-8.7H19z" /></svg>
    </div>
  );
}

export default function Loading({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [stage, setStage] = useState(2);
  const [run, setRun] = useState(0);
  const [wanted, setWanted] = useState(540);
  /** The widest page that fits here. */
  const [room, setRoom] = useState(600);
  const width = Math.min(wanted, room);
  const frames = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<Result[]>([{ score: 0, jump: 0, hit: true }, { score: 0, jump: 0, hit: true }]);
  const [report] = useState(() => [0, 1].map((index) => (result: Result) => setResults((all) => all.map((old, i) => (i === index ? result : old)))));
  const busy = run > 0 && stage < 2;

  useEffect(() => {
    const observer = new ResizeObserver(() => setRoom(Math.min(600, Math.floor(frames.current!.firstElementChild!.clientWidth / 10) * 10)));
    observer.observe(frames.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!run) return;
    const timers = ARRIVALS.map((wait, i) => setTimeout(() => setStage(i + 1), wait));
    return () => timers.forEach(clearTimeout);
  }, [run]);

  function load() {
    setStage(0);
    setRun((count) => count + 1);
  }
  const grade = (score: number) => (score <= 0.1 ? 'good' : score <= 0.25 ? 'fair' : 'poor');
  const done = run > 0 && stage === 2;

  return (
    <div className="load" data-solid>
      <div className="load-tools">
        <button type="button" className="button" onClick={load} disabled={busy}>{busy ? t.loading : run ? t.again : t.load}</button>
        <label className="field"><span>{t.width}</span><input type="range" min={280} max={room} step={10} value={width} onChange={(event) => { setRun(0); setStage(2); setWanted(Number(event.target.value)); }} aria-valuetext={`${width} px`} /><i>{width} px</i></label>
      </div>
      <div className="load-frames" ref={frames}>
        {t.frames.map((name, i) => {
          const { score, jump, hit } = results[i]!;
          return (
            <section key={name} aria-label={name}>
              <h4>{name}</h4>
              <div className="load-frame" style={{ maxWidth: width }}><Page lang={lang} saved={i === 1} stage={stage} run={run} width={width} onResult={report[i]!} /></div>
              <div className="load-result" role="status" data-grade={done ? grade(score) : 'none'}>
                <p><span>{t.score}</span><b>{done ? score.toFixed(2) : '0.00'}</b>{done ? <i>{t[grade(score)]}</i> : null}</p>
                {done ? <p>{t.jumped(jump)}. {hit ? t.over.button : t.over.other}.</p> : null}
              </div>
            </section>
          );
        })}
      </div>
      <p className="load-note">{t.note}</p>
    </div>
  );
}
