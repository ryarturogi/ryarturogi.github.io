import { useState } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { label: 'Old address', examples: 'Examples', moved: 'Moved for good', same: 'Already a new address', lost: 'Nothing lived here', lostText: 'It answers 404, so Google drops it instead of keeping a wrong page.', to: 'New address', title: 'What Google still shows',
    guides: 'guides', trades: 'services', titles: { hire: 'How to hire a plumber', paint: 'What it costs to paint a house' }, list: (trade: string) => `${trade} near you`, words: { plomeros: 'Plumbers', pintores: 'Painters', electricistas: 'Electricians' } },
  es: { label: 'Dirección antigua', examples: 'Ejemplos', moved: 'Mudada para siempre', same: 'Ya es una dirección nueva', lost: 'Aquí no había nada', lostText: 'Responde 404, y Google la olvida en vez de guardar una página equivocada.', to: 'Dirección nueva', title: 'Lo que Google sigue mostrando',
    guides: 'guias', trades: 'servicios', titles: { hire: 'Cómo contratar a un plomero', paint: 'Cuánto cuesta pintar una casa' }, list: (trade: string) => `${trade} cerca de ti`, words: { plomeros: 'Plomeros', pintores: 'Pintores', electricistas: 'Electricistas' } },
};
type Copy = (typeof text)['en'];
const examples = ['/?p=482', '/category/plomeros/', '/2016/05/cuanto-cuesta-pintar/', '/wp-login.php'];

/** WordPress numbers its posts; the rest of its addresses follow a pattern. */
const posts: Record<string, { slug: string; title: keyof Copy['titles'] }> = {
  482: { slug: 'como-contratar-un-plomero', title: 'hire' },
  517: { slug: 'cuanto-cuesta-pintar', title: 'paint' },
};
function route(address: string, t: Copy): { status: 301 | 200 | 404; to?: string; title?: string } {
  const path = address.trim().replace(/^https?:\/\/[^/]+/, '').toLowerCase();
  const guide = (slug: string) => Object.values(posts).find((post) => post.slug === slug);
  const trade = (slug: string) => (Object.hasOwn(t.words, slug) ? t.words[slug as keyof Copy['words']] : undefined);
  const number = /^\/\?p=(\d+)$/.exec(path)?.[1];
  const dated = /^\/\d{4}\/\d{2}\/([\w-]+)\/?$/.exec(path)?.[1];
  const category = /^\/category\/([\w-]+)\/?$/.exec(path)?.[1];
  const fresh = new RegExp(`^/(${t.guides}|${t.trades})/([\\w-]+)$`).exec(path);

  const post = number ? posts[number] : dated ? guide(dated) : undefined;
  if (post) return { status: 301, to: `/${t.guides}/${post.slug}`, title: t.titles[post.title] };
  const listed = category && trade(category);
  if (listed) return { status: 301, to: `/${t.trades}/${category}`, title: t.list(listed) };
  if (fresh) {
    const known = guide(fresh[2]!)?.title;
    const listing = trade(fresh[2]!);
    const title = fresh[1] === t.guides ? known && t.titles[known] : listing && t.list(listing);
    if (title) return { status: 200, to: path, title };
  }
  return { status: 404 };
}

export default function Addresses({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [address, setAddress] = useState(examples[0]!);
  const result = route(address, t);
  return (
    <div className="move" data-solid>
      <label className="move-old"><span>{t.label}</span>
        <input value={address} spellCheck={false} autoCapitalize="none" autoComplete="off" maxLength={60} data-gone={result.status === 301} onChange={(event) => setAddress(event.target.value)} />
      </label>
      <div className="move-examples" role="group" aria-label={t.examples}>
        {examples.map((example) => <button type="button" key={example} aria-pressed={example === address} onClick={() => setAddress(example)}>{example}</button>)}
      </div>
      <div className="move-new" role="status" data-status={result.status}>
        <p><b>{result.status}</b> {result.status === 301 ? t.moved : result.status === 200 ? t.same : t.lost}</p>
        {result.to ? <p className="move-to"><span className="sr-only">{t.to}: </span>{result.to}</p> : <p>{t.lostText}</p>}
        {result.title ? <p className="move-result"><span>{t.title}</span><strong>{result.title}</strong><i>contrata.com{result.to}</i></p> : null}
      </div>
    </div>
  );
}
