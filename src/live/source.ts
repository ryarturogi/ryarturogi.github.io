import type { Lang } from '../i18n/content';

/** What the title said before; the editor corrects it in front of the visitor. */
export const OLD_TITLE = 'Front-End Engineer';
export const TITLE = 'Web Platform Engineer';

const text = {
  en: {
    motto: 'Expert in TypeScript, React, TailwindCSS, Storybook, and Design Systems',
    story: 'My story',
    first: '10+ years engineering web applications, from WordPress to edge platforms and AI workflows.',
    second: 'I mentor developers and work with global teams, in multinational companies and in startups.',
    skills: 'Skills',
    web: 'Web Development:',
    data: 'Databases:',
    portrait: 'Ricardo Guillen',
  },
  es: {
    motto: 'Experto en TypeScript, React, TailwindCSS, Storybook y Design Systems',
    story: 'Mi historia',
    first: 'Más de 10 años construyendo aplicaciones web, de WordPress a plataformas edge y flujos con IA.',
    second: 'Soy mentor de developers y trabajo con equipos globales, en multinacionales y en startups.',
    skills: 'Habilidades',
    web: 'Desarrollo web:',
    data: 'Bases de datos:',
    portrait: 'Ricardo Guillen',
  },
};

export function cardHtml(lang: Lang): string {
  const t = text[lang];
  return `<!-- ::Ricardo Guillen, Contact Card:: -->
<div class="contact-card">
  <section class="contact-card__header">
    <img class="avatar" src="/avatar.webp" alt="${t.portrait}" />
    <h2 class="name">Ricardo Guillen I.</h2>
    <p class="title">${TITLE}</p>
    <p class="motto">"${t.motto}"</p>

    <div class="social-networks">
      <a href="https://linkedin.com/in/ryarturogi" aria-label="LinkedIn">
        <img src="/icons/linkedin-in.svg" alt="" />
      </a>
      <a href="https://x.com/ryarturogi" aria-label="X">
        <img src="/icons/x.svg" alt="" />
      </a>
      <a href="https://github.com/ryarturogi" aria-label="GitHub">
        <img src="/icons/github.svg" alt="" />
      </a>
    </div>
  </section>

  <div class="contact-card__content">
    <section class="about">
      <h3>${t.story}</h3>
      <p>${t.first}</p>
      <p>${t.second}</p>
    </section>

    <section class="skills">
      <h3>${t.skills}</h3>
      <p><strong>${t.web}</strong> Astro, Cloudflare Workers, React, Next.js, Vue.js, Nuxt.js, Node.js</p>
      <p><strong>${t.data}</strong> MongoDB, MySQL, PostgreSQL, GraphQL, Supabase</p>
    </section>
  </div>
</div>
`;
}

export const cardCss = `:root {
  --from: #1FC98A;
  --to: #04332B;
  --radius: 32px;
  --thickness: 40px;
}

/* Contact Card Wrapper */
.contact-card {
  width: 340px;
  overflow: hidden;
  border-radius: var(--radius);
  background-color: #fff;
  font-family: Montserrat, sans-serif;
}

/* Card Header Section */
.contact-card__header {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 20px 26px;
  color: #fff;
  text-align: center;
  background-image: linear-gradient(
    190deg, var(--from) 6%, var(--to) 78%
  );
}

/* Avatar */
.avatar {
  width: 84px;
  height: 84px;
  margin-bottom: 14px;
  border-radius: 50%;
  object-fit: cover;
  box-shadow: 0 4px 12px rgb(0 0 0 / .5);
}

/* Name, Title, Motto */
.name { font-size: 25px; font-weight: 700; line-height: 1.2; }
.title { margin: 4px 0 10px; font-size: 15px; font-weight: 600; }
.motto { font-size: 13px; font-style: italic; line-height: 1.45; }

/* Social Networks */
.social-networks { display: flex; gap: 8px; margin-top: 14px; }
.social-networks a { padding: 6px; transition: transform .3s ease; }
.social-networks a:hover { transform: scale(1.2); }
.social-networks img { display: block; width: 20px; height: 20px; }

/* Content Section */
.contact-card__content {
  display: grid;
  gap: 16px;
  padding: 22px 24px 28px;
  color: #333;
  font-size: 13px;
  line-height: 1.5;
}
.contact-card__content h3 { font-size: 15px; font-weight: 700; }
.contact-card__content p { margin-top: 5px; }
`;

/** Rules the visitor doesn't see: a reset, and the outline of the element under the cursor. */
export const cardBase = `
:host { display: block; }
*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
a { color: inherit; } a:focus-visible { outline: 3px solid #fff; outline-offset: 1px; border-radius: 4px; }
[data-root] { width: max-content; }
[data-live] { outline: 2px solid #ff4f9a !important; outline-offset: -2px; }
`;

export const scoped = (css: string) => css.replace(/:root/g, ':host');
