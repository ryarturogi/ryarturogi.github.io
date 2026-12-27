import { useSyncExternalStore } from 'react';

/** The book that the instructor's screen and the school's screen share. The two are separate islands on the page. */
export type Code = 'MDST' | 'MDPP' | 'MDCY' | 'MDJB' | 'MDPC' | 'MDBH';
export type Reason = 0 | 1 | 2;
export interface Entry { id: number; route: Code[]; solo: boolean; hobbs: number; tach: number; from: number; voided?: Reason }
interface Book { entries: Entry[]; night: boolean }

export const BASE: Code = 'MDST';
export const NAMES: Record<Code, string> = { MDST: 'Santiago', MDPP: 'Puerto Plata', MDCY: 'Samaná', MDJB: 'La Isabela', MDPC: 'Punta Cana', MDBH: 'Barahona' };

/** Invented: the people, the airplane, what the hours cost, and where the accounts start. */
export const STUDENT = 'Elena Cruz';
export const INSTRUCTOR = 'Tomás Rey';
export const TAIL = 'HI-102';
export const INTERVAL = 50;
const PRICE = 180;
const PAY = 30;
const START = { hobbs: 2418.6, tach: 1932.4, student: 5.6, inspection: 21.4 };

export const tenth = (value: number) => Math.round(value * 10) / 10;

/** Every account is the sum of the flights that still count. Nothing is stored, so nothing has to be put back. */
export function accountsOf(entries: Pick<Entry, 'solo' | 'hobbs' | 'tach' | 'voided'>[]) {
  const live = entries.filter((entry) => entry.voided === undefined);
  const sum = (of: (entry: (typeof live)[number]) => number) => live.reduce((total, entry) => total + of(entry), 0);
  return {
    student: tenth(START.student - sum((e) => e.hobbs)),
    inspection: tenth(START.inspection - sum((e) => e.tach)),
    bill: Math.round(sum((e) => e.hobbs) * PRICE),
    pay: Math.round(sum((e) => (e.solo ? 0 : e.hobbs)) * PAY),
  };
}

/** The clocks are in the airplane, so voiding a flight on paper does not turn them back. */
export const clocksOf = (entries: Entry[]) =>
  entries.reduce((at, entry) => ({ hobbs: tenth(at.hobbs + entry.hobbs), tach: tenth(at.tach + entry.tach) }), { hobbs: START.hobbs, tach: START.tach });

export type Tone = 'ok' | 'warn' | 'bad';
/** The limits of the real system: caution at 20 hours, act at 10. */
export const inspectionTone = (left: number): Tone => (left <= 10 ? 'bad' : left <= 20 ? 'warn' : 'ok');
export const LOW = 5;
export const balanceTone = (left: number): Tone => (left < 0 ? 'bad' : left < LOW ? 'warn' : 'ok');

let book: Book = { entries: [], night: false };
const empty = book;
const readers = new Set<() => void>();
export function write(change: Partial<Book>) {
  book = { ...book, ...change };
  for (const read of readers) read();
}
export const useBook = () => useSyncExternalStore((read) => { readers.add(read); return () => { readers.delete(read); }; }, () => book, () => empty);
