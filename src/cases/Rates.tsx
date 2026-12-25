import { useEffect, useState } from 'react';
import type { Lang } from '../i18n/content';

type Need = 'breakfast' | 'refund' | 'view';
const text = {
  en: { needs: 'The room has to keep', need: { breakfast: 'Breakfast', refund: 'Free cancellation', view: 'Sea view' }, slider: 'Nights before check-in', left: (n: number) => (n === 0 ? 'Check-in day' : n === 1 ? '1 night to go' : `${n} nights to go`), run: 'Let the nights pass', stop: 'Stop', restart: 'Start from the booking',
    booked: 'You booked at', now: 'You pay now', saved: 'Saved in 3 nights', night: 'a night', log: 'What the monitor did', first: 'You shared the booking', moved: 'Moved to a better rate', skipped: 'Skipped', without: 'no', dearer: 'it costs more than yours', chart: 'Rate you pay and rates found, by night', legend: ['What you pay', 'Rates found'], before: (n: number) => (n === 0 ? 'Check-in day' : `${n} nights before`),
    rooms: ['Same room, new rate', 'Room on the city side', 'Non-refundable rate', 'Special offer from the hotel'] },
  es: { needs: 'La habitación debe conservar', need: { breakfast: 'Desayuno', refund: 'Cancelación gratis', view: 'Vista al mar' }, slider: 'Noches antes del check-in', left: (n: number) => (n === 0 ? 'Día del check-in' : n === 1 ? 'Falta 1 noche' : `Faltan ${n} noches`), run: 'Dejar pasar las noches', stop: 'Detener', restart: 'Volver a la reserva',
    booked: 'Reservaste a', now: 'Ahora pagas', saved: 'Ahorro en 3 noches', night: 'por noche', log: 'Qué hizo el monitor', first: 'Compartiste la reserva', moved: 'Cambió a una tarifa mejor', skipped: 'Descartó', without: 'sin', dearer: 'cuesta más que la tuya', chart: 'Tarifa que pagas y tarifas encontradas, por noche', legend: ['Lo que pagas', 'Tarifas encontradas'], before: (n: number) => (n === 0 ? 'Día del check-in' : `${n} noches antes`),
    rooms: ['La misma habitación, otra tarifa', 'Habitación hacia la ciudad', 'Tarifa no reembolsable', 'Oferta especial del hotel'] },
};
const START = 28;
const BOOKED = 214;
const NIGHTS = 3;
/** Rates that show up on a given night before check-in, and what each room offers. */
const OFFERS: { left: number; rate: number; room: number; has: Need[] }[] = [
  { left: 25, rate: 162, room: 2, has: ['breakfast', 'view'] },
  { left: 22, rate: 203, room: 0, has: ['breakfast', 'refund', 'view'] },
  { left: 18, rate: 171, room: 1, has: ['breakfast', 'refund'] },
  { left: 14, rate: 189, room: 0, has: ['breakfast', 'refund', 'view'] },
  { left: 11, rate: 149, room: 2, has: ['view'] },
  { left: 8, rate: 176, room: 3, has: ['breakfast', 'refund', 'view'] },
  { left: 5, rate: 158, room: 1, has: ['refund'] },
  { left: 2, rate: 168, room: 3, has: ['breakfast', 'refund', 'view'] },
];

/** The lit part of the moon, from new (0) to full (1): half a circle, closed by the ellipse of its shadow. */
function moon(lit: number) {
  const bulge = 1 - 2 * lit;
  return `M0-1A1 1 0 0 1 0 1A${Math.abs(bulge).toFixed(3)} 1 0 0 ${bulge > 0 ? 0 : 1} 0-1z`;
}
const litAt = (left: number) => Math.max(0.04, 1 - left / START);

