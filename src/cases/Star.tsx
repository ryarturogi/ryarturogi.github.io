import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';
import { PLACES, type Place } from './star/endless';
import { createStar, mirrorsFor, type Star as Picture } from './star/mirrors';
import { Band } from './tune';

/** Said by whoever starts to play, so that only one demo sounds at a time. */
export const PLAYS = 'moodoo:plays';
const WHERE = ['mirrors', ...(Object.keys(PLACES) as Place[])] as const;
const FEELS = [
  { id: 'heat', pattern: 'embers', colors: ['#ff6d1f', '#c2185b'], energy: 0.95, warmth: 0.85, song: ['Asfalto', 'Las Nueve'] },
  { id: 'storm', pattern: 'shards', colors: ['#ff4133', '#3a55ff'], energy: 0.8, warmth: 0.05, song: ['Zinc Roof', 'Static Hill'] },
  { id: 'spring', pattern: 'petals', colors: ['#ff5fa8', '#3cd070'], energy: 0.6, warmth: 1, song: ['First Mango', 'Patio Tapes'] },
  { id: 'sea', pattern: 'ink', colors: ['#12c4b2', '#1f5bff'], energy: 0.3, warmth: 0.6, song: ['Low Tide', 'Coral Room'] },
  { id: 'dusk', pattern: 'glass', colors: ['#a874ff', '#ff7fa8'], energy: 0.45, warmth: 0.3, song: ['Purple Hour', 'Neon Parish'] },
  { id: 'rain', pattern: 'crystal', colors: ['#4b93ff', '#9fe0ff'], energy: 0.1, warmth: 0.3, song: ['Slow Bus', 'Vera Solís'] },
] as const;

const text = {
  en: {
    mood: 'Mood', moods: { heat: 'Heat', storm: 'Storm', spring: 'Spring', sea: 'Sea', dusk: 'Dusk', rain: 'Rain' }, place: 'Place', places: { mirrors: 'Three mirrors', mandala: 'Mandala', infinite: 'Infinite', temple: 'Temple', fractal: 'Fractal' }, energy: 'Energy', play: 'Play the song', stop: 'Stop',
    says: (mirrors: number) => `${{ 3: 'Low', 4: 'Medium', 6: 'High' }[mirrors]} energy: a star with ${mirrors * 2} points.`, percent: (n: number) => `${n} out of 100`,
  },
  es: {
    mood: 'Ánimo', moods: { heat: 'Calor', storm: 'Tormenta', spring: 'Primavera', sea: 'Mar', dusk: 'Atardecer', rain: 'Lluvia' }, place: 'Lugar', places: { mirrors: 'Tres espejos', mandala: 'Mandala', infinite: 'Infinito', temple: 'Templo', fractal: 'Fractal' }, energy: 'Energía', play: 'Tocar la canción', stop: 'Detener',
    says: (mirrors: number) => `Energía ${{ 3: 'baja', 4: 'media', 6: 'alta' }[mirrors]}: una estrella de ${mirrors * 2} puntas.`, percent: (n: number) => `${n} de 100`,
  },
};

export default function Star({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [feel, setFeel] = useState<(typeof FEELS)[number]>(FEELS[4]);
  const [energy, setEnergy] = useState<number>(feel.energy);
  const [place, setPlace] = useState<(typeof WHERE)[number]>('mirrors');
  const [playing, setPlaying] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const star = useRef<Picture | null>(null);
  const band = useRef<Band | null>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    star.current = createStar(canvas.current!, matchMedia('(prefers-reduced-motion: reduce)').matches);
    const hush = (event: Event) => { if ((event as CustomEvent).detail !== 'star') setPlaying(false); };
    addEventListener(PLAYS, hush);
    return () => {
      removeEventListener(PLAYS, hush);
      star.current?.dispose();
      void audio.current?.close();
    };
  }, []);
  useEffect(() => {
    star.current?.show({ pattern: place === 'mirrors' ? feel.pattern : place, colors: [...feel.colors], energy });
    band.current?.feel(energy);
  }, [feel, energy, place]);
  useEffect(() => {
    if (!playing || !audio.current) return;
    const tune = new Band(audio.current, { seed: FEELS.indexOf(feel) * 3 + 1, energy, warmth: feel.warmth });
    band.current = tune;
    tune.write();
    const timer = setInterval(() => tune.write(), 250);
    star.current?.listen(() => tune.hit());
    return () => {
      clearInterval(timer);
      tune.stop();
      band.current = null;
      star.current?.listen(null);
    };
  }, [playing, feel]);

  const press = () => {
    if (playing) return setPlaying(false);
    audio.current ??= new AudioContext();
    void audio.current.resume();
    dispatchEvent(new CustomEvent(PLAYS, { detail: 'star' }));
    setPlaying(true);
  };
  const [title, artist] = feel.song;

  return (
    <div className="star" data-solid style={{ '--light': feel.colors[0], '--other': feel.colors[1] } as CSSProperties}>
      <div className="star-view" data-playing={playing}>
        <canvas ref={canvas} aria-hidden="true" />
        <p className="star-song" aria-hidden={!playing}><b>{title}</b><span>{artist}</span></p>
      </div>
      <div className="star-desk">
        <button type="button" className="button" onClick={press}>{playing ? t.stop : t.play}</button>
        <fieldset className="star-moods"><legend>{t.mood}</legend>{FEELS.map((item) => (
          <label key={item.id} style={{ '--its': item.colors[0] } as CSSProperties}><input type="radio" name="star-mood" checked={item === feel} onChange={() => { setFeel(item); setEnergy(item.energy); }} /><span>{t.moods[item.id]}</span></label>
        ))}</fieldset>
        <fieldset className="choice star-places"><legend>{t.place}</legend><div className="segments">{WHERE.map((item) => (
          <label key={item}><input type="radio" name="star-place" checked={item === place} onChange={() => setPlace(item)} /><span>{t.places[item]}</span></label>
        ))}</div></fieldset>
        <label className="star-energy"><span>{t.energy}</span><input type="range" min={0} max={100} value={Math.round(energy * 100)} aria-valuetext={t.percent(Math.round(energy * 100))} onChange={(event) => setEnergy(Number(event.target.value) / 100)} /></label>
        <p aria-live="polite">{t.says(mirrorsFor(energy))}</p>
      </div>
    </div>
  );
}
