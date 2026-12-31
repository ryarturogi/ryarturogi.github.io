import { about, answers } from '../i18n/about';
import { groups, jobs, links } from '../i18n/content';
import { pageOf } from '../i18n/covers';
import { casePages, pathOf } from '../i18n/pages';
import { articles } from '../i18n/profile';
import { SITE } from '../seo/graph';

/** A map of the site in plain text for AI assistants that look for one (llmstxt.org). Google Search does not use it. */
export function GET() {
  const casesOf = (id: keyof typeof groups) => groups[id].cases.map((item) => `- [${casePages[item.slug].name.en}](${SITE}${pathOf(item)}): ${casePages[item.slug].answer.en}`);
  const lines = [
    '# Ricardo Guillen',
    '',
    `> ${about.bio.en}`,
    '',
    answers.now.en,
    '',
    'The demos on this site are recreations with invented data. They are not the products of the companies named. The same pages in Spanish are under /es/.',
    '',
    '## About',
    '',
    `- [Questions and answers](${SITE}/about/): ${about.description.en}`,
    `- [CV in PDF](${SITE}/cv/ricardo-guillen-cv-en.pdf)`,
    `- [LinkedIn](${links.linkedin})`,
    `- [GitHub](${links.github})`,
    `- Email: ${links.email}`,
    '',
    '## Jobs',
    '',
    ...jobs.map((job) => `- ${job.company}, ${job.role}, ${job.when.en}: ${job.text.en}`),
    '',
    '## Work, for companies',
    '',
    ...casesOf('work'),
    '',
    '## Projects, built alone',
    '',
    ...casesOf('projects'),
    '',
    '## Writing',
    '',
    ...articles.filter((article) => article.slug).map((article) => `- [${article.title}](${SITE}${pageOf(article)})${article.text ? `: ${article.text.en}` : ''}`),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
