import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';
import { PLAYS } from './Star';
import { Band } from './tune';
import Wordmark from './Wordmark';

/** What each service lets an app do with a song. */
const SERVICES = [
  { name: 'Spotify', plays: 'all' }, { name: 'Apple Music', plays: 'all' }, { name: 'YouTube Music', plays: 'all' },
  { name: 'Deezer', plays: 'preview' }, { name: 'Amazon Music', plays: 'link' },
] as const;
const PREVIEW = 0.5;
const MOODS = [
  { id: 'heat', light: '#ff6d1f', energy: 0.95, warmth: 0.85 }, { id: 'storm', light: '#ff4133', energy: 0.85, warmth: 0.1 },
  { id: 'spring', light: '#3cd070', energy: 0.6, warmth: 0.9 }, { id: 'sea', light: '#12c4b2', energy: 0.35, warmth: 0.6 },
  { id: 'dusk', light: '#a874ff', energy: 0.4, warmth: 0.3 }, { id: 'rain', light: '#4b93ff', energy: 0.1, warmth: 0.15 },
] as const;
/** Invented songs: title, artist, minutes, energy and warmth. */
const SONGS = ([
  ['Asfalto', 'Las Nueve', 4.4, 0.95, 0.75], ['Corner Store', 'Mina Vale', 5.1, 0.85, 0.95], ['Two Fans On', 'Patio Tapes', 6.2, 0.75, 0.8], ['Malecón FM', 'Las Nueve', 4.8, 1, 0.9],
  ['Loud Kitchen', 'Mina Vale', 5.5, 0.8, 0.65], ['Power Cut', 'Static Hill', 4.6, 0.95, 0.15], ['Zinc Roof', 'Static Hill', 5.8, 0.8, 0.05], ['Category Four', 'Ola Norte', 6.4, 0.9, 0.3],
  ['Sirena', 'Ola Norte', 5.2, 0.7, 0.2], ['First Mango', 'Patio Tapes', 4.9, 0.6, 1], ['Bicycle Lane', 'June Arroyo', 5.3, 0.65, 0.85], ['Open Window', 'June Arroyo', 4.5, 0.5, 0.9],
  ['Laundry Day', 'Mina Vale', 5.6, 0.45, 0.75], ['Low Tide', 'Coral Room', 6.8, 0.3, 0.6], ['Salt on Glass', 'Coral Room', 6.1, 0.25, 0.5], ['Paddle', 'June Arroyo', 5.4, 0.4, 0.55],
  ['Last Ferry', 'Coral Room', 6.6, 0.35, 0.4], ['Purple Hour', 'Neon Parish', 5.7, 0.45, 0.3], ['Street Lights On', 'Neon Parish', 5, 0.5, 0.2], ['Missed Call', 'Neon Parish', 5.9, 0.35, 0.2],
  ['Umbrella for One', 'Vera Solís', 6.3, 0.15, 0.2], ['Slow Bus', 'Vera Solís', 6.9, 0.1, 0.3], ['Tea, Then Tea', 'Vera Solís', 5.8, 0.05, 0.1], ['Drops', 'Quiet Office', 7.1, 0, 0.15],
  ['Gray Blanket', 'Quiet Office', 6.7, 0.1, 0.05],
] as const).map(([title, artist, minutes, energy, warmth], seed) => ({ title, artist, minutes, energy, warmth, seed }));

