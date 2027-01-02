import type { ReactNode } from 'react';

/* What stands beside the trail. Everything rests on y = 0 and grows upwards. */
const INK = '#14173a';
const BONE = '#f5e6cd';
export type Way = 'walk' | 'mule' | 'moto' | 'jeep';

const figures: Record<Way, ReactNode> = {
  walk: <><circle cx="26" cy="8" r="3.6" fill="currentColor" /><path d="M25 16l-3 12 7 6 2 10M22 28l-3 8-6 7M25 16l-8 4-2 7M25 16l5 7 6 2M37 20v24" /></>,
  mule: <><path d="M8 25c2-4 6-5 10-5h10l6-9 1-6 3 5 5 6-3 3-4-1-3 9c-1 3-2 5-3 6v10M27 33v10M13 32v11M18 33v10M18 33c4 1 8 1 11 0M8 25l-3 8M8 25c0 4 2 6 5 7" /><path d="M17 20v7h9v-7" /></>,
  moto: <><circle cx="11" cy="34" r="7" /><circle cx="37" cy="34" r="7" /><path d="M11 34l7-12h12l7 12M18 22l6 12h6l2-10M27 14h5l3 9M12 20h8" /></>,
  jeep: <><path d="M5 33V22h13l3-10h16l5 10v11h-3M30 33H19M8 33H5M21 22h21M30 12v10" /><circle cx="13.500" cy="34" r="5.500" /><circle cx="35" cy="34" r="5" /></>,
};
export const Figure = ({ way }: { way: Way }) => <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{figures[way]}</svg>;

/** Signpost at the fork. Somebody left a rucksack to rest. */
export const Signpost = () => (
  <svg viewBox="-70 -122 140 128" width="140" height="128" aria-hidden="true">
    <ellipse cx="6" cy="1" rx="52" ry="6" fill="#0b1030" opacity=".55" />
    <g stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-5 0V-116H5V0Z" fill="#6b3a2a" /><path d="M20-108H-46L-62-94L-46-80H20Z" fill={BONE} /><path d="M-18-72H34L48-61L34-50H-18Z" fill="#e4cda6" />
      <path d="M-34-90C-34-106-8-106-8-90Z" fill="#ad2c1d" /><path d="M-25-90V-84H-17V-90" fill={BONE} /><path d="M0-61h1M12-61h1M24-61h1" strokeWidth="5" />
      <path d="M22-38C22-46 42-46 42-38" fill="none" /><path d="M12-26C12-42 52-42 52-26V0H12Z" fill="#1c5747" /><path d="M10-24C10-42 54-42 54-24C44-16 20-16 10-24Z" fill="#ffc42e" /><path d="M20-14H44V0H20Z" fill="#ef8468" />
      <rect x="12" y="-52" width="40" height="13" rx="6.500" fill="#ad2c1d" /><path d="M22-52v13M42-52v13" stroke="#ffc42e" />
    </g>
  </svg>
);

/** The owl that watches the pines, on its stump. */
export const Owl = () => (
  <svg viewBox="-50 -112 100 118" width="100" height="118" aria-hidden="true">
    <ellipse cx="0" cy="1" rx="40" ry="6" fill="#0b1030" opacity=".55" />
    <g stroke={INK} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-24 0C-20-10-20-24-20-34H20C20-22 20-10 26 0Z" fill="#6b3a2a" /><ellipse cx="0" cy="-34" rx="20" ry="6" fill="#e4cda6" />
      <path d="M-24-98L-12-92C-4-94 4-94 12-92L24-98C26-84 28-70 24-56C20-42 10-36 0-36S-20-42-24-56C-28-70-26-84-24-98Z" fill="#b98755" />
      <path d="M-14-58C-10-44 10-44 14-58C8-64-8-64-14-58Z" fill={BONE} stroke="none" /><path d="M-6-54v3M0-52v3M6-54v3" strokeWidth="2.500" />
      <circle cx="-10" cy="-76" r="10" fill={BONE} /><circle cx="10" cy="-76" r="10" fill={BONE} /><circle cx="-9" cy="-76" r="5" fill="#ffc42e" /><circle cx="9" cy="-76" r="5" fill="#ffc42e" /><path d="M-9-76h.1M9-76h.1" strokeWidth="4.500" />
      <path d="M-4-70L4-70L0-62Z" fill="#ef8468" strokeWidth="2.200" /><path d="M-25-70C-30-56-26-46-18-42M25-70C30-56 26-46 18-42" fill="none" />
    </g>
    <path transform="translate(36 -98) scale(8)" d="M0-1Q.1-.1 1 0Q.1.1 0 1Q-.1.1-1 0Q-.1-.1 0-1Z" fill="#ffc42e" />
  </svg>
);

