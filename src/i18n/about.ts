import type { Lang, Text } from './content';

/** The page that answers questions about Ricardo. Every fact here is also in the cases, the jobs or the certificates. */
export const about = {
  title: { en: 'About Ricardo Guillen, Web Platform Engineer in Santo Domingo', es: 'Sobre Ricardo Guillen, Web Platform Engineer en Santo Domingo' },
  description: {
    en: 'Who Ricardo Guillen is, what he builds, the technologies and companies he has worked with since 2013, how he uses AI agents, and how to contact him.',
    es: 'Quién es Ricardo Guillen, qué construye, con qué tecnologías y empresas ha trabajado desde 2013, cómo usa agentes de IA y cómo escribirle.',
  },
  /** In the third person, so it can be quoted as it is. */
  bio: {
    en: 'Ricardo Guillen is a Web Platform Engineer at CarbonWeb, based in Santo Domingo, Dominican Republic. He works on edge infrastructure, design systems and AI workflows. He has built for the web since 2013, for companies in banking, healthcare, travel, recruiting and commerce.',
    es: 'Ricardo Guillen es Web Platform Engineer en CarbonWeb y vive en Santo Domingo, República Dominicana. Trabaja en infraestructura edge, design systems y flujos de trabajo con IA. Construye para la web desde 2013, para empresas de banca, salud, viajes, reclutamiento y comercio.',
  },
} satisfies Record<string, Text>;

type AnswerId = 'now' | 'tools' | 'companies' | 'projects' | 'ai' | 'writing' | 'languages' | 'contact';
export const questions: Record<AnswerId, Text> = {
  now: { en: 'What do I do today?', es: '¿Qué hago hoy?' },
  tools: { en: 'Which technologies do I work with?', es: '¿Con qué tecnologías trabajo?' },
  companies: { en: 'Which companies have I worked for?', es: '¿Para qué empresas he trabajado?' },
  projects: { en: 'What have I built alone?', es: '¿Qué he construido yo solo?' },
  ai: { en: 'How do I use AI agents?', es: '¿Cómo uso los agentes de IA?' },
  writing: { en: 'What do I write about?', es: '¿Sobre qué escribo?' },
  languages: { en: 'Which languages do I speak?', es: '¿Qué idiomas hablo?' },
  contact: { en: 'How can you contact me?', es: '¿Cómo puedes escribirme?' },
};

export const answers = {
  now: {
    en: 'I own the technical architecture behind CarbonWeb and CarbonApps: Astro on Cloudflare Workers, a design system that connects design and code, and agent workflows in Claude Code. I also lead the frontend of both websites and look after their speed, accessibility and SEO.',
    es: 'Estoy a cargo de la arquitectura técnica de CarbonWeb y CarbonApps: Astro sobre Cloudflare Workers, un design system que une diseño y código, y flujos de agentes en Claude Code. También lidero el frontend de los dos sitios y cuido su velocidad, accesibilidad y SEO.',
  },
  tools: {
    en: [
      'Platform: Cloudflare Workers, Astro, Node.js, PostgreSQL and Prisma.',
      'Interfaces: TypeScript, React, Next.js, Vue, Nuxt and Tailwind CSS.',
      'Design systems: design tokens and Storybook.',
      '3D on the web: Three.js and WebGL.',
      'AI: Claude Code, the Vercel AI SDK and Gemini.',
      'Tests: Vitest, Jest and Playwright.',
    ],
    es: [
      'Plataforma: Cloudflare Workers, Astro, Node.js, PostgreSQL y Prisma.',
      'Interfaces: TypeScript, React, Next.js, Vue, Nuxt y Tailwind CSS.',
      'Design systems: design tokens y Storybook.',
      '3D en la web: Three.js y WebGL.',
      'IA: Claude Code, el Vercel AI SDK y Gemini.',
      'Pruebas: Vitest, Jest y Playwright.',
    ],
  },
  ai: {
    en: 'At CarbonWeb I build agent workflows in Claude Code that take on engineering work of several steps. I built my own projects alone, with AI agents. I hold the Claude Certified Developer, Foundations certificate from Anthropic, dated September 2026.',
    es: 'En CarbonWeb construyo flujos de agentes en Claude Code que resuelven trabajo de ingeniería de varios pasos. Mis proyectos los hice yo solo con agentes de IA. Tengo el certificado Claude Certified Developer, Foundations, de Anthropic, con fecha de septiembre de 2026.',
  },
  writing: {
    en: 'I publish Front-End Engineer Thoughts, a LinkedIn newsletter about frontend, AI tools and how teams hire. Its editions are also on this site.',
    es: 'Publico Front-End Engineer Thoughts, un boletín en LinkedIn sobre frontend, herramientas de IA y cómo contratan los equipos. Está en inglés, y sus ediciones también están en este sitio.',
  },
  languages: {
    en: 'Spanish and English. My English is C1 Advanced, certified by EF SET in February 2023.',
    es: 'Español e inglés. Mi inglés es C1 avanzado, certificado por EF SET en febrero de 2023.',
  },
  contact: {
    en: 'Write to me by email or on LinkedIn.',
    es: 'Escríbeme por correo o en LinkedIn.',
  },
} satisfies Partial<Record<AnswerId, Record<Lang, string | string[]>>>;
