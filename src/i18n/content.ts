import type { SectionId } from '../live/palette';
import type { PartId } from '../scene/parts';

export type Lang = 'en' | 'es';
type Text = Record<Lang, string>;

export const links = {
  email: 'r.arturogi@gmail.com',
  linkedin: 'https://www.linkedin.com/in/ryarturogi/',
  github: 'https://github.com/ryarturogi',
  x: 'https://x.com/ryarturogi',
  /** Set this to a Calendly or Cal.com URL and the "Book a call" row appears. */
  call: null as string | null,
};

export const ui = {
  title: { en: 'Ricardo Guillen, Product / AI Engineer', es: 'Ricardo Guillen, Product / AI Engineer' },
  description: {
    en: 'Product / AI Engineer in Santo Domingo. Banking, recruiting and healthcare interfaces, rebuilt here as demos you can operate.',
    es: 'Product / AI Engineer en Santo Domingo. Interfaces de banca, reclutamiento y salud, recreadas aquí como demos que puedes usar.',
  },
  skip: { en: 'Skip to the work', es: 'Saltar al trabajo' },
  nav: { en: 'Main', es: 'Principal' },
  pieces: { en: 'Case studies', es: 'Casos' },
  work: { en: 'Work', es: 'Trabajo' },
  open: { en: 'Open source', es: 'Open source' },
  career: { en: 'Career', es: 'Trayectoria' },
  contact: { en: 'Get in touch', es: 'Escríbeme' },
  other: { en: 'Español', es: 'English' },
  headline: { en: 'My card is code. Edit it.', es: 'Mi tarjeta es código. Edítala.' },
  intro: {
    en: 'I’m a Product / AI Engineer at CarbonWeb, working from Santo Domingo on interfaces, design systems and AI tools.',
    es: 'Soy Product / AI Engineer en CarbonWeb. Desde Santo Domingo trabajo en interfaces, design systems y herramientas de IA.',
  },
  editor: { en: 'Editor for the contact card', es: 'Editor de la tarjeta de contacto' },
  paint: { en: 'Change the colors', es: 'Cambiar los colores' },
  paintNote: { en: 'Two of them paint this whole page.', es: 'Dos de ellos pintan toda la página.' },
  reset: { en: 'Reset', es: 'Restablecer' },
  resetDone: { en: 'Card restored', es: 'Tarjeta restablecida' },
  flip: { en: 'Turn the card over', es: 'Girar la tarjeta' },
  recreation: {
    en: 'Recreated for this site with invented data. It is not the company’s product or code.',
    es: 'Recreado para este sitio con datos inventados. No es el producto ni el código de la empresa.',
  },
  builtWith: { en: 'Worked with', es: 'Trabajé con' },
  openTitle: { en: 'Code you can read', es: 'Código que puedes leer' },
  careerTitle: { en: 'Where I’ve worked', es: 'Dónde he trabajado' },
  careerIntro: {
    en: 'I started with WordPress in 2013, moved into Vue and React, and spent the years since on design systems and product work.',
    es: 'Empecé con WordPress en 2013, pasé a Vue y React, y desde entonces trabajo en design systems y producto.',
  },
  portrait: { en: 'Portrait of Ricardo Guillen', es: 'Retrato de Ricardo Guillen' },
  finaleTitle: { en: 'Let’s put the next one together.', es: 'Armemos el próximo.' },
  email: { en: 'Email', es: 'Correo' },
  copy: { en: 'Copy address', es: 'Copiar correo' },
  copied: { en: 'Copied', es: 'Copiado' },
  call: { en: 'Book a call', es: 'Agendar una llamada' },
  cv: { en: 'Download CV', es: 'Descargar CV' },
  now: { en: 'Now', es: 'Hoy' },
  notFound: { en: 'This part is missing.', es: 'Falta esta pieza.' },
  home: { en: 'Back to the home page', es: 'Volver al inicio' },
} satisfies Record<string, Text>;

export interface Case {
  number: number;
  part: PartId;
  slug: SectionId;
  company: string;
  role: Text;
  title: Text;
  body: Text;
  tools: string;
}

/** The CV lists these for the whole job, not per client, so both cases share them. */
const elaniinTools = 'Vue, Nuxt, React, Next.js, TypeScript, Tailwind CSS';

