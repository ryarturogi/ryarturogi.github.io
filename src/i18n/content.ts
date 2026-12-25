import type { CaseId } from '../live/palette';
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
  paintNote: { en: 'Two of them paint the page. Each case keeps its own.', es: 'Dos de ellos pintan la página. Cada caso conserva los suyos.' },
  reset: { en: 'Reset', es: 'Restablecer' },
  resetDone: { en: 'Card restored', es: 'Tarjeta restablecida' },
  flip: { en: 'Turn the card over', es: 'Girar la tarjeta' },
  recreation: {
    en: 'Recreated for this site with invented data. It is not the company’s product or code. The name and logo belong to the company.',
    es: 'Recreado para este sitio con datos inventados. No es el producto ni el código de la empresa. El nombre y el logo le pertenecen a ella.',
  },
  builtWith: { en: 'Worked with', es: 'Trabajé con' },
  visit: { en: 'Visit', es: 'Visitar' },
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

export interface Chapter { title: Text; text: Text }
export interface Case {
  number: number;
  part: PartId;
  slug: CaseId;
  company: string;
  site: string;
  /** Public pages about the product, beyond the company's home page. */
  sources: { label: Text; url: string }[];
  role: Text;
  title: Text;
  body: Text;
  /** What the company or its product is, from its own public pages. */
  context: Text;
  tools: string;
  chapters: Chapter[];
}

