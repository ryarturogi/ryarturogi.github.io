import { cases, links, ui, type Case, type Lang } from '../i18n/content';
import { casePages, groupOf, localPath, pathOf, words } from '../i18n/pages';
import { studies } from '../i18n/profile';

/**
 * What the pages say, in the vocabulary of schema.org. Everything here is also written on the
 * page. There is one person and one website, and every page points at them by the same `@id`.
 */
export const SITE = 'https://ryarturogi.github.io';
const PERSON = `${SITE}/#person`;
const WEBSITE = `${SITE}/#website`;
type Node = Record<string, unknown>;

export const urlOf = (path: string, lang: Lang) => SITE + localPath(path, lang);
export const graph = (...nodes: Node[]) => ({ '@context': 'https://schema.org', '@graph': nodes });

export const personNode = (lang: Lang): Node => ({
  '@type': 'Person',
  '@id': PERSON,
  name: 'Ricardo Guillen',
  alternateName: 'ryarturogi',
  jobTitle: 'Web Platform Engineer',
  description: ui.intro[lang],
  image: `${SITE}/avatar.webp`,
  url: `${SITE}/`,
  mainEntityOfPage: urlOf('/about/', lang),
  email: `mailto:${links.email}`,
  worksFor: { '@type': 'Organization', name: 'CarbonWeb', url: 'https://www.carbonweb.co' },
  address: { '@type': 'PostalAddress', addressLocality: 'Santo Domingo', addressCountry: 'DO' },
  sameAs: [links.linkedin, links.github, links.x],
  knowsLanguage: ['es', 'en'],
  knowsAbout: ['Web platform engineering', 'Frontend architecture', 'Design systems', 'Cloudflare Workers', 'Astro', 'React', 'Next.js', 'Vue', 'Nuxt', 'TypeScript', 'Three.js', 'AI coding agents', 'Claude Code'],
  hasCredential: { '@type': 'EducationalOccupationalCredential', name: studies[0]!.name.en, url: studies[0]!.url, recognizedBy: { '@type': 'Organization', name: 'Anthropic' } },
});

export const websiteNode = (): Node => ({
  '@type': 'WebSite',
  '@id': WEBSITE,
  name: 'Ricardo Guillen',
  alternateName: 'ryarturogi',
  url: `${SITE}/`,
  inLanguage: ['en', 'es'],
  author: { '@id': PERSON },
});

const crumbs = (steps: [name: string, url: string][]): Node => ({
  '@type': 'BreadcrumbList',
  itemListElement: steps.map(([name, item], index) => ({ '@type': 'ListItem', position: index + 1, name, item })),
});

export const homeGraph = (lang: Lang) => graph(websiteNode(), personNode(lang), {
  '@type': 'ItemList',
  name: `${ui.work[lang]}, ${ui.projects[lang]}`,
  itemListElement: cases.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: casePages[item.slug].name[lang], url: urlOf(pathOf(item), lang) })),
});

export const aboutGraph = (lang: Lang) => graph(
  { '@type': 'ProfilePage', '@id': `${urlOf('/about/', lang)}#page`, url: urlOf('/about/', lang), name: words.about[lang], inLanguage: lang, isPartOf: { '@id': WEBSITE }, mainEntity: { '@id': PERSON } },
  personNode(lang),
  websiteNode(),
);

/** The company of a job, or the thing itself when Ricardo built it alone. An archived copy is not the company's address. */
function subjectOf(item: Case, lang: Lang): Node {
  const url = item.site?.includes('web.archive.org') ? undefined : item.site;
  const subject = { name: item.company, description: item.context[lang], url };
  if (!item.own) return { '@type': 'Organization', ...subject };
  const code = item.sources.find((source) => source.url.startsWith('https://github.com/'))?.url;
  if (code) return { '@type': 'SoftwareSourceCode', ...subject, codeRepository: code, programmingLanguage: 'TypeScript', author: { '@id': PERSON } };
  return { '@type': 'CreativeWork', ...subject, creator: { '@id': PERSON } };
}

export function caseGraph(item: Case, lang: Lang, image: string) {
  const { name, answer, published } = casePages[item.slug];
  const url = urlOf(pathOf(item), lang);
  const group = groupOf(item);
  return graph(
    {
      '@type': 'Article',
      '@id': `${url}#case`,
      headline: name[lang],
      description: answer[lang],
      image: SITE + image,
      datePublished: published,
      inLanguage: lang,
      mainEntityOfPage: url,
      author: { '@id': PERSON },
      isPartOf: { '@id': WEBSITE },
      keywords: item.tools,
      about: subjectOf(item, lang),
    },
    crumbs([[words.home[lang], urlOf('/', lang)], [ui[group][lang], `${urlOf('/', lang)}#${group}`], [item.company, url]]),
    personNode(lang),
    websiteNode(),
  );
}

export function articleGraph(article: { title: string; description: string; path: string; image: string; published: Date; modified: Date; linkedin: string }) {
  const url = urlOf(article.path, 'en');
  return graph(
    {
      '@type': 'BlogPosting',
      '@id': `${url}#article`,
      headline: article.title,
      description: article.description,
      image: SITE + article.image,
      datePublished: article.published.toISOString(),
      dateModified: article.modified.toISOString(),
      inLanguage: 'en',
      mainEntityOfPage: url,
      sameAs: article.linkedin,
      author: { '@id': PERSON },
      isPartOf: { '@id': WEBSITE },
    },
    crumbs([[words.home.en, urlOf('/', 'en')], [ui.writing.en, `${SITE}/#writing`], [article.title, url]]),
    personNode('en'),
    websiteNode(),
  );
}