export const cases: Case[] = [
  {
    number: 1,
    part: 'bowl',
    slug: 'pcrecruiter',
    company: 'PCRecruiter',
    role: { en: 'UI Engineer at Main Sequence Technology, 2023 to 2024', es: 'UI Engineer en Main Sequence Technology, 2023 a 2024' },
    title: { en: 'A component with its documentation built in', es: 'Un componente con la documentación incluida' },
    body: {
      en: 'I led the design and build of UI components for PCRecruiter, looked after its design system, and wrote the Storybook that documents it across PCR9 and PCR10. Change the props below and the markup follows.',
      es: 'Lideré el diseño y la construcción de componentes para PCRecruiter, mantuve su design system y escribí el Storybook que lo documenta en PCR9 y PCR10. Cambia las props y el código te sigue.',
    },
    tools: 'React, TypeScript, MobX, UnoCSS, Storybook, Jest',
  },
  {
    number: 2,
    part: 'cap',
    slug: 'credicomer',
    company: 'Credicomer',
    role: { en: 'Senior Frontend Developer at Elaniin, 2021 to 2022', es: 'Senior Frontend Developer en Elaniin, 2021 a 2022' },
    title: { en: 'A transfer you can’t send by accident', es: 'Una transferencia que no se envía por error' },
    body: {
      en: 'I led frontend development of Credicomer’s digital banking system. This is the moment that matters most in a banking interface: checking the amount, holding to confirm, and moving the money exactly once.',
      es: 'Lideré el frontend de la banca digital de Credicomer. Este es el momento más delicado de una interfaz bancaria: revisar el monto, mantener pulsado para confirmar y mover el dinero una sola vez.',
    },
    tools: elaniinTools,
  },
  {
    number: 3,
    part: 'stem',
    slug: 'alayacare',
    company: 'AlayaCare',
    role: { en: 'Senior Frontend Developer at Elaniin, 2021 to 2022', es: 'Senior Frontend Developer en Elaniin, 2021 a 2022' },
    title: { en: 'A conversation that survives a bad connection', es: 'Una conversación que aguanta una mala conexión' },
    body: {
      en: 'I worked on AlayaCare’s conversational platform and set a consistent visual style for it. Turn the connection off, keep writing, then turn it back on and watch the queue go out in order.',
      es: 'Trabajé en la plataforma conversacional de AlayaCare y le di un estilo visual consistente. Apaga la conexión, sigue escribiendo y vuelve a encenderla: los mensajes salen en orden.',
    },
    tools: elaniinTools,
  },
  {
    number: 4,
    part: 'leg',
    slug: 'contrata',
    company: 'Contrata.com',
    role: { en: 'Frontend Developer, 2016 to 2021', es: 'Frontend Developer, 2016 a 2021' },
    title: { en: 'A landing page you assemble from blocks', es: 'Una landing que armas con bloques' },
    body: {
      en: 'I moved Contrata.com from WordPress to Nuxt, then built its landing page builder and its inquiry management. Add, reorder and edit blocks to see how the builder behaves.',
      es: 'Migré Contrata.com de WordPress a Nuxt y construí su editor de landings y su gestión de solicitudes. Añade, reordena y edita bloques para ver cómo se comporta el editor.',
    },
    tools: 'Vue, Nuxt, Vuex, Node.js, MongoDB, WordPress',
  },
];

export const repos: { name: string; url: string; text: Text }[] = [
  {
    name: 'Frontend Definition of Done',
    url: 'https://github.com/ryarturogi/frontend-enginner-DoD-course',
    text: {
      en: 'A course on what “done” means for a frontend engineer shipping to production.',
      es: 'Un curso sobre qué significa “terminado” para un frontend que publica en producción.',
    },
  },
  {
    name: 'ts-object-utils',
    url: 'https://github.com/ryarturogi/ts-object-utils',
    text: { en: 'Typed functions to navigate, transform and compare nested objects.', es: 'Funciones tipadas para recorrer, transformar y comparar objetos anidados.' },
  },
  {
    name: 'ts-array-utils',
    url: 'https://github.com/ryarturogi/ts-array-utils',
    text: { en: 'The companion set for arrays.', es: 'El conjunto equivalente para arrays.' },
  },
  {
    name: 'stock-pulse',
    url: 'https://github.com/ryarturogi/stock-pulse',
    text: { en: 'A real-time stock tracker in Next.js that installs as an app.', es: 'Un monitor de acciones en tiempo real en Next.js que se instala como app.' },
  },
  {
    name: 'crypto-bot-backtest',
    url: 'https://github.com/ryarturogi/crypto-bot-backtest',
    text: { en: 'Backtests trading strategies with real fees and intrabar stops.', es: 'Prueba estrategias de trading con comisiones reales y stops dentro de la vela.' },
  },
];