const text = {
  en: {
    mood: 'How should it feel?', moods: { heat: 'Heat', storm: 'Storm', spring: 'Spring', sea: 'Sea', dusk: 'Dusk', rain: 'Rain' }, service: 'Where is your music?', list: 'The next hour', stop: 'Stop',
    turn: 'The next hour', spent: 'No searches left today', kept: 'from its own list', filled: (n: number) => `YouTube allows no more searches today. ${n} songs come from the list that Moodoo keeps, and the hour is still full.`,
    now: 'now', after: (n: number) => `+${n} min`, play: { all: 'Play', preview: 'Play 30 seconds of', link: 'Open' },
    says: { all: (name: string) => `${name} plays every song to the end, inside Moodoo.`, preview: (name: string, n: number) => `${name} only gives 30 seconds of each song. You hear ${n} of the 60 minutes.`, link: (name: string) => `${name} does not let other apps play its songs. Moodoo keeps the order and opens each song there.` },
    opened: (song: string, name: string) => `Moodoo would open “${song}” in ${name} now.`, playing: (song: string) => `Playing “${song}”`,
  },
  es: {
    mood: '¿Cómo quieres que se sienta?', moods: { heat: 'Calor', storm: 'Tormenta', spring: 'Primavera', sea: 'Mar', dusk: 'Atardecer', rain: 'Lluvia' }, service: '¿Dónde está tu música?', list: 'La próxima hora', stop: 'Detener',
    turn: 'La próxima hora', spent: 'Hoy no quedan búsquedas', kept: 'de su propia lista', filled: (n: number) => `YouTube no permite más búsquedas hoy. ${n} canciones salen de la lista que guarda Moodoo, y la hora sigue completa.`,
    now: 'ahora', after: (n: number) => `+${n} min`, play: { all: 'Tocar', preview: 'Tocar 30 segundos de', link: 'Abrir' },
    says: { all: (name: string) => `${name} toca cada canción hasta el final, dentro de Moodoo.`, preview: (name: string, n: number) => `${name} solo da 30 segundos de cada canción. Escuchas ${n} de los 60 minutos.`, link: (name: string) => `${name} no deja que otras apps toquen sus canciones. Moodoo guarda el orden y abre cada canción allí.` },
    opened: (song: string, name: string) => `Moodoo abriría «${song}» en ${name} ahora.`, playing: (song: string) => `Suena «${song}»`,
  },
};

/** Invented too: songs that Moodoo already had on its own list, for a day without searches. */
const KEPT = ([
  ['Block Party', 'Dos Aguas', 5.2, 0.95, 0.85], ['Hot Hood', 'Dos Aguas', 4.7, 0.85, 0.75], ['Generator', 'Static Hill', 5.1, 0.9, 0.1], ['Sand on the Road', 'Ola Norte', 5.5, 0.8, 0.2], ['Green Bus', 'June Arroyo', 4.9, 0.6, 0.95], ['New Shoes', 'Mina Vale', 5.3, 0.55, 0.85],
  ['Reef Light', 'Coral Room', 6.2, 0.3, 0.65], ['Harbor Radio', 'Coral Room', 5.9, 0.4, 0.5], ['Neon Laundry', 'Neon Parish', 5.4, 0.45, 0.25], ['Late Taxi', 'Neon Parish', 5.6, 0.4, 0.35], ['Window Seat', 'Vera Solís', 6.4, 0.1, 0.2], ['Warm Radiator', 'Quiet Office', 6.6, 0.05, 0.1],
] as const).map(([title, artist, minutes, energy, warmth], i) => ({ title, artist, minutes, energy, warmth, seed: SONGS.length + i }));
/** How many songs it had found before the searches ran out. */
const FOUND = 3;
interface Song { title: string; artist: string; minutes: number; energy: number; warmth: number; seed: number }

/** The songs closest to the mood, until the hour is full. */
function hourFor(mood: (typeof MOODS)[number], spent: boolean) {
  const nearest = (songs: readonly Song[]) => [...songs].sort((a, b) => Math.hypot(a.energy - mood.energy, a.warmth - mood.warmth) - Math.hypot(b.energy - mood.energy, b.warmth - mood.warmth));
  const near = spent ? [...nearest(SONGS).slice(0, FOUND), ...nearest(KEPT), ...nearest(SONGS).slice(FOUND)] : nearest(SONGS);
  const hour: (Song & { start: number })[] = [];
  let start = 0;
  for (const song of near) {
    if (start >= 60) break;
    hour.push({ ...song, start });
    start += song.minutes;
  }
  return hour;
}
const length = (minutes: number) => `${Math.floor(minutes)}:${String(Math.round((minutes % 1) * 60)).padStart(2, '0')}`;