type At = { x?: number; y?: number; s?: number };
const Put = ({ x = 0, y = 0, s = 1, children }: At & { children: ReactNode }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>;
const Win = ({ x, y, w = 7, h = 9 }: { x: number; y: number; w?: number; h?: number }) => <rect x={x - w / 2} y={y} width={w} height={h} rx={w / 2.4} fill="#ffc42e" />;

const RedCap = (p: At) => (
  <Put {...p}>
    <path d="M-22 0c5-34 6-70 4-112h36c-2 42-1 78 4 112z" fill="#fff8ea" />
    <path d="M4 0c-1-40 0-76 2-112h12c-2 42-1 78 4 112z" fill="#f6d9d6" />
    <path d="M-19-104c10 9 28 9 38 0l3 12c-13 9-31 9-44 0z" fill="#e4cda6" />
    <path d="M-74-106c0-46 32-78 74-78s74 32 74 78c-22 12-126 12-148 0z" fill="#ad2c1d" />
    <path d="M20-181c32 8 54 36 54 75-10 5-34 8-60 9 22-22 24-56 6-84z" fill="#7e1b12" />
    <g fill="#fff8ea"><ellipse cx="-40" cy="-124" rx="11" ry="9" /><ellipse cx="-14" cy="-156" rx="13" ry="9" /><ellipse cx="2" cy="-119" rx="10" ry="8" /><ellipse cx="33" cy="-146" rx="9" ry="8" /><ellipse cx="51" cy="-116" rx="8" ry="7" /></g>
    <Win x={-8} y={-78} /><Win x={8} y={-78} /><Win x={-8} y={-56} /><Win x={8} y={-56} />
    <path d="M-9 0v-20a9 9 0 0 1 18 0V0z" fill="#14173a" />
  </Put>
);

const Morel = (p: At) => (
  <Put {...p}>
    <path d="M-20 0c4-22 3-38 1-56h38c-2 18-3 34 1 56z" fill="#f5e6cd" />
    <path d="M-40-58c-8-62 8-142 40-150 32 8 48 88 40 150-16 12-64 12-80 0z" fill="#8a4a3c" />
    <path d="M6-206c28 14 41 88 34 148-9 7-28 10-42 9 20-46 22-110 8-157z" fill="#6d372d" />
    {([[-80, 3], [-103, 4], [-126, 3], [-149, 4], [-172, 3], [-192, 1]] as const).map(([y, n], r) =>
      Array.from({ length: n }, (_, i) => {
        const x = (i - (n - 1) / 2) * 17;
        return <rect key={`${r}-${i}`} x={x - 5.5} y={y} width={11} height={15} rx={5} fill={(r * 3 + i * 5) % 4 ? "#ffc42e" : "#3f1d18"} />;
      }))}
    <path d="M-8 0v-18a8 8 0 0 1 16 0V0z" fill="#14173a" />
  </Put>
);

const Hut = (p: At) => (
  <Put {...p}>
    <path d="M-62 0L0-98 62 0z" fill="#f5e6cd" />
    <path d="M-62 0L0-98 62 0" fill="none" stroke="#103a3a" strokeWidth="13" strokeLinejoin="round" strokeLinecap="round" />
    <path d="M22-86v-26h14v48z" fill="#5d3a2e" />
    <path d="M-30 0v-34h60V0z" fill="#ef8468" /><path d="M-10 0v-26h20V0z" fill="#14173a" />
    <circle cx="0" cy="-54" r="10" fill="#ffc42e" /><path d="M0-64v20M-10-54h20" stroke="#5d3a2e" strokeWidth="2.500" />
  </Put>
);

const Pine = (p: At) => (
  <Put {...p}>
    <rect x="-4" y="-14" width="8" height="14" fill="#5d3a2e" />
    <path d="M0-120l24 42H12l20 34H18l20 34h-76l20-34h-14l20-34h-12z" fill="#103a3a" />
    <path d="M0-120l-24 42h12l-20 34h14l-20 34H-4z" fill="#24685a" />
  </Put>
);

/** The house at the end of the trail, with its lights on. */
export const House = () => (
  <svg viewBox="-170 -215 340 235" width="454" height="313" aria-hidden="true">
    <ellipse cx="0" cy="2" rx="160" ry="14" fill="#0b1030" opacity=".5" />
    <Pine x={-134} s={0.86} /><Pine x={140} s={1.02} /><Morel x={76} s={0.84} /><RedCap x={-66} s={1.02} /><Hut x={14} s={0.74} />
  </svg>
);
