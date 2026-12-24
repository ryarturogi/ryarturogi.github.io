# ryarturogi.github.io

Personal site of Ricardo Guillen, Product / AI Engineer. The page opens on the source of his contact card in a live editor. The card beside it is real HTML on a 3D block, and the two colors in its CSS paint the whole site. Each piece of the R monogram marks a case study with a working demo, and the pieces go back together at the end.

Live at [ryarturogi.github.io](https://ryarturogi.github.io), in English and [Spanish](https://ryarturogi.github.io/es/).

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and builds the static site into `dist/` |
| `npm test` | Runs the browser tests against `dist/`, including accessibility and layout shift |
| `npm run cv` | Prints `/cv/en` and `/cv/es` to the PDFs in `public/cv/`. Build first, then build again |

## Where things are

| Path | Contents |
| --- | --- |
| `src/i18n/content.ts` | All copy, cases, jobs and links, in both languages |
| `src/live/source.ts` | The card's HTML and CSS, as the editor opens them |
| `src/live/` | The editor (CodeMirror), the card renderer and the page palette |
| `src/demos/` | The four interactive demos (React) |
| `src/scene/` | The 3D scene (Three.js) |
| `src/components/Home.astro` | The page |

## How the editor works

`src/live/card.ts` sanitizes the HTML with DOMPurify and renders it into a shadow root, so a visitor's code can't run scripts or restyle the page. It then reads back `--from`, `--to`, `--thickness` and the corner radius. `src/live/palette.ts` turns the two colors into a ground and a text color for every section, always at 4.5:1 contrast or better.

## How the scene works

One fixed canvas sits behind the page. The camera is set so that one world unit is one CSS pixel, so each piece follows an element in the document (`data-slot`, `data-stage`) and the CSS owns the layout. It draws only when something changes, and lowers its resolution before it drops frames.

Without a GPU, WebGL 2 or JavaScript, the page keeps all its content in a plain layout. With reduced motion, the pieces stay still. GitHub's runners have no GPU, so CI tests that plain layout; run `npm test` on your own machine to cover the 3D scene.

## Deploy

`.github/workflows/deploy.yml` builds, tests and publishes every push to `main`. It needs the repository's Pages source set to **GitHub Actions**.

The demos are recreations made for this site with invented data. They are not the products or the code of the companies named.
