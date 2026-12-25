import type { CaseId } from '../live/palette';
import type { Lang } from './content';

type Text = Record<Lang, string>;

export const newsletter = {
  name: 'Front-End Engineer Thoughts',
  url: 'https://www.linkedin.com/newsletters/front-end-engineer-thoughts-7026330208009887744/',
};

export interface Article {
  title: string;
  /** Year and month of publication. */
  date: `${number}-${number}`;
  minutes: number;
  /** On LinkedIn, where readers comment. */
  url: string;
  /** Its text in src/content/writing and its picture in src/assets/covers. The ten editions of the newsletter have both. */
  slug?: string;
  /** What it argues. Only the three at the top have one. */
  text?: Text;
}

const pulse = (slug: string) => `https://www.linkedin.com/pulse/${slug}/`;

/** Newest first. They are all in English. */
export const articles: Article[] = [
  {
    title: 'Is the Claude Cert Worth Your $125?',
    date: '2026-10',
    minutes: 5,
    url: pulse('claude-cert-worth-your-125-ricardo-guillen-i--fhywe'), slug: 'claude-cert',
    text: {
      en: 'What the exam asks, who can register, and how to prepare by building instead of memorizing.',
      es: 'Qué pregunta el examen, quién puede inscribirse y cómo prepararse construyendo en vez de memorizar.',
    },
  },
  {
    title: 'AI Spaghetti Infrastructure',
    date: '2026-06',
    minutes: 2,
    url: pulse('ai-spaghetti-infrastructure-ricardo-guillen-i--tl17e'), slug: 'ai-spaghetti',
    text: {
      en: 'An agent will deploy a serverless function to show a profile card. Someone still has to draw the architecture.',
      es: 'Un agente es capaz de desplegar una función serverless para mostrar una tarjeta de perfil. La arquitectura todavía la tiene que dibujar alguien.',
    },
  },
  {
    title: 'The Death of the Whiteboard: Why We Need a “Technical-Cognitive” Interview',
    date: '2025-11',
    minutes: 4,
    url: pulse('death-whiteboard-why-we-need-technical-cognitive-ricardo-guillen-i--as6xe'), slug: 'whiteboard',
    text: {
      en: 'Let candidates use AI in the interview, then watch what they question in its answer.',
      es: 'Que quien se postula use IA en la entrevista, y fijarse en qué le cuestiona a la respuesta.',
    },
  },
  { title: 'AI Coding Agents: Reshaping Development', date: '2025-06', minutes: 3, url: pulse('ai-coding-agents-reshaping-development-ricardo-guillen-i--oksbe'), slug: 'coding-agents' },
  { title: 'Unleashing the Power of AI: A Deep Dive into the Vercel AI SDK', date: '2025-02', minutes: 3, url: pulse('unleashing-power-ai-deep-dive-vercel-sdk-ricardo-guillen-i--wppre'), slug: 'vercel-ai-sdk' },
  { title: 'Revolutionizing Frontend Engineering: How AI Agents Enhance Developer Productivity', date: '2024-09', minutes: 6, url: pulse('revolutionizing-frontend-engineering-how-ai-agents-ricardo-guillen-i--1y62e'), slug: 'developer-productivity' },
  { title: 'New Challenges for Frontend Engineers in the Age of AI', date: '2024-09', minutes: 7, url: pulse('new-challenges-frontend-engineers-age-ai-ricardo-guillen-i--iccze'), slug: 'new-challenges' },
  { title: 'Unlock Efficiency with Storybook: Supercharge Your Development with Design Systems', date: '2024-09', minutes: 2, url: pulse('unlock-efficiency-storybook-supercharge-your-design-guillen-i--dshle'), slug: 'storybook' },
  { title: 'Drive Efficiency and Consistency: The Benefits of a Design System', date: '2023-08', minutes: 3, url: pulse('drive-efficiency-consistency-benefits-design-system-guillen-i-'), slug: 'design-system' },
  { title: 'The Right Approach: Tips for Navigating Tech Layoffs and Finding Your Next Opportunity', date: '2023-02', minutes: 2, url: pulse('right-approach-tips-navigating-tech-layoffs-finding-your-guillen-i-'), slug: 'tech-layoffs' },
  { title: 'The Insider’s Approach to Job Searching: The Advantages of Directly Applying to Companies Over Recruitment Agencies', date: '2023-01', minutes: 2, url: pulse('insiders-approach-job-searching-advantages-directly-over-guillen-i-') },
  { title: 'Getting Started with AWS for Frontend Engineers', date: '2023-01', minutes: 2, url: pulse('getting-started-aws-frontend-engineers-ricardo-guillen-i-') },
  { title: 'Generating Customized Frontend Development Prompts with ChatGPT!', date: '2023-01', minutes: 5, url: pulse('generating-customized-frontend-development-prompts-ricardo-guillen-i-') },
  { title: 'ChatGPT’s Impact on Offline Technical Evaluations: Does it Increase the Risk of Cheating?', date: '2023-01', minutes: 3, url: pulse('chatgpts-impact-offline-technical-evaluations-does-risk-guillen-i-') },
  { title: 'Web Development Frameworks Comparison: React with Next.js vs Vue with Nuxt.js', date: '2023-01', minutes: 4, url: pulse('web-development-frameworks-comparison-react-nextjs-vs-guillen-i-') },
  { title: 'Maximizing the Potential of AI in Front-End Development: How ChatGPT Can Assist Front-End Engineers', date: '2023-01', minutes: 2, url: pulse('maximizing-potential-ai-front-end-development-how-can-guillen-i-') },
  { title: 'Crucial Leadership Skills for Success in the Software Development Industry', date: '2023-01', minutes: 3, url: pulse('crucial-leadership-skills-success-software-industry-guillen-i-') },
  { title: 'Tips for Improving Communication Skills as a Software Engineer', date: '2023-01', minutes: 3, url: pulse('tips-improving-communication-skills-software-engineer-guillen-i-') },
  { title: 'Product management as a Frontend Engineer', date: '2022-12', minutes: 5, url: pulse('product-management-frontend-engineer-ricardo-guillen-i-') },
];

