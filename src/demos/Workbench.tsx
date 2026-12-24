import { useId, useState } from 'react';
import type { Lang } from '../i18n/content';

const text = {
  en: { size: 'Size', state: 'State', tags: 'Show tags', props: 'Props', compact: 'compact', roomy: 'roomy', default: 'default', selected: 'selected', loading: 'loading', error: 'error', shortlist: 'Shortlist', listed: 'Shortlisted', failed: 'This profile didn’t load.', retry: 'Try again', wait: 'Loading profile', role: 'Backend developer, Santiago', preview: 'Preview' },
  es: { size: 'Tamaño', state: 'Estado', tags: 'Mostrar etiquetas', props: 'Props', compact: 'compact', roomy: 'roomy', default: 'default', selected: 'selected', loading: 'loading', error: 'error', shortlist: 'Preseleccionar', listed: 'Preseleccionada', failed: 'Este perfil no cargó.', retry: 'Reintentar', wait: 'Cargando perfil', role: 'Backend developer, Santiago', preview: 'Vista previa' },
};
const sizes = ['compact', 'roomy'] as const;
const states = ['default', 'selected', 'loading', 'error'] as const;

function Choice<T extends string>({ legend, options, value, onChange }: { legend: string; options: readonly T[]; value: T; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div className="segments">
        {options.map((option) => (
          <label key={option}>
            <input type="radio" name={name} checked={option === value} onChange={() => onChange(option)} />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function Workbench({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [size, setSize] = useState<(typeof sizes)[number]>('roomy');
  const [state, setState] = useState<(typeof states)[number]>('default');
  const [tags, setTags] = useState(true);
  const selected = state === 'selected';

  return (
    <div className="bench">
      <div className="bench-stage" role="region" aria-label={t.preview}>
        <article className="candidate" data-size={size} data-state={state} aria-busy={state === 'loading'}>
          {state === 'error' ? (
            <div className="candidate-error" role="status">
              <p>{t.failed}</p>
              <button type="button" className="button small" onClick={() => setState('default')}>{t.retry}</button>
            </div>
          ) : (
            <>
              <span className="candidate-face" aria-hidden="true">LM</span>
              <div className="candidate-body">
                {state === 'loading' ? <span className="sr-only" role="status">{t.wait}</span> : null}
                <strong>Lucía Marte</strong>
                <span>{t.role}</span>
                {tags ? <ul><li>Go</li><li>PostgreSQL</li><li>AWS</li></ul> : null}
              </div>
              <button type="button" className="button small" aria-pressed={selected} disabled={state === 'loading'} onClick={() => setState(selected ? 'default' : 'selected')}>
                {selected ? t.listed : t.shortlist}
              </button>
            </>
          )}
        </article>
      </div>
      <div className="bench-controls">
        <Choice legend={t.size} options={sizes} value={size} onChange={setSize} />
        <Choice legend={t.state} options={states} value={state} onChange={setState} />
        <label className="switch">
          <input type="checkbox" role="switch" checked={tags} onChange={(event) => setTags(event.target.checked)} />
          <span>{t.tags}</span>
        </label>
        <pre className="bench-code" aria-label={t.props} tabIndex={0}>
          <code>
            {'<CandidateRow\n'}
            {'  size='}<mark>"{size}"</mark>{'\n'}
            {'  state='}<mark>"{state}"</mark>{'\n'}
            {tags ? <>{'  '}<mark>tags</mark>{'\n'}</> : null}
            {'/>'}
          </code>
        </pre>
      </div>
    </div>
  );
}
