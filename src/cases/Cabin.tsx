import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../i18n/content';
import { Cabin as Room, chartHeightAt, type Era, type Light } from './film';

interface Props { lang: Lang; plates: Record<string, Record<string, string>> }
const ERAS: Era[] = ['1968', '1969', '1979', '1984'];
const LAMPS: (keyof Light)[] = ['key', 'practical', 'screens', 'alarm', 'sun'];
const REST: Light = { key: 1, practical: 1, screens: 1, alarm: 0, sun: 0 };
const [LOW, HIGH] = [88, 112];
/** Prices on the screen at once, and new prices per second. */
const SHOWN = 90;
const PACE = 9;
const NAME = 'HALDEN ORBITAL';

const text = {
  en: {
    era: 'Year of the film', lamps: { key: 'Room', practical: 'Small lamps', screens: 'Screens', alarm: 'Alarm', sun: 'Sun' }, line: 'Your line', run: 'Let the price run', pause: 'Pause', reset: 'Lights as filmed',
    alt: 'The cabin of a spaceship at night, with a planet behind the window and a stock chart on the main screen', price: 'Price', wait: 'Loading the light', still: 'This browser cannot add the light, so you see one finished frame of the film.',
    crossed: (price: string, up: boolean) => `${price}: the price went ${up ? 'above' : 'below'} your line.`, quiet: 'The price has not crossed your line yet.',
  },
  es: {
    era: 'Año de la película', lamps: { key: 'Sala', practical: 'Lámparas', screens: 'Pantallas', alarm: 'Alarma', sun: 'Sol' }, line: 'Tu línea', run: 'Dejar correr el precio', pause: 'Pausar', reset: 'Luces de la película',
    alt: 'La cabina de una nave espacial de noche, con un planeta tras la ventana y la gráfica de una acción en la pantalla principal', price: 'Precio', wait: 'Cargando la luz', still: 'Este navegador no puede sumar la luz, así que ves un cuadro terminado de la película.',
    crossed: (price: string, up: boolean) => `${price}: el precio ${up ? 'subió por encima' : 'bajó por debajo'} de tu línea.`, quiet: 'El precio todavía no ha cruzado tu línea.',
  },
};
/** An invented price that always moves in the same way: slow waves, and small steps on top of them. */
const priceAt = (n: number) => {
  // Whole numbers only, so that the server and every browser get the same step.
  const step = ((Math.imul(n ^ (n >>> 7), 0x9e3779b1) >>> 0) % 1000) / 1000;
  return 99.5 + Math.sin(n * 0.021 - 1.2) * 6 + Math.sin(n * 0.057) * 2.2 + Math.sin(n * 0.19) * 0.7 + (step - 0.5) * 0.9;
};
const ease = (from: number, to: number, x: number) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return t * t * (3 - 2 * t); };
const money = (price: number) => `$${price.toFixed(2)}`;