export interface Quote {
  name: string;
  url: string;
  /** Their own job. */
  job: Text;
  /** The case it is shown in, as Ricardo told it. The first quote of a case is the large one. */
  project: CaseId;
  relation: 'team' | 'manager' | 'company';
  year: number;
  /** The language they wrote it in. The other one is a translation, and the page says so. */
  original: Lang;
  text: Text;
}

/** Passages of the recommendations shown in public on LinkedIn, in their own words. An ellipsis marks what was left out. */
export const quotes: Quote[] = [
  {
    name: 'Josué Montano',
    url: 'https://www.linkedin.com/in/josuemontano8b4369b6/',
    job: { en: 'Tech Lead, Back End Engineer', es: 'Tech Lead, Back End Engineer' },
    project: 'credicomer',
    relation: 'manager',
    year: 2022,
    original: 'en',
    text: {
      en: 'While we were working together, every new feature developed had the highest quality required, your commitment and your support were keys to achieve our goals. Thank you for challenging me to be a better leader.',
      es: 'Mientras trabajamos juntos, cada función nueva tuvo la más alta calidad requerida, y tu compromiso y tu apoyo fueron claves para lograr nuestras metas. Gracias por retarme a ser mejor líder.',
    },
  },
  {
    name: 'Oscar Magaña',
    url: 'https://www.linkedin.com/in/om-sv/',
    job: { en: 'COO', es: 'COO' },
    project: 'credicomer',
    relation: 'manager',
    year: 2022,
    original: 'es',
    text: {
      en: 'Ricardo is a highly capable and experienced developer, with a solid understanding of the fundamentals of programming and a strong focus on code quality. … He has an excellent ability to communicate and work with clients and other members of the team.',
      es: 'Ricardo es un desarrollador altamente capaz y experimentado, con una sólida comprensión de los fundamentos de la programación y un fuerte enfoque en la calidad del código. … Tiene una excelente habilidad para comunicarse y trabajar con clientes y otros miembros del equipo.',
    },
  },
  {
    name: 'Elvis Gómez',
    url: 'https://www.linkedin.com/in/elvisgmz/',
    job: { en: 'Senior Frontend Engineer', es: 'Senior Frontend Engineer' },
    project: 'credicomer',
    relation: 'team',
    year: 2022,
    original: 'es',
    text: {
      en: 'Ricardo is without a doubt a great person and Developer, not only for his technical abilities, which are many and very good, but also because his experience lets him make the best decisions, and he always leaves a mark with the quality of what he does!',
      es: 'Ricardo sin duda es una gran persona y Developer, no solo por sus capacidades técnicas que son muchas y muy buenas, también porque su experiencia le permite tomar las mejores decisiones y siempre deja huella con la calidad de lo que hace!',
    },
  },
  {
    name: 'Amanda Morales Agüero',
    url: 'https://www.linkedin.com/in/amanda-morales-aguero/',
    job: { en: 'UX/UI Designer', es: 'UX/UI Designer' },
    project: 'pcrecruiter',
    relation: 'team',
    year: 2024,
    original: 'en',
    text: {
      en: 'Ricardo excels at developing high-quality components that perfectly align with design specifications, ensuring a seamless user experience. … He regularly proposed valuable enhancements that optimized our workflow and team collaboration.',
      es: 'Ricardo destaca en el desarrollo de componentes de alta calidad que se ajustan a la perfección a las especificaciones de diseño, lo que asegura una experiencia de usuario fluida. … Con frecuencia proponía mejoras valiosas que optimizaron nuestro flujo de trabajo y la colaboración del equipo.',
    },
  },
  {
    name: 'Gabriel Ungier',
    url: 'https://www.linkedin.com/in/gabriel-ungier-10b5b467/',
    job: { en: 'Web Developer', es: 'Web Developer' },
    project: 'pcrecruiter',
    relation: 'team',
    year: 2024,
    original: 'en',
    text: {
      en: 'He is somebody that I believe can take a vague problem set and work through it autonomously to figure out what is needed to make the product high quality. He knows how to ask the right questions and break down the task into manageable chunks.',
      es: 'Es alguien que, creo, puede tomar un problema poco definido y trabajarlo con autonomía hasta descubrir qué hace falta para que el producto sea de alta calidad. Sabe hacer las preguntas correctas y dividir la tarea en partes manejables.',
    },
  },
  {
    name: 'James Blair',
    url: 'https://www.linkedin.com/in/jamesblair0/',
    job: { en: 'Business Operations & Product Leader', es: 'Business Operations & Product Leader' },
    project: 'pcrecruiter',
    relation: 'company',
    year: 2024,
    original: 'en',
    text: {
      en: 'Ricardo is a creative problem-solver, a strong team player, and a reliable colleague. I highly recommend Ricardo for any opportunity.',
      es: 'Ricardo resuelve problemas con creatividad, trabaja muy bien en equipo y es un colega confiable. Lo recomiendo ampliamente para cualquier oportunidad.',
    },
  },
];

