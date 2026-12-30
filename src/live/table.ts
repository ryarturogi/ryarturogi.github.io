import { WORLDS, type CaseId } from './palette';

/** What the RG stands on: green, or the paper of one of its cases. */
export type TableId = 'contact' | CaseId;

export const tableOf = (section: string | undefined): TableId => (section && section in WORLDS ? (section as CaseId) : 'contact');

/** Text over the paper takes the ink of what is under it. The page has a color for each section in its custom properties. */
export function dress(element: HTMLElement, id: TableId) {
  if (element.dataset['on'] === id) return;
  element.dataset['on'] = id;
  for (const name of ['ground', 'ink']) {
    for (const property of [`--${name}`, `--${name}-contact`]) {
      if (id === 'contact') element.style.removeProperty(property);
      else element.style.setProperty(property, `var(--${name}-${id})`);
    }
  }
}
