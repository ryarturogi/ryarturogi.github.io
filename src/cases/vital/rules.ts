/**
 * The fixed rules of VitalCheck, cut down to the answers this demo offers. They give the same level
 * and the same reasons as `assessWithRules` and `combine` in the project. Left out: the rules that
 * read what a person writes, babies, and conditions such as diabetes.
 */

/** From the least to the most urgent: the place in the list is the rank. */
export const LEVELS = ['routine', 'soon', 'urgent', 'emergency'] as const;
export type Level = (typeof LEVELS)[number];
const rank = (level: Level) => LEVELS.indexOf(level);
const higher = (a: Level, b: Level) => (rank(a) >= rank(b) ? a : b);

export const INTENSITIES = ['mild', 'moderate', 'severe'] as const;
export const TRENDS = ['better', 'same', 'worse'] as const;
export const FEVERS = ['no', 'yes'] as const;
export const DURATIONS = ['today', '1_to_3_days', '4_to_14_days', 'over_2_weeks'] as const;
export type Sign = 'chest_pain' | 'breathing' | 'consciousness';
export type Reason = Sign | 'severe_intensity' | 'moderate_intensity' | 'getting_worse' | 'pregnancy_symptoms' | 'risk_group' | 'fever_risk_group' | 'prolonged_fever' | 'prolonged';

export interface Facts {
  danger: boolean;
  intensity: (typeof INTENSITIES)[number];
  trend: (typeof TRENDS)[number];
  fever: (typeof FEVERS)[number];
  duration: (typeof DURATIONS)[number];
}
export interface Person { id: 'rosa' | 'julian' | 'yesenia'; age: number; pregnant: boolean; /** The danger sign the demo can switch on for this person. */ sign: Sign; facts: Facts }

/** Invented. */
export const PEOPLE: readonly Person[] = [
  { id: 'rosa', age: 71, pregnant: false, sign: 'chest_pain', facts: { danger: false, intensity: 'mild', trend: 'same', fever: 'no', duration: '1_to_3_days' } },
  { id: 'julian', age: 34, pregnant: false, sign: 'breathing', facts: { danger: false, intensity: 'mild', trend: 'better', fever: 'no', duration: 'today' } },
  { id: 'yesenia', age: 29, pregnant: true, sign: 'consciousness', facts: { danger: false, intensity: 'moderate', trend: 'same', fever: 'no', duration: '1_to_3_days' } },
];

export interface Assessment { level: Level; reasons: Reason[] }

export function assess({ age, pregnant, sign }: Person, facts: Facts): Assessment {
  const reasons = new Set<Reason>(facts.danger ? [sign] : []);
  let level: Level = facts.danger ? 'emergency' : 'routine';
  const raise = (to: Level, reason: Reason) => { level = higher(level, to); reasons.add(reason); };
  const fever = facts.fever === 'yes';
  const atRisk = age >= 65 || pregnant;
  const worse = facts.trend === 'worse';

  if (facts.intensity === 'severe') raise('urgent', 'severe_intensity');
  if (facts.intensity === 'moderate') raise(worse || atRisk ? 'urgent' : 'soon', 'moderate_intensity');
  if (worse) raise('soon', 'getting_worse');
  if (pregnant) raise('soon', 'pregnancy_symptoms');
  else if (atRisk) raise('soon', 'risk_group');
  if (fever && atRisk) raise('urgent', 'fever_risk_group');
  if (fever && (facts.duration === '4_to_14_days' || facts.duration === 'over_2_weeks')) raise('urgent', 'prolonged_fever');
  if (facts.duration === 'over_2_weeks') raise('soon', 'prolonged');
  return { level, reasons: [...reasons] };
}

/** The AI can only raise the level. If it was asked and did not answer, nobody is sent home on rules alone. */
export const combine = (rules: Level, ai: Level | 'failed'): Level => higher(rules, ai === 'failed' ? 'soon' : ai);
