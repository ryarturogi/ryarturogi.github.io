import type { Person } from './rules';

/** The people of VitalCheck, as the project draws them: a print in few inks, with lines that are cut and not stroked. Decorative: the text beside them says everything. */
const NIGHT = '#150e45';
const PEACH = '#ffb597';
const OVERPRINT = '#8c4a48';
const CLAY = '#cc7a5c';
const PALE = '#ffe3d6';
const COBALT = '#2438d6';

type Cut = readonly [x1: number, y1: number, cx: number, cy: number, x2: number, y2: number];
/** A gouge mark along a curve: pointed at both ends, `width` at its widest. */
const gouge = ([x1, y1, cx, cy, x2, y2]: Cut, width: number) => {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const nx = (-(y2 - y1) / length) * width;
  const ny = ((x2 - x1) / length) * width;
  const at = (n: number) => Math.round(n * 10) / 10;
  return `M${x1} ${y1}Q${at(cx + nx)} ${at(cy + ny)} ${x2} ${y2}Q${at(cx - nx)} ${at(cy - ny)} ${x1} ${y1}z`;
};
const Cuts = ({ lines, width, fill }: { lines: readonly Cut[]; width: number; fill: string }) => <path d={lines.map((line) => gouge(line, width)).join('')} fill={fill} />;

const HEAD = 'M206 84C228 98 236 120 234 140C233 149 238 155 243 165L259 188C262 195 256 199 247 199C244 203 246 205 251 208C258 212 257 218 250 220C257 223 256 231 248 234C244 239 250 244 249 253C247 268 228 272 210 266C190 260 176 250 168 236L120 214C104 150 130 84 206 84z';
const LIT = 'M206 84C228 98 236 120 234 140C233 149 238 155 243 165L259 188C262 195 256 199 247 199C244 203 246 205 251 208C258 212 257 218 250 220C257 223 256 231 248 234C244 239 250 244 249 253C247 268 228 272 210 266C222 256 226 244 219 232C208 214 214 204 222 196C212 184 206 170 208 152C209 128 206 106 190 86z';

const Features = ({ mouth = true }: { mouth?: boolean }) => (
  <>
    <path d="M203 162Q217 147 234 154Q234 169 222 172Q210 171 203 162z" fill="#fff" />
    <path d="M220 158Q232 156 233 163Q231 172 223 172Q216 168 220 158zM198 163Q215 142 236 152L235 157Q217 151 203 164zM199 142Q213 125 234 138L232 142Q215 134 201 145z" fill={NIGHT} />
    {mouth && <path d="M229 218Q240 229 252 220Q241 223 229 218z" fill={NIGHT} />}
  </>
);

/** A phone held from below: the palm behind it, the thumb and the fingers in front. */
function Phone({ transform, skin }: { transform: string; skin: string }) {
  return (
    <g transform={transform}>
      <path d="M-38 58C-44 40 -40 20 -28 8L34 10C46 34 42 58 30 78L26 112L-20 112C-18 92 -30 78 -38 58z" fill={skin} />
      <rect x="-38" y="-70" width="76" height="138" rx="12" fill={NIGHT} stroke="#fff" strokeWidth="2.5" />
      <rect x="-31" y="-61" width="62" height="120" rx="6" fill="#fff" />
      <g transform="translate(-23 -46) scale(.46)"><path d="M16 50L42 84L86 26" fill="none" stroke={COBALT} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" /><circle cx="40" cy="27" r="12" fill={PEACH} /></g>
      <path d="M27 -3C40 -8 51 -3 51 7C57 13 56 24 51 28C55 34 53 43 48 46C50 55 44 64 34 62L26 58C22 54 23 47 27 44C22 39 22 32 26 28C21 22 21 15 26 12C21 8 22 0 27 -3z" fill={skin} />
      <Cuts width={3.4} fill={NIGHT} lines={[[24, 12, 38, 7, 53, 11], [24, 28, 38, 24, 53, 28], [25, 44, 38, 41, 50, 46]]} />
      <path d="M-44 66C-54 44 -46 22 -32 10C-22 2 -11 9 -15 21C-21 36 -20 50 -12 68z" fill={skin} />
      <Cuts width={3} fill={NIGHT} lines={[[-27, 17, -21, 11, -16, 16]]} />
    </g>
  );
}

const CURLS: readonly Cut[] = [[122, 54, 92, 72, 92, 112], [152, 50, 118, 70, 112, 120], [184, 58, 146, 76, 138, 128], [204, 74, 172, 88, 162, 122], [80, 118, 66, 142, 78, 166], [106, 130, 90, 154, 102, 182], [132, 142, 118, 158, 126, 180], [78, 184, 74, 210, 98, 224], [110, 190, 100, 208, 120, 224]];
const WEAVE: readonly Cut[] = [[124, 308, 134, 300, 146, 302], [152, 300, 162, 294, 174, 297], [180, 296, 190, 295, 200, 301], [120, 336, 132, 328, 144, 330], [150, 328, 162, 322, 173, 325], [180, 325, 191, 325, 202, 331], [208, 332, 218, 335, 226, 343], [120, 364, 132, 357, 143, 359], [150, 357, 161, 352, 172, 355], [179, 355, 190, 355, 201, 361], [122, 392, 133, 386, 144, 388], [151, 386, 162, 381, 173, 384], [180, 385, 190, 385, 199, 390]];
const SHADE: readonly Cut[] = [[92, 284, 40, 306, 14, 352], [98, 296, 52, 318, 28, 366], [100, 312, 62, 334, 42, 380], [100, 330, 74, 350, 58, 392], [100, 350, 86, 366, 76, 400]];
const AFRO: readonly Cut[] = [[100, 62, 110, 44, 128, 56], [142, 56, 154, 40, 170, 54], [70, 98, 80, 80, 98, 92], [112, 96, 124, 78, 140, 92], [156, 94, 168, 76, 184, 90], [190, 74, 202, 64, 212, 80], [60, 138, 70, 120, 88, 132], [100, 136, 112, 118, 128, 132], [144, 130, 156, 116, 170, 128], [76, 176, 88, 158, 104, 170], [112, 176, 122, 160, 136, 172]];
/** The sleeve of the arm that holds the phone. */
const SLEEVE = 'M214 404C234 368 260 342 286 322C300 334 320 344 340 346C334 372 318 392 302 404z';
const FOLDS: readonly Cut[] = [[258, 344, 232, 368, 214, 404], [284, 330, 302, 346, 332, 354]];