export interface Job {
  company: string;
  role: string;
  when: Text;
  text: Text;
  points: Record<Lang, string[]>;
}

export const jobs: Job[] = [
  {
    company: 'CarbonWeb',
    role: 'Product / AI Engineer',
    when: ui.now,
    text: { en: 'Product interfaces and AI tools.', es: 'Interfaces de producto y herramientas de IA.' },
    points: { en: ['Product interfaces and AI tools.'], es: ['Interfaces de producto y herramientas de IA.'] },
  },
  {
    company: 'Main Sequence Technology',
    role: 'UI Engineer',
    when: { en: 'Apr 2023 to Aug 2024', es: 'Abr 2023 a ago 2024' },
    text: { en: 'Components, design system and Storybook for PCRecruiter.', es: 'Componentes, design system y Storybook de PCRecruiter.' },
    points: {
      en: ['Led the design and build of UI components and maintained the PCRecruiter design system.', 'Built and maintained the Storybook for PCR9 and PCR10.', 'Ran end-to-end tests on UI components.'],
      es: ['Lideré el diseño y la construcción de componentes y mantuve el design system de PCRecruiter.', 'Construí y mantuve el Storybook de PCR9 y PCR10.', 'Ejecuté pruebas end-to-end de los componentes.'],
    },
  },
  {
    company: 'Elaniin',
    role: 'Senior Frontend Developer',
    when: { en: 'Jan 2021 to Dec 2022', es: 'Ene 2021 a dic 2022' },
    text: { en: 'Credicomer, AlayaCare, and mentoring 4 to 6 junior developers.', es: 'Credicomer, AlayaCare y mentoría a entre 4 y 6 developers junior.' },
    points: {
      en: ['Led frontend development of Credicomer’s digital banking system.', 'Worked on AlayaCare’s conversational platform and its visual style.', 'Set frontend standards for Vue, Nuxt and React, and mentored a team of 4 to 6 junior developers.'],
      es: ['Lideré el frontend de la banca digital de Credicomer.', 'Trabajé en la plataforma conversacional de AlayaCare y en su estilo visual.', 'Definí estándares de frontend para Vue, Nuxt y React, y fui mentor de entre 4 y 6 developers junior.'],
    },
  },
  {
    company: 'Mercandu',
    role: 'Senior Frontend Developer',
    when: { en: 'Oct to Nov 2022', es: 'Oct a nov 2022' },
    text: { en: 'Seller management and the MDU Pay payment gateway.', es: 'Gestión de vendedores y la pasarela de pago MDU Pay.' },
    points: {
      en: ['Built the local seller modules of the e-commerce admin dashboard.', 'Implemented the MDU Pay payment gateway.'],
      es: ['Construí los módulos de vendedores locales del panel de administración.', 'Implementé la pasarela de pago MDU Pay.'],
    },
  },
  {
    company: 'Contrata.com',
    role: 'Frontend Developer',
    when: { en: 'Feb 2016 to Jan 2021', es: 'Feb 2016 a ene 2021' },
    text: { en: 'WordPress to Nuxt, a landing page builder, inquiry management.', es: 'De WordPress a Nuxt, editor de landings y gestión de solicitudes.' },
    points: {
      en: ['Moved the site from WordPress to Vue and Nuxt.', 'Built a landing page builder and an inquiry management system.'],
      es: ['Migré el sitio de WordPress a Vue y Nuxt.', 'Construí un editor de landings y un sistema de gestión de solicitudes.'],
    },
  },
  {
    company: 'Doble Group',
    role: 'WordPress Developer',
    when: { en: 'Mar 2013 to May 2016', es: 'Mar 2013 a may 2016' },
    text: { en: 'Website redesign, landing pages and email templates.', es: 'Rediseño del sitio, landings y plantillas de correo.' },
    points: {
      en: ['Redesigned and built the company website.', 'Built landing pages and email templates for marketing campaigns.'],
      es: ['Rediseñé y construí el sitio de la empresa.', 'Construí landings y plantillas de correo para campañas.'],
    },
  },
];
