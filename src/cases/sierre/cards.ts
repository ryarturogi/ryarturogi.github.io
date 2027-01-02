import type { Lang } from '../../i18n/content';

export type CardId = 'moon' | 'magician' | 'hermit' | 'strength' | 'temperance' | 'star' | 'chariot';
type Word = Record<Lang, string>;
export interface Card { id: CardId; numeral: string; name: Word; page: Word; says: Word }

/** Every page of the site of the farm is a card, with its number in the deck of Marseille. */
export const CARDS: Card[] = [
  { id: 'magician', numeral: 'I', name: { en: 'The Magician', es: 'El Mago' }, page: { en: 'Workshops', es: 'Talleres' }, says: { en: 'The tools are on the table. Bring your hands.', es: 'Las herramientas están en la mesa. Trae tus manos.' } },
  { id: 'chariot', numeral: 'VII', name: { en: 'The Chariot', es: 'El Carro' }, page: { en: 'Getting here', es: 'Cómo llegar' }, says: { en: 'Choose hooves or wheels. The road is the same.', es: 'Escoge patas o ruedas. El camino es el mismo.' } },
  { id: 'hermit', numeral: 'IX', name: { en: 'The Hermit', es: 'El Ermitaño' }, page: { en: 'How to support the farm', es: 'Cómo apoyar la finca' }, says: { en: 'There is a lamp burning up there. Go and see.', es: 'Hay una lámpara encendida allá arriba. Ve a ver.' } },
  { id: 'strength', numeral: 'XI', name: { en: 'Strength', es: 'La Fuerza' }, page: { en: 'Volunteering', es: 'Voluntariado' }, says: { en: 'There is a hole dug and a pine waiting.', es: 'Hay un hoyo abierto y un pino esperando.' } },
  { id: 'temperance', numeral: 'XIV', name: { en: 'Temperance', es: 'La Templanza' }, page: { en: 'Farm shop', es: 'Tienda de la finca' }, says: { en: 'Two jars and patience. The rest takes care of itself.', es: 'Dos frascos y paciencia. Lo demás se hace solo.' } },
  { id: 'star', numeral: 'XVII', name: { en: 'The Star', es: 'La Estrella' }, page: { en: 'Star nights', es: 'Noches de estrellas' }, says: { en: 'Put the lamp out for a while. There is another light up there.', es: 'Apaga la lámpara un rato. Arriba hay otra luz.' } },
  { id: 'moon', numeral: 'XVIII', name: { en: 'The Moon', es: 'La Luna' }, page: { en: 'Day visits and overnights', es: 'Pasar el día o dormir' }, says: { en: 'Stay until the stars come out.', es: 'Quédate hasta que salgan las estrellas.' } },
];
/** The card of fire, earth, air and water. When none of them rules, the Chariot carries everybody. */
export const BY_ELEMENT: CardId[] = ['temperance', 'hermit', 'magician', 'moon'];
