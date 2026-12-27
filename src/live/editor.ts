import { basicSetup } from 'codemirror';
import { css } from '@codemirror/lang-css';
import { html, htmlLanguage } from '@codemirror/lang-html';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState, StateEffect, StateField, Transaction, type Extension } from '@codemirror/state';
import { Decoration, EditorView, MatchDecorator, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { live, renderCard } from './card';
import { cardCss, cardHtml, OLD_TITLE, TITLE } from './source';
import { ui, type Lang } from '../i18n/content';

type File = 'html' | 'css';

/** Solarized Dark, the theme this page has always used, with comments and tags lifted to AA contrast. */
const theme = EditorView.theme(
  {
    '&': { height: '100%', color: '#a3b1b1', backgroundColor: 'transparent', fontSize: '.85rem' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: "'JetBrains Mono Variable', monospace", lineHeight: '1.65', overscrollBehavior: 'contain' },
    '.cm-content': { caretColor: '#ff4f9a', padding: '1.1rem 0 2.4rem' },
    '.cm-cursor': { borderLeft: '2.5px solid #ff4f9a' },
    '.cm-gutters': { backgroundColor: 'var(--code-bar)', color: '#7f979c', border: 'none', paddingLeft: 'max(.4rem, calc(var(--gutter) - 2.6rem))' },
    '.cm-activeLine': { backgroundColor: 'rgb(146 255 192 / .06)' },
    '.cm-activeLineGutter': { backgroundColor: 'color-mix(in oklab, var(--deep) 84%, #fff)', color: '#eee8d5' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'color-mix(in oklab, var(--deep) 66%, #fff) !important' },
    '.cm-selectionMatch': { backgroundColor: 'color-mix(in oklab, var(--deep) 74%, #fff)' },
    '&.cm-focused .cm-matchingBracket': { backgroundColor: 'color-mix(in oklab, var(--deep) 66%, #fff)', color: '#fff' },
    '.cm-tooltip, .cm-panels': { backgroundColor: 'color-mix(in oklab, var(--deep) 84%, #fff)', color: '#eee8d5', border: '1px solid color-mix(in oklab, var(--deep) 60%, #fff)' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--from)', color: 'var(--code-bar)' },
    '.cm-foldPlaceholder': { backgroundColor: 'color-mix(in oklab, var(--deep) 74%, #fff)', border: 'none', color: '#eee8d5' },
    '.cm-inspected': { backgroundColor: 'rgb(255 79 154 / .2)', boxShadow: 'inset 3px 0 #ff4f9a' },
  },
  { dark: true },
);
const highlight = HighlightStyle.define([
  { tag: [t.tagName, t.angleBracket], color: '#a9bf1c' },
  { tag: [t.className, t.keyword, t.modifier], color: '#a9bf1c' },
  { tag: t.attributeName, color: '#a3b1b1' },
  { tag: [t.string, t.attributeValue], color: '#35c2b6' },
  { tag: t.comment, color: '#8fa8ac', fontStyle: 'italic' },
  { tag: [t.propertyName, t.variableName], color: '#57aef0' },
  { tag: [t.number, t.unit, t.color], color: '#ff86bb' },
  { tag: [t.atom, t.definition(t.propertyName)], color: '#e3b322' },
  { tag: t.content, color: '#eee8d5' },
]);

/** A real input sitting in the code: a color well beside a hex value, a slider beside a length. */
class Control extends WidgetType {
  constructor(readonly kind: 'color' | 'range', readonly value: string, readonly label: string, readonly max = 0) {
    super();
  }
  override eq(other: Control) {
    return other.kind === this.kind && other.value === this.value && other.label === this.label;
  }
  toDOM(view: EditorView) {
    const input = document.createElement('input');
    input.type = this.kind;
    input.className = `code-${this.kind}`;
    if (this.kind === 'range') input.max = String(this.max);
    this.sync(input);
    input.addEventListener('input', () => {
      const at = view.posAtDOM(input);
      const line = view.state.doc.lineAt(at);
      const pattern = this.kind === 'color' ? /#[\da-f]{6}/gi : /\d+(?=px)/g;
      // The color well sits before its value, the slider after it.
      const matches = [...line.text.matchAll(pattern)];
      const match = this.kind === 'color' ? matches.find((m) => line.from + m.index >= at) : matches.findLast((m) => line.from + m.index < at);
      if (!match) return;
      const from = line.from + match.index;
      view.dispatch({ changes: { from, to: from + match[0].length, insert: input.value }, userEvent: 'input' });
    });
    return input;
  }
  private sync(input: HTMLInputElement) {
    input.value = this.value;
    input.setAttribute('aria-label', this.label);
  }
  /** Keeps the same input while its value changes, so an open color picker stays open. */
  override updateDOM(dom: HTMLElement) {
    if (!(dom instanceof HTMLInputElement) || dom.type !== this.kind) return false;
    this.sync(dom);
    return true;
  }
  override ignoreEvent() {
    return true;
  }
}

const controls = (() => {
  const decorator = new MatchDecorator({
    regexp: /#[\da-f]{6}\b|(--[\w-]+):\s*(\d+)px;/gi,
    decorate(add, from, to, match, view) {
      if (match[1]) {
        const max = match[1] === '--radius' ? 170 : 90;
        add(to, to, Decoration.widget({ widget: new Control('range', match[2]!, match[1], max), side: 1 }));
      } else {
        const name = view.state.doc.lineAt(from).text.split(':')[0]!.trim();
        add(from, from, Decoration.widget({ widget: new Control('color', match[0].toLowerCase(), name), side: -1 }));
      }
    },
  });
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = decorator.createDeco(view);
      }
      update(update: ViewUpdate) {
        this.decorations = decorator.updateDeco(update, this.decorations);
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );
})();