export default function Cabin({ lang, plates }: Props) {
  const t = text[lang];
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useRef<Room | null>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'still'>('wait');
  const [era, setEra] = useState<Era>('1979');
  const [light, setLight] = useState(REST);
  const [line, setLine] = useState(101);
  const [running, setRunning] = useState(false);
  const [price, setPrice] = useState(() => priceAt(SHOWN));
  const [crossed, setCrossed] = useState<{ price: number; up: boolean } | null>(null);
  /** What changes on each frame, and the settings that the frame reads. */
  const film = useRef({ tick: SHOWN, event: Infinity, last: 0 });
  const now = useRef({ era, light, line });
  now.current = { era, light, line };

  const paint = () => {
    const { tick, event } = film.current;
    const { era, light, line } = now.current;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // One turn of the alarm per second is slow enough to be safe for the eyes.
    const blink = event > 6 ? 0 : (calm ? 0.5 : 0.5 - 0.5 * Math.cos(event * Math.PI * 2)) * (1 - ease(1.6, 2.6, event)) * 0.8;
    const rise = event > 16 ? 0 : (calm ? 1 : ease(1.1, 4.2, event)) * (1 - ease(9, 16, event));
    const first = Math.floor(tick) - SHOWN + 1;
    const prices = Array.from({ length: SHOWN }, (_, i) => priceAt(first + i));
    return room.current?.draw(era, { ...light, alarm: Math.max(light.alarm, blink), sun: Math.max(light.sun, rise) }, { prices, line, low: LOW, high: HIGH, name: NAME }) ?? false;
  };

  useEffect(() => {
    try {
      room.current = new Room(canvas.current!);
    } catch {
      setState('still');
    }
    return () => { room.current?.close(); room.current = null; };
  }, []);

  useEffect(() => {
    if (!room.current) return;
    let current = true;
    Promise.all([room.current.load(era, plates[era]!), document.fonts.load("20px 'Michroma'")]).then(
      () => { if (current && paint()) setState('ready'); },
      () => { if (current) setState('still'); },
    );
    return () => { current = false; };
  }, [era]);

  useEffect(() => { paint(); }, [light, line, state]);

  // The loop only turns while the price runs, or while the sun of the last event is still up.
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    film.current.last = performance.now();
    const turn = (time: number) => {
      const it = film.current;
      const passed = Math.min(0.1, (time - it.last) / 1000);
      const before = Math.floor(it.tick);
      it.last = time;
      it.tick += passed * PACE;
      it.event += passed;
      for (let n = before; n < Math.floor(it.tick); n++) {
        const [from, to] = [priceAt(n), priceAt(n + 1)];
        const { line } = now.current;
        setPrice(to);
        if (from < line !== to < line && it.event > 6) {
          it.event = 0;
          setCrossed({ price: to, up: to >= line });
        }
      }
      paint();
      frame = requestAnimationFrame(turn);
    };
    frame = requestAnimationFrame(turn);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  const drag = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.type === 'pointermove' && !event.buttons) return;
    const box = event.currentTarget.getBoundingClientRect();
    // The frame is cut to fill its box, from the center.
    const scale = Math.max(box.width / 16, box.height / 9);
    const height = chartHeightAt((event.clientX - box.left - box.width / 2) / (16 * scale) + 0.5, (event.clientY - box.top - box.height / 2) / (9 * scale) + 0.5);
    if (height !== null) setLine(Math.min(HIGH - 2, Math.max(LOW + 2, Math.round((LOW + height * (HIGH - LOW)) * 2) / 2)));
  };

  return (
    <div className="cabin" data-solid data-state={state}>
      <div className="cabin-view">
        <img src={plates[era]!.still} alt={t.alt} loading="lazy" />
        <canvas ref={canvas} width={1600} height={900} aria-hidden="true" onPointerDown={drag} onPointerMove={drag} />
        {state === 'wait' && <p>{t.wait}</p>}
      </div>
      <div className="cabin-desk">
        <fieldset className="cabin-eras"><legend>{t.era}</legend>{ERAS.map((year) => <label key={year}><input type="radio" name="cabin-era" checked={year === era} onChange={() => setEra(year)} /><span>{year}</span></label>)}</fieldset>
        <div className="cabin-lamps">
          {LAMPS.map((lamp) => <label key={lamp}><span>{t.lamps[lamp]}</span><input type="range" min={0} max={lamp === 'alarm' || lamp === 'sun' ? 1 : 2} step={0.01} value={light[lamp]} disabled={state !== 'ready'} onChange={(event) => setLight({ ...light, [lamp]: Number(event.target.value) })} /></label>)}
          <button type="button" className="text-button" disabled={state !== 'ready'} onClick={() => setLight(REST)}>{t.reset}</button>
        </div>
        <div className="cabin-market">
          <p className="cabin-price"><span>{t.price}</span> <b>{money(price)}</b></p>
          <label className="cabin-line"><span>{t.line}</span> <b>{money(line)}</b><input type="range" min={LOW + 2} max={HIGH - 2} step={0.5} value={line} aria-valuetext={money(line)} onChange={(event) => setLine(Number(event.target.value))} /></label>
          <button type="button" className="button" disabled={state !== 'ready'} onClick={() => setRunning(!running)}>{running ? t.pause : t.run}</button>
          <p className="cabin-says" aria-live="polite">{state === 'still' ? t.still : crossed ? t.crossed(money(crossed.price), crossed.up) : t.quiet}</p>
        </div>
      </div>
    </div>
  );
}
