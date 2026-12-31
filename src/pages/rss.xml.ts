import { getCollection } from 'astro:content';
import { ui } from '../i18n/content';
import { pageOf } from '../i18n/covers';
import { articles } from '../i18n/profile';
import { SITE } from '../seo/graph';

const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** The editions of the newsletter, newest first. */
export async function GET() {
  const texts = await getCollection('writing');
  const items = articles.filter((article) => article.slug).map((article) => {
    const { published, description } = texts.find((entry) => entry.id === article.slug)!.data;
    const url = SITE + pageOf(article);
    return `<item><title>${safe(article.title)}</title><link>${url}</link><guid>${url}</guid><pubDate>${published.toUTCString()}</pubDate><description>${safe(article.text?.en ?? description!)}</description></item>`;
  });
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Ricardo Guillen</title><link>${SITE}/</link><description>${safe(ui.writingIntro.en)}</description><language>en</language><atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
</channel></rss>`;
  return new Response(feed, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
