/** The rules of the real project for who joins a group. The prices are invented, in Dominican pesos. */
export const PEOPLE = { least: 2, most: 12 };
export const DAYS = [3, 4] as const;
/** Hikers for each guide, each load mule and each emergency mule. */
const PER_UNIT = 2;
const SECOND_COOK_FROM = 9;
const MEALS_PER_DAY = 2;
const PRICES = { service: 2400, guide: 2600, loadMule: 1400, emergencyMule: 1600, cook: 2500, meal: 320, park: 200 };

export type LineId = 'service' | 'guides' | 'loadMules' | 'emergencyMules' | 'cooks' | 'meals' | 'park';
export interface Quote {
  crew: { guides: number; loadMules: number; emergencyMules: number; cooks: number };
  lines: { id: LineId; count: number; amount: number }[];
  total: number;
  /** Rounded up, so that the group never comes out short. */
  each: number;
}

export function quote(people: number, days: number): Quote {
  // Three hikers need two guides: half a guide cannot walk.
  const units = Math.ceil(people / PER_UNIT);
  const crew = { guides: units, loadMules: units, emergencyMules: units, cooks: people >= SECOND_COOK_FROM ? 2 : 1 };
  const meals = MEALS_PER_DAY * people * days;
  const lines: Quote['lines'] = [
    { id: 'service', count: people, amount: PRICES.service * people * days },
    { id: 'guides', count: crew.guides, amount: PRICES.guide * crew.guides * days },
    { id: 'loadMules', count: crew.loadMules, amount: PRICES.loadMule * crew.loadMules * days },
    { id: 'emergencyMules', count: crew.emergencyMules, amount: PRICES.emergencyMule * crew.emergencyMules * days },
    { id: 'cooks', count: crew.cooks, amount: PRICES.cook * crew.cooks * days },
    { id: 'meals', count: meals, amount: PRICES.meal * meals },
    { id: 'park', count: people, amount: PRICES.park * people },
  ];
  const total = lines.reduce((sum, { amount }) => sum + amount, 0);
  return { crew, lines, total, each: Math.ceil(total / people) };
}
