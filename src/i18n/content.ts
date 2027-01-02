import type { CaseId } from '../live/palette';
import type { PartId } from '../scene/parts';

export type Lang = 'en' | 'es';
export type Text = Record<Lang, string>;

export const links = {
  email: 'r.arturogi@gmail.com',
  linkedin: 'https://www.linkedin.com/in/ryarturogi/',
  github: 'https://github.com/ryarturogi',
  x: 'https://x.com/ryarturogi',
  /** Set this to a Calendly or Cal.com URL and the "Book a call" row appears. */
  call: null as string | null,
};

export const ui = {
  title: { en: 'Ricardo Guillen, Web Platform Engineer in Santo Domingo', es: 'Ricardo Guillen, Web Platform Engineer en Santo Domingo' },
  description: {
    en: 'Web Platform Engineer in Santo Domingo. Seventeen case studies with demos you can operate: eight from companies in banking, healthcare, travel and commerce, and nine that I built alone.',
    es: 'Web Platform Engineer en Santo Domingo. Diecisiete casos con demos que puedes usar: ocho de empresas de banca, salud, viajes y comercio, y nueve que construí por mi cuenta.',
  },
  skip: { en: 'Skip to the work', es: 'Saltar al trabajo' },
  nav: { en: 'Main', es: 'Principal' },
  menu: { en: 'Menu', es: 'Menú' },
  /** Read out before the name on the corner tile. */
  openMap: { en: 'Open the menu:', es: 'Abrir el menú:' },
  mapHint: { en: 'Every piece is a case. Choose one and go through it.', es: 'Cada pieza es un caso. Elige una y atraviésala.' },
  close: { en: 'Close', es: 'Cerrar' },
  start: { en: 'Start', es: 'Inicio' },
  work: { en: 'Work', es: 'Trabajos' },
  projects: { en: 'Projects', es: 'Proyectos' },
  writing: { en: 'Writing', es: 'Artículos' },
  career: { en: 'Career', es: 'Trayectoria' },
  contact: { en: 'Get in touch', es: 'Escríbeme' },
  other: { en: 'Español', es: 'English' },
  headline: { en: 'My card is code. Edit it.', es: 'Mi tarjeta es código. Edítala.' },
  intro: {
    en: 'I’m a Web Platform Engineer at CarbonWeb, working from Santo Domingo on edge infrastructure, design systems and AI workflows.',
    es: 'Soy Web Platform Engineer en CarbonWeb. Desde Santo Domingo trabajo en infraestructura edge, design systems y flujos de trabajo con IA.',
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
  buildingWith: { en: 'I work with', es: 'Trabajo con' },
  visit: { en: 'Visit', es: 'Visitar' },
  writingTitle: { en: 'What I write', es: 'Lo que escribo' },
  writingIntro: {
    en: 'I publish Front-End Engineer Thoughts, a LinkedIn newsletter about frontend, AI tools and how teams hire.',
    es: 'Publico Front-End Engineer Thoughts, un boletín en LinkedIn sobre frontend, herramientas de IA y cómo contratan los equipos. Está en inglés.',
  },
  subscribe: { en: 'Read the newsletter', es: 'Leer el boletín' },
  earlier: { en: 'articles from 2022 and 2023', es: 'artículos de 2022 y 2023' },
  wordsTitle: { en: 'What people I worked with say', es: 'Qué dicen quienes trabajaron conmigo' },
  translated: { en: 'translated from Spanish', es: 'traducido del inglés' },
  minutes: { en: 'min read', es: 'min de lectura' },
  wordsMore: { en: 'All the recommendations, on LinkedIn', es: 'Todas las recomendaciones, en LinkedIn' },
  studies: { en: 'Certificates and studies', es: 'Certificados y estudios' },
  careerTitle: { en: 'Where I’ve worked', es: 'Dónde he trabajado' },
  careerIntro: {
    en: 'I started with WordPress in 2013 and moved into Vue, React and design systems. Now I build the platform the pages run on, with the same care for speed and precise interfaces.',
    es: 'Empecé con WordPress en 2013 y pasé a Vue, React y design systems. Ahora construyo la plataforma donde corren las páginas, con el mismo cuidado por la velocidad y la precisión de la interfaz.',
  },
  portrait: { en: 'Portrait of Ricardo Guillen', es: 'Retrato de Ricardo Guillen' },
  finaleTitle: { en: 'Let’s put the next one together.', es: 'Armemos el próximo.' },
  email: { en: 'Email', es: 'Correo' },
  copy: { en: 'Copy address', es: 'Copiar correo' },
  copied: { en: 'Copied', es: 'Copiado' },
  call: { en: 'Book a call', es: 'Agendar una llamada' },
  cv: { en: 'Download CV', es: 'Descargar CV' },
  notFound: { en: 'This part is missing.', es: 'Falta esta pieza.' },
  home: { en: 'Back to the home page', es: 'Volver al inicio' },
} satisfies Record<string, Text>;

/** Labels that need a name. */
export const seeCase = { en: (company: string) => `See the ${company} case`, es: (company: string) => `Ver el caso de ${company}` } satisfies Record<Lang, (company: string) => string>;

export interface Chapter { title: Text; text: Text }
/** A technical decision, as Ricardo told it. A row that he did not tell is left out. */
export interface Decision { title: Text; problem: Text; considered?: Text; why: Text; cost?: Text }
export const decisionLabels = {
  problem: { en: 'The problem', es: 'El problema' },
  considered: { en: 'What we considered', es: 'Qué consideramos' },
  why: { en: 'Why we chose it', es: 'Por qué lo elegimos' },
  consideredAlone: { en: 'What I considered', es: 'Qué consideré' },
  whyAlone: { en: 'Why I chose it', es: 'Por qué lo elegí' },
  cost: { en: 'What it cost', es: 'Qué costó' },
};
export interface Case {
  part: PartId;
  slug: CaseId;
  company: string;
  /** Left out when the product belongs to a client and is not public. */
  site?: string;
  /** Said instead of the address when the company's own site is gone. */
  siteLabel?: Text;
  /** Public pages about the product, beyond the company's home page. */
  sources: { label: Text; url: string }[];
  role: Text;
  /** Still working there. */
  current?: boolean;
  title: Text;
  body: Text;
  /** What the company or its product is, from its own public pages. */
  context: Text;
  tools: string;
  /** Set on the projects Ricardo built alone: what is real and what is invented in the demo. The companies share `ui.recreation`. */
  own?: Text;
  chapters: Chapter[];
  /** A case can tell more than one. */
  decisions?: Decision[];
}

export const cases: Case[] = [
  {
    part: 'arm',
    slug: 'carbonweb',
    company: 'CarbonWeb',
    site: 'https://www.carbonweb.co',
    sources: [{ label: { en: 'carbonapps.co', es: 'carbonapps.co' }, url: 'https://carbonapps.co' }],
    role: { en: 'Web Platform Engineer, at CarbonWeb since December 2025', es: 'Web Platform Engineer, en CarbonWeb desde diciembre de 2025' },
    current: true,
    title: { en: 'Pages that hold still while they load', es: 'Páginas que no saltan mientras cargan' },
    context: {
      en: 'CarbonWeb is a monday.com partner, and CarbonApps is its line of apps for that platform.',
      es: 'CarbonWeb es partner de monday.com, y CarbonApps es su línea de apps para esa plataforma.',
    },
    body: {
      en: 'I own the technical architecture behind both: the edge infrastructure, a shared design system that connects design and code, and agent workflows in Claude Code that take on long engineering tasks. I also lead the frontend of the two websites and look after their speed, accessibility and SEO.',
      es: 'Estoy a cargo de la arquitectura técnica de las dos: la infraestructura edge, un design system que une diseño y código, y flujos de agentes en Claude Code que resuelven tareas largas de ingeniería. También lidero el frontend de los dos sitios y cuido su velocidad, accesibilidad y SEO.',
    },
    tools: 'Cloudflare Workers, Astro, Claude Code, WordPress, Breakdance, Elementor',
    chapters: [
      {
        title: { en: 'Save the space before the image arrives', es: 'Guarda el espacio antes de que llegue la imagen' },
        text: {
          en: 'Both pages load the same content at the same speed. Only the second one knows how tall its banner and its image will be. Load them, change the width, and see where the pointer ends up.',
          es: 'Las dos páginas cargan lo mismo a la misma velocidad. Solo la segunda sabe qué altura tendrán su aviso y su imagen. Cárgalas, cambia el ancho y mira dónde termina el puntero.',
        },
      },
    ],
    decisions: [{
      title: {
        en: 'Why Astro on Cloudflare Workers',
        es: 'Por qué Astro sobre Cloudflare Workers',
      },
      problem: {
        en: 'Two brands, CarbonWeb and CarbonApps, needed one technical base.',
        es: 'Dos marcas, CarbonWeb y CarbonApps, necesitaban una misma base técnica.',
      },
      considered: {
        en: 'Staying on WordPress, with Breakdance and Elementor.',
        es: 'Seguir en WordPress, con Breakdance y Elementor.',
      },
      why: {
        en: 'I proposed Astro on Workers and the team agreed. Pages carry less JavaScript and are served close to the visitor. There is less to maintain, it costs less to run, and both brands build on the same pieces.',
        es: 'Propuse Astro sobre Workers y el equipo estuvo de acuerdo. Las páginas llevan menos JavaScript y se sirven cerca de quien las visita. Hay menos que mantener, operarlo cuesta menos y las dos marcas construyen con las mismas piezas.',
      },
      cost: {
        en: 'Editing is harder for people who don’t write code.',
        es: 'Editar es más difícil para quien no programa.',
      },
    }],
  },
  {
    part: 'crown',
    slug: 'moonrate',
    company: 'Moonrate',
    site: 'https://web.archive.org/web/20241128030403/https://www.moonrate.ai/en',
    siteLabel: { en: 'moonrate.ai as archived in 2024', es: 'moonrate.ai, archivado en 2024' },
    sources: [],
    role: { en: 'Senior Frontend Developer, November 2024 to March 2025', es: 'Senior Frontend Developer, noviembre de 2024 a marzo de 2025' },
    title: { en: 'A better rate, any night before check-in', es: 'Una tarifa mejor, cualquier noche antes del check-in' },
    context: {
      en: 'Moonrate was an AI travel agent from Stockholm. You shared a hotel booking and it kept looking for a better deal until check-in.',
      es: 'Moonrate era un agente de viajes con IA de Estocolmo. Compartías tu reserva de hotel y seguía buscando una oferta mejor hasta el check-in.',
    },
    body: {
      en: 'I was the only frontend developer in a core team of three. I built the whole interface from zero with the designer and the backend engineer, and defined how it read availability, rates and special offers from the API.',
      es: 'Fui el único frontend en un equipo base de tres personas. Construí toda la interfaz desde cero con quien diseñaba y quien llevaba el backend, y definí cómo leía de la API la disponibilidad, las tarifas y las ofertas.',
    },
    tools: 'TypeScript, React, Next.js',
    chapters: [
      {
        title: { en: 'Share the booking, then let the nights pass', es: 'Comparte la reserva y deja pasar las noches' },
        text: {
          en: 'The moon fills up as check-in gets closer. Here the monitor only moves the booking to a room that keeps everything you asked for, and it tells you why it skipped the cheaper ones.',
          es: 'La luna se llena a medida que se acerca el check-in. Aquí el monitor solo cambia la reserva a una habitación que conserve todo lo que pediste, y te dice por qué descartó las más baratas.',
        },
      },
    ],
  },
  {
    part: 'bend',
    slug: 'pcrecruiter',
    company: 'PCRecruiter',
    site: 'https://www.pcrecruiter.com',
    sources: [],
    role: { en: 'UI Developer at Main Sequence Technology, April 2023 to August 2024', es: 'UI Developer en Main Sequence Technology, abril de 2023 a agosto de 2024' },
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
    decisions: [{
      title: {
        en: 'Why the difference lives in tokens',
        es: 'Por qué la diferencia vive en los tokens',
      },
      problem: {
        en: 'PCR9 and PCR10 needed the same components with a different look.',
        es: 'PCR9 y PCR10 necesitaban los mismos componentes con otro estilo.',
      },
      considered: {
        en: 'Two separate components, or one base component with CSS on top for each version.',
        es: 'Dos componentes separados, o un componente base con CSS encima para cada versión.',
      },
      why: {
        en: 'We decided it as a team. A fix reached both versions at once, the tokens matched what design delivered, and moving from PCR9 to PCR10 got easier. We were also too few to maintain two sets of components.',
        es: 'Lo decidimos en equipo. Un arreglo llegaba a las dos versiones a la vez, los tokens correspondían con lo que entregaba diseño y era más fácil pasar de PCR9 a PCR10. Además, éramos pocos para mantener dos juegos de componentes.',
      },
      cost: {
        en: 'Some differences were in behavior, and those don’t fit in a token. Every change had to be checked in both versions, and it took work to agree on the names of the tokens.',
        es: 'Algunas diferencias eran de comportamiento, y esas no caben en un token. Había que revisar cada cambio en las dos versiones, y costó acordar los nombres de los tokens.',
      },
    }],
  },
  {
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
      en: 'Credicomer is a savings and credit institution in El Salvador. The agency Elaniin rebuilt its online banking in 16 months, replacing one large application with a new architecture.',
      es: 'Credicomer es una sociedad de ahorro y crédito de El Salvador. La agencia Elaniin reconstruyó su banca en línea en 16 meses y cambió una sola aplicación enorme por una arquitectura nueva.',
    },
    body: {
      en: 'As part of the agency, I led the frontend with a team of three junior developers: access and verification, accounts and movements, transfers and payments. I set up the project, its component structure and its tests, documented it in Storybook, and presented it to the client.',
      es: 'Desde la agencia lideré el frontend con un equipo de tres developers junior: acceso y verificación, cuentas y movimientos, transferencias y pagos. Preparé el proyecto, la estructura de componentes y las pruebas, lo documenté en Storybook y lo presenté al cliente.',
    },
    tools: 'Vue, Nuxt, Vuex, TypeScript, Tailwind CSS, Storybook, Jest',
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
      en: 'I worked on its conversational platform at the agency Elaniin. I defined the architecture of the chat’s components, integrated the SendBird SDK, and built the member sidebar and the actions menu. I also worked on the tool for designing conversation flows and on the component library behind its visual style.',
      es: 'Trabajé en su plataforma conversacional desde la agencia Elaniin. Definí la arquitectura de los componentes del chat, integré el SDK de SendBird y construí la barra de miembros y el menú de acciones. También trabajé en la herramienta para diseñar los flujos y en la librería de componentes detrás de su estilo visual.',
    },
    tools: 'Vue 3, Nuxt, React, Next.js, TypeScript, Tailwind CSS, SendBird, Jest',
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
    decisions: [{
      title: {
        en: 'Why the messaging runs on SendBird',
        es: 'Por qué los mensajes van por SendBird',
      },
      problem: {
        en: 'The conversational platform needed a chat inside the product.',
        es: 'La plataforma conversacional necesitaba un chat dentro del producto.',
      },
      considered: {
        en: 'SendBird’s UI Kit, which brings the chat’s interface already made.',
        es: 'El UI Kit de SendBird, que trae hecha la interfaz del chat.',
      },
      why: {
        en: 'We decided as a team to use SendBird’s SDK for the messages and our own components for the interface. We delivered sooner, reused the components, and could change the SDK later without redoing the interface.',
        es: 'Decidimos en equipo usar el SDK de SendBird para los mensajes y componentes propios para la interfaz. Así entregamos antes, reutilizamos los componentes y podíamos cambiar el SDK más adelante sin rehacer la interfaz.',
      },
    }],
  },
  {
    part: 'base',
    slug: 'mercandu',
    company: 'Mercandú',
    site: 'https://mercandu.com',
    sources: [{ label: { en: 'Elaniin’s case study', es: 'El caso contado por Elaniin' }, url: 'https://www.elaniin.com/work/mercandu' }],
    role: { en: 'Senior Frontend Developer at Elaniin, September to November 2022', es: 'Senior Frontend Developer en Elaniin, septiembre a noviembre de 2022' },
    title: { en: 'Local shops inside a regional store', es: 'Tiendas locales dentro de una tienda regional' },
    context: {
      en: 'Mercandú was an online marketplace for Central America with more than 500,000 products. Its site now says it is in transition.',
      es: 'Mercandú fue un marketplace para Centroamérica con más de 500,000 productos. Hoy su sitio dice que está en transición.',
    },
    body: {
      en: 'I worked on it at the agency Elaniin. I built the modules of the admin dashboard that manage local sellers, integrated the Mercandú Pay gateway into the checkout and the account pages, and trained sellers to use the platform.',
      es: 'Trabajé en él desde la agencia Elaniin. Construí los módulos del panel de administración para gestionar a los vendedores locales, integré la pasarela Mercandú Pay en el checkout y en las páginas de la cuenta, y capacité a los vendedores en el uso de la plataforma.',
    },
    tools: 'Vue, Nuxt, Tailwind CSS, Axios, Jest',
    chapters: [
      {
        title: { en: 'List it, sell it, ship it', es: 'Publica, vende y despacha' },
        text: {
          en: 'The seller’s panel and the store share the same stock. Change a price, sell the last one, or make the bank decline the card, and check that both sides agree.',
          es: 'El panel del vendedor y la tienda comparten el mismo inventario. Cambia un precio, vende la última unidad o haz que el banco rechace la tarjeta, y comprueba que los dos lados coinciden.',
        },
      },
    ],
  },
  {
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
      en: 'Over five years I moved it from WordPress to Nuxt and built its search and profiles, its landing page builder, its inquiry management, the payment of its plans, and part of the API in Node and MongoDB.',
      es: 'Durante cinco años lo migré de WordPress a Nuxt y construí la búsqueda y los perfiles, el editor de landings, la gestión de solicitudes, el pago de los planes y parte de la API en Node y MongoDB.',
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
      {
        title: { en: 'Pay for the plan', es: 'Pagar el plan' },
        text: {
          en: 'Contrata Plus was the plan for professionals, by the month or by the year. I built its selector and its card payment. The prices here are invented.',
          es: 'Contrata Plus era el plan para profesionales, por mes o por año. Construí su selector y el pago con tarjeta. Los precios aquí son inventados.',
        },
      },
    ],
    decisions: [{
      title: {
        en: 'Why it left WordPress for Nuxt',
        es: 'Por qué pasó de WordPress a Nuxt',
      },
      problem: {
        en: 'The WordPress site was slow and worked badly on phones. It depended on plugins and was hard to extend.',
        es: 'El sitio en WordPress era lento y funcionaba mal en el teléfono. Dependía de plugins y era difícil de ampliar.',
      },
      considered: {
        en: 'Improving the WordPress site, or using Vue without Nuxt.',
        es: 'Mejorar el sitio en WordPress, o usar Vue sin Nuxt.',
      },
      why: {
        en: 'We decided it as a team. We already knew Vue, and with Nuxt Google received each page already rendered on the server. Pages were faster, and search, profiles and landing pages could share components.',
        es: 'Lo decidimos en equipo. Ya sabíamos Vue, y con Nuxt Google recibía cada página ya armada en el servidor. Las páginas eran más rápidas, y la búsqueda, los perfiles y las landings podían compartir componentes.',
      },
      cost: {
        en: 'We lost the WordPress editor and had to build tools of our own.',
        es: 'Perdimos el editor de WordPress y tuvimos que construir herramientas propias.',
      },
    }],
  },
  {
    part: 'foot',
    slug: 'doble',
    company: 'Doble Group',
    site: 'https://doblegroup.com',
    sources: [],
    role: { en: 'WordPress Developer on contract, March 2013 to May 2016', es: 'WordPress Developer por contrato, marzo de 2013 a mayo de 2016' },
    title: { en: 'One message, from the inbox to the page', es: 'Un solo mensaje, del correo a la página' },
    context: {
      en: 'Doble Group implements Salesforce for companies in Latin America. I worked with its team in Miami.',
      es: 'Doble Group implementa Salesforce para empresas de Latinoamérica. Trabajé con su equipo de Miami.',
    },
    body: {
      en: 'I redesigned and built its website, made a landing page system so more people found it on Google, and designed the email templates for its campaigns.',
      es: 'Rediseñé y construí su sitio web, hice un sistema de landings para que más gente lo encontrara en Google y diseñé las plantillas de correo de sus campañas.',
    },
    tools: 'WordPress, HTML5, SEO',
    chapters: [
      {
        title: { en: 'Write it once', es: 'Escríbelo una vez' },
        text: {
          en: 'The email, the landing page and the Google result all use the same words. Edit them, then open the email in an inbox that blocks images or in one that ignores modern CSS.',
          es: 'El correo, la landing y el resultado de Google usan las mismas palabras. Edítalas y luego abre el correo en una bandeja que bloquea imágenes o en una que ignora el CSS moderno.',
        },
      },
    ],
  },
  {
    part: 'hook',
    slug: 'flightlog',
    company: 'Flight Log',
    sources: [],
    role: { en: 'Work for a client since July 2026, built alone with AI agents', es: 'Trabajo para un cliente desde julio de 2026, hecho por mí solo con agentes de IA' },
    current: true,
    title: { en: 'Log one flight, and four accounts agree', es: 'Registras un vuelo y cuadran cuatro cuentas' },
    context: {
      en: 'Flight Log is the system I am building for a flight school in the Dominican Republic, to replace a paper logbook and several spreadsheets.',
      es: 'Flight Log es el sistema que construyo para una escuela de aviación en República Dominicana, para reemplazar una bitácora de papel y varias hojas de cálculo.',
    },
    body: {
      en: 'An instructor writes a flight down once. In the same step, the student pays for the hours, the instructor earns them, and the airplane gets closer to its next inspection. If one of those fails, none of them is saved.',
      es: 'El instructor anota el vuelo una sola vez. En ese mismo paso, el estudiante paga las horas, el instructor las gana y el avión se acerca a su próxima inspección. Si algo de eso falla, no se guarda nada.',
    },
    tools: 'Astro, TypeScript, PostgreSQL, Cloudflare Workers, Tailwind CSS, Vitest',
    own: {
      en: 'Recreated for this site with invented people, airplanes, readings and prices. The airfields and the distances between them are real. It follows the design of the system, but it is not the system of the school or its data.',
      es: 'Recreado para este sitio con personas, aeronaves, lecturas y precios inventados. Los aeropuertos y sus distancias son reales. Sigue el diseño del sistema, pero no es el sistema de la escuela ni sus datos.',
    },
    chapters: [
      {
        title: { en: 'Two clocks in one airplane', es: 'Dos relojes en un avión' },
        text: {
          en: 'The Hobbs counts the hours that people pay for. The Tach counts the work of the engine. Choose where to fly. The blue marks show what the flight will take before you log it. Then void it.',
          es: 'El Hobbs cuenta las horas que se cobran. El Tach cuenta el trabajo del motor. Elige adónde volar. Lo azul muestra qué se llevará el vuelo antes de registrarlo. Después, anúlalo.',
        },
      },
      {
        title: { en: 'Every route on one map', es: 'Todas las rutas en un mapa' },
        text: {
          en: 'The routes in the logbook draw this map: the more flights, the thicker the line. Look at it from a satellite, from the cockpit or on a chart. One flight was saved without its route. Add it, and only the map changes.',
          es: 'Las rutas de la bitácora dibujan este mapa: a más vuelos, más gruesa la línea. Míralo desde un satélite, desde la cabina o en una carta. Un vuelo se guardó sin su ruta. Agrégala y solo cambia el mapa.',
        },
      },
      {
        title: { en: 'A screen that everyone can see', es: 'Una pantalla que todos pueden ver' },
        text: {
          en: 'The school can leave this page on a television: the airplanes, the flights of the day and what needs attention. It never shows a student’s name or balance. Log a flight in the first chart and it appears here.',
          es: 'La escuela puede dejar esta página en un televisor: las aeronaves, los vuelos del día y lo que requiere atención. Nunca muestra el nombre ni el saldo de un estudiante. Registra un vuelo en la primera carta y aparece aquí.',
        },
      },
    ],
    decisions: [{
      title: { en: 'Why a flight is voided and never edited', es: 'Por qué un vuelo se anula y nunca se edita' },
      problem: {
        en: 'An instructor can write down the wrong student or the wrong reading. By then the flight has charged someone, paid someone and added hours to an engine.',
        es: 'Un instructor puede anotar el estudiante o la lectura equivocada. Para entonces, el vuelo ya le cobró a alguien, le pagó a alguien y le sumó horas a un motor.',
      },
      why: {
        en: 'There is money and payroll behind every flight, so an edit would leave old charges that nobody can explain. The record also has to work as proof. The wrong flight stays, with who voided it and why, and the same step can save the one that replaces it. An instructor can do it on the same day. After that, only an administrator can. The route is the one exception: an administrator can correct it, because it moves no hours and no money.',
        es: 'Detrás de cada vuelo hay dinero y nómina, así que editarlo dejaría cobros viejos que nadie puede explicar. El registro también debe servir como prueba. El vuelo equivocado se queda, con quién lo anuló y por qué, y en el mismo paso se puede guardar el que lo reemplaza. El instructor puede hacerlo el mismo día. Después, solo un administrador. La ruta es la única excepción: un administrador puede corregirla, porque no mueve horas ni dinero.',
      },
    }, {
      title: { en: 'Why the cockpit is glass and has no knobs', es: 'Por qué la cabina es de vidrio y no tiene perillas' },
      problem: {
        en: 'The same readings have to work on a phone, a tablet, a computer and a screen at the school, by day and by night.',
        es: 'Las mismas lecturas deben funcionar en un teléfono, una tableta, una computadora y una pantalla en la escuela, de día y de noche.',
      },
      considered: {
        en: 'My first version copied a Garmin G1000, with keys, knobs and a screen that was always black. Its controls were rendered images.',
        es: 'Mi primera versión copiaba un Garmin G1000, con teclas, perillas y una pantalla siempre negra. Sus controles eran imágenes renderizadas.',
      },
      why: {
        en: 'The rendered parts weighed up to 850 KB and could not follow the size or the colors of a screen. The browser draws the glass, so it adapts to both. And an instrument only appears where there is a real reading.',
        es: 'Las piezas renderizadas pesaban hasta 850 KB y no podían seguir el tamaño ni los colores de cada pantalla. El vidrio lo dibuja el navegador, así que se adapta a los dos. Y un instrumento solo aparece donde hay una lectura real.',
      },
    }],
  },
  {
    part: 'crest',
    slug: 'amazonas',
    company: 'Amazonas RC',
    site: 'https://v0-motorcycle-club-os.vercel.app',
    sources: [],
    role: { en: 'Built for the club without charge, since April 2026, alone with AI agents', es: 'Hecho para el club sin cobrar, desde abril de 2026, por mí solo con agentes de IA' },
    current: true,
    title: { en: 'Everyone who left has to arrive', es: 'Todas las que salieron tienen que llegar' },
    context: {
      en: 'Amazonas RC is a women’s motorcycle club in the Dominican Republic, riding since 2007.',
      es: 'Amazonas RC es un club femenino de motos de República Dominicana, que rueda desde 2007.',
    },
    body: {
      en: 'I built its public site and the app that runs the club. The site opens in a dark garage, and its motorcycle is 3D that your browser draws. Inside, the app keeps the rides, the dues and the treasury, the new members, the votes, the workshop and the emergencies. The riders use it on a phone and the board on a computer, so each one has its own screens.',
      es: 'Construí su web pública y la app con la que se maneja el club. La web abre en un garaje a oscuras, y su moto es 3D que dibuja tu navegador. Por dentro, la app lleva las rodadas, las cuotas y la tesorería, los ingresos, las votaciones, el taller y las emergencias. Las socias la usan en el teléfono y la directiva en la computadora, así que cada una tiene sus propias pantallas.',
    },
    tools: 'Next.js, React, TypeScript, Three.js, PostgreSQL, Auth.js, Web Push, Leaflet',
    own: {
      en: 'The motorcycle is the one from the real site, lighter. The riders, the ride and the medical card are invented. The name and the crest belong to the club.',
      es: 'La moto es la del sitio real, más ligera. Las socias, la rodada y la ficha médica son inventadas. El nombre y el escudo son del club.',
    },
    chapters: [
      {
        title: { en: 'Turn the key', es: 'Dale a la llave' },
        text: {
          en: 'The sign, the chrome and the wet floor are drawn by your graphics card. The engine is not a recording either: the code places each explosion where a V-twin has it, and that is why it limps. Start it, give it gas and walk around it.',
          es: 'El letrero, el cromo y el piso mojado los dibuja tu tarjeta gráfica. El motor tampoco es una grabación: el código pone cada explosión donde la tiene un motor en V, y por eso cojea. Enciéndelo, dale gas y camina a su alrededor.',
        },
      },
      {
        title: { en: 'The roll call works without signal', es: 'La lista funciona sin señal' },
        text: {
          en: 'On the road, the ride captain marks who left and who arrived. Turn off the signal and keep marking: the phone keeps each mark and sends it later. A rider’s medical card opens for her companions only while that ride is on the road. For the board, it is always open.',
          es: 'En la carretera, la capitana de ruta marca quién salió y quién llegó. Quita la señal y sigue marcando: el teléfono guarda cada marca y la envía después. La ficha médica de una socia se abre para sus compañeras solo mientras esa rodada está en camino. Para la directiva, siempre.',
        },
      },
    ],
  },
  {
    part: 'brow',
    slug: 'picoduarte',
    company: 'Pico Duarte Trek',
    site: 'https://pico-duarte-trek.vercel.app',
    sources: [{ label: { en: 'The mountain in 3D', es: 'La montaña en 3D' }, url: 'https://pico-duarte-trek.vercel.app/es/explorar' }],
    role: { en: 'My own project since April 2026, built alone with AI agents', es: 'Proyecto propio desde abril de 2026, hecho por mí solo con agentes de IA' },
    current: true,
    title: { en: 'See the summit before the first step', es: 'Mira la cumbre antes del primer paso' },
    context: {
      en: 'Pico Duarte Trek is a website to plan the climb to the highest mountain in the Caribbean, in the Dominican Republic.',
      es: 'Pico Duarte Trek es un sitio para planear la subida a la montaña más alta del Caribe, en República Dominicana.',
    },
    body: {
      en: 'I designed and built all of it: a 3D map of the real mountain, eight routes, trip requests that need no account, and the screens where the team prepares each trip. It takes no bookings yet. You can explore the whole mountain today, and requests open later.',
      es: 'Lo diseñé y construí completo: un mapa en 3D de la montaña real, ocho rutas, solicitudes de viaje que no piden cuenta y las pantallas donde el equipo prepara cada salida. Todavía no toma reservas. Hoy puedes explorar la montaña entera, y las solicitudes abren más adelante.',
    },
    tools: 'Next.js, React, TypeScript, Three.js, PostgreSQL, Prisma, Gemini, Vitest',
    own: {
      en: 'The mountain is the one in the real project, cut to a single route. The prices are invented, and the buildings are recreations. It uses modified Copernicus Sentinel data from 2024, the Copernicus DEM (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA, all rights reserved), trails and rivers © OpenStreetMap contributors, and scans from Poly Haven.',
      es: 'La montaña es la del proyecto real, recortada a una sola ruta. Los precios son inventados y las casas son recreaciones. Usa datos Copernicus Sentinel modificados de 2024, el Copernicus DEM (© DLR e.V. 2010-2014 y © Airbus Defence and Space GmbH 2014-2018, provisto bajo COPERNICUS por la Unión Europea y la ESA, todos los derechos reservados), senderos y ríos © colaboradores de OpenStreetMap, y escaneos de Poly Haven.',
    },
    chapters: [
      {
        title: { en: 'Fly from the first house to the summit', es: 'Vuela de la primera casa a la cumbre' },
        text: {
          en: 'Satellites measured this relief, and nothing in it is made taller. Start the flight, drag along the climb to go anywhere, or go straight to the summit to see its rock, its flag and its bust up close.',
          es: 'Este relieve lo midieron satélites y nada en él está exagerado. Empieza el vuelo, arrastra sobre la subida para ir a cualquier punto, o ve directo a la cumbre a mirar de cerca su roca, su bandera y su busto.',
        },
      },
      {
        title: { en: 'Nobody climbs alone', es: 'Nadie sube solo' },
        text: {
          en: 'Every two hikers need a guide, a mule for the load and a mule for emergencies, and a fraction always rounds up. Change the group and the caravan forms, with the price of each part.',
          es: 'Cada dos caminantes necesitan un guía, una mula de carga y una mula de emergencia, y una fracción siempre sube al entero. Cambia el grupo y se forma la caravana, con el precio de cada parte.',
        },
      },
    ],
  },
  {
    part: 'side',
    slug: 'oconuco',
    company: 'Oconuco',
    site: 'https://oconuco.vercel.app',
    sources: [],
    role: { en: 'My own project since November 2025, built alone with AI agents', es: 'Proyecto propio desde noviembre de 2025, hecho por mí solo con agentes de IA' },
    current: true,
    title: { en: 'From the first question to a night in the mountains', es: 'De la primera pregunta a una noche en la montaña' },
    context: {
      en: 'Oconuco is an ecotourism farm in the mountains of San José de Ocoa, in the Dominican Republic.',
      es: 'Oconuco es una finca de ecoturismo en las montañas de San José de Ocoa, en República Dominicana.',
    },
    body: {
      en: 'I built its platform for people close to me: the site in two languages, the booking engine, the store, the blog, the community forum and the dashboard that runs them. Its home page is a day at the farm that plays as you scroll. Its menu is a paper card that you mark with a pencil. Tula, its AI assistant, listens or reads while it fills in the sheet of your visit, and the price on that sheet comes from code. And if you want a house of earth, you shape it in 3D and send it with your request.',
      es: 'Construí su plataforma para gente cercana: el sitio en dos idiomas, el motor de reservas, la tienda, el blog, el foro de la comunidad y el panel que lo administra todo. Su página de inicio es un día en la finca que avanza cuando bajas. Su menú es una carta de papel que marcas con lápiz. Tula, su asistente de IA, escucha o lee mientras llena la hoja de tu visita, y el precio de esa hoja lo pone el código. Y si quieres una casa de tierra, la armas en 3D y la envías con tu solicitud.',
    },
    tools: 'Next.js, TypeScript, Three.js, PostgreSQL, Prisma, Gemini, Tailwind CSS, Vitest, Playwright',
    own: {
      en: 'Recreated for this site with invented dishes, prices and bookings, half of the day, a shorter conversation and fewer choices for the house. The photos, the name and the logo belong to Oconuco.',
      es: 'Recreado para este sitio con platos, precios y reservas inventados, la mitad del día, una conversación más corta y menos opciones para la casa. Las fotos, el nombre y el logo son de Oconuco.',
    },
    chapters: [
      {
        title: { en: 'One day, from first light to the stars', es: 'Un día, desde la primera luz hasta las estrellas' },
        text: {
          en: 'Move the hour. The river runs, the clouds pass and the mist rises, but there is no video: each one is a photograph with a map of its depth, and the graphics card moves it. The sounds are made in your browser too.',
          es: 'Mueve la hora. El río corre, las nubes pasan y sube la neblina, pero no hay video: cada una es una foto con un mapa de su profundidad, y la tarjeta gráfica la mueve. Los sonidos también se crean en tu navegador.',
        },
      },
      {
        title: { en: 'A menu on paper, tied with raffia', es: 'Una carta de papel, atada con rafia' },
        text: {
          en: 'Untie it, turn its pages and mark dishes with the pencil. Then say how many nights and how many adults: the code spreads the dishes over the days. The mains take turns, a starter is served once, and the pig in the clay oven waits for a table of four.',
          es: 'Desátala, pasa sus páginas y marca los platos con el lápiz. Después di cuántas noches y cuántos adultos son: el código reparte los platos por día. Los platos fuertes se turnan, la entrada se sirve una vez y el lechón al horno de barro espera una mesa de cuatro.',
        },
      },
      {
        title: { en: 'Your visit, on one sheet of paper', es: 'Tu visita, en una hoja de papel' },
        text: {
          en: 'Tell Tula the days and the people in your own words, or fill in the sheet by hand. Fixed rules read the sentence and set the price, never the AI. A night has room for 30 people, so the calendar closes days as your group grows. And the guided hike waits for a group of three.',
          es: 'Dile a Tula los días y las personas con tus palabras, o llena la hoja a mano. Reglas fijas leen la frase y ponen el precio, nunca la IA. En una noche caben 30 personas, así que el calendario cierra días cuando tu grupo crece. Y la caminata guiada espera un grupo de tres.',
        },
      },
      {
        title: { en: 'The last 14 kilometres', es: 'Los últimos 14 kilómetros' },
        text: {
          en: 'Visitors asked the same thing: how long does it take, and can my car do it? Choose where you leave from, then drive the climb from Rancho Arriba. The asphalt ends at kilometre 3.5, and from there it takes a 4x4. On the real site the same road is a 3D map.',
          es: 'Los visitantes preguntan lo mismo: cuánto se tarda y si su carro llega. Elige de dónde sales y luego recorre la subida desde Rancho Arriba. El asfalto termina en el kilómetro 3.5, y desde ahí hace falta un 4x4. En el sitio real, ese mismo camino es un mapa en 3D.',
        },
      },
      {
        title: { en: 'A house that rises from the earth, and opens its door', es: 'Una casa que sale de la tierra y te abre la puerta' },
        text: {
          en: 'The farm also builds with earth. Choose a shape, the walls and a landscape, and raise the house from its first stones to its first night. Then go inside, walk through its rooms, change the furniture and turn on the night. It is not a video: your browser lays every piece. The last button opens your design on the real site, ready to be requested.',
          es: 'La finca también construye con tierra. Elige la forma, las paredes y el paisaje, y levanta la casa desde las primeras piedras hasta su primera noche. Después entra, camina por sus cuartos, cambia los muebles y haz de noche. No es un video: tu navegador pone cada pieza. El último botón abre tu diseño en el sitio real, listo para pedirlo.',
        },
      },
    ],
  },
  {
    part: 'back',
    slug: 'moodoo',
    company: 'Moodoo',
    site: 'https://moodoo.vercel.app',
    sources: [],
    role: { en: 'My own project since September 2024, built alone with AI agents', es: 'Proyecto propio desde septiembre de 2024, hecho por mí solo con agentes de IA' },
    current: true,
    title: { en: 'Set the mood, and the next hour follows', es: 'Elige el ánimo y la próxima hora lo sigue' },
    context: {
      en: 'Moodoo makes playlists from a mood, an activity or a chat, and plays them in the browser.',
      es: 'Moodoo crea playlists a partir de un ánimo, una actividad o una conversación, y las toca en el navegador.',
    },
    body: {
      en: 'I designed and built all of it: the sign-in, the chat assistant, the player, and the layer that talks to five music services. Its name is its logo, and the last two letters are a switch: turn it on and a real hour begins, with the time at which each song starts. Its assistant finds songs and changes a playlist only when you ask, and you can undo what it changed.',
      es: 'Lo diseñé y construí completo: el acceso, el asistente de chat, el reproductor y la capa que habla con cinco servicios de música. Su nombre es su logo, y las dos últimas letras son un interruptor: enciéndelo y empieza una hora real, con el momento en que entra cada canción. Su asistente busca canciones y solo cambia una playlist si se lo pides, y puedes deshacer lo que cambió.',
    },
    tools: 'Next.js, React, TypeScript, Gemini, Vercel AI SDK, PostgreSQL, Prisma, Vitest',
    own: {
      en: 'Recreated for this site with invented songs, which your browser plays by itself. Nothing here connects to the music services. Their names belong to them.',
      es: 'Recreado para este sitio con canciones inventadas, que tu navegador toca por su cuenta. Nada aquí se conecta con los servicios de música. Sus nombres les pertenecen.',
    },
    chapters: [
      {
        title: { en: 'Turn the name on', es: 'Enciende el nombre' },
        text: {
          en: 'Pick a mood, turn on the switch and the hour starts. Then change the music service: the songs stay, and only what that service allows is different. YouTube also limits how many searches an app can make in a day. When there are none left, the hour fills up from a list of about 13,700 songs that Moodoo keeps.',
          es: 'Elige un ánimo, enciende el interruptor y empieza la hora. Luego cambia el servicio de música: las canciones se quedan y solo cambia lo que ese servicio permite. YouTube también limita cuántas búsquedas puede hacer una app al día. Cuando no queda ninguna, la hora se completa con una lista de unas 13,700 canciones que Moodoo guarda.',
        },
      },
      {
        title: { en: 'A song inside a place without an end', es: 'Una canción en un lugar sin fin' },
        text: {
          en: 'While a song plays, the app can put its video inside a kaleidoscope. The kind of music decides what lies between the mirrors, the video gives the colors, and the energy decides the points of the star. Eight more places have no mirrors: their drawing repeats inside itself and you never stop falling into it. Four of them are here. Play the song and move the energy.',
          es: 'Mientras suena una canción, la app puede poner su video dentro de un caleidoscopio. El tipo de música decide qué hay entre los espejos, el video da los colores y la energía decide las puntas de la estrella. Otros ocho lugares no tienen espejos: su dibujo se repite dentro de sí mismo y nunca terminas de caer en él. Aquí hay cuatro. Toca la canción y mueve la energía.',
        },
      },
    ],
    decisions: [{
      title: { en: 'Why five services sit behind one interface', es: 'Por qué hay cinco servicios detrás de una sola interfaz' },
      problem: {
        en: 'Moodoo only worked with Spotify. Sign-in, search and playback all depended on it.',
        es: 'Moodoo solo funcionaba con Spotify. El acceso, la búsqueda y la reproducción dependían de él.',
      },
      considered: {
        en: 'Building the shared layer with one new service first, or the shared layer alone. Tidal and SoundCloud were also on the list.',
        es: 'Hacer primero la capa común con un solo servicio nuevo, o la capa sola. Tidal y SoundCloud también estaban en la lista.',
      },
      why: {
        en: 'The app must not depend on Spotify alone. You sign in with Google and then connect the service you already use. The rest of the code only knows one kind of song, so I built the five at once.',
        es: 'La app no debe depender solo de Spotify. Entras con Google y luego conectas el servicio que ya usas. El resto del código solo conoce un tipo de canción, así que construí los cinco a la vez.',
      },
      cost: {
        en: 'The five are not equal. Deezer only plays 30-second previews, Amazon Music only opens links, and each service needs its own setup.',
        es: 'Los cinco no son iguales. Deezer solo toca fragmentos de 30 segundos, Amazon Music solo abre enlaces y cada servicio necesita su propia configuración.',
      },
    }],
  },
  {
    part: 'bowl',
    slug: 'sierrecity',
    company: 'Sierrecity',
    site: 'https://sierrecity.vercel.app',
    sources: [],
    role: { en: 'My own proposal, from December 2026, built alone with AI agents', es: 'Propuesta propia, de diciembre de 2026, hecha por mí solo con agentes de IA' },
    current: true,
    title: { en: 'A climb that starts at sunset and ends under the stars', es: 'Una subida que empieza al atardecer y termina bajo las estrellas' },
    context: {
      en: 'Sierrecity is a mountain farm in San José de las Matas, in the Dominican Republic. You get there on foot, by mule, by motorcycle or in a 4x4.',
      es: 'Sierrecity es una finca de montaña en San José de las Matas, en República Dominicana. Se llega a pie, en mulo, en moto o en 4x4.',
    },
    body: {
      en: 'This is a proposal: a website that you can walk through, with example prices and dates. Its home page is the trail itself, over the real shape of the mountain, and night falls as you climb. Each part of the farm is a tarot card that I drew with code. The moon on the page is the one over the farm tonight, and the page knows which nights of 2027 are dark enough for the meteor showers.',
      es: 'Es una propuesta: una web que se puede recorrer, con precios y fechas de ejemplo. Su portada es el camino mismo, sobre la forma real de la montaña, y anochece mientras subes. Cada parte de la finca es una carta de tarot que dibujé con código. La luna de la página es la que hay esta noche sobre la finca, y la web sabe qué noches de 2027 estarán lo bastante oscuras para las lluvias de estrellas.',
    },
    tools: 'Next.js, React, TypeScript, Canvas, WebGL 2, Leaflet, Tailwind CSS, Vitest',
    own: {
      en: 'Recreated for this site with fewer cards and an approximate trail: its line, and the distance of two of its stops, are mine. The proposal is mine too, and the name belongs to the farm. Relief: Terrain Tiles (Mapzen, SRTM). Forest: Sentinel-2 cloudless by EOX, with modified Copernicus data from 2016.',
      es: 'Recreado para este sitio con menos cartas y un camino aproximado: su trazo y la distancia de dos paradas son míos. La propuesta también es mía y el nombre es de la finca. Relieve: Terrain Tiles (Mapzen, SRTM). Bosque: Sentinel-2 cloudless, de EOX, con datos Copernicus modificados de 2016.',
    },
    chapters: [
      {
        title: { en: 'Night falls on the way up', es: 'Anochece por el camino' },
        text: {
          en: 'Move the climber along the trail. The sun leaves the valley first, the lamp comes on, and the moon that rises has the shape it has tonight.',
          es: 'Mueve al caminante por el trillo. El sol deja primero el valle, se enciende la lámpara y la luna que sale tiene la forma que tiene esta noche.',
        },
      },
      {
        title: { en: 'The mountain picks your card', es: 'El monte escoge tu carta' },
        text: {
          en: 'Each card is a page of the site. Draw one, or give your date of birth and let the sky of that day choose: the code works out where the Sun, the Moon and the planets were, and the element that weighs the most decides. Your date never leaves this page.',
          es: 'Cada carta es una página de la web. Saca una, o pon tu fecha de nacimiento y deja que escoja el cielo de ese día: el código calcula dónde estaban el Sol, la Luna y los planetas, y decide el elemento que más pesa. Tu fecha no sale de esta página.',
        },
      },
    ],
  },
  {
    part: 'keel',
    slug: 'vitalcheck',
    company: 'VitalCheck',
    sources: [{ label: { en: 'The code on GitHub', es: 'El código en GitHub' }, url: 'https://github.com/ryarturogi/verificador-sintomas-ai' }],
    role: { en: 'My own project since October 2025, rebuilt in January 2027 with AI agents', es: 'Proyecto propio desde octubre de 2025, rehecho en enero de 2027 con agentes de IA' },
    current: true,
    title: { en: 'It says how soon, never what you have', es: 'Te dice cuándo ir, nunca qué tienes' },
    context: {
      en: 'VitalCheck tells someone in the Dominican Republic or Colombia how soon to see a doctor. It is a pilot: no doctor has approved its content yet, so it is not open to the public.',
      es: 'VitalCheck orienta a una persona en República Dominicana o Colombia sobre con qué urgencia ir al médico. Es un piloto: ningún médico ha aprobado todavía su contenido, así que no está abierto al público.',
    },
    body: {
      en: 'The first version was a chat in which an AI answered. I rebuilt it around fixed rules that run in the browser, without an account and without keeping what anyone writes. The answer is one of four: an emergency, today, in two or three days, or at home. It looks like the printed health booklets of the countryside: few inks, large letters and one question at a time.',
      es: 'La primera versión era un chat en el que respondía una IA. La rehíce alrededor de reglas fijas que corren en el navegador, sin cuenta y sin guardar lo que nadie escribe. La respuesta es una de cuatro: emergencia, hoy, en dos o tres días, o en casa. Se ve como las cartillas de salud que se imprimían para el campo: pocas tintas, letras grandes y una pregunta a la vez.',
    },
    tools: 'Next.js, React, TypeScript, Tailwind CSS, Zod, Vitest, Playwright',
    own: {
      en: 'A demonstration with three invented people and a few of the rules. It is not medical advice and must not be used to decide about your health. If it is an emergency, call 911 or your local number.',
      es: 'Una demostración con tres personas inventadas y algunas de las reglas. No es consejo médico y no sirve para decidir sobre tu salud. Si es una emergencia, llama al 911 o al número de tu país.',
    },
    chapters: [
      {
        title: { en: 'The AI can raise the alarm, never lower it', es: 'La IA puede subir la alarma, nunca bajarla' },
        text: {
          en: 'Choose a person and change what they feel. The rules decide first. Then choose what an AI would say: if it sees more urgency, the answer goes up. If it sees less, nothing changes. And if it does not reply, nobody is told to stay at home.',
          es: 'Elige a una persona y cambia lo que siente. Las reglas deciden primero. Después elige qué diría una IA: si ve más urgencia, la respuesta sube. Si ve menos, no cambia nada. Y si no contesta, a nadie se le dice que se quede en casa.',
        },
      },
    ],
  },
  {
    part: 'bar',
    slug: 'libraries',
    company: 'ts-utilities',
    site: 'https://www.npmjs.com/package/ts-string-utilities',
    siteLabel: { en: 'ts-string-utilities', es: 'ts-string-utilities' },
    sources: [
      { label: { en: 'ts-array-utilities', es: 'ts-array-utilities' }, url: 'https://www.npmjs.com/package/ts-array-utilities' },
      { label: { en: 'ts-object-utilities', es: 'ts-object-utilities' }, url: 'https://www.npmjs.com/package/ts-object-utilities' },
      { label: { en: 'The code on GitHub', es: 'El código en GitHub' }, url: 'https://github.com/ryarturogi?tab=repositories&q=utils' },
    ],
    role: { en: 'My own open source, on GitHub since 2022', es: 'Código abierto propio, en GitHub desde 2022' },
    current: true,
    title: { en: 'Small functions, safe with real data', es: 'Funciones pequeñas, a salvo con datos reales' },
    context: {
      en: 'Three TypeScript packages on npm, for strings, arrays and objects.',
      es: 'Tres paquetes de TypeScript en npm, para textos, arrays y objetos.',
    },
    body: {
      en: 'I rewrote them in December 2026 with AI agents. The types are exact, nothing you pass in is changed, and they have no dependencies. GitHub publishes every version with a signature that npm can check.',
      es: 'Los reescribí en diciembre de 2026 con agentes de IA. Los tipos son exactos, nada de lo que pasas cambia y no tienen dependencias. GitHub publica cada versión con una firma que npm puede comprobar.',
    },
    tools: 'TypeScript, Vitest, Biome, GitHub Actions',
    own: {
      en: 'Nothing is recreated here. This page installs the three packages from npm, and your browser runs them.',
      es: 'Aquí nada es una recreación. Esta página instala los tres paquetes desde npm y tu navegador los ejecuta.',
    },
    chapters: [
      {
        title: { en: 'Same contents, two ways to ship them', es: 'El mismo contenido, dos formas de enviarlo' },
        text: {
          en: 'On one side, the line of code most of us would write. On the other, the library. Change the contents and see what arrives damaged.',
          es: 'De un lado, la línea de código que casi todos escribiríamos. Del otro, la librería. Cambia el contenido y mira qué llega dañado.',
        },
      },
    ],
  },
  {
    part: 'tongue',
    slug: 'stockpulse',
    company: 'StockPulse',
    site: 'https://stock-pulse-theta.vercel.app',
    sources: [{ label: { en: 'The code on GitHub', es: 'El código en GitHub' }, url: 'https://github.com/ryarturogi/stock-pulse' }],
    role: { en: 'My own open source since September 2025, built with AI agents', es: 'Código abierto propio desde septiembre de 2025, hecho con agentes de IA' },
    current: true,
    title: { en: 'A price crosses your line, and the sun rises', es: 'El precio cruza tu línea y sale el sol' },
    context: {
      en: 'StockPulse tells you when a stock price crosses a line you drew.',
      es: 'StockPulse te avisa cuando el precio de una acción cruza una línea que dibujaste.',
    },
    body: {
      en: 'It shows the market as a space film that never existed, with four scenes in four eras, lit by the price. It also has a demo market that never stops, real prices from Finnhub, and a plain view for people who only want the list.',
      es: 'Muestra el mercado como una película espacial que nunca existió, con cuatro escenas en cuatro épocas, iluminadas por el precio. También tiene un mercado de prueba que nunca para, precios reales de Finnhub y una vista sencilla para quien solo quiere la lista.',
    },
    tools: 'Next.js, React, TypeScript, WebGL 2, Blender, Vitest, Playwright',
    own: {
      en: 'One scene of the real project, with an invented company and invented prices. It is not financial advice.',
      es: 'Una escena del proyecto real, con una empresa y precios inventados. No es consejo financiero.',
    },
    chapters: [
      {
        title: { en: 'Light adds up', es: 'La luz se suma' },
        text: {
          en: 'Blender photographed this cabin once for each group of lamps. Your graphics card adds those photographs, so the room can be lit again at any moment. Move your line, let the price run, and wait for it to cross.',
          es: 'Blender fotografió esta cabina una vez por cada grupo de luces. Tu tarjeta gráfica suma esas fotos, y así la sala se puede volver a iluminar en cualquier momento. Mueve tu línea, deja correr el precio y espera a que la cruce.',
        },
      },
    ],
  },
];

