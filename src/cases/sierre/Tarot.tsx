import type { ReactNode } from 'react';
import type { CardId } from './cards';

/* The deck drawn for the site of the farm. Each picture takes 264 by 386 and the bone frame covers what goes over. */
const INK = "#14173a", NIGHT = "#0b1030", INDIGO = "#1d2766", BONE = "#f5e6cd", SAND = "#e4cda6", CLAY = "#ad2c1d", LAMP = "#ffc42e", MOSS = "#1c5747", LEAF = "#3f8a63", DUSK = "#ef8468", SKIN = "#d9976b", BARK = "#6b3a2a", OLIVE = "#6f6a35";
const line = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

export const Star = ({ x, y, r, fill = LAMP }: { x: number; y: number; r: number; fill?: string }) => <path transform={`translate(${x} ${y}) scale(${r})`} d="M0-1Q.1-.1 1 0Q.1.1 0 1Q-.1.1-1 0Q-.1-.1 0-1Z" fill={fill} stroke="none" />;
const Stars = ({ at, fill }: { at: [number, number, number][]; fill?: string }) => <>{at.map(([x, y, r]) => <Star key={`${x}-${y}`} x={x} y={y} r={r} fill={fill} />)}</>;
/** A limb with its outline: the same stroke twice, first in ink. */
const Limb = ({ d, w, fill }: { d: string; w: number; fill: string }) => <g fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={INK} strokeWidth={w + 6} /><path d={d} stroke={fill} strokeWidth={w} /></g>;
const Rhombs = ({ x, y, n, s = 9, a = CLAY, b = BONE }: { x: number; y: number; n: number; s?: number; a?: string; b?: string }) => <>{Array.from({ length: n }, (_, i) => { const cx = x + (i - (n - 1) / 2) * s * 2.1; return <g key={i} stroke="none"><path d={`M${cx} ${y - s}l${s} ${s}l${-s} ${s}l${-s} ${-s}z`} fill={b} /><path d={`M${cx} ${y - s / 2}l${s / 2} ${s / 2}l${-s / 2} ${s / 2}l${-s / 2} ${-s / 2}z`} fill={a} /></g>; })}</>;
const Cap = ({ x, y, s = 1, fill = CLAY, tilt = 0 }: { x: number; y: number; s?: number; fill?: string; tilt?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`} {...line}>
    <path d="M-6 0c2-12 2-22 0-32h13c-2 11-1 21 2 32z" fill={BONE} /><path d="M-26-30c0-20 12-32 27-32s27 12 27 32c-14 7-40 7-54 0z" fill={fill} />
    <g fill={BONE} stroke="none"><circle cx="-10" cy="-42" r="4.500" /><circle cx="6" cy="-51" r="4" /><circle cx="14" cy="-37" r="3.500" /></g>
  </g>
);
const Fir = ({ x, y, s = 1, fill = MOSS }: { x: number; y: number; s?: number; fill?: string }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-74L15-48H8L22-24H12L28 0H-28L-12-24H-22L-8-48H-15Z" fill={fill} {...line} />;
/** A lantern of six sides with a star inside. It hangs from (x, y). */
const Lantern = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} {...line}>
    <path d="M0 0v10" fill="none" /><path d="M-9 20a9 9 0 0 1 18 0" fill="none" /><path d="M-15 28L-9 18H9L15 28Z" fill={INK} />
    <path d="M-15 28H15L19 56L12 70H-12L-19 56Z" fill={LAMP} /><path d="M-14 70H14V77H-14Z" fill={INK} /><Star x={0} y={49} r={15} fill="#fff8ea" /><path d="M0 28v8M0 62v8" />
  </g>
);

const art: Record<CardId, ReactNode> = {
  moon: (
    <>
      <path d="M0 0H264V386H0Z" fill={INDIGO} /><Stars at={[[30, 34, 8], [232, 40, 9], [22, 150, 6], [244, 140, 6], [62, 88, 5], [206, 96, 5]]} fill={BONE} />
      <g transform="translate(132 104)">
        {Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5})`} d={i % 2 ? "M-6-58L0-78L6-58Z" : "M-9-58L0-94L9-58Z"} fill={i % 2 ? DUSK : LAMP} {...line} />)}
        <circle r="60" fill={BONE} {...line} />
        <path d="M12-58.800A60 60 0 1 0 12 58.800C-2 46 2 32-4 22C-8 16 2 12-2 8C-6 6-6 2-2 0C-8-2-16-6-14-10C-10-18-2-24 0-34C2-46 6-54 12-58.800Z" fill={LAMP} {...line} />
        <path d="M-34-14c6 6 14 6 20 1M-24 26c6 3 14 2 20-3" fill="none" {...line} /><circle cx="-30" cy="14" r="6" fill={DUSK} />
        <path d="M22-30c8-4 16 2 16 10M26 24c6 6 16 4 18-4M18 2h8" fill="none" stroke={SAND} strokeWidth="4" strokeLinecap="round" />
      </g>
      {[[58, 206], [96, 222], [132, 212], [168, 222], [206, 206]].map(([x, y]) => <path key={x} d={`M${x} ${y}c-8 12-7 20 0 20s8-8 0-20z`} fill={LAMP} />)}
      <path d="M-4 300C40 262 78 270 132 292C186 270 224 262 268 300V390H-4Z" fill={MOSS} {...line} />
      <g {...line}><path d="M6 300L42 238L78 300Z" fill={CLAY} /><path d="M42 238L42 300L30 300Z" fill={INK} /><path d="M42 238l-6-8M42 238l6-8" /></g>
      <g {...line}><path d="M190 300V268H250V300Z" fill={SAND} /><path d="M182 270L220 234L258 270Z" fill={BARK} /><path d="M212 300v-20h16v20z" fill={LAMP} /></g>
      <path d="M132 292C120 310 156 318 140 338C126 354 118 362 116 390H176C170 366 178 354 172 338C164 318 134 312 132 292Z" fill={SAND} {...line} />
      <g transform="translate(42 286)" fill={NIGHT} stroke={BONE} strokeWidth="2.500" strokeLinejoin="round"><path d="M10 88C-10 88-10 70-3 62C0 70 4 74 10 76C10 62 18 52 26 46C32 40 33 32 32 26C26 24 26 18 28 12L38 14L56-4L61 1L54 16C52 24 54 34 52 44C54 60 54 74 58 88H44L42 68C36 74 36 82 38 88Z" /></g>
      <g transform="translate(188 296)" fill={NIGHT} stroke={BONE} strokeWidth="2.500" strokeLinejoin="round"><path d="M44 78C62 76 58 54 50 58C54 62 50 68 45 68C44 54 38 44 32 38C38 30 38 18 34 4L26 12H16L7 4C4 18 6 30 11 38C2 50-2 66 2 78Z" /></g>
      <Cap x={16} y={382} s={0.62} /><Cap x={248} y={384} s={0.7} fill={DUSK} />
    </>
  ),
  magician: (
    <>
      <path d="M0 0H264V386H0Z" fill={CLAY} />
      <g stroke={LAMP} strokeWidth="3" strokeLinecap="round">{Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, r = i % 2 ? 128 : 158; return <path key={i} d={`M${(132 + Math.cos(a) * 104).toFixed(1)} ${(118 + Math.sin(a) * 104).toFixed(1)}L${(132 + Math.cos(a) * r).toFixed(1)} ${(118 + Math.sin(a) * r).toFixed(1)}`} />; })}</g>
      <circle cx="132" cy="118" r="92" fill={LAMP} {...line} />
      <path d="M132 32C122 20 106 18 104 30S122 44 132 32S158 18 160 30S142 44 132 32Z" fill="none" stroke={INK} strokeWidth="6" />
      <Limb d="M106 176L74 140L62 92" w={22} fill={INDIGO} /><Limb d="M62 92V80" w={11} fill={SKIN} /><Limb d="M44 98L84 40" w={5} fill={BONE} /><Star x={88} y={33} r={15} fill={BONE} />
      <path d="M92 164C100 146 164 146 172 164L206 300H58Z" fill={INDIGO} {...line} />
      <path d="M85 204H180L186 230H78Z" fill={INK} /><Rhombs x={132} y={217} n={5} s={10} /><path d="M89 186H175" stroke={DUSK} strokeWidth="5" /><path d="M76 244H189" stroke={LAMP} strokeWidth="5" />
      <Limb d="M160 172L196 206L204 244" w={22} fill={INDIGO} /><Limb d="M205 252V262" w={11} fill={SKIN} />
      <path d="M106 104H158V130C158 150 146 158 132 158S106 150 106 130Z" fill={SKIN} {...line} />
      <path d="M104 118C104 158 116 184 132 196C148 184 160 158 160 118C154 126 146 128 142 126C136 122 128 122 122 126C118 128 110 126 104 118Z" fill={BONE} {...line} />
      <path d="M116 134c6-6 12-4 16 0c4-4 10-6 16 0M124 144h16" fill="none" {...line} /><path d="M114 112h10M140 112h10" {...line} />
      <path d="M102 104C100 72 114 58 132 58S164 72 162 104Z" fill={DUSK} {...line} /><path d="M98 94H166V110H98Z" fill={BONE} {...line} /><path d="M110 95v14M122 95v14M134 95v14M146 95v14M158 95v14" {...line} />
      <path d="M-4 350H268V390H-4Z" fill={MOSS} {...line} /><path d="M34 300V374M230 300V374" stroke={INK} strokeWidth="18" /><path d="M34 300V372M230 300V372" stroke={BARK} strokeWidth="12" />
      <path d="M14 286H250V306H14Z" fill={BARK} {...line} /><path d="M30 296H86M112 296H176M200 296H236" stroke={INK} strokeWidth="2" />
      <Cap x={46} y={286} s={0.8} /><Cap x={76} y={287} s={0.5} fill={DUSK} />
      <g {...line}><path d="M98 254H134V280C134 284 132 286 128 286H104C100 286 98 284 98 280Z" fill={LEAF} /><path d="M95 246H137V255H95Z" fill={BONE} /><path d="M104 266h24M104 274h24" stroke={BONE} /></g>
      <path d="M148 283L186 276L190 281L150 286Z" fill={BONE} {...line} /><path d="M186 276L208 272" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <g {...line}><path d="M212 262H240L236 286H216Z" fill={DUSK} /><path d="M226 262C226 250 222 244 214 240M226 254C228 246 234 242 240 242" fill="none" stroke={LEAF} strokeWidth="5" /></g>
      <path d="M8 376l6-16l6 16M66 380l6-18l6 18M118 378l6-16l6 16M176 380l6-18l6 18M246 376l6-16l6 16" fill="none" stroke={LEAF} strokeWidth="4" strokeLinejoin="round" />
    </>
  ),
  temperance: (
    <>
      <path d="M0 0H264V386H0Z" fill={LAMP} />
      <circle cx="214" cy="58" r="30" fill={CLAY} {...line} /><g {...line}>{Array.from({ length: 10 }, (_, i) => <path key={i} transform={`rotate(${i * 36} 214 58)`} d="M214 20v-12" />)}</g>
      <path d="M-4 268L58 206L104 252L164 188L268 280V390H-4Z" fill={DUSK} {...line} /><path d="M-4 312C60 284 120 300 268 290V390H-4Z" fill={MOSS} {...line} />
      <g transform="translate(92 104) rotate(52)">
        <g {...line}><path d="M-38-6C-78-46-104-32-128-54C-126-28-112-20-104-18C-116-14-124-16-132-22C-126 2-108 8-98 6C-104 14-112 14-118 12C-104 36-62 38-38 24Z" fill={BONE} /><path d="M-104-18C-86-14-66-8-48 2M-98 6C-80 6-64 8-48 12" fill="none" /></g>
        <g {...line}><path d="M38-6C66-52 86-46 104-74C110-48 100-36 92-30C104-32 110-38 116-46C118-20 100-8 90-6C98-2 104-4 110-8C104 20 66 36 38 24Z" fill={BONE} /><path d="M92-30C76-22 62-12 48 2M90-6C74-2 62 4 48 12" fill="none" /></g>
        <path d="M-28-46H28V-38C38-34 42-26 42-16V40C42 48 37 52 29 52H-29C-37 52-42 48-42 40V-16C-42-26-38-34-28-38Z" fill={BONE} {...line} />
        <path d="M-36 44V-6L38-34V40C38 45 35 47 29 47H-29C-34 47-36 46-36 44Z" fill={CLAY} /><g fill={DUSK}><circle cx="-20" cy="20" r="5" /><circle cx="4" cy="34" r="4" /><circle cx="20" cy="4" r="6" /><circle cx="0" cy="8" r="3" /></g>
      </g>
      <path d="M126 74C168 84 186 132 184 236" fill="none" stroke={INK} strokeWidth="20" strokeLinecap="round" /><path d="M126 74C168 84 186 132 184 238" fill="none" stroke={CLAY} strokeWidth="14" strokeLinecap="round" /><path d="M150 92C168 110 178 146 181 186" fill="none" stroke={DUSK} strokeWidth="4" strokeLinecap="round" />
      <g transform="translate(184 276)">
        <path d="M-32-52H32V-42C44-38 48-30 48-18V48C48 58 42 62 32 62H-32C-42 62-48 58-48 48V-18C-48-30-44-38-32-42Z" fill={BONE} {...line} />
        <path d="M-42-4C-28-12-14 4 0-4S28-12 42-4V46C42 53 38 56 31 56H-31C-38 56-42 53-42 46Z" fill={CLAY} /><path d="M0-46V0" stroke={CLAY} strokeWidth="14" />
        <g fill={DUSK}><circle cx="-28" cy="12" r="5" /><circle cx="26" cy="8" r="4" /><circle cx="32" cy="38" r="5" /><circle cx="-32" cy="40" r="4" /></g>
        <rect x="-22" y="14" width="44" height="32" rx="3" fill={BONE} {...line} /><path d="M-11 34c0-13 22-13 22 0zM-3 34h6v7h-6z" fill={INK} />
      </g>
      <Cap x={34} y={352} s={0.9} /><Cap x={74} y={366} s={0.66} fill={LAMP} tilt={6} /><Cap x={108} y={360} s={0.5} />
      <g fill="none" stroke={LEAF} strokeWidth="5" strokeLinecap="round"><path d="M236 384C236 366 246 356 258 352M226 384C224 370 216 364 206 362M16 384v-14" /></g>
    </>
  ),
  hermit: (
    <>
      <path d="M0 0H264V386H0Z" fill={NIGHT} />
      <circle cx="66" cy="152" r="112" fill="#1f2a63" /><circle cx="66" cy="152" r="82" fill="#54407a" /><circle cx="66" cy="152" r="54" fill={DUSK} />
      <Stars at={[[222, 34, 10], [240, 100, 6], [188, 22, 5], [24, 26, 7], [118, 26, 5], [246, 168, 5]]} fill={BONE} />
      <path d="M-4 316L34 270L62 296L98 246L138 292L196 232L268 306V390H-4Z" fill={INDIGO} {...line} /><path d="M98 246L112 262L102 268L92 262L84 266ZM196 232L214 252L200 256L190 250L178 252Z" fill={BONE} {...line} />
      <Limb d="M222 118C214 180 226 250 222 356" w={8} fill={BARK} />
      <path d="M158 58C126 54 108 78 110 108C111 124 116 134 122 142C98 178 88 262 82 352C124 366 184 366 226 352C226 262 214 176 188 142C200 108 192 62 158 58Z" fill={OLIVE} {...line} />
      <path d="M188 142C214 176 226 262 226 352C210 358 194 360 178 361C190 280 188 200 168 152Z" fill="#4c4a22" />
      <path d="M134 84C116 90 114 118 124 136C140 146 158 138 160 118C162 98 152 80 134 84Z" fill={INK} />
      <path d="M124 100C130 92 146 94 150 106V126H126L124 118L114 116C116 110 122 108 124 100Z" fill={SKIN} {...line} /><path d="M128 106h9" {...line} />
      <path d="M120 122C126 118 132 122 138 118C146 116 152 112 153 104C162 128 156 170 128 206C108 184 106 148 120 122Z" fill={BONE} {...line} /><path d="M124 142C120 156 122 172 128 186M136 138C136 154 134 164 132 174" fill="none" {...line} />
      <path d="M86 300C126 314 184 314 224 300L225 330C184 344 126 344 84 330Z" fill={CLAY} {...line} />
      <g transform="translate(0 0)">{[104, 130, 156, 182, 206].map((x, i) => <g key={x} transform={`translate(${x} ${[319, 324, 325, 324, 319][i]})`}><path d="M0-10L10 0L0 10L-10 0Z" fill={BONE} /><path d="M0-5L5 0L0 5L-5 0Z" fill={INK} /></g>)}</g>
      <path d="M150 158C128 158 98 146 76 128L64 150C86 178 120 200 146 200C166 196 168 164 150 158Z" fill={OLIVE} {...line} /><Limb d="M70 136L64 126" w={13} fill={SKIN} /><Lantern x={62} y={120} s={0.98} />
      <Limb d="M206 216L221 212" w={13} fill={SKIN} /><path d="M184 168C204 178 212 196 212 208L198 226C186 220 174 208 170 196Z" fill={OLIVE} {...line} />
      <path d="M-4 352C60 336 200 338 268 354V390H-4Z" fill={MOSS} {...line} /><path d="M108 350l-14 12h30M182 350l14 12h-26" fill={SKIN} {...line} />
      <Cap x={28} y={364} s={0.78} /><Cap x={246} y={370} s={0.6} fill={DUSK} />
    </>
  ),
  chariot: (
    <>
      <path d="M0 0H264V386H0Z" fill={LEAF} /><circle cx="132" cy="150" r="120" fill={DUSK} {...line} />
      <path d="M-4 250L40 196L70 226L112 174L160 232L206 182L268 250V390H-4Z" fill={MOSS} {...line} />
      <path d="M96 386L118 236H146L168 386Z" fill={SAND} {...line} />
      <Fir x={26} y={262} s={0.9} fill={INK} /><Fir x={240} y={262} s={1} fill={INK} />
      <path d="M66 98V226M198 98V226" stroke={INK} strokeWidth="13" /><path d="M66 98V226M198 98V226" stroke={BONE} strokeWidth="7" />
      <path d="M46 96C60 40 204 40 218 96Z" fill={INDIGO} {...line} /><path d="M46 94H218V110L203 122L189 110L175 122L161 110L146 122L132 110L118 122L103 110L89 122L75 110L61 122L46 110Z" fill={CLAY} {...line} />
      <Stars at={[[132, 72, 12], [96, 78, 7], [168, 78, 7]]} fill={LAMP} />
      <path d="M94 230C94 178 108 166 132 166S170 178 170 230Z" fill={INDIGO} {...line} /><Rhombs x={132} y={208} n={3} s={9} />
      <circle cx="132" cy="146" r="21" fill={SKIN} {...line} /><path d="M120 158c4 14 20 14 24 0c-8 4-16 4-24 0z" fill={BARK} {...line} /><path d="M123 146h5M137 146h5" {...line} /><path d="M108 138C108 110 156 110 156 138C140 132 124 132 108 138Z" fill={LAMP} {...line} /><Star x={132} y={124} r={8} fill={CLAY} />
      <g {...line}><path d="M56 226H208L216 302H48Z" fill={CLAY} /><path d="M66 214H198V230H66Z" fill={BONE} /><circle cx="78" cy="262" r="14" fill={LAMP} /><circle cx="186" cy="262" r="14" fill={LAMP} /><path d="M104 246H160V284H104Z" fill={INK} /><path d="M113 250v30M123 250v30M132 250v30M141 250v30M151 250v30" stroke={BONE} /><path d="M40 296H224V310H40Z" fill={BONE} /></g>
      <path d="M50 310h26v32h-26zM188 310h26v32h-26z" fill={INK} />
      {[[-1, 58, BONE, INK], [1, 206, BARK, INK]].map(([d, x, fill]) => (
        <g key={String(d)} transform={`translate(${x} 300) scale(${Number(d) * 0.94} .94)`} {...line}>
          <path d="M-26 90C-28 56-22 34-10 24H22C32 40 34 64 34 90Z" fill={fill as string} />
          <path d="M-10-16C-24-38-22-60-14-66C-4-56-2-36 0-20ZM16-20C16-44 26-62 34-64C38-50 32-28 24-12Z" fill={fill as string} />
          <path d="M-12-14C-4-24 18-24 26-14C28 4 22 26 20 44C18 58-4 58-6 44C-8 26-14 4-12-14Z" fill={fill as string} /><path d="M-8 34C-2 28 16 28 22 34C21 44 20 50 16 54H-2C-6 50-7 44-8 34Z" fill={DUSK} />
          <path d="M-5 2v5M19 2v5M2 43v2M12 43v2" strokeWidth="4.500" /><path d="M-11 18H25M-8 32" fill="none" stroke={CLAY} strokeWidth="5" />
        </g>
      ))}
    </>
  ),
  strength: (
    <>
      <path d="M0 0H264V386H0Z" fill={SAND} />
      <g {...line}>{Array.from({ length: 20 }, (_, i) => <path key={i} transform={`translate(132 136) rotate(${i * 18})`} d={i % 2 ? "M-9-100L0-128L9-100Z" : "M-13-100L0-152L13-100Z"} fill={i % 2 ? LAMP : DUSK} />)}</g>
      <circle cx="132" cy="136" r="102" fill={CLAY} {...line} />
      <path d="M-4 286L48 232L92 272L150 222L206 270L268 226V390H-4Z" fill={LEAF} {...line} />
      <Fir x={22} y={304} s={0.82} fill={INK} /><Fir x={246} y={300} s={0.7} fill={INK} />
      <path d="M-4 330C60 306 190 306 268 332V390H-4Z" fill={BARK} {...line} /><path d="M18 352h20M60 366h26M196 368h28M226 346h16" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M132 36C120 22 102 20 100 33S120 48 132 36S162 20 164 33S144 48 132 36Z" fill="none" stroke={BONE} strokeWidth="6" />
      <path d="M94 176C104 160 160 160 170 176L204 334C160 350 104 350 60 334Z" fill={INDIGO} {...line} />
      <path d="M87 206H177L181 228H82Z" fill={LAMP} {...line} /><Rhombs x={132} y={217} n={4} s={9} />
      <path d="M108 112H156V136C156 156 146 166 132 166S108 156 108 136Z" fill={SKIN} {...line} /><path d="M119 128h6M139 128h6" {...line} /><path d="M122 148c6 5 14 5 20 0" fill="none" {...line} />
      <path d="M106 122C104 108 112 100 132 100S160 108 158 122C150 112 114 112 106 122Z" fill={INK} /><path d="M72 108C92 92 172 92 192 108C176 122 88 122 72 108Z" fill={LAMP} {...line} /><path d="M104 102C104 76 114 68 132 68S160 76 160 102C146 110 118 110 104 102Z" fill={LAMP} {...line} /><path d="M105 94C120 102 144 102 159 94" fill="none" stroke={CLAY} strokeWidth="7" />
      <path d="M100 330C100 312 114 306 132 306S164 312 164 330C164 350 150 358 132 358S100 350 100 330Z" fill={INK} /><path d="M108 328C108 314 120 310 132 310S156 314 156 328C156 342 146 350 132 350S108 342 108 328Z" fill="#8a4a3c" />
      <path d="M132 318V288" stroke={INK} strokeWidth="13" /><path d="M132 318V286" stroke={BARK} strokeWidth="7" /><Fir x={132} y={304} s={0.98} fill={LEAF} /><Star x={132} y={226} r={10} fill={BONE} />
      <Limb d="M98 186L66 256L104 322" w={20} fill={INDIGO} /><Limb d="M166 186L198 256L160 322" w={20} fill={INDIGO} /><Limb d="M106 324L114 330" w={14} fill={SKIN} /><Limb d="M158 324L150 330" w={14} fill={SKIN} />
      <g transform="translate(200 296)" fill={DUSK} stroke={INK} strokeWidth="3" strokeLinejoin="round"><path d="M44 78C62 76 58 54 50 58C54 62 50 68 45 68C44 54 38 44 32 38C38 30 38 18 34 4L26 12H16L7 4C4 18 6 30 11 38C2 50-2 66 2 78Z" /><path d="M14 22v3M27 22v3M17 32c3 3 5 3 7 0" fill="none" strokeLinecap="round" /></g>
      <Cap x={34} y={376} s={0.72} />
    </>
  ),
  star: (
    <>
      <path d="M0 0H264V386H0Z" fill="#54407a" />
      <g transform="translate(132 104)">
        <g {...line}>{Array.from({ length: 8 }, (_, i) => <path key={i} transform={`rotate(${i * 45 + 22.5})`} d="M-10-20L0-70L10-20Z" fill={DUSK} />)}{Array.from({ length: 8 }, (_, i) => <path key={i} transform={`rotate(${i * 45})`} d="M-14-24L0-92L14-24Z" fill={LAMP} />)}</g>
        <circle r="31" fill={BONE} {...line} /><Star x={0} y={0} r={22} fill={CLAY} />
      </g>
      <Stars at={[[34, 42, 14], [230, 42, 14], [24, 116, 11], [240, 116, 11], [44, 184, 13], [220, 184, 13], [132, 208, 9]]} fill={BONE} />
      <path d="M-4 278L44 222L82 262L128 214L178 264L222 220L268 270V390H-4Z" fill={INDIGO} {...line} /><path d="M128 214L142 228L132 234L122 228L114 230Z" fill={BONE} {...line} />
      <path d="M-4 306C70 288 180 288 268 304V390H-4Z" fill={MOSS} {...line} />
      <path d="M-4 340C30 326 96 328 122 344C140 356 126 374 130 390H-4Z" fill="#4a57a8" {...line} /><path d="M14 356c14-5 28-5 42 0M52 372c12-4 24-4 36 0" fill="none" stroke={BONE} strokeWidth="3" strokeLinecap="round" />
      <Limb d="M120 270L88 268L70 276" w={15} fill={CLAY} /><Limb d="M168 270L198 266L214 274" w={15} fill={CLAY} />
      <path d="M144 244C168 246 182 268 192 352C164 364 124 364 96 352C106 268 120 246 144 244Z" fill={CLAY} {...line} /><path d="M103 312C130 322 158 322 185 312L189 332C160 344 128 344 99 332Z" fill={LAMP} {...line} /><Rhombs x={144} y={329} n={4} s={8} a={INK} />
      <circle cx="144" cy="234" r="20" fill={BARK} {...line} /><path d="M137 250C130 272 136 290 144 302C152 290 158 272 151 250Z" fill={BARK} {...line} /><path d="M139 268h10M140 284h8" {...line} />
      <path d="M40 300C34 314 34 326 36 344M50 302C46 316 46 328 48 348" fill="none" stroke={BONE} strokeWidth="5" strokeLinecap="round" />
      <path d="M238 300C244 314 244 326 242 342M228 302C232 318 232 328 230 350" fill="none" stroke={BONE} strokeWidth="5" strokeLinecap="round" />
      <g {...line}><path transform="translate(58 282) rotate(-62)" d="M-8-22H8V-14C18-10 20 0 20 6C20 18 12 24 0 24S-20 18-20 6C-20 0-18-10-8-14Z" fill={DUSK} /><path transform="translate(224 280) rotate(62)" d="M-8-22H8V-14C18-10 20 0 20 6C20 18 12 24 0 24S-20 18-20 6C-20 0-18-10-8-14Z" fill={LAMP} /></g>
      <Cap x={238} y={378} s={0.66} /><g fill="none" stroke={LEAF} strokeWidth="5" strokeLinecap="round"><path d="M204 384C204 368 196 360 186 358M212 384v-16" /></g>
    </>
  ),
};

