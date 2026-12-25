import { useState } from 'react';
import type { Lang } from '../i18n/content';

type Client = 'modern' | 'blocked' | 'old';
const text = {
  en: { write: 'The message', title: 'Title', body: 'Text', action: 'Button', open: 'Open the email in', clients: { modern: 'A current inbox', blocked: 'Images blocked', old: 'An old desktop client' }, email: 'The email', page: 'The landing page', google: 'On Google', code: 'See the HTML of this email', from: 'From', hello: 'Doble Group', name: 'Your name', long: (n: number) => `${n} characters. Google may cut titles past 60.`, fits: (n: number) => `${n} characters. It fits.`,
    why: { modern: 'Everything arrives as it was designed.', blocked: 'The image is gone, but its description and the button still work.', old: 'Round corners, gradients and shadows are ignored. The button is a table cell, so it is still a button.' },
    alt: 'A chart that goes up beside a calendar', start: ['Your sales team, on the same page', 'See every deal, every call and every follow-up in one place. We set it up and train your team.', 'Book a demo'] },
  es: { write: 'El mensaje', title: 'Título', body: 'Texto', action: 'Botón', open: 'Abrir el correo en', clients: { modern: 'Una bandeja actual', blocked: 'Imágenes bloqueadas', old: 'Un programa antiguo' }, email: 'El correo', page: 'La landing', google: 'En Google', code: 'Ver el HTML de este correo', from: 'De', hello: 'Doble Group', name: 'Tu nombre', long: (n: number) => `${n} caracteres. Google puede cortar los títulos de más de 60.`, fits: (n: number) => `${n} caracteres. Cabe completo.`,
    why: { modern: 'Todo llega como se diseñó.', blocked: 'La imagen no aparece, pero su descripción y el botón siguen funcionando.', old: 'Ignora las esquinas redondas, los degradados y las sombras. El botón es una celda de tabla, así que sigue siendo un botón.' },
    alt: 'Una gráfica que sube junto a un calendario', start: ['Tu equipo de ventas, en la misma página', 'Mira cada negocio, cada llamada y cada seguimiento en un solo lugar. Lo instalamos y capacitamos a tu equipo.', 'Agenda una demo'] },
};
const escape = (value: string) => value.replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!);
const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 200"><rect width="560" height="200" fill="#dbe6fb"/><path d="M40 160h230" stroke="#10224f" stroke-width="3"/><path d="M56 160v-34h34v34zM106 160v-58h34v58zM156 160v-80h34v80zM206 160V52h34v108z" fill="#1851b5"/><rect x="330" y="46" width="180" height="118" rx="8" fill="#fff"/><path d="M330 54a8 8 0 0 1 8-8h164a8 8 0 0 1 8 8v22H330z" fill="#d8342c"/><path d="M350 94h24v16h-24zm38 0h24v16h-24zm38 0h24v16h-24zm38 0h24v16h-24zM350 126h24v16h-24zm38 0h24v16h-24z" fill="#b9c9ea"/><path d="M426 126h24v16h-24z" fill="#1851b5"/></svg>')}`;

/** Tables and inline styles, because that is what every inbox understands. */
function template(title: string, body: string, action: string, alt: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="border-radius:14px;overflow:hidden;box-shadow:0 8px 24px rgba(16,34,79,.18)">
  <tr><td bgcolor="#1851b5" style="padding:18px 28px;color:#ffffff;font:700 17px Arial;background-image:linear-gradient(90deg,#062e87,#1851b5)">Doble Group</td></tr>
  <tr><td><img src="chart.png" width="560" alt="${escape(alt)}" style="display:block;width:100%;height:auto"></td></tr>
  <tr><td style="padding:26px 28px 8px;color:#10224f;font:700 24px/1.25 Arial">${escape(title)}</td></tr>
  <tr><td style="padding:0 28px 22px;color:#33415f;font:16px/1.55 Arial">${escape(body)}</td></tr>
  <tr><td style="padding:0 28px 30px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td bgcolor="#c42a22" style="padding:13px 26px;border-radius:999px;color:#ffffff;font:700 16px Arial">${escape(action)}</td>
    </tr></table>
  </td></tr>
</table>`;
}
/** What each inbox does to the same HTML. */
function receive(html: string, client: Client) {
  if (client === 'old') html = html.replace(/(border-radius|box-shadow|background-image|overflow):[^;"]+;?/g, '');
  if (client === 'blocked') return html.replace(/<img [^>]*alt="([^"]*)"[^>]*>/, '<div style="padding:34px 28px;border:1px solid #8b97b3;color:#33415f;font:15px Arial">$1</div>');
  return html.replace('chart.png', PICTURE);
}

export default function Campaign({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [title, setTitle] = useState(t.start[0]!);
  const [body, setBody] = useState(t.start[1]!);
  const [action, setAction] = useState(t.start[2]!);
  const [client, setClient] = useState<Client>('modern');
  const html = template(title, body, action, t.alt);
  const slug = title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  const cut = (value: string, max: number) => (value.length > max ? `${value.slice(0, max).trimEnd()}…` : value);

  return (
    <div className="mail" data-solid>
      <div className="mail-write">
        <h4>{t.write}</h4>
        <label className="field"><span>{t.title}</span><input value={title} maxLength={90} autoComplete="off" onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="field"><span>{t.body}</span><textarea rows={4} value={body} maxLength={260} onChange={(event) => setBody(event.target.value)} /></label>
        <label className="field"><span>{t.action}</span><input value={action} maxLength={28} autoComplete="off" onChange={(event) => setAction(event.target.value)} /></label>
        <fieldset className="mail-clients"><legend>{t.open}</legend>
          {(['modern', 'blocked', 'old'] as const).map((id) => <label key={id}><input type="radio" name="mail-client" checked={client === id} onChange={() => setClient(id)} /><span>{t.clients[id]}</span></label>)}
        </fieldset>
      </div>
      <section className="mail-inbox" aria-label={t.email}>
        <h4>{t.email}</h4>
        <p className="mail-from"><b>{t.from}:</b> {t.hello}<br /><strong>{title}</strong></p>
        {/* Every value typed above is escaped inside the template. */}
        <div className="mail-view" data-client={client} dangerouslySetInnerHTML={{ __html: receive(html, client) }} />
        <p className="mail-why" role="status">{t.why[client]}</p>
        <details><summary>{t.code}</summary><pre tabIndex={0} role="region" aria-label={t.code}><code>{html}</code></pre></details>
      </section>
      <section className="mail-page" aria-label={t.page}>
        <h4>{t.page}</h4>
        <div className="mail-landing"><div><p className="mail-title">{title}</p><p>{body}</p></div><div className="mail-form" aria-hidden="true"><span>{t.name}</span><span>Email</span><b>{action}</b></div></div>
      </section>
      <section className="mail-google" aria-label={t.google}>
        <h4>{t.google}</h4>
        <div className="mail-result"><span>example.com › {slug}</span><strong>{cut(title, 60)}</strong><i>{cut(body, 150)}</i></div>
        <p>{title.length > 60 ? t.long(title.length) : t.fits(title.length)}</p>
      </section>
    </div>
  );
}