/** Jobs and projects are different things, so the page keeps them apart: the jobs are the R and the projects are the G. */
export const groups = {
  work: {
    name: ui.work,
    text: { en: 'What I’ve built at my jobs, for eight companies. Together they make the R.', es: 'Lo que he construido en mis empleos, para ocho empresas. Juntas forman la R.' },
    cases: cases.filter((item) => !item.own),
  },
  projects: {
    name: ui.projects,
    text: { en: 'What I’ve built alone: seven projects of my own, one for a client and one for a club. Together they make the G.', es: 'Lo que he construido yo solo: siete proyectos propios, uno para un cliente y uno para un club. Juntos forman la G.' },
    cases: cases.filter((item) => item.own),
  },
};
export type GroupId = keyof typeof groups;

export interface Job {
  company: string;
  role: string;
  when: Text;
  text: Text;
  points: Record<Lang, string[]>;
  /** The case studies about this job, further up the page. */
  cases: CaseId[];
}

export const jobs: Job[] = [
  {
    company: 'CarbonWeb',
    role: 'Web Platform Engineer',
    when: { en: 'Dec 2025 to now', es: 'Dic 2025 a hoy' },
    text: { en: 'The platform, infrastructure and design foundations behind CarbonWeb and CarbonApps.', es: 'La plataforma, la infraestructura y la base de diseño de CarbonWeb y CarbonApps.' },
    points: {
      en: ['Own the technical architecture behind CarbonWeb and CarbonApps, on Cloudflare Workers and Astro.', 'Build a shared design system that connects design and code.', 'Build agent workflows with Claude Code that automate multi-step engineering work.', 'Lead the frontend of both websites, also in WordPress, Breakdance and Elementor, with strict Core Web Vitals, accessibility and SEO.'],
      es: ['Estoy a cargo de la arquitectura técnica de CarbonWeb y CarbonApps, sobre Cloudflare Workers y Astro.', 'Construyo un design system compartido que une diseño y código.', 'Construyo flujos de agentes con Claude Code que automatizan trabajo de ingeniería de varios pasos.', 'Lidero el frontend de los dos sitios, también en WordPress, Breakdance y Elementor, con Core Web Vitals, accesibilidad y SEO estrictos.'],
    },
    cases: ['carbonweb'],
  },
  {
    company: 'Moonrate.ai',
    role: 'Senior Frontend Developer',
    when: { en: 'Nov 2024 to Mar 2025', es: 'Nov 2024 a mar 2025' },
    text: { en: 'The whole interface of an AI travel agent, in a core team of three.', es: 'Toda la interfaz de un agente de viajes con IA, en un equipo base de tres personas.' },
    points: {
      en: ['Only frontend developer in a core team of three, responsible for the client from architecture to release.', 'Built the interface of the AI travel agent from zero with the designer and the backend engineer.', 'Defined how the client used the API to show hotel availability, rates and special offers in real time.'],
      es: ['Único frontend en un equipo base de tres personas, a cargo del cliente desde la arquitectura hasta la entrega.', 'Construí desde cero la interfaz del agente de viajes con IA junto a diseño y backend.', 'Definí cómo el cliente usaba la API para mostrar disponibilidad, tarifas y ofertas de hoteles en tiempo real.'],
    },
    cases: ['moonrate'],
  },
  {
    company: 'PCRecruiter',
    role: 'UI Developer',
    when: { en: 'Apr 2023 to Aug 2024', es: 'Abr 2023 a ago 2024' },
    text: { en: 'Components, design system and Storybook at Main Sequence Technology.', es: 'Componentes, design system y Storybook en Main Sequence Technology.' },
    points: {
      en: ['Led the design and build of UI components and maintained the PCRecruiter design system.', 'Made one component serve PCR9 and PCR10, with shared tokens and themes, and documented both in Storybook.', 'Moved old screens to React.', 'Aligned design specifications with product across teams, and ran end-to-end tests on the components.'],
      es: ['Lideré el diseño y la construcción de componentes y mantuve el design system de PCRecruiter.', 'Hice que un mismo componente sirviera a PCR9 y PCR10, con tokens y temas compartidos, y documenté ambos en Storybook.', 'Pasé pantallas antiguas a React.', 'Alineé las especificaciones de diseño con producto entre equipos y ejecuté pruebas end-to-end de los componentes.'],
    },
    cases: ['pcrecruiter'],
  },
  {
    company: 'Elaniin',
    role: 'Senior Frontend Developer',
    when: { en: 'Jan 2021 to Dec 2022', es: 'Ene 2021 a dic 2022' },
    text: { en: 'At this agency I worked on Credicomer, AlayaCare and Mercandú, a financial reporting app and an e-commerce module, and led 4 to 6 junior developers.', es: 'En esta agencia trabajé en Credicomer, AlayaCare y Mercandú, una app de reportes financieros y un módulo de e-commerce, y lideré entre 4 y 6 developers junior.' },
    points: {
      en: ['Led the frontend of Credicomer’s digital banking with three junior developers: access and verification, accounts, transfers and payments.', 'Defined the component architecture of AlayaCare’s chat, integrated the SendBird SDK, and built the tool that designs conversation flows.', 'Built the local seller modules of Mercandú’s admin dashboard, integrated the Mercandú Pay gateway into its checkout and account pages, and worked on a simpler deployment process.', 'Improved the data visualization and usability of a financial reporting app, and built part of a new module for an e-commerce site.', 'Set frontend standards for Vue, Nuxt and React based on Airbnb’s style guide, and led a team of 4 to 6 junior developers.'],
      es: ['Lideré el frontend de la banca digital de Credicomer con tres developers junior: acceso y verificación, cuentas, transferencias y pagos.', 'Definí la arquitectura de componentes del chat de AlayaCare, integré el SDK de SendBird y construí la herramienta que diseña los flujos de conversación.', 'Construí los módulos de vendedores locales del panel de Mercandú, integré la pasarela Mercandú Pay en su checkout y en las páginas de la cuenta, y trabajé en simplificar los despliegues.', 'Mejoré la visualización de datos y la usabilidad de una app de reportes financieros, y construí parte de un módulo nuevo para un e-commerce.', 'Definí estándares de frontend para Vue, Nuxt y React a partir de la guía de estilo de Airbnb, y lideré un equipo de entre 4 y 6 developers junior.'],
    },
    cases: ['credicomer', 'alayacare', 'mercandu'],
  },
  {
    company: 'Contrata.com',
    role: 'Frontend Developer',
    when: { en: 'Feb 2016 to Jan 2021', es: 'Feb 2016 a ene 2021' },
    text: { en: 'WordPress to Nuxt, a landing page builder, inquiry management and plan payments.', es: 'De WordPress a Nuxt, editor de landings, gestión de solicitudes y pago de planes.' },
    points: {
      en: ['Led the move of the site from WordPress to Vue and Nuxt, keeping its addresses and content.', 'Built the search and the professional profiles, a landing page builder and an inquiry management system.', 'Built the plan selector and card payment of Contrata Plus, and part of the API in Node and MongoDB.'],
      es: ['Lideré la migración del sitio de WordPress a Vue y Nuxt, conservando sus direcciones y su contenido.', 'Construí la búsqueda y los perfiles de profesionales, un editor de landings y un sistema de gestión de solicitudes.', 'Construí el selector de planes y el pago con tarjeta de Contrata Plus, y parte de la API en Node y MongoDB.'],
    },
    cases: ['contrata'],
  },
  {
    company: 'Doble Group',
    role: 'WordPress Developer',
    when: { en: 'Mar 2013 to May 2016', es: 'Mar 2013 a may 2016' },
    text: { en: 'Website redesign, a landing page system and email templates.', es: 'Rediseño del sitio, sistema de landings y plantillas de correo.' },
    points: {
      en: ['Redesigned and built the company website.', 'Built a landing page system for SEO, and email templates for marketing campaigns.'],
      es: ['Rediseñé y construí el sitio de la empresa.', 'Construí un sistema de landings para SEO y plantillas de correo para campañas.'],
    },
    cases: ['doble'],
  },
];