function Yesenia() {
  return (
    <>
      <path d="M-30 404C-22 326 40 288 108 276L176 262C226 272 250 300 262 352L268 404z" fill="#fff" />
      <Cuts lines={SHADE} width={9} fill={COBALT} /><Cuts lines={WEAVE} width={5} fill={COBALT} />
      <path d="M112 200L106 282C126 306 164 304 184 276L180 236z" fill={OVERPRINT} />
      <path d={HEAD} fill={OVERPRINT} /><path d={LIT} fill={PEACH} />
      <Features />
      <path d="M214 82C196 40 120 36 92 84C62 92 46 132 62 164C48 196 66 236 102 238C118 250 134 240 136 222C150 216 152 200 146 188C160 176 158 160 160 146C184 142 208 118 214 82z" fill={NIGHT} />
      <Cuts lines={CURLS} width={7} fill={PEACH} />
      <circle cx="150" cy="200" r="9" fill="#fff" />
      <Phone transform="translate(324 246) rotate(12)" skin={OVERPRINT} />
      <path d={SLEEVE} fill="#fff" /><Cuts lines={FOLDS} width={4} fill={COBALT} />
    </>
  );
}

function Rosa() {
  return (
    <>
      <path d="M-30 404C-22 316 56 276 126 264C206 272 250 300 262 352L268 404z" fill="#fff" />
      <path d="M104 268L126 310L170 268L162 264L127 296L112 264z" fill={NIGHT} />
      <Cuts width={5} fill={NIGHT} lines={[[127, 302, 130, 350, 126, 404], [36, 300, 10, 338, 4, 394], [54, 298, 30, 340, 24, 400], [72, 302, 52, 346, 46, 404], [206, 290, 226, 330, 232, 388], [188, 294, 210, 338, 214, 396]]} />
      <g transform="translate(-14 0) rotate(10 180 180)">
        <path d="M118 200L106 282C132 304 170 296 192 262L184 236z" fill={CLAY} />
        <path d={HEAD} fill={CLAY} /><path d={LIT} fill={PALE} />
        <Features />
        <g fill="none" stroke={NIGHT} strokeWidth="4.5"><circle cx="221" cy="161" r="21" /><path d="M200 158L150 166" /></g>
        <path d="M212 92C190 58 118 58 96 104C82 140 90 186 110 212C124 210 130 196 128 180C142 176 148 160 148 142C178 138 202 120 212 92z" fill="#fff" />
        <Cuts lines={[[122, 84, 98, 106, 106, 142], [150, 76, 120, 96, 126, 136], [182, 78, 148, 90, 150, 126], [102, 152, 98, 178, 114, 204]]} width={6} fill={NIGHT} />
        <path d="M138 172C154 162 166 178 158 194C152 206 140 202 139 190z" fill={CLAY} />
        <Cuts lines={[[146, 176, 158, 180, 150, 194]]} width={4} fill={NIGHT} />
      </g>
      <Phone transform="translate(324 246) rotate(12)" skin={CLAY} />
      <path d={SLEEVE} fill="#fff" /><Cuts lines={FOLDS} width={4} fill={NIGHT} />
    </>
  );
}

function Julian() {
  return (
    <>
      <path d="M-30 404C-22 322 44 274 118 262C196 268 250 300 262 352L268 404z" fill={PEACH} />
      <Cuts width={5} fill={NIGHT} lines={[...WEAVE, [84, 310, 94, 302, 106, 304], [44, 318, 54, 310, 66, 311], [80, 340, 92, 332, 104, 334], [40, 346, 52, 338, 64, 340], [4, 356, 14, 346, 26, 346], [80, 370, 92, 363, 103, 365], [40, 376, 52, 368, 63, 370], [0, 386, 12, 376, 24, 377]]} />
      <g transform="translate(-10 -4) rotate(11 180 180)">
        <path d="M118 200L104 286C132 308 170 302 194 268L184 236z" fill={OVERPRINT} />
        <path d={HEAD} fill={OVERPRINT} /><path d={LIT} fill={CLAY} />
        <Features />
        <path d="M218 92C226 58 196 30 168 36C148 12 106 18 96 44C64 42 42 74 54 102C30 122 34 162 60 174C60 204 92 222 116 208C134 214 148 200 146 184C160 176 162 160 158 146C188 146 212 122 218 92z" fill={NIGHT} />
        <Cuts lines={AFRO} width={7} fill={PEACH} />
      </g>
      <Phone transform="translate(324 246) rotate(12)" skin={OVERPRINT} />
      <path d={SLEEVE} fill={PEACH} /><Cuts lines={FOLDS} width={4} fill={NIGHT} />
    </>
  );
}

const DRAWN = { rosa: Rosa, julian: Julian, yesenia: Yesenia };
export function Portrait({ id }: { id: Person['id'] }) {
  const Draw = DRAWN[id];
  return <svg viewBox="-30 4 420 396" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><Draw /></svg>;
}
