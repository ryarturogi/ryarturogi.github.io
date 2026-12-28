/** Reads a stay from a sentence, in Spanish or English. These are fixed rules, not AI: a shorter version of the ones in Oconuco. */
export interface Said { from?: number; to?: number; nights?: number; adults?: number; children?: number; people?: number }

/** In this demo it is always Monday, January 4. */
export const TODAY = 4;
export const DAYS = 31;
const NUMBERS = ['un una uno one', 'dos two', 'tres three', 'cuatro four', 'cinco five', 'seis six', 'siete seven', 'ocho eight', 'nueve nine', 'diez ten', 'once eleven', 'doce twelve'];
const WEEK = ['lunes monday', 'martes tuesday', 'miercoles wednesday', 'jueves thursday', 'viernes friday', 'sabado saturday', 'domingo sunday'];
const MONTH = '(?:enero|ene|january|jan)';
const DAY = `(?:${MONTH} )?(\\d{1,2})(?:st|nd|rd|th)?(?: (?:de |of )?${MONTH})?`;

const any = (names: string) => new RegExp(`\\b(?:${names.replaceAll(' ', '|')})\\b`, 'g');
const find = (text: string, pattern: string) => { const found = new RegExp(pattern).exec(text)?.slice(1).find(Boolean); return found === undefined ? undefined : Number(found); };

/** Writes every number and every day in digits, so the rules below only have to read one form. */
function plain(sentence: string) {
  let text = sentence.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\ba (?=child|kid|night)/g, '1 ');
  NUMBERS.forEach((names, i) => { text = text.replace(any(names), String(i + 1)); });
  // The week that starts today has its own days, and a Monday is the next one.
  WEEK.forEach((names, i) => { text = text.replace(any(names), `${TODAY + (i || 7)}th`); });
  return text.replace(/\bfin(?:de)?(?: de semana)?\b|\bweekend\b/g, `${TODAY + 4}th to ${TODAY + 6}th`);
}

export function readStay(sentence: string): Said {
  let text = plain(sentence);
  const said: Said = {};
  const nights = /(?:para |for )?(\d+) (?:noches?|nights?)/.exec(text);
  if (nights) { said.nights = Number(nights[1]); text = text.replace(nights[0], ','); }
  const range = new RegExp(`${DAY}\\s*(?:al?|hasta(?: el)?|to|till|until|through|-|–)\\s*(?:the )?${DAY}`).exec(text);
  if (range) {
    [said.from, said.to] = [Number(range[1]), Number(range[2])];
    text = text.replace(range[0], ',');
  } else {
    said.from = find(text, `${MONTH} (\\d{1,2})|(\\d{1,2})(?:st|nd|rd|th| (?:de |of )?${MONTH})\\b|\\b(?:el|the|on|from|desde|until|hasta)(?: the| el)? (\\d{1,2})\\b`);
  }
  said.adults = find(text, '(\\d+) (?:adult|mayores)');
  said.children = /\b(?:sin|no|without) (?:nin|hij|child|kids)/.test(text) ? 0 : find(text, '(\\d+) (?:nin|hij|menor|child|kid)');
  said.people = find(text, '\\b(?:somos|seremos|vamos|we are|we\'re|for|para)(?: 1 (?:familia|grupo|family|group) (?:de|of))? (\\d+)\\b|(\\d+) (?:personas?|people|guests?|of us)')
    ?? (/\b(?:pareja|couple|mi \w+ y yo|my \w+ and i)\b/.test(text) ? 2 : /\b(?:solo yo|just me)\b/.test(text) ? 1 : undefined);
  return Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined));
}

/** A number and nothing else, which answers the question that was asked. */
export const readNumber = (sentence: string) => find(plain(sentence).trim(), '^(\\d+)(?:th)?\\.?$');