export const relations: Record<Quote['relation'], Text> = {
  team: { en: 'we worked on the same team', es: 'trabajamos en el mismo equipo' },
  manager: { en: 'was my manager', es: 'dirigía mi trabajo' },
  company: { en: 'we worked at the same company', es: 'trabajamos en la misma empresa' },
};

const udemy = (id: string) => `https://www.udemy.com/certificate/${id}/`;

export const studies: { name: Text; by: Text; url?: string }[] = [
  {
    name: { en: 'Claude Certified Developer, Foundations', es: 'Claude Certified Developer, Foundations' },
    by: { en: 'Anthropic, September 2026', es: 'Anthropic, septiembre de 2026' },
    url: 'https://www.credly.com/badges/be1f13ba-0b63-4787-8125-069a89e19d91/public_url',
  },
  {
    name: { en: 'English, C1 Advanced', es: 'Inglés, C1 avanzado' },
    by: { en: 'EF SET, February 2023', es: 'EF SET, febrero de 2023' },
    url: 'https://cert.efset.org/RPAGru',
  },
  { name: { en: 'Vue, The Complete Guide', es: 'Vue, The Complete Guide' }, by: { en: 'Udemy, July 2022', es: 'Udemy, julio de 2022' }, url: udemy('UC-2c88a478-7504-4100-a42f-08953b648028') },
  { name: { en: 'Nuxt.js 2, Vue.js on Steroids', es: 'Nuxt.js 2, Vue.js on Steroids' }, by: { en: 'Udemy, July 2022', es: 'Udemy, julio de 2022' }, url: udemy('UC-928acbfe-57d5-47e9-b6bd-80a0f68fcb74') },
  { name: { en: 'React, The Complete Guide', es: 'React, The Complete Guide' }, by: { en: 'Udemy, January 2022', es: 'Udemy, enero de 2022' }, url: udemy('UC-821ec16e-2877-4353-b10a-0452805eab75') },
  { name: { en: 'Next.js & React, The Complete Guide', es: 'Next.js & React, The Complete Guide' }, by: { en: 'Udemy, January 2022', es: 'Udemy, enero de 2022' }, url: udemy('UC-992ca101-6121-4cba-bf06-25a66a65df5e') },
  { name: { en: 'Graphic Design', es: 'Diseño gráfico' }, by: { en: 'Universidad APEC, 2006 to 2008, degree not finished', es: 'Universidad APEC, 2006 a 2008, carrera sin terminar' } },
];
