<div align="center">

<a href="https://ryarturogi.github.io">
  <img src="docs/images/editor.webp" width="100%" alt="The home page: a code editor on the left and a 3D contact card on the right. As two colors change in the CSS, the card and the whole page change with them." />
</a>

# My card is code. Edit it.

The personal site of **Ricardo Guillen**, Product / AI Engineer in Santo Domingo.

**[Open the site](https://ryarturogi.github.io)** · [En español](https://ryarturogi.github.io/es/) · [CV](https://ryarturogi.github.io/cv/ricardo-guillen-cv-en.pdf) · [LinkedIn](https://www.linkedin.com/in/ryarturogi/)

</div>

## Try it

1. Press **Change the colors** and pick two new ones. They repaint the whole page.
2. Drag the card to turn it over.
3. Click any part of the card to jump to its line of code.
4. Watch the R in the corner. Each case study you pass adds its glass piece, and clicking a piece takes you back to its case.

## The work

Four case studies, each with a demo you can operate. The demos are recreations made for this site with invented data. They are not the products or the code of the companies named.

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://ryarturogi.github.io/#pcrecruiter"><img src="docs/images/pcrecruiter.webp" alt="PCRecruiter case study" /></a><br /><b>PCRecruiter.</b> A component with its documentation built in</td>
    <td width="50%" valign="top"><a href="https://ryarturogi.github.io/#credicomer"><img src="docs/images/credicomer.webp" alt="Credicomer case study" /></a><br /><b>Credicomer.</b> A transfer you can’t send by accident</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><a href="https://ryarturogi.github.io/#alayacare"><img src="docs/images/alayacare.webp" alt="AlayaCare case study" /></a><br /><b>AlayaCare.</b> A conversation that survives a bad connection</td>
    <td width="50%" valign="top"><a href="https://ryarturogi.github.io/#contrata"><img src="docs/images/contrata.webp" alt="Contrata.com case study" /></a><br /><b>Contrata.com.</b> A landing page you assemble from blocks</td>
  </tr>
</table>

## How it works

<img src="docs/images/palette.svg" width="100%" alt="The seven section colors, pale green for the first half of the page and dark green for the rest, each with the logo in its text color" />

**Two colors paint everything.** [`palette.ts`](src/live/palette.ts) keeps `--from` and `--to` strong in the card and the glass, tints each section's background with a trace of one of them, and picks a text color with at least 4.5:1 contrast. The strip above is its output for the default pair.

**The glass is traced.** [`optics.ts`](src/scene/optics.ts) follows each ray through the piece, wall to wall, until it leaves toward the studio lights or the page behind. A piece is a flat outline with thickness, so its whole shape fits in one small texture of distances. That is what keeps it fast.

**The card is HTML and an object at once.** The 3D camera is set so that one world unit is one CSS pixel. The glass block in WebGL and the HTML on its face share a single matrix, so the text stays real while it turns.

**Your code can’t break the page.** [`card.ts`](src/live/card.ts) sanitizes what you type with DOMPurify and renders it in a shadow root. Scripts never run, and only those two colors reach the rest of the page.

**It still works without the 3D.** Without a GPU, WebGL 2 or JavaScript, all the content stays in a plain layout. With reduced motion, the pieces stay still. The scene draws only when something changes, and lowers its quality before it drops frames.

Built with Astro, React, Three.js, CodeMirror and TypeScript.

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

GitHub's runners have no GPU, so CI tests the plain layout. Run `npm test` on your own machine to cover the 3D scene.

## Where things are

| Path | Contents |
| --- | --- |
| [`src/i18n/content.ts`](src/i18n/content.ts) | All copy, cases, jobs and links, in both languages |
| [`src/live/source.ts`](src/live/source.ts) | The card's HTML and CSS, as the editor opens them |
| [`src/live/`](src/live) | The editor, the card renderer and the page palette |
| [`src/scene/`](src/scene) | The 3D scene |
| [`src/demos/`](src/demos) | The four interactive demos |
| [`src/components/Home.astro`](src/components/Home.astro) | The page |

## Deploy

Every push to `main` is built, tested and published by [`deploy.yml`](.github/workflows/deploy.yml). It needs the repository's Pages source set to **GitHub Actions**.