export default function Rates({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [left, setLeft] = useState(17);
  const [needs, setNeeds] = useState<Record<Need, boolean>>({ breakfast: true, refund: true, view: false });
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    if (left === 0) return setRunning(false);
    const timer = setTimeout(() => setLeft(left - 1), 260);
    return () => clearTimeout(timer);
  }, [running, left]);

  let paying = BOOKED;
  const wanted = (Object.keys(needs) as Need[]).filter((need) => needs[need]);
  const steps = [{ left: START, rate: BOOKED }];
  const found = OFFERS.filter((offer) => offer.left >= left).map((offer) => {
    const missing = wanted.filter((need) => !offer.has.includes(need));
    const moved = !missing.length && offer.rate < paying;
    if (moved) {
      paying = offer.rate;
      steps.push({ left: offer.left, rate: offer.rate });
    }
    return { ...offer, missing, moved };
  });
  const x = (night: number) => ((START - night) / START) * 560 + 20;
  const y = (rate: number) => 190 - ((rate - 140) / 84) * 170;
  const line = `${steps.map((step, i) => (i ? `H${x(step.left)}V${y(step.rate)}` : `M${x(step.left)} ${y(step.rate)}`)).join('')}H${x(left)}`;

  return (
    <div className="rates" data-solid>
      <div className="rates-sky">
        <svg className="rates-moon" viewBox="-1.06 -1.06 2.12 2.12" aria-hidden="true"><circle r="1" /><path d={moon(litAt(left))} /></svg>
        <p className="rates-left">{t.left(left)}</p>
        <div className="rates-nights">
          <div aria-hidden="true">{Array.from({ length: START / 2 + 1 }, (_, i) => START - i * 2).map((night) => <svg key={night} viewBox="-1.1 -1.1 2.2 2.2" data-past={night >= left}><circle r="1" /><path d={moon(litAt(night))} /></svg>)}</div>
          <input type="range" min={0} max={START} value={START - left} aria-label={t.slider} aria-valuetext={t.left(left)} onChange={(event) => { setRunning(false); setLeft(START - Number(event.target.value)); }} />
        </div>
        <button type="button" className="button" onClick={() => { if (left === 0) setLeft(START); else setRunning(!running); }}>{running ? t.stop : left === 0 ? t.restart : t.run}</button>
      </div>
      <div className="rates-side">
        <fieldset className="rates-needs"><legend>{t.needs}</legend>
          {(Object.keys(needs) as Need[]).map((need) => <label key={need}><input type="checkbox" checked={needs[need]} onChange={(event) => setNeeds({ ...needs, [need]: event.target.checked })} /><span>{t.need[need]}</span></label>)}
        </fieldset>
        <dl className="rates-sum">
          <div><dt>{t.booked}</dt><dd>${BOOKED} <small>{t.night}</small></dd></div>
          <div data-main><dt>{t.now}</dt><dd>${paying} <small>{t.night}</small></dd></div>
          <div><dt>{t.saved}</dt><dd>${(BOOKED - paying) * NIGHTS}</dd></div>
        </dl>
        <figure>
          <svg viewBox="0 0 600 210" role="img" aria-label={t.chart}>
            <path className="rates-booked" d={`M20 ${y(BOOKED)}H580`} />
            <path className="rates-line" d={line} />
            {found.map((offer) => <circle key={offer.left} data-moved={offer.moved} cx={x(offer.left)} cy={y(offer.rate)} r={offer.moved ? 8 : 6} />)}
          </svg>
          <figcaption><span data-key="line">{t.legend[0]}</span><span data-key="dot">{t.legend[1]}</span></figcaption>
        </figure>
      </div>
      <div className="rates-log">
        <h4>{t.log}</h4>
        <ol tabIndex={0} aria-label={t.log}>
          {[...found].reverse().map((offer) => (
            <li key={offer.left} data-moved={offer.moved}>
              <span>{t.before(offer.left)}</span><b>${offer.rate}</b>
              <p>{t.rooms[offer.room]}. {offer.moved ? t.moved : `${t.skipped}: ${offer.missing.map((need) => `${t.without} ${t.need[need].toLowerCase()}`).join(', ') || t.dearer}`}.</p>
            </li>
          ))}
          <li><span>{t.before(START)}</span><b>${BOOKED}</b><p>{t.first}.</p></li>
        </ol>
      </div>
    </div>
  );
}
