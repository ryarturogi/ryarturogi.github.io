import { useState } from 'react';
import type { Lang } from '../i18n/content';
import { DAYS, PEOPLE, quote, type LineId } from './pico/crew';

const text = {
  en: {
    people: 'Hikers', days: 'Days', total: 'Total', each: 'per person', currency: 'Prices in Dominican pesos, invented for this page.',
    lines: { service: ['Service, per hiker', 'Service, per hiker'], guides: ['guide', 'guides'], loadMules: ['load mule', 'load mules'], emergencyMules: ['emergency mule', 'emergency mules'], cooks: ['cook', 'cooks'], meals: ['meal', 'meals'], park: ['Park entry, per hiker', 'Park entry, per hiker'] },
    says: (people: number, guides: number, mules: number, cooks: number) => `${people} hikers, ${guides} ${guides === 1 ? 'guide' : 'guides'}, ${mules} mules and ${cooks === 1 ? 'a cook' : `${cooks} cooks`}`,
    odd: (people: number, guides: number) => `${people} hikers would need ${people / 2} guides, so ${guides} go.`, even: (guides: number) => `${guides} ${guides === 1 ? 'guide is' : 'guides are'} enough, with nobody left over.`,
  },
  es: {
    people: 'Caminantes', days: 'Días', total: 'Total', each: 'por persona', currency: 'Precios en pesos dominicanos, inventados para esta página.',
    lines: { service: ['Servicio, por caminante', 'Servicio, por caminante'], guides: ['guía', 'guías'], loadMules: ['mula de carga', 'mulas de carga'], emergencyMules: ['mula de emergencia', 'mulas de emergencia'], cooks: ['cocinero', 'cocineros'], meals: ['comida', 'comidas'], park: ['Entrada al parque, por caminante', 'Entrada al parque, por caminante'] },
    says: (people: number, guides: number, mules: number, cooks: number) => `${people} caminantes, ${guides} ${guides === 1 ? 'guía' : 'guías'}, ${mules} mulas y ${cooks === 1 ? 'un cocinero' : `${cooks} cocineros`}`,
    odd: (people: number, guides: number) => `${people} caminantes pedirían ${String(people / 2).replace('.', ',')} guías, así que van ${guides}.`, even: (guides: number) => `${guides === 1 ? 'Basta 1 guía' : `Bastan ${guides} guías`} y nadie queda suelto.`,
  },
} satisfies Record<Lang, { lines: Record<LineId, [string, string]> } & Record<string, unknown>>;
const money = (amount: number) => `RD$${amount.toLocaleString('en-US')}`;
const COUNTED = new Set<LineId>(['guides', 'loadMules', 'emergencyMules', 'cooks', 'meals']);

type Walker = 'guide' | 'hiker' | 'load' | 'emergency' | 'cook';
/** Width of each one on the trail, with the air around it. */
const ROOM: Record<Walker, number> = { guide: 34, hiker: 31, load: 74, emergency: 70, cook: 34 };

/** A guide opens the way, the hikers walk in twos behind the guides, and the mules and the cook follow. */
function caravan(people: number, crew: ReturnType<typeof quote>['crew']): Walker[] {
  const front = Array.from({ length: crew.guides }, (_, i): Walker[] => ['guide', ...Array.from({ length: Math.min(2, people - i * 2) }, (): Walker => 'hiker')]).flat();
  const mules = Array.from({ length: crew.loadMules }, (): Walker[] => ['load', 'emergency']).flat();
  return [...front, ...mules, ...Array.from({ length: crew.cooks }, (): Walker => 'cook')];
}

