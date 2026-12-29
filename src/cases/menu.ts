export const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];
type Words = { en: string; es: string };

export interface Dish {
  id: string;
  meal: Meal;
  /** A starter is extra, a main fills a meal, and a special is cooked for the whole table. */
  course: 'starter' | 'main' | 'special';
  /** Invented, in Dominican pesos: per adult, or for the whole table when it is a special. */
  price: number;
  /** The ink drawing beside its name. */
  ink: string;
  name: Words;
  about: Words;
}

/** Adults that a special needs. A whole pig takes eight hours in the oven. */
export const TABLE = 4;

export const DISHES: Dish[] = [
  { id: 'mangu', meal: 'breakfast', course: 'main', price: 480, ink: 'eggs', name: { en: 'Mangú with eggs', es: 'Mangú con huevos' }, about: { en: 'Mashed green plantain, eggs, cheese and coffee from the farm.', es: 'Plátano verde majado, huevos, queso y café de la finca.' } },
  { id: 'arepas', meal: 'breakfast', course: 'main', price: 450, ink: 'cacao', name: { en: 'Arepas with cacao', es: 'Arepas con cacao' }, about: { en: 'Corn arepas with two fillings, and a cup of hot cacao.', es: 'Arepas de maíz con dos rellenos y una taza de cacao caliente.' } },
  { id: 'arepitas', meal: 'lunch', course: 'starter', price: 320, ink: 'corn', name: { en: 'Small corn cakes', es: 'Arepitas de maíz' }, about: { en: 'With fresh cheese and butter made by hand.', es: 'Con queso de hoja y mantequilla hecha a mano.' } },
  { id: 'tequenos', meal: 'lunch', course: 'starter', price: 380, ink: 'guava', name: { en: 'Tequeños with guava', es: 'Tequeños con guayaba' }, about: { en: 'Fried cheese sticks and a dip of wild guava.', es: 'Dedos de queso fritos con un dip de guayaba silvestre.' } },
  { id: 'lomo', meal: 'lunch', course: 'main', price: 780, ink: 'plantain', name: { en: 'Pork loin with plantain', es: 'Lomo con plátano maduro' }, about: { en: 'Cooked slowly, with creamed cassava.', es: 'De cocción lenta, con cremoso de yuca.' } },
  { id: 'pizca', meal: 'lunch', course: 'main', price: 620, ink: 'potato', name: { en: 'Potato broth', es: 'Pizca de papas' }, about: { en: 'Potatoes from the highlands, cheese, egg and coriander.', es: 'Papas de altura, queso fresco, huevo y cilantro.' } },
  { id: 'lechon', meal: 'lunch', course: 'special', price: 3200, ink: 'oven', name: { en: 'Pig from the clay oven', es: 'Lechón al horno de barro' }, about: { en: 'Eight hours over a slow fire, to share.', es: 'Ocho horas a fuego lento, para compartir.' } },
  { id: 'sancocho', meal: 'lunch', course: 'special', price: 2600, ink: 'pot', name: { en: 'Seven-meat sancocho', es: 'Sancocho de siete carnes' }, about: { en: 'A whole pot of stew, with roots from the farm.', es: 'Un caldero entero, con víveres del conuco.' } },
  { id: 'gallina', meal: 'dinner', course: 'main', price: 790, ink: 'herbs', name: { en: 'Hen with mountain herbs', es: 'Gallina con hierbas' }, about: { en: 'Baked, over vegetables from the garden.', es: 'Al horno, sobre vegetales del huerto.' } },
  { id: 'crema', meal: 'dinner', course: 'main', price: 540, ink: 'corn', name: { en: 'Corn soup', es: 'Crema de maíz' }, about: { en: 'Sweet corn, toast and fried cheese.', es: 'Maíz tierno, pan tostado y queso frito.' } },
];

