import { INTERVAL, inspectionTone, type Tone } from './logbook';

/** The instruments of the system, drawn by the browser: they follow the size of the screen, and day or night. */
const SHAPES: Record<Tone, string> = {
  ok: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8.5 12.2l2.4 2.4l4.6-5',
  warn: 'M12 4L21 19.5H3zM12 10v4M12 16.8v.2',
  bad: 'M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM12 8v4.6M12 15.8v.2',
};
/** A state is never only a color: each one has its own shape, and words beside it. */
export const Sign = ({ tone }: { tone: Tone }) => <svg className="tone-sign" data-tone={tone} viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPES[tone]} /></svg>;

const SWEEP = 240;
const angle = (value: number) => -SWEEP / 2 + SWEEP * (Math.min(INTERVAL, Math.max(0, value)) / INTERVAL);
const point = (degrees: number, radius: number) => { const a = ((degrees - 90) * Math.PI) / 180; return [(150 + radius * Math.cos(a)).toFixed(1), (146 + radius * Math.sin(a)).toFixed(1)] as const; };
const arc = (from: number, to: number, radius: number) => `M${point(from, radius).join(' ')}A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, radius).join(' ')}`;
const TRACK = arc(angle(0), angle(INTERVAL), 102);

/** Hours since the last inspection. `next` is where the flight being planned will leave it. */
export function Gauge({ left, next = left, words }: { left: number; next?: number; words: { due: string; over: string; hours: string; label: string } }) {
  const share = (hours: number) => Math.min(100, Math.max(0, ((INTERVAL - hours) / INTERVAL) * 100));
  const edges = [0, INTERVAL - 20, INTERVAL - 10, INTERVAL].map(angle);
  return (
    <svg className="gauge" data-tone={inspectionTone(left)} viewBox="0 0 300 236" role="img" aria-label={`${words.label}: ${left.toFixed(1)}`}>
      <path className="gauge-track" d={TRACK} />
      {(['ok', 'warn', 'bad'] as const).map((tone, i) => <path key={tone} className="gauge-limit" data-tone={tone} d={arc(edges[i]! + (i ? 1 : 0), edges[i + 1]!, 119)} />)}
      <path className="gauge-next" d={TRACK} pathLength={100} strokeDasharray={`${share(next)} 200`} />
      <path className="gauge-value" d={TRACK} pathLength={100} strokeDasharray={`${share(left)} 200`} />
      {[0, INTERVAL / 2, INTERVAL].map((mark) => { const [x, y] = point(angle(mark), 137); return <text key={mark} x={x} y={Number(y) + (mark === INTERVAL / 2 ? 5 : 13)}>{mark}</text>; })}
      <text x="150" y="116">{left < 0 ? words.over : words.due}</text><text className="gauge-hours" x="150" y="170">{Math.abs(left).toFixed(1)}</text><text x="150" y="198">{words.hours}</text>
    </svg>
  );
}

/** A clock of the airplane. Its digits roll while it runs. */
export function Counter({ value, label }: { value: number; label: string }) {
  const shown = value.toFixed(1);
  return (
    <span className="counter" role="img" aria-label={`${label}: ${shown}`}>
      {[...shown].map((digit, i) => (digit === '.' ? <span key="dot">.</span> : (
        <span key={i - shown.length} className="counter-digit"><span style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>{'0123456789'.split('').map((n) => <b key={n}>{n}</b>)}</span></span>
      )))}
    </span>
  );
}
