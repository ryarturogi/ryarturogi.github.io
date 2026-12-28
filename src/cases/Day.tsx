import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { clockAt, Farm, FarmSound, LAST, sceneAt, SCENES, type Photo } from './farm';

export interface Shown extends Photo { small: string; srcSet: string }
interface Props { lang: Lang; photos: Shown[] }
/** Seconds between one photograph and the next while the day plays. */
const PACE = 4.5;

/** The titles are the ones on the home page of Oconuco. */
const text = {
  en: {
    titles: { valley: 'Wake up in the mountains', river: 'The Nizao, five minutes on foot', bench: 'Breathe. Take it in.', tents: 'Your tent, among the trees', stars: 'Which night is yours?' },
    alts: { valley: 'A green valley at first light, with the house of the farm and a river behind it', river: 'Clear water of a river over a bed of stones', bench: 'A wooden bench that looks at the valley', tents: 'Two tents lit from inside, among the trees, at night', stars: 'A sky full of stars over the camp' },
    hour: 'Hour of the day', play: 'Play the day', pause: 'Pause', hear: 'Hear the mountain', mute: 'Mute',
  },
  es: {
    titles: { valley: 'Despierta en la montaña', river: 'El Nizao, a cinco minutos a pie', bench: 'Respira. Contempla.', tents: 'Tu tienda, entre los árboles', stars: '¿Qué noche te quedas?' },
    alts: { valley: 'Un valle verde con la primera luz, con la casa de la finca y un río detrás', river: 'Agua clara de un río sobre un fondo de piedras', bench: 'Un banco de madera que mira al valle', tents: 'Dos tiendas iluminadas por dentro, entre los árboles, de noche', stars: 'Un cielo lleno de estrellas sobre el campamento' },
    hour: 'Hora del día', play: 'Ver el día', pause: 'Pausar', hear: 'Oír la montaña', mute: 'Silenciar',
  },
};

export default function Day({ lang, photos }: Props) {
  const t = text[lang];
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sound = useRef<FarmSound | null>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [alive, setAlive] = useState(false);
  const [hearing, setHearing] = useState(false);
  /** What each frame reads. The film goes to `at` slowly, so a jump never flies through a photograph. */
  const now = useRef({ at, playing, paused });
  now.current = { at, playing, paused };

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let farm: Farm | null = null;
    try {
      if (!calm.matches) farm = new Farm(canvas.current!, photos.map(({ src, small, mask }) => ({ src: innerWidth > 900 ? src : small, mask })));
    } catch { /* The photographs are already on the page. */ }
    let [frame, last, seconds, eased] = [0, 0, 0, now.current.at];
    const turn = (time: number) => {
      const passed = Math.min(0.1, (time - last) / 1000);
      last = time;
      const { at, playing, paused } = now.current;
      if (playing) {
        const next = Math.min(LAST, at + passed / PACE);
        setAt(next);
        if (next === LAST) setPlaying(false);
      }
      if (!paused) seconds += passed;
      eased = Math.abs(at - eased) > 1 ? at : eased + (at - eased) * 0.14;
      if (farm?.draw(eased, seconds, passed)) setAlive(true);
      frame = requestAnimationFrame(turn);
    };
    // Nothing is drawn or heard while the reader is somewhere else.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry!.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(turn); }
      else { setPlaying(false); setHearing(false); }
    });
    seen.observe(box.current!);
    const lost = () => { farm = null; setAlive(false); };
    const view = canvas.current!;
    view.addEventListener('webglcontextlost', lost);
    return () => { seen.disconnect(); cancelAnimationFrame(frame); view.removeEventListener('webglcontextlost', lost); farm?.close(); };
  }, []);

  useEffect(() => {
    if (!hearing) return;
    sound.current = new FarmSound();
    return () => { sound.current?.close(); sound.current = null; };
  }, [hearing]);
  useEffect(() => { sound.current?.follow(at); }, [at, hearing]);

  const { index, mix } = sceneAt(at);
  const shown = mix > 0.5 ? index + 1 : index;
  const scene = SCENES[shown]!.id;
  const toggle = () => {
    if (playing) { setPlaying(false); setPaused(true); return; }
    if (at === LAST) setAt(0);
    setPaused(false);
    setPlaying(true);
  };

  return (
    <div ref={box} className="day" data-solid data-alive={alive || undefined}>
      {photos.map(({ srcSet, small }, i) => Math.abs(i - shown) < 2 && <img key={small} src={small} srcSet={srcSet} sizes="100vw" alt={i === shown ? t.alts[scene] : ''} data-shown={i === shown} loading="lazy" />)}
      <canvas ref={canvas} aria-hidden="true" />
      <p className="day-title">{t.titles[scene]}</p>
      <p className="day-clock" aria-hidden="true">{clockAt(at)}</p>
      <div className="day-desk">
        <button type="button" className="button" onClick={toggle}>{playing ? t.pause : t.play}</button>
        <button type="button" className="button day-sound" onClick={() => setHearing(!hearing)}>{hearing ? t.mute : t.hear}</button>
        <label className="day-hour"><span className="sr-only">{t.hour}</span>
          <input type="range" min={0} max={LAST} step={0.05} value={at} aria-valuetext={`${clockAt(at)}, ${t.titles[scene]}`} onChange={(event) => { setPlaying(false); setAt(Number(event.target.value)); }} />
          <span aria-hidden="true">{SCENES.map(({ id }, i) => <i key={id} data-on={i === shown || undefined}>{clockAt(i)}</i>)}</span>
        </label>
      </div>
    </div>
  );
}