export const cases: Case[] = [
  {
    number: 1,
    part: 'bowl',
    slug: 'pcrecruiter',
    company: 'PCRecruiter',
    site: 'https://www.pcrecruiter.com',
    sources: [],
    role: { en: 'UI Engineer at Main Sequence Technology, 2023 to 2024', es: 'UI Engineer en Main Sequence Technology, 2023 a 2024' },
    title: { en: 'One component for two versions of the product', es: 'Un componente para dos versiones del producto' },
    context: {
      en: 'PCRecruiter is a CRM and applicant tracking system for recruiting agencies.',
      es: 'PCRecruiter es un CRM y sistema de seguimiento de candidatos para agencias de reclutamiento.',
    },
    body: {
      en: 'I led its UI components and looked after the design system that PCR9 and PCR10 shared: the tokens, the React components, and the Storybook that documents them.',
      es: 'Lideré sus componentes y mantuve el design system que compartían PCR9 y PCR10: los tokens, los componentes en React y el Storybook que los documenta.',
    },
    tools: 'React, TypeScript, MobX, UnoCSS, Storybook, Jest',
    chapters: [
      {
        title: { en: 'Same code, two looks', es: 'El mismo código, dos estilos' },
        text: {
          en: 'The two versions needed the same component with different styling. Here the whole difference lives in tokens. Pick a version, move its values, and the code stays the same.',
          es: 'Las dos versiones necesitaban el mismo componente con otro estilo. Aquí toda la diferencia vive en los tokens. Elige una versión, mueve sus valores y el código no cambia.',
        },
      },
      {
        title: { en: 'Old screens, moved to React', es: 'Pantallas antiguas, ahora en React' },
        text: {
          en: 'I replaced older interfaces with components from the system. Drag the edge to see the same three candidates before and after.',
          es: 'Reemplacé interfaces antiguas por componentes del sistema. Arrastra el borde para ver a los mismos tres candidatos antes y después.',
        },
      },
    ],
  },
  {
    number: 2,
    part: 'cap',
    slug: 'credicomer',
    company: 'Credicomer',
    site: 'https://www.credicomer.com.sv',
    sources: [
      { label: { en: 'Elaniin’s case study', es: 'El caso contado por Elaniin' }, url: 'https://www.elaniin.com/work/credicomer' },
      { label: { en: 'The app on the App Store', es: 'La app en el App Store' }, url: 'https://apps.apple.com/sv/app/credicomer-digital/id1580984649' },
    ],
    role: { en: 'Senior Frontend Developer at Elaniin, 2021 to 2022', es: 'Senior Frontend Developer en Elaniin, 2021 a 2022' },
    title: { en: 'Online banking, from the first code to the last cent', es: 'Banca en línea, del primer código al último centavo' },
    context: {
      en: 'Credicomer is a savings and credit institution in El Salvador. Elaniin rebuilt its online banking in 16 months, replacing one large application with a new architecture.',
      es: 'Credicomer es una sociedad de ahorro y crédito de El Salvador. Elaniin reconstruyó su banca en línea en 16 meses y cambió una sola aplicación enorme por una arquitectura nueva.',
    },
    body: {
      en: 'I led the frontend: access and verification, accounts and movements, transfers and payments.',
      es: 'Lideré el frontend: acceso y verificación, cuentas y movimientos, transferencias y pagos.',
    },
    tools: 'Vue, Nuxt, Tailwind CSS',
    chapters: [
      {
        title: { en: 'Sign in, send, and find it in the statement', es: 'Entra, envía y encuéntralo en el estado de cuenta' },
        text: {
          en: 'The seal is drawn from the payee and the amount. Change one cent and it becomes another, so what you approve and what gets recorded are easy to compare.',
          es: 'El sello se dibuja con el destinatario y el monto. Cambia un centavo y sale otro, así es fácil comparar lo que apruebas con lo que queda registrado.',
        },
      },
    ],
  },
  {
    number: 3,
    part: 'stem',
    slug: 'alayacare',
    company: 'AlayaCare',
    site: 'https://alayacare.com',
    sources: [],
    role: { en: 'Senior Frontend Developer at Elaniin, 2021 to 2022', es: 'Senior Frontend Developer en Elaniin, 2021 a 2022' },
    title: { en: 'A conversation that survives a bad connection', es: 'Una conversación que aguanta una mala conexión' },
    context: {
      en: 'AlayaCare makes software for organizations that care for people at home.',
      es: 'AlayaCare hace software para organizaciones que cuidan a personas en su casa.',
    },
    body: {
      en: 'On its conversational platform I worked on the chat screen, the tool for designing conversation flows, and the component library behind its visual style.',
      es: 'En su plataforma conversacional trabajé en la pantalla de chat, en la herramienta para diseñar los flujos y en la librería de componentes detrás de su estilo visual.',
    },
    tools: 'Vue, Nuxt, React, Next.js, TypeScript, Tailwind CSS',
    chapters: [
      {
        title: { en: 'Write the flow, then talk to it', es: 'Escribe el flujo y conversa con él' },
        text: {
          en: 'Edit any step and the chat uses it right away. Turn the connection off and keep writing: your messages wait, then leave in order.',
          es: 'Edita cualquier paso y el chat lo usa al momento. Apaga la conexión y sigue escribiendo: tus mensajes esperan y salen en orden.',
        },
      },
      {
        title: { en: 'The pieces behind the chat', es: 'Las piezas detrás del chat' },
        text: {
          en: 'These are the same components the conversation uses, in every state they can be in.',
          es: 'Son los mismos componentes que usa la conversación, en todos sus estados.',
        },
      },
    ],
  },
  {
    number: 4,
    part: 'leg',
    slug: 'contrata',
    company: 'Contrata.com',
    site: 'https://contrata.com',
    sources: [],
    role: { en: 'Frontend Developer, 2016 to 2021', es: 'Frontend Developer, 2016 a 2021' },
    title: { en: 'From a Google search to a job request', es: 'De Google a la solicitud enviada' },
    context: {
      en: 'Contrata.com connects people in the Dominican Republic with technicians and home service companies.',
      es: 'Contrata.com conecta a personas en República Dominicana con técnicos y empresas de servicios para el hogar.',
    },
    body: {
      en: 'Over five years I moved it from WordPress to Nuxt and built its search and profiles, its landing page builder, its inquiry management, and part of the API in Node and MongoDB.',
      es: 'Durante cinco años lo migré de WordPress a Nuxt y construí la búsqueda y los perfiles, el editor de landings, la gestión de solicitudes y parte de la API en Node y MongoDB.',
    },
    tools: 'Vue, Nuxt, Vuex, Node.js, MongoDB, WordPress',
    chapters: [
      {
        title: { en: 'Move the site, keep the addresses', es: 'Mudar el sitio sin perder las direcciones' },
        text: {
          en: 'Google and old bookmarks still point at the WordPress addresses. Try one and see where it lands.',
          es: 'Google y los favoritos siguen apuntando a las direcciones de WordPress. Prueba una y mira a dónde llega.',
        },
      },
      {
        title: { en: 'Build the page', es: 'Armar la página' },
        text: { en: 'Add, reorder and edit blocks. No code, no waiting for a developer.', es: 'Añade, reordena y edita bloques. Sin código y sin esperar a un developer.' },
      },
      {
        title: { en: 'Find someone and ask', es: 'Encontrar a alguien y pedir' },
        text: {
          en: 'Search a trade, take a tab from a flyer and send the request. It arrives in the inbox as the document the API would store.',
          es: 'Busca un oficio, arranca una tira del volante y envía la solicitud. Llega a la bandeja como el documento que guardaría la API.',
        },
      },
    ],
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