/** The back: the weave of the blanket around a star. */
export const Back = () => (
  <svg viewBox="0 0 300 500" aria-hidden="true">
    <rect width="300" height="500" rx="16" fill={BONE} /><rect x="7" y="7" width="286" height="486" rx="10" fill="none" stroke={INK} strokeWidth="1.500" /><rect x="18" y="18" width="264" height="464" rx="4" fill={INDIGO} stroke={INK} strokeWidth="3.500" />
    <path d="M20 20H280V70H20ZM20 430H280V480H20Z" fill={CLAY} />{[45, 455].map((y) => <Rhombs key={y} x={150} y={y} n={6} s={17} a={INK} />)}
    <g {...line}>{Array.from({ length: 16 }, (_, i) => <path key={i} transform={`translate(150 250) rotate(${i * 22.5})`} d={i % 2 ? "M-9-74L0-104L9-74Z" : "M-13-74L0-126L13-74Z"} fill={i % 2 ? DUSK : LAMP} />)}<circle cx="150" cy="250" r="74" fill={NIGHT} /></g>
    <Star x={150} y={250} r={58} fill={BONE} /><Star x={150} y={250} r={24} fill={CLAY} /><Stars at={[[52, 108, 9], [248, 108, 9], [52, 392, 9], [248, 392, 9], [150, 98, 6], [150, 402, 6]]} fill={BONE} />
  </svg>
);

