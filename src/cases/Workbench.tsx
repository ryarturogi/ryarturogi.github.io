import { useId, useRef, useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { version: 'Tokens for', size: 'Size', state: 'State', tags: 'Show tags', shortlist: 'Shortlist', listed: 'Shortlisted', failed: 'This profile didn’t load.', retry: 'Try again', wait: 'Loading profile', role: 'Backend developer, Santiago', radius: 'Corner', gap: 'Spacing', accent: 'Accent', code: 'Tokens and markup',
    test: 'The test uses it like a person', testText: 'I also ran end-to-end tests on the components. This one presses the real controls above and checks what changed.', run: 'Run the test', running: 'Running', passed: (n: number) => `${n} of 5 checks passed`,
    steps: ['Both versions start from the same state', 'Pressing Shortlist in PCR9 selects the row', 'PCR10 shows the same selection', 'While it loads, nobody can press the button', 'After an error, Try again brings the row back'] },
  es: { version: 'Tokens de', size: 'Tamaño', state: 'Estado', tags: 'Mostrar etiquetas', shortlist: 'Preseleccionar', listed: 'Preseleccionada', failed: 'Este perfil no cargó.', retry: 'Reintentar', wait: 'Cargando perfil', role: 'Backend developer, Santiago', radius: 'Esquina', gap: 'Espacio', accent: 'Acento', code: 'Tokens y código',
    test: 'La prueba lo usa como una persona', testText: 'También ejecuté pruebas end-to-end de los componentes. Esta pulsa los controles reales de arriba y comprueba qué cambió.', run: 'Ejecutar la prueba', running: 'Ejecutando', passed: (n: number) => `${n} de 5 comprobaciones pasaron`,
    steps: ['Las dos versiones parten del mismo estado', 'Pulsar Preseleccionar en PCR9 marca la fila', 'PCR10 muestra la misma selección', 'Mientras carga, nadie puede pulsar el botón', 'Tras un error, Reintentar recupera la fila'] },
};
const sizes = ['compact', 'roomy'] as const;
const states = ['default', 'selected', 'loading', 'error'] as const;
type State = (typeof states)[number];
const versions = ['PCR9', 'PCR10'] as const;
type Version = (typeof versions)[number];
interface Tokens { radius: number; gap: number; accent: string }

/** The six faces of the product's logo, with names a screen reader can say. */
const accents: { hex: string; name: Record<Lang, string>; ink: string }[] = [
  { hex: '#1c2a78', name: { en: 'Navy', es: 'Azul marino' }, ink: '#fff' },
  { hex: '#3b5bdb', name: { en: 'Blue', es: 'Azul' }, ink: '#fff' },
  { hex: '#4aa3f0', name: { en: 'Sky', es: 'Celeste' }, ink: '#14172c' },
  { hex: '#14a06f', name: { en: 'Green', es: 'Verde' }, ink: '#14172c' },
  { hex: '#8de3bf', name: { en: 'Mint', es: 'Menta' }, ink: '#14172c' },
  { hex: '#c9b3f2', name: { en: 'Lilac', es: 'Lila' }, ink: '#14172c' },
];