/** Marks a dish, or rubs the mark out. A visit has one special, so a second one takes its place. */
export function mark(marked: string[], dish: Dish): string[] {
  if (marked.includes(dish.id)) return marked.filter((id) => id !== dish.id);
  const kept = dish.course === 'special' ? marked.filter((id) => DISHES.find((other) => other.id === id)?.course !== 'special') : marked;
  return [...kept, dish.id];
}

export interface Served { meal: Meal; dishes: Dish[] }
export interface Plan {
  /** The meals of each day. One without dishes still has to be chosen. */
  days: Served[][];
  /** Marked dishes that found no place, and whether the group is too small for them. */
  waiting: { dish: Dish; few: boolean }[];
  total: number;
}

/** Puts the marked dishes on the days of a visit, with the rules of the real kitchen. */
export function planMenu(marked: string[], nights: number, adults: number): Plan {
  const chosen = marked.flatMap((id) => DISHES.find((dish) => dish.id === id) ?? []);
  // A dinner brings the meals before it too. Guests arrive after breakfast and leave before dinner.
  const last = Math.max(0, ...chosen.map(({ meal }) => MEALS.indexOf(meal)));
  const days = Array.from({ length: nights + 1 }, (_, day) =>
    MEALS.slice(0, last + 1).filter((meal) => !(day === 0 && meal === 'breakfast') && !(day === nights && meal === 'dinner')).map((meal): Served => ({ meal, dishes: [] })));

  for (const meal of MEALS) {
    const slots = days.flatMap((served, day) => served.filter((slot) => slot.meal === meal).map((slot) => ({ slot, day })));
    const of = (course: Dish['course']) => chosen.filter((dish) => dish.meal === meal && dish.course === course);
    // The special takes hours to cook, so it waits for the day after arriving.
    for (const dish of of('special')) if (adults >= TABLE) (slots.find(({ day }) => day > 0) ?? slots[0])?.slot.dishes.push(dish);
    // Every other meal needs a main, so they take turns until the last day.
    const mains = of('main');
    slots.filter(({ slot }) => !slot.dishes.length).forEach(({ slot }, i) => { if (mains.length) slot.dishes.push(mains[i % mains.length]!); });
    // A starter is never repeated for the guest to pay again.
    of('starter').forEach((dish, i) => slots[i]?.slot.dishes.unshift(dish));
  }

  const served = days.flat().flatMap(({ dishes }) => dishes);
  return {
    days,
    waiting: chosen.filter((dish) => !served.includes(dish)).map((dish) => ({ dish, few: dish.course === 'special' && adults < TABLE })),
    total: served.reduce((sum, { course, price }) => sum + price * (course === 'special' ? 1 : adults), 0),
  };
}

/** How each sound is made from noise: how long it lasts, its pitch, and how it grows and fades. */
const SOUNDS = {
  page: { seconds: 0.75, from: 1400, to: 4200, volume: 0.22, strokes: 1 },
  pencil: { seconds: 0.42, from: 3800, to: 5200, volume: 0.1, strokes: 3 },
  raffia: { seconds: 1.3, from: 900, to: 2600, volume: 0.16, strokes: 4 },
};

/** Paper, pencil and raffia, made in the browser. */
export class PaperSound {
  private context = new AudioContext();

  play(sound: keyof typeof SOUNDS) {
    const { context } = this;
    const { seconds, from, to, volume, strokes } = SOUNDS[sound];
    const length = Math.floor(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let crackle = 0;
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      // Fibres rub and catch: short random jumps over a soft swell.
      if (Math.random() < 0.004) crackle = Math.random();
      crackle *= 0.9985;
      samples[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * progress) ** 1.5 * Math.abs(Math.sin(Math.PI * strokes * progress)) * (0.35 + 0.65 * crackle);
    }
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: from, Q: 0.7 });
    filter.frequency.linearRampToValueAtTime(to, context.currentTime + seconds);
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(filter).connect(new GainNode(context, { gain: volume })).connect(context.destination);
    source.start();
  }

  close() { void this.context.close(); }
}