/** The line that wrote whatever the pointer is over in the card. */
const inspect = StateEffect.define<number | null>();
const inspected = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, transaction) {
    marks = marks.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(inspect)) continue;
      marks = effect.value === null ? Decoration.none : Decoration.set(Decoration.line({ class: 'cm-inspected' }).range(transaction.state.doc.lineAt(effect.value).from));
    }
    return marks;
  },
  provide: (field) => EditorView.decorations.from(field),
});

interface Tag { from: number; to: number }
/** Marks every opening tag with its position in the source, so card and code can point at each other. */
function annotate(source: string): { html: string; elements: Tag[] } {
  const marks: number[] = [];
  const elements: Tag[] = [];
  htmlLanguage.parser.parse(source).iterate({
    enter(node) {
      if (node.name === 'Element') elements.push({ from: node.from, to: node.to });
      if (node.name === 'TagName' && (node.node.parent?.name === 'OpenTag' || node.node.parent?.name === 'SelfClosingTag')) marks.push(node.to);
    },
  });
  let out = '';
  let last = 0;
  for (const at of marks) {
    const start = source.lastIndexOf('<', at);
    out += `${source.slice(last, at)} data-at="${start}"`;
    last = at;
  }
  return { html: out + source.slice(last), elements };
}

export function startEditor(panel: HTMLElement, lang: Lang, playIntro: boolean) {
  const mount = panel.querySelector<HTMLElement>('[data-editor-mount]')!;
  const tabs = [...panel.querySelectorAll<HTMLButtonElement>('[data-file]')];
  const defaults: Record<File, string> = { html: cardHtml(lang), css: cardCss };
  let elements: Tag[] = [];
  let file: File = 'html';

  const publish = () => {
    const marked = annotate(states.html.doc.toString());
    elements = marked.elements;
    renderCard(marked.html, states.css.doc.toString());
  };
  /** Outlines the element that holds the cursor, only while someone is in the HTML. */
  const outline = () => {
    live.shadow?.querySelector('[data-live]')?.removeAttribute('data-live');
    if (file !== 'html' || !view.hasFocus) return;
    const at = view.state.selection.main.head;
    const owner = elements.filter((tag) => tag.from <= at && at <= tag.to).at(-1);
    if (owner) live.shadow?.querySelector(`[data-at="${owner.from}"]`)?.setAttribute('data-live', '');
  };

  const create = (kind: File, doc: string): EditorState => {
    const extensions: Extension[] = [
      basicSetup,
      kind === 'html' ? html({ matchClosingTags: true, autoCloseTags: true }) : css(),
      kind === 'css' ? controls : [],
      theme,
      syntaxHighlighting(highlight),
      inspected,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': kind === 'html' ? 'card.html' : 'card.css', tabindex: '0' }),
      EditorView.updateListener.of((update) => {
        states[file] = update.state;
        if (update.docChanged) publish();
        if (update.docChanged || update.selectionSet || update.focusChanged) outline();
      }),
    ];
    return EditorState.create({ doc, extensions });
  };
  const opening = playIntro ? defaults.html.replace(`>${TITLE}<`, `>${OLD_TITLE}<`) : defaults.html;
  const states: Record<File, EditorState> = { html: create('html', opening), css: create('css', defaults.css) };
  mount.replaceChildren();
  const view = new EditorView({ state: states.html, parent: mount });
  publish();

  const open = (next: File) => {
    if (next === file) return;
    file = next;
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset['file'] === file));
    view.setState(states[file]);
    outline();
  };
  for (const tab of tabs) {
    tab.disabled = false;
    tab.addEventListener('click', () => {
      finish();
      open(tab.dataset['file'] as File);
    });
  }

  // The editor's own first edit: it brings the old job title up to date.
  let typing = 0;
  const titleRange = () => {
    const match = /class="title">([^<]*)</.exec(view.state.doc.toString());
    return match ? { from: match.index + 14, to: match.index + 14 + match[1]!.length, text: match[1]! } : null;
  };
  const write = (from: number, to: number, insert: string) =>
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + insert.length },
      annotations: Transaction.addToHistory.of(false),
    });
  const type = () => {
    const title = titleRange();
    if (!title || title.text === TITLE) return void (typing = 0);
    let same = 0;
    while (same < title.text.length && title.text[same] === TITLE[same]) same++;
    if (title.text.length > same) write(title.to - 1, title.to, '');
    else write(title.to, title.to, TITLE[same]!);
    typing = window.setTimeout(type, title.text.length > same ? 34 : 70);
  };
  const finish = () => {
    if (!typing) return;
    clearTimeout(typing);
    typing = 0;
    const title = titleRange();
    if (title) write(title.from, title.to, TITLE);
  };
  if (playIntro) {
    typing = window.setTimeout(type, 2300);
    view.dom.addEventListener('pointerdown', finish, { capture: true });
    view.contentDOM.addEventListener('focus', finish);
  }

  panel.querySelector('[data-paint]')?.addEventListener('click', () => {
    finish();
    open('css');
    const at = Math.max(0, view.state.doc.toString().indexOf('--from'));
    view.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(0, { y: 'start' }) });
    view.dom.querySelector<HTMLInputElement>('.code-color')?.focus();
  });
  const copy = panel.querySelector<HTMLButtonElement>('[data-reset]');
  copy?.addEventListener('click', () => {
    finish();
    states.html = create('html', defaults.html);
    states.css = create('css', defaults.css);
    view.setState(states[file]);
    publish();
    const status = document.querySelector('[data-copy-status]');
    if (status) status.textContent = ui.resetDone[lang];
  });

  // Point at the card to find its line; click to go there.
  const sourceOf = (event: Event) => {
    const target = event.composedPath().find((node): node is Element => node instanceof Element && node.hasAttribute('data-at'));
    return target ? Number(target.getAttribute('data-at')) : null;
  };
  live.host?.addEventListener('pointerover', (event) => {
    const at = sourceOf(event);
    if (file === 'html' && !typing && at !== null && at <= view.state.doc.length) view.dispatch({ effects: inspect.of(at) });
  });
  live.host?.addEventListener('pointerleave', () => view.dispatch({ effects: inspect.of(null) }));
  live.host?.addEventListener('card-click', (event) => {
    const at = (event as CustomEvent<number>).detail;
    finish();
    open('html');
    if (at > view.state.doc.length) return;
    const line = view.state.doc.lineAt(at);
    view.dispatch({ selection: { anchor: line.to }, effects: EditorView.scrollIntoView(at, { y: 'center' }) });
    view.focus();
  });
}
