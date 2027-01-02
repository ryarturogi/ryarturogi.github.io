import type { CaseId } from '../live/palette';
import { groups, jobs, type Case, type Lang, type Text } from './content';

/**
 * What the page of each case says first. The titles on the home page are written to be read
 * one after another; these say what the work is, for someone who arrives from a search.
 */
export interface CasePage {
  /** The page's title and its main heading. */
  name: Text;
  /** The short answer: the paragraph under the heading. Its first sentences are the description that search engines show. */
  answer: Text;
  /** The day the case was first published here. */
  published: string;
}

export const casePages: Record<CaseId, CasePage> = {
  carbonweb: {
    published: '2026-12-25',
    name: {
      en: 'CarbonWeb: two brands on one base, with Astro and Cloudflare Workers',
      es: 'CarbonWeb: dos marcas sobre una misma base, con Astro y Cloudflare Workers',
    },
    answer: {
      en: 'CarbonWeb and CarbonApps needed one technical base. I proposed Astro on Cloudflare Workers, with a shared design system and agent workflows in Claude Code. Pages carry less JavaScript and cost less to run.',
      es: 'CarbonWeb y CarbonApps necesitaban una misma base técnica. Propuse Astro sobre Cloudflare Workers, con un design system compartido y flujos de agentes en Claude Code. Las páginas llevan menos JavaScript y operarlas cuesta menos.',
    },
  },
  moonrate: {
    published: '2026-12-25',
    name: {
      en: 'Moonrate: the interface of an AI travel agent, in React and Next.js',
      es: 'Moonrate: la interfaz de un agente de viajes con IA, en React y Next.js',
    },
    answer: {
      en: 'Moonrate kept looking for a better hotel rate until check-in. I was the only frontend developer in a core team of three, and I built its whole interface from zero.',
      es: 'Moonrate seguía buscando una mejor tarifa de hotel hasta el check-in. Fui el único frontend en un equipo base de tres personas y construí toda su interfaz desde cero.',
    },
  },
  pcrecruiter: {
    published: '2026-12-25',
    name: {
      en: 'PCRecruiter: one React design system for two versions of a recruiting CRM',
      es: 'PCRecruiter: un design system en React para dos versiones de un CRM',
    },
    answer: {
      en: 'PCR9 and PCR10 needed the same components with a different look. One set of React components served both, with the difference kept in design tokens and everything documented in Storybook.',
      es: 'PCR9 y PCR10 necesitaban los mismos componentes con otro estilo. Un solo juego de componentes en React sirvió a los dos, con la diferencia en los design tokens y todo documentado en Storybook.',
    },
  },
  credicomer: {
    published: '2026-12-25',
    name: {
      en: 'Credicomer: online banking in El Salvador, with Vue and Nuxt',
      es: 'Credicomer: banca en línea en El Salvador, con Vue y Nuxt',
    },
    answer: {
      en: 'The agency Elaniin rebuilt Credicomer’s online banking in 16 months. I led the frontend with three junior developers: access and verification, accounts and movements, transfers and payments.',
      es: 'La agencia Elaniin reconstruyó la banca en línea de Credicomer en 16 meses. Lideré el frontend con tres developers junior: acceso y verificación, cuentas y movimientos, transferencias y pagos.',
    },
  },
  alayacare: {
    published: '2026-12-25',
    name: {
      en: 'AlayaCare: a chat for home care software, with Vue and SendBird',
      es: 'AlayaCare: un chat para software de cuidado en casa, con Vue y SendBird',
    },
    answer: {
      en: 'AlayaCare’s platform needed a chat inside the product. At the agency Elaniin we used SendBird’s SDK for the messages and our own components for the interface, so the SDK could change later.',
      es: 'La plataforma de AlayaCare necesitaba un chat dentro del producto. En la agencia Elaniin usamos el SDK de SendBird para los mensajes y componentes propios en la interfaz. Así se podía cambiar el SDK más adelante sin rehacerla.',
    },
  },
  mercandu: {
    published: '2026-12-25',
    name: {
      en: 'Mercandú: seller tools and payments for a marketplace, with Vue and Nuxt',
      es: 'Mercandú: panel de vendedores y pagos de un marketplace, con Vue y Nuxt',
    },
    answer: {
      en: 'Mercandú was an online marketplace for Central America with more than 500,000 products. At the agency Elaniin I built the admin modules for its local sellers. I also integrated the Mercandú Pay gateway into the checkout.',
      es: 'Mercandú fue un marketplace para Centroamérica con más de 500,000 productos. En la agencia Elaniin construí los módulos de administración de sus vendedores locales. También integré la pasarela Mercandú Pay en el checkout.',
    },
  },
  contrata: {
    published: '2026-12-25',
    name: {
      en: 'Contrata.com: moving a service marketplace from WordPress to Nuxt',
      es: 'Contrata.com: de WordPress a Nuxt en un marketplace de servicios',
    },
    answer: {
      en: 'Contrata.com was slow on WordPress and worked badly on phones. With Vue and Nuxt, Google received each page already rendered on the server, pages were faster, and the site kept its addresses and content.',
      es: 'Contrata.com era lento en WordPress y funcionaba mal en el teléfono. Con Vue y Nuxt, Google recibía cada página ya armada en el servidor, las páginas eran más rápidas y el sitio conservó sus direcciones y su contenido.',
    },
  },
  doble: {
    published: '2026-12-25',
    name: {
      en: 'Doble Group: a website, landing pages and email templates, with WordPress',
      es: 'Doble Group: sitio web, landings y plantillas de correo, con WordPress',
    },
    answer: {
      en: 'Doble Group implements Salesforce for companies in Latin America. I redesigned its website, made a landing page system so more people found it on Google, and designed its email templates.',
      es: 'Doble Group implementa Salesforce para empresas de Latinoamérica. Rediseñé su sitio web, hice un sistema de landings para que más gente lo encontrara en Google y diseñé sus plantillas de correo.',
    },
  },
  flightlog: {
    published: '2026-12-26',
    name: {
      en: 'Flight Log: flight school software, with Astro and PostgreSQL',
      es: 'Flight Log: software para una escuela de aviación, con Astro y PostgreSQL',
    },
    answer: {
      en: 'Flight Log is made to replace a flight school’s paper logbook and spreadsheets. One entry charges the student, pays the instructor and adds hours to the airplane. If one of those fails, nothing is saved.',
      es: 'Flight Log está hecho para reemplazar la bitácora de papel y las hojas de cálculo de una escuela de aviación. Un solo registro le cobra al estudiante, le paga al instructor y le suma horas al avión. Si algo falla, no se guarda nada.',
    },
  },
  picoduarte: {
    published: '2026-12-30',
    name: {
      en: 'Pico Duarte Trek: the highest mountain in the Caribbean in 3D, with Three.js',
      es: 'Pico Duarte Trek: la montaña más alta del Caribe en 3D, con Three.js',
    },
    answer: {
      en: 'Pico Duarte Trek is a website to plan the climb, with a 3D map of the real mountain and eight routes. I designed and built it alone, with AI agents. You can explore the mountain today; it takes no bookings yet.',
      es: 'Pico Duarte Trek es un sitio para planear la subida, con un mapa en 3D de la montaña real y ocho rutas. Lo diseñé y construí yo solo, con agentes de IA. Hoy puedes explorar la montaña; todavía no toma reservas.',
    },
  },
  oconuco: {
    published: '2026-12-26',
    name: {
      en: 'Oconuco: an ecotourism farm with bookings and an AI assistant, in Next.js',
      es: 'Oconuco: una finca de ecoturismo con reservas y un asistente de IA, en Next.js',
    },
    answer: {
      en: 'Oconuco is an ecotourism farm in San José de Ocoa, Dominican Republic. I built its site in two languages, its booking engine, its store, and Tula, an AI assistant that fills in your visit while you talk.',
      es: 'Oconuco es una finca de ecoturismo en San José de Ocoa, República Dominicana. Construí su sitio en dos idiomas, su motor de reservas, su tienda y a Tula, una asistente de IA que llena la hoja de tu visita mientras hablas.',
    },
  },
  moodoo: {
    published: '2026-12-26',
    name: {
      en: 'Moodoo: playlists from a mood, across five music services',
      es: 'Moodoo: playlists a partir de un ánimo, en cinco servicios de música',
    },
    answer: {
      en: 'Moodoo makes playlists from a mood, an activity or a chat with AI, and plays them in the browser. One interface talks to five music services, so the app does not depend on Spotify alone.',
      es: 'Moodoo crea playlists a partir de un ánimo, una actividad o una conversación con IA, y las toca en el navegador. Una sola interfaz habla con cinco servicios de música, así la app no depende solo de Spotify.',
    },
  },
  amazonas: {
    published: '2027-01-02',
    name: {
      en: 'Amazonas RC: a motorcycle club’s site and app, with Next.js and Three.js',
      es: 'Amazonas RC: la web y la app de un club de motos, con Next.js y Three.js',
    },
    answer: {
      en: 'Amazonas RC is a women’s motorcycle club in the Dominican Republic. I built its site, with a 3D motorcycle, and the app that runs its rides, dues and emergencies. The roll call of each ride works without signal.',
      es: 'Amazonas RC es un club femenino de motos de República Dominicana. Construí su web, con una moto en 3D, y la app que maneja sus rodadas, cuotas y emergencias. La lista de cada rodada funciona sin señal.',
    },
  },
  sierrecity: {
    published: '2027-01-02',
    name: {
      en: 'Sierrecity: a mountain farm told as a night climb, with Next.js and Canvas',
      es: 'Sierrecity: una finca de montaña contada como una subida de noche, con Next.js',
    },
    answer: {
      en: 'Sierrecity is a mountain farm in San José de las Matas, Dominican Republic. I made a proposal for its website: a trail over the real relief, a tarot deck drawn with code, and the sky of each night.',
      es: 'Sierrecity es una finca de montaña en San José de las Matas, República Dominicana. Hice una propuesta para su web: un camino sobre el relieve real, una baraja de tarot dibujada con código y el cielo de cada noche.',
    },
  },
  vitalcheck: {
    published: '2027-01-02',
    name: {
      en: 'VitalCheck: how soon to see a doctor, with fixed rules in the browser',
      es: 'VitalCheck: con qué urgencia ir al médico, con reglas fijas en el navegador',
    },
    answer: {
      en: 'VitalCheck says how soon to see a doctor, and never what you have. Fixed rules decide, and an AI can only raise the urgency. It is a pilot that no doctor has approved yet, so it is not open to the public.',
      es: 'VitalCheck dice con qué urgencia ir al médico, y nunca qué tienes. Deciden reglas fijas, y una IA solo puede subir la urgencia. Es un piloto que ningún médico ha aprobado todavía, así que no está abierto al público.',
    },
  },
  libraries: {
    published: '2026-12-26',
    name: {
      en: 'ts-utilities: TypeScript functions for strings, arrays and objects',
      es: 'ts-utilities: funciones de TypeScript para textos, arrays y objetos',
    },
    answer: {
      en: 'ts-string-utilities, ts-array-utilities and ts-object-utilities are three open source TypeScript packages on npm. Their types are exact, they have no dependencies, and nothing you pass in is changed.',
      es: 'ts-string-utilities, ts-array-utilities y ts-object-utilities son tres paquetes de TypeScript de código abierto en npm. Sus tipos son exactos, no tienen dependencias y nada de lo que les pasas cambia.',
    },
  },
  stockpulse: {
    published: '2026-12-26',
    name: {
      en: 'StockPulse: stock price alerts told as a film, with Next.js and WebGL',
      es: 'StockPulse: alertas de bolsa contadas como una película, con Next.js y WebGL',
    },
    answer: {
      en: 'StockPulse tells you when a stock price crosses a line you drew. It is open source, and it shows the market as a space film in four eras, with real prices from Finnhub or a demo market that never stops.',
      es: 'StockPulse te avisa cuando el precio de una acción cruza una línea que dibujaste. Es de código abierto y muestra el mercado como una película espacial en cuatro épocas, con precios reales de Finnhub o un mercado de prueba que nunca para.',
    },
  },
};