/** The whole card: number above, picture, and name below. It is decoration, the text that counts goes outside. */
export const Face = ({ id, numeral, name }: { id: CardId; numeral: string; name: string }) => (
  <svg viewBox="0 0 300 500" aria-hidden="true">
    <svg x="18" y="48" width="264" height="386" viewBox="0 0 264 386">{art[id]}</svg>
    <path fillRule="evenodd" d="M16 0H284A16 16 0 0 1 300 16V484A16 16 0 0 1 284 500H16A16 16 0 0 1 0 484V16A16 16 0 0 1 16 0ZM18 48V434H282V48Z" fill={BONE} />
    <path d="M18 48H282V434H18Z" fill="none" stroke={INK} strokeWidth="3.500" /><rect x="7" y="7" width="286" height="486" rx="10" fill="none" stroke={INK} strokeWidth="1.500" />
    <g fill={CLAY}>{[62, 238].map((x) => <path key={x} d={`M${x} 20l8 8l-8 8l-8-8z`} />)}<path d="M82 27h20v2h-20zM198 27h20v2h-20z" /></g>
    <text x="150" y="37" textAnchor="middle" fontSize="25" fontWeight="700" letterSpacing="1.5" fill={INK}>{numeral}</text>
    <text x="150" y="477" textAnchor="middle" fontSize="38" fontWeight="700" fill={INK}>{name}</text>
  </svg>
);