function Choice<T extends string>({ legend, options, value, onChange }: { legend: string; options: readonly T[]; value: T; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="segments">
        {options.map((option) => (
          <label key={option}>
            <input type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)} />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Waits for the page to agree, the way an end-to-end test does. */
async function until(check: () => boolean) {
  for (let i = 0; i < 20; i++) {
    if (check()) return true;
    await pause(50);
  }
  return false;
}

export default function Workbench({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [size, setSize] = useState<(typeof sizes)[number]>('roomy');
  const [state, setState] = useState<State>('default');
  const [tags, setTags] = useState(true);
  const [version, setVersion] = useState<Version>('PCR10');
  const [tokens, setTokens] = useState<Record<Version, Tokens>>({
    PCR9: { radius: 2, gap: 10, accent: '#1c2a78' },
    PCR10: { radius: 18, gap: 20, accent: '#3b5bdb' },
  });
  const [results, setResults] = useState<boolean[]>([]);
  const [running, setRunning] = useState(false);
  const bench = useRef<HTMLDivElement>(null);
  const accentName = useId();
  const selected = state === 'selected';
  const current = tokens[version];
  const change = (part: Partial<Tokens>) => setTokens((all) => ({ ...all, [version]: { ...all[version], ...part } }));

  async function test() {
    const root = bench.current!;
    const row = (name: Version) => root.querySelector<HTMLElement>(`[data-version="${name}"] .candidate`)!;
    const button = (name: Version) => row(name).querySelector('button')!;
    const set = (value: State) => root.querySelector<HTMLInputElement>(`input[value="${value}"]`)!.click();
    const checks: (() => Promise<boolean>)[] = [
      async () => { set('default'); return until(() => versions.every((name) => row(name).dataset['state'] === 'default')); },
      async () => { button('PCR9').click(); return until(() => button('PCR9').getAttribute('aria-pressed') === 'true'); },
      async () => until(() => button('PCR10').getAttribute('aria-pressed') === 'true'),
      async () => { set('loading'); return until(() => versions.every((name) => button(name).disabled)); },
      async () => {
        set('error');
        if (!(await until(() => row('PCR10').querySelector('.candidate-error') !== null))) return false;
        await pause(500);
        button('PCR10').click();
        return until(() => row('PCR10').dataset['state'] === 'default');
      },
    ];
    setRunning(true);
    setResults([]);
    for (const check of checks) {
      const passed = await check();
      setResults((all) => [...all, passed]);
      await pause(650);
    }
    setRunning(false);
  }

  return (
    <div className="bench" ref={bench} data-solid>
      <div className="boards">
        {versions.map((name) => {
          const { radius, gap, accent } = tokens[name];
          const ink = accents.find((option) => option.hex === accent)!.ink;
          return (
            <section key={name} className="board" data-version={name} data-active={name === version} aria-label={name}
              style={{ '--r': `${radius}px`, '--g': `${gap}px`, '--accent': accent, '--on-accent': ink } as CSSProperties}>
              <p className="board-name" aria-hidden="true">{name}</p>
              <article className="candidate" data-size={size} data-state={state} aria-busy={state === 'loading'}>
                {state === 'error' ? (
                  <div className="candidate-error">
                    <p>{t.failed}</p>
                    <button type="button" onClick={() => setState('default')}>{t.retry}</button>
                  </div>
                ) : (
                  <>
                    <span className="candidate-face" aria-hidden="true">LM</span>
                    <div className="candidate-body">
                      {state === 'loading' ? <span className="sr-only">{t.wait}</span> : null}
                      <strong>Lucía Marte</strong>
                      <span>{t.role}</span>
                      {tags ? <ul><li>Go</li><li>PostgreSQL</li><li>AWS</li></ul> : null}
                    </div>
                    <button type="button" aria-pressed={selected} disabled={state === 'loading'} onClick={() => setState(selected ? 'default' : 'selected')}>
                      {selected ? t.listed : t.shortlist}
                    </button>
                  </>
                )}
              </article>
            </section>
          );
        })}
      </div>
      <div className="inspector">
        <Choice legend={t.version} options={versions} value={version} onChange={setVersion} />
        <label className="slider"><span>{t.radius} <i>{current.radius}px</i></span>
          <input type="range" min="0" max="32" value={current.radius} onChange={(event) => change({ radius: Number(event.target.value) })} /></label>
        <label className="slider"><span>{t.gap} <i>{current.gap}px</i></span>
          <input type="range" min="6" max="30" value={current.gap} onChange={(event) => change({ gap: Number(event.target.value) })} /></label>
        <fieldset className="choice">
          <legend>{t.accent}</legend>
          <div className="swatches">
            {accents.map(({ hex, name }) => (
              <label key={hex} style={{ background: hex }}>
                <input type="radio" name={accentName} aria-label={name[lang]} checked={hex === current.accent} onChange={() => change({ accent: hex })} />
              </label>
            ))}
          </div>
        </fieldset>
        <hr />
        <Choice legend={t.size} options={sizes} value={size} onChange={setSize} />
        <Choice legend={t.state} options={states} value={state} onChange={setState} />
        <label className="switch">
          <input type="checkbox" role="switch" checked={tags} onChange={(event) => setTags(event.target.checked)} />
          <span>{t.tags}</span>
        </label>
      </div>
      <pre className="bench-code" role="region" aria-label={t.code} tabIndex={0}>
        <code>
          {`[data-version="${version}"] {\n`}
          {'  --radius: '}<mark>{current.radius}px</mark>{';\n'}
          {'  --spacing: '}<mark>{current.gap}px</mark>{';\n'}
          {'  --accent: '}<mark>{current.accent}</mark>{';\n}\n\n'}
          {'<CandidateRow'}{'\n  size='}<mark>"{size}"</mark>{'\n  state='}<mark>"{state}"</mark>
          {tags ? <>{'\n  '}<mark>tags</mark></> : null}{'\n/>'}
        </code>
      </pre>
      <div className="proof">
        <h4>{t.test}</h4>
        <p>{t.testText}</p>
        <button type="button" className="button" onClick={test} disabled={running}>{running ? t.running : t.run}</button>
        <ol>
          {t.steps.map((step, i) => (
            <li key={step} data-result={results[i] === undefined ? (running && i === results.length ? 'running' : 'idle') : results[i] ? 'passed' : 'failed'}>{step}</li>
          ))}
        </ol>
        <p role="status">{results.length === t.steps.length ? t.passed(results.filter(Boolean).length) : ''}</p>
      </div>
    </div>
  );
}