const LEGS = 'M-3 -24L-8 -11L-11 -1H-6L-3 -9L0 -16L4 -9L5 -1H10L9 -11L4 -24z';
function Figure({ kind }: { kind: Walker }) {
  if (kind === 'load' || kind === 'emergency') return (
    <>
      <path d="M-26 -30C-20 -34 2 -32 12 -32L20 -45L21 -51L24 -47L27 -51L28 -46L37 -38L35 -34L27 -36L20 -22C19 -18 17 -16 16 -14L17 -1H13L11 -14C4 -12 -8 -12 -14 -14L-16 -8L-14 -1H-18L-21 -9L-23 -18C-26 -20 -28 -24 -28 -27L-31 -14L-33 -15L-31 -27zM8 -14L5 -1H1L3 -14zM-13 -15L-20 -1H-24L-20 -14z" />
      {kind === 'load'
        ? <path className="hot" d="M-16 -47C-12 -50 2 -50 5 -47C8 -44 9 -24 7 -20C4 -17 -15 -17 -18 -20C-20 -24 -19 -44 -16 -47zM-18.5 -35.5V-33.5H8.3V-35.5zM-7 -49V-18H-5V-49z" fillRule="evenodd" />
        : <path className="hot" d="M-12 -36C-9 -33 -1 -33 3 -37L5 -31L2 -22H-7L-11 -31zM-8 -21H-6V-15H-10V-17H-8z" />}
    </>
  );
  return (
    <>
      <path d={LEGS} />
      <path d="M-4 -41L3 -42L6 -34L12 -30L11 -27L4 -30L4 -23H-4z" />
      <circle cx="2" cy="-47.5" r="4.3" />
      {kind === 'hiker' && <path className="hot" d="M-12 -42H-4.5V-25H-11C-13 -25 -13.5 -27 -13.5 -29V-38z" />}
      {kind === 'guide' && <><path className="hot" d="M-6 -49L10 -49.5L10 -48L-6 -47.5zM-2 -49L-1 -54H5L6 -49z" /><path d="M12 -34H13.5L14.5 -1H13z" /></>}
      {kind === 'cook' && <path className="hot" d="M7 -29H18V-20C18 -18 16 -17 12.5 -17S7 -18 7 -20zM8 -31H17V-30H8z" />}
    </>
  );
}

export default function Crew({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [people, setPeople] = useState(3);
  const [days, setDays] = useState<number>(3);
  const { crew, lines, total, each } = quote(people, days);
  const walkers = caravan(people, crew);
  const mules = crew.loadMules + crew.emergencyMules;
  let x = 0;
  const places = walkers.map((kind) => (x += ROOM[kind]) - ROOM[kind] / 2);
  // Small groups keep the size of a middle one, so that a change shows as more walkers and not as smaller ones.
  const wide = Math.max(560, x + 60);
  const start = (wide - x) / 2;
  const trail = (at: number) => 118 - (at / wide) * 34 - Math.sin((at / wide) * 9) * 4;

  return (
    <div className="crew" data-solid>
      <svg className="crew-line" viewBox={`0 0 ${wide} 150`} role="img" aria-label={t.says(people, crew.guides, mules, crew.cooks)}>
        <path className="crew-ground" d={`M0 150L${Array.from({ length: 41 }, (_, i) => `${(i / 40) * wide} ${trail((i / 40) * wide).toFixed(1)}`).join('L')}L${wide} 150z`} />
        {walkers.map((kind, i) => {
          // The first one is the highest on the trail.
          const at = wide - start - places[i]!;
          return <g key={`${kind}-${walkers.slice(0, i).filter((other) => other === kind).length}`} className={kind} style={{ transform: `translate(${at}px, ${trail(at) + 1.5}px)` }}><Figure kind={kind} /></g>;
        })}
      </svg>
      <div className="crew-desk">
        <div className="crew-group">
          <label className="crew-people"><span>{t.people}</span> <b>{people}</b><input type="range" min={PEOPLE.least} max={PEOPLE.most} value={people} onChange={(event) => setPeople(Number(event.target.value))} /></label>
          <fieldset className="crew-days"><legend>{t.days}</legend>{DAYS.map((count) => <label key={count}><input type="radio" name="crew-days" checked={count === days} onChange={() => setDays(count)} /><span>{count}</span></label>)}</fieldset>
          <p className="crew-says" aria-live="polite">{people % 2 ? t.odd(people, crew.guides) : t.even(crew.guides)}</p>
        </div>
        <div className="crew-bill">
          <dl>
            {lines.map(({ id, count, amount }) => <div key={id}><dt>{COUNTED.has(id) && `${count} `}{t.lines[id][count === 1 ? 0 : 1]}</dt><dd>{money(amount)}</dd></div>)}
            <div className="crew-total"><dt>{t.total}</dt><dd>{money(total)}</dd></div>
          </dl>
          <p className="crew-each"><b>{money(each)}</b> {t.each}</p>
          <p>{t.currency}</p>
        </div>
      </div>
    </div>
  );
}