export default function Hour({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [mood, setMood] = useState<(typeof MOODS)[number]>(MOODS[4]);
  const [service, setService] = useState<(typeof SERVICES)[number]>(SERVICES[0]);
  const [now, setNow] = useState<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const [heard, setHeard] = useState(0);
  const audio = useRef<AudioContext | null>(null);
  /** YouTube allows no more searches today. */
  const [spent, setSpent] = useState(false);
  const { plays, name } = service;
  const searches = name === 'YouTube Music';
  const hour = hourFor(mood, searches && spent);
  const song = playing === null ? undefined : hour[playing];

  // The clock is the visitor's, so the times come in only in their browser.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!song || !audio.current) return;
    const context = audio.current;
    const band = new Band(context, song);
    const from = context.currentTime;
    const ends = (plays === 'preview' ? PREVIEW : song.minutes) * 60;
    const write = () => {
      const seconds = context.currentTime - from;
      setHeard(seconds / 60 / song.minutes);
      if (seconds >= ends) setPlaying((i) => (i !== null && i + 1 < hour.length ? i + 1 : null));
      else band.write();
    };
    write();
    const timer = setInterval(write, 250);
    return () => { clearInterval(timer); band.stop(); };
  }, [song?.seed, plays]);

  useEffect(() => {
    const hush = (event: Event) => { if ((event as CustomEvent).detail !== 'hour') setPlaying(null); };
    addEventListener(PLAYS, hush);
    return () => { removeEventListener(PLAYS, hush); void audio.current?.close(); };
  }, []);

  const press = (i: number) => {
    if (plays === 'link') return setOpened(hour[i]!.title);
    if (playing === i) return setPlaying(null);
    audio.current ??= new AudioContext();
    void audio.current.resume();
    dispatchEvent(new CustomEvent(PLAYS, { detail: 'hour' }));
    setHeard(0);
    setPlaying(i);
  };
  const clock = (start: number) => {
    if (now === null) return start ? t.after(Math.round(start)) : t.now;
    return new Date(now + start * 60_000).toLocaleTimeString(lang === 'es' ? 'es-DO' : 'en-US', { hour: 'numeric', minute: '2-digit', hour12: false });
  };

  return (
    <div className="hour" data-solid data-mood={mood.id} data-on={Boolean(song)} style={{ '--light': mood.light } as CSSProperties}>
      <div className="hour-side">
        <Wordmark on={Boolean(song)} label={t.turn} disabled={plays === 'link'} onChange={() => (playing === null ? press(0) : setPlaying(null))} />
        <fieldset className="hour-moods"><legend>{t.mood}</legend>
          {MOODS.map((item) => <label key={item.id} style={{ '--its': item.light } as CSSProperties}><input type="radio" name="hour-mood" checked={item === mood} onChange={() => { setPlaying(null); setOpened(null); setMood(item); }} /><span>{t.moods[item.id]}</span></label>)}
        </fieldset>
        <fieldset className="choice"><legend>{t.service}</legend>
          <div className="segments">{SERVICES.map((item) => <label key={item.name}><input type="radio" name="hour-service" checked={item === service} onChange={() => { setOpened(null); if (item.plays === 'link') setPlaying(null); setService(item); }} /><span>{item.name}</span></label>)}</div>
        </fieldset>
        <p className="hour-says" aria-live="polite">{opened ? t.opened(opened, name) : searches && spent ? t.filled(hour.filter(({ seed }) => seed >= SONGS.length).length) : t.says[plays](name, hour.length * PREVIEW)}</p>
        {searches && <label className="switch"><input type="checkbox" checked={spent} onChange={() => { setPlaying(null); setSpent(!spent); }} /><span>{t.spent}</span></label>}
        {song && <p className="hour-now"><span>{t.playing(song.title)}</span> <button type="button" className="button small" onClick={() => setPlaying(null)}>{t.stop}</button></p>}
      </div>
      <ol className="hour-list" aria-label={t.list} data-plays={plays}>
        {hour.map((item, i) => {
          const sounds = plays === 'all' ? 1 : plays === 'preview' ? PREVIEW / item.minutes : 0;
          return (
            <li key={item.title} data-kept={item.seed >= SONGS.length || undefined} data-playing={playing === i} style={{ '--minutes': item.minutes, '--sounds': sounds, '--heard': playing === i ? heard : 0 } as CSSProperties}>
              <time>{clock(item.start)}</time>
              <button type="button" aria-pressed={plays === 'link' ? undefined : playing === i} onClick={() => press(i)}>
                <span className="sr-only">{t.play[plays]} </span><b>{item.title}</b> <span>{item.artist}{item.seed >= SONGS.length && <i>, {t.kept}</i>}</span> <small>{length(item.minutes)}</small>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
