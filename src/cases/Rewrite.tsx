import { useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { edge: 'How much of the old screen to show', head: ['Name', 'Position', 'City', 'Status', 'Last activity'], open: 'Open', before: 'Before', after: 'After',
    rows: [['Marte, Lucía', 'Backend developer', 'Santiago', 'Interview', '03/11/2024'], ['Paulino, Andrés', 'Data analyst', 'La Vega', 'New', '03/09/2024'], ['Rosario, Yamilet', 'Product designer', 'Santo Domingo', 'Offer', '03/04/2024']] },
  es: { edge: 'Cuánto de la pantalla antigua se ve', head: ['Nombre', 'Puesto', 'Ciudad', 'Estado', 'Última actividad'], open: 'Abrir', before: 'Antes', after: 'Después',
    rows: [['Marte, Lucía', 'Backend developer', 'Santiago', 'Entrevista', '11/03/2024'], ['Paulino, Andrés', 'Analista de datos', 'La Vega', 'Nuevo', '09/03/2024'], ['Rosario, Yamilet', 'Diseñadora de producto', 'Santo Domingo', 'Oferta', '04/03/2024']] },
};

export default function Rewrite({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [edge, setEdge] = useState(46);
  return (
    <div className="rewrite" style={{ '--edge-at': `${edge}%` } as CSSProperties} data-solid>
      <ul className="after">
        {t.rows.map(([name, position, city, status, date]) => {
          const [last, first] = name!.split(', ') as [string, string];
          return (
            <li key={name}>
              <span className="candidate-face" aria-hidden="true">{first[0]}{last[0]}</span>
              <div><strong>{first} {last}</strong><span>{position}, {city}</span></div>
              <b>{status}</b><time>{date}</time>
            </li>
          );
        })}
      </ul>
      <div className="before" aria-hidden="true">
        <table>
          <thead><tr>{t.head.map((label) => <th key={label}>{label}</th>)}<th /></tr></thead>
          <tbody>{t.rows.map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}<td><i>{t.open}</i></td></tr>)}</tbody>
        </table>
      </div>
      <input type="range" min="0" max="100" value={edge} aria-label={t.edge} aria-valuetext={`${edge}%`} onChange={(event) => setEdge(Number(event.target.value))} />
      <span className="rewrite-edge" aria-hidden="true"><i>{t.before}</i><i>{t.after}</i></span>
    </div>
  );
}