/** The whole sentences of an answer that fit where a search engine shows a description. A first sentence that says too little brings the next one, even if its end is cut. */
export function descriptionOf(answer: string): string {
  const [first, ...rest] = answer.split(/(?<=\.) /);
  let text = first!;
  for (const sentence of rest) {
    if (text.length > 60 && text.length + sentence.length >= 170) break;
    text += ` ${sentence}`;
  }
  return text;
}

export const groupOf = (item: Case) => (item.own ? 'projects' : 'work');
/** Without the language, as `Base` takes it. */
export const pathOf = (item: Case) => `/${groupOf(item)}/${item.slug}/`;
export const localPath = (path: string, lang: Lang) => (lang === 'en' ? path : `/es${path}`);

/** What the CV says Ricardo did there. A job with two cases says it for both at once, so those cases leave it out. */
export function pointsOf(item: Case, lang: Lang): string[] {
  const job = jobs.find(({ cases }) => cases.includes(item.slug));
  return job?.cases.length === 1 ? job.points[lang] : [];
}

/** The three cases that follow this one, in the order of the home page. */
export function nextOf(item: Case): Case[] {
  const all = [...groups.work.cases, ...groups.projects.cases];
  const at = all.indexOf(item);
  return [1, 2, 3].map((step) => all[(at + step) % all.length]!);
}

/** The link from the home page. It carries the name, so it says where it goes when it is read alone. */
export const ownPage = { en: (name: string) => `${name} on its own page`, es: (name: string) => `${name} en su propia página` };

export const words = {
  crumbs: { en: 'You are here', es: 'Estás aquí' },
  home: { en: 'Home', es: 'Inicio' },
  did: { en: 'What I did', es: 'Qué hice' },
  more: { en: 'More cases', es: 'Más casos' },
  all: { en: 'See the seventeen on the home page', es: 'Ver los diecisiete en la página de inicio' },
  skipCase: { en: 'Skip to the case', es: 'Saltar al caso' },
  skipAbout: { en: 'Skip to the answers', es: 'Saltar a las respuestas' },
  about: { en: 'About me', es: 'Sobre mí' },
  by: { en: 'By', es: 'Por' },
} satisfies Record<string, Text>;
