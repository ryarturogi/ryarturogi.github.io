import { useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';

/** The road from Rancho Arriba, in the order you drive it: kilometres and metres above the sea. */
const PLACES = [
  { km: 0, name: 'Rancho Arriba' }, { km: 2.7, name: 'El Quemado' }, { km: 3.9, name: 'Montenegro' },
  { km: 9.5, name: { en: 'The top', es: 'El alto' } }, { km: 11.8, name: 'Quita Sueño' }, { km: 12.9, name: { en: 'The Nizao river', es: 'El río Nizao' } }, { km: 14.2, name: 'Oconuco' },
] as const;
const HEIGHTS = [[0, 680], [1.5, 690], [2.7, 705], [3.5, 705], [4.4, 725], [5, 745], [5.5, 785], [6, 835], [6.6, 880], [7, 870], [7.5, 935], [8, 1015], [8.6, 1040], [9.2, 1100], [9.6, 1135], [10, 1115], [10.5, 1105], [11, 1025], [11.5, 960], [12, 875], [12.5, 810], [13, 780], [13.7, 780], [14.2, 830]] as const;
/** Where the asphalt ends. */
const ASPHALT = 3.5;
const LENGTH = 14.2;
/** Minutes to the place where each road joins the usual one. From the south you never pass Piedra Blanca. */
const FROM = [
  { name: 'Santo Domingo', minutes: 60 }, { name: 'Santiago', minutes: 75 }, { name: 'Punta Cana', minutes: 225 }, { name: 'Las Terrenas', minutes: 180 }, { name: 'Puerto Plata', minutes: 150 },
  { name: 'La Romana', minutes: 165 }, { name: 'Jarabacoa', minutes: 90 }, { name: 'Baní', minutes: 105, south: true }, { name: 'Las Américas', minutes: 90 },
] as const;

const text = {
  en: { from: 'Where do you leave from?', to: 'to', by: 'in a 4x4, to', total: 'on the road', drive: 'Drive the climb', km: 'km', high: 'm high', asphalt: 'Asphalt', dirt: 'Dirt, in a 4x4', at: 'Just past', alt: 'The climb: from 680 metres in Rancho Arriba up to 1,135, and down to 830 at the farm.' },
  es: { from: '¿De dónde sales?', to: 'hasta', by: 'en 4x4, hasta', total: 'de camino', drive: 'Recorre la subida', km: 'km', high: 'm de altura', asphalt: 'Asfalto', dirt: 'Tierra, en 4x4', at: 'Pasando', alt: 'La subida: de 680 metros en Rancho Arriba hasta 1,135, y de bajada a 830 en la finca.' },
};
const spell = (minutes: number) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ');
const x = (km: number) => (km / LENGTH) * 100;
const y = (height: number) => ((1180 - height) / 580) * 100;
const heightAt = (km: number) => {
  const i = Math.max(1, HEIGHTS.findIndex(([at]) => at >= km));
  const [[a, low], [b, high]] = [HEIGHTS[i - 1]!, HEIGHTS[i]!];
  return low + ((high - low) * (km - a)) / (b - a);
};
const line = (from: number, to: number) => `M${HEIGHTS.filter(([km]) => km >= from && km <= to).map(([km, height]) => `${x(km).toFixed(1)} ${y(height).toFixed(1)}`).join('L')}`;

export default function Road({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [from, setFrom] = useState<(typeof FROM)[number]>(FROM[0]);
  const [km, setKm] = useState(0);
  const legs = [
    { minutes: from.minutes, to: 'south' in from ? 'Rancho Arriba' : 'Piedra Blanca' },
    ...('south' in from ? [] : [{ minutes: 45, to: 'Rancho Arriba' }]),
    { minutes: 45, to: 'Oconuco', rough: true },
  ];
  const last = PLACES.findLast((place) => place.km <= km)!;
  const name = typeof last.name === 'string' ? last.name : last.name[lang];
  // A name keeps its capital letter after "past", and "The top" does not.
  const inside = typeof last.name === 'string' ? name : name[0]!.toLowerCase() + name.slice(1);
  const place = km - last.km < 0.25 ? name : `${t.at} ${inside}`;
  const where = `${km.toFixed(1)} ${t.km}, ${Math.round(heightAt(km)).toLocaleString('en-US')} ${t.high}`;

  return (
    <div className="road" data-solid>
      <div className="road-from">
        <fieldset><legend>{t.from}</legend><div>{FROM.map((item) => (
          <label key={item.name}><input type="radio" name="road-from" checked={item === from} onChange={() => setFrom(item)} /><span>{item.name}</span></label>
        ))}</div></fieldset>
        <p className="road-time" aria-live="polite"><b>{spell(legs.reduce((sum, leg) => sum + leg.minutes, 0))}</b> {t.total}</p>
        <ol>{legs.map((leg) => <li key={leg.to}><b>{spell(leg.minutes)}</b><span>{'rough' in leg ? t.by : t.to} {leg.to}</span></li>)}</ol>
      </div>
      <div className="road-climb">
        <p className="road-place"><b>{place}</b><span>{where}</span></p>
        <div className="road-view">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={t.alt}>
            <polygon points={`0,100 ${HEIGHTS.map(([at, height]) => `${x(at)},${y(height)}`).join(' ')} 100,100`} fill="#5d8350" />
            <path d={line(0, ASPHALT)} stroke="#3b3733" /><path d={line(ASPHALT, LENGTH)} stroke="#b5472a" />
          </svg>
          {PLACES.map((item) => <i key={item.km} style={{ left: `${x(item.km)}%`, top: `${y(heightAt(item.km))}%` }} />)}
          <i data-me style={{ left: `${x(km)}%`, top: `${y(heightAt(km))}%` }} />
        </div>
        <label className="road-km"><span className="sr-only">{t.drive}</span><input type="range" min={0} max={LENGTH} step={0.1} value={km} aria-valuetext={`${place}. ${where}`} onChange={(event) => setKm(Number(event.target.value))} /></label>
        <p className="road-key"><span style={{ '--its': '#3b3733' } as CSSProperties}>{t.asphalt}</span><span style={{ '--its': '#b5472a' } as CSSProperties}>{t.dirt}</span></p>
      </div>
    </div>
  );
}
