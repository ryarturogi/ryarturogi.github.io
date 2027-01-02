import { useState, type CSSProperties } from 'react';
import type { Lang } from '../i18n/content';
import { Portrait } from './vital/People';
import { assess, combine, DURATIONS, FEVERS, INTENSITIES, LEVELS, PEOPLE, TRENDS, type Facts, type Level, type Person, type Reason } from './vital/rules';

type Said = Level | 'failed';
type Key = Exclude<keyof Facts, 'danger'>;
const ASKED = { intensity: INTENSITIES, trend: TRENDS, fever: FEVERS, duration: DURATIONS } as const;
/** From the top of the scale down. */
const STEPS = LEVELS.toReversed();

const text = {
  en: {
    note: 'A demonstration with invented people. VitalCheck is a pilot, no doctor has approved it, and its second check is turned off for now.',
    who: 'Who feels ill?', years: (age: number) => `${age} years old`,
    people: { rosa: ['Rosa', 'She has a cough.'], julian: ['Julián', 'He has a sore throat.'], yesenia: ['Yesenia', 'She is pregnant and her back hurts.'] },
    danger: { title: 'Is there a danger sign?', signs: { chest_pain: 'Pressure in the chest', breathing: 'Serious trouble breathing', consciousness: 'She fainted' }, no: 'No' },
    ask: { intensity: 'How strong is it?', trend: 'How is it going?', fever: 'Is there a fever?', duration: 'Since when?' },
    options: { mild: 'Mild', moderate: 'It gets in the way', severe: 'Very strong', better: 'Better', same: 'The same', worse: 'Worse', no: 'No', yes: 'Yes', today: 'Today', '1_to_3_days': '1 to 3 days', '4_to_14_days': '4 to 14 days', over_2_weeks: 'Over 2 weeks' },
    stop: 'With a danger sign, nothing else is asked.',
    rules: 'Rules', ai: 'AI', aiSays: 'And if an AI checks it?', how: 'Choose what it says with the circles on the right.', failed: 'It does not reply',
    levels: { emergency: ['Emergency', 'Call 911'], urgent: ['Today', 'See a doctor today'], soon: ['2 or 3 days', 'Book a visit'], routine: ['At home', 'Watch how it goes'] },
    answer: (name: string) => `The answer for ${name}`,
    says: {
      skip: 'The rules already see an emergency, so the AI is not asked.', same: 'The AI sees the same urgency. The answer stays.', lower: 'The AI sees less urgency. It does not count: the answer never goes down.',
      raised: (from: string, to: string) => `The AI sees more urgency. The answer goes up from “${from}” to “${to}”.`, home: 'The AI did not reply. Without that check nobody is told to stay at home, so the answer goes up.', alone: 'The AI did not reply. What the rules said stands.',
    },
    why: 'What the rules saw', nothing: 'Nothing here raises the urgency.',
    reasons: { chest_pain: 'Pressure in the chest', breathing: 'Trouble breathing', consciousness: 'Fainting', severe_intensity: 'Very strong discomfort', moderate_intensity: 'It gets in the way of daily life', getting_worse: 'It is getting worse', pregnancy_symptoms: 'Symptoms during pregnancy', risk_group: 'An age with more risk', fever_risk_group: 'Fever in a person with more risk', prolonged_fever: 'Fever for 4 days or more', prolonged: 'More than 2 weeks' },
  },
  es: {
    note: 'Demostración con personas inventadas. VitalCheck es un piloto, ningún médico lo ha aprobado y su segunda revisión está apagada por ahora.',
    who: '¿Quién se siente mal?', years: (age: number) => `${age} años`,
    people: { rosa: ['Rosa', 'Tiene tos.'], julian: ['Julián', 'Le duele la garganta.'], yesenia: ['Yesenia', 'Está embarazada y le duele la espalda.'] },
    danger: { title: '¿Hay una señal de peligro?', signs: { chest_pain: 'Presión en el pecho', breathing: 'Le cuesta mucho respirar', consciousness: 'Se desmayó' }, no: 'No' },
    ask: { intensity: '¿Qué tan fuerte es?', trend: '¿Cómo va?', fever: '¿Tiene fiebre?', duration: '¿Desde cuándo?' },
    options: { mild: 'Leve', moderate: 'Le estorba', severe: 'Muy fuerte', better: 'Mejor', same: 'Igual', worse: 'Peor', no: 'No', yes: 'Sí', today: 'Hoy', '1_to_3_days': '1 a 3 días', '4_to_14_days': '4 a 14 días', over_2_weeks: 'Más de 2 semanas' },
    stop: 'Con una señal de peligro no se pregunta nada más.',
    rules: 'Reglas', ai: 'IA', aiSays: '¿Y si lo revisa una IA?', how: 'Elige qué dice con los círculos de la derecha.', failed: 'No contesta',
    levels: { emergency: ['Emergencia', 'Llamar al 911'], urgent: ['Hoy', 'Ver a un médico hoy'], soon: ['2 o 3 días', 'Pedir una cita'], routine: ['En casa', 'Observar cómo sigue'] },
    answer: (name: string) => `La respuesta para ${name}`,
    says: {
      skip: 'Las reglas ya ven una emergencia, así que a la IA no se le pregunta.', same: 'La IA ve la misma urgencia. La respuesta se queda.', lower: 'La IA ve menos urgencia. No cuenta: la respuesta nunca baja.',
      raised: (from: string, to: string) => `La IA ve más urgencia. La respuesta sube de «${from}» a «${to}».`, home: 'La IA no contestó. Sin esa revisión a nadie se le dice que se quede en casa, así que la respuesta sube.', alone: 'La IA no contestó. Queda lo que dijeron las reglas.',
    },
    why: 'Qué vieron las reglas', nothing: 'Nada de esto sube la urgencia.',
    reasons: { chest_pain: 'Presión en el pecho', breathing: 'Dificultad para respirar', consciousness: 'Un desmayo', severe_intensity: 'Malestar muy fuerte', moderate_intensity: 'Le estorba en su día', getting_worse: 'Va peor', pregnancy_symptoms: 'Síntomas durante el embarazo', risk_group: 'Una edad con más riesgo', fever_risk_group: 'Fiebre en una persona con más riesgo', prolonged_fever: 'Fiebre durante 4 días o más', prolonged: 'Más de 2 semanas' },
  },
} satisfies Record<Lang, { people: Record<Person['id'], [string, string]>; levels: Record<Level, [string, string]>; reasons: Record<Reason, string> } & Record<string, unknown>>;

/** Each level in the stroke of the logo. The dot is the person, as in the logo. */
const SIGNS: Record<Level, [path: string, x: number, y: number, size: number]> = {
  emergency: ['M22 20C14 52 46 88 80 80L82 64L64 56L56 64C46 60 40 52 38 44L46 36L38 19z', 72, 27, 10],
  urgent: ['M50 12V18M50 82V88M12 50H18M82 50H88M23 23L27 27M73 73L77 77M77 23L73 27M27 73L23 77', 50, 50, 18],
  soon: ['M18 26H82V84H18zM18 44H82M34 14V26M66 14V26', 62, 64, 10],
  routine: ['M12 50L50 16L88 50M22 44V84H78V44', 50, 60, 10],
};
const Pictogram = ({ level: [path, x, y, size] }: { level: (typeof SIGNS)[Level] }) => (
  <svg viewBox="4 4 92 92" aria-hidden="true"><path d={path} fill="none" stroke="currentColor" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" /><circle cx={x} cy={y} r={size} /></svg>
);

export default function Urgency({ lang }: { lang: Lang }) {
  const t = text[lang];
  const [person, setPerson] = useState(PEOPLE[0]!);
  const [facts, setFacts] = useState(person.facts);
  const [said, setSaid] = useState<Said>('urgent');

  const rules = assess(person, facts);
  // The project stops asking once there is a danger sign, so that sign is the only reason to show.
  const asked = !facts.danger;
  const reasons = asked ? rules.reasons : [person.sign];
  const final = asked ? combine(rules.level, said) : rules.level;
  const name = t.people[person.id][0];
  const says = !asked ? t.says.skip
    : said === 'failed' ? (final === rules.level ? t.says.alone : t.says.home)
    : final !== rules.level ? t.says.raised(t.levels[rules.level][0], t.levels[final][0])
    : said === rules.level ? t.says.same : t.says.lower;
  const choose = (next: Person) => { setPerson(next); setFacts(next.facts); };
  const at = (level: Level) => STEPS.indexOf(level);

  return (
    <div className="urgency" data-solid>
      <p className="urgency-note">{t.note}</p>
      <div className="urgency-person">
        <fieldset><legend>{t.who}</legend>
          {PEOPLE.map((one) => <label key={one.id}><input type="radio" name="urgency-person" checked={one === person} onChange={() => choose(one)} /><span>{t.people[one.id][0]}</span></label>)}
        </fieldset>
        <p><b>{t.years(person.age)}.</b> {t.people[person.id][1]}</p>
        <Portrait key={person.id} id={person.id} />
      </div>

      <div className="urgency-facts">
        <fieldset data-danger><legend>{t.danger.title}</legend><div>
          {[false, true].map((danger) => <label key={String(danger)}><input type="radio" name="urgency-danger" checked={facts.danger === danger} onChange={() => setFacts({ ...facts, danger })} /><span>{danger ? t.danger.signs[person.sign] : t.danger.no}</span></label>)}
        </div></fieldset>
        {(Object.keys(ASKED) as Key[]).map((key) => (
          <fieldset key={key} disabled={!asked}><legend>{t.ask[key]}</legend><div>
            {ASKED[key].map((option) => <label key={option}><input type="radio" name={`urgency-${key}`} checked={facts[key] === option} onChange={() => setFacts({ ...facts, [key]: option })} /><span>{t.options[option]}</span></label>)}
          </div></fieldset>
        ))}
        <div className="urgency-why"><h4>{t.why}</h4>
          {reasons.length ? <ul>{reasons.map((reason) => <li key={reason}>{t.reasons[reason]}</li>)}</ul> : <p>{t.nothing}</p>}
          {!asked && <p>{t.stop}</p>}
        </div>
      </div>

      <div className="urgency-result">
        <h4>{t.aiSays}</h4><p className="urgency-how">{t.how}</p>
        <div className="urgency-heads" aria-hidden="true"><span>{t.rules}</span><span>{t.ai}</span></div>
        <div className="urgency-scale" data-pull={final !== rules.level ? 'up' : undefined}
          style={{ '--rules': at(rules.level), '--final': at(final) } as CSSProperties}>
          <ol>
            {STEPS.map((level) => (
              <li key={level} data-level={level} aria-current={level === final || undefined}>
                <Pictogram level={SIGNS[level]} /><span><b>{t.levels[level][0]}</b><small>{t.levels[level][1]}</small></span>
              </li>
            ))}
          </ol>
          <i className="urgency-pull" aria-hidden="true" />
          <p className="urgency-rules"><span className="sr-only">{`${t.rules}: ${t.levels[rules.level][0]}`}</span></p>
          <fieldset disabled={!asked}><legend className="sr-only">{t.aiSays}</legend>
            {STEPS.map((level) => <label key={level}><input type="radio" name="urgency-ai" checked={said === level} onChange={() => setSaid(level)} /><span className="sr-only">{t.levels[level][0]}</span></label>)}
            <label className="urgency-failed"><input type="radio" name="urgency-ai" checked={said === 'failed'} onChange={() => setSaid('failed')} /><span>{t.failed}</span></label>
          </fieldset>
        </div>
        <p className="urgency-answer" aria-live="polite"><span>{t.answer(name)}</span> <b data-level={final}>{t.levels[final][0]}</b> <span>{says}</span></p>
      </div>
    </div>
  );
}
