const ring = (x: number) => `M${x - 55} 106a55 55 0 1 0 110 0a55 55 0 1 0-110 0zM${x - 22} 106a22 22 0 1 0 44 0a22 22 0 1 0-44 0z`;
const hole = (x: number) => `M${x - 22} 55a22 22 0 1 0 44 0a22 22 0 1 0-44 0z`;
const LETTERS = ['M0 161V7h37.4L78.1 79.6 118.8 7h37.4v154h-33V68.6l-33 57.2H66L33 68.6V161z', ring(221.1), ring(336.6), ring(452.1)].join('');
/** The stem of the d. It lies over the ring, so it cannot be in the same path: there it would cut a hole. */
const STEM = 'M476.3 0h31.9v161h-31.9z';
const TRACK = `M55 0h110a55 55 0 0 1 0 110H55A55 55 0 0 1 55 0z${hole(55)}${hole(165)}`;

interface Props { on: boolean; label: string; disabled?: boolean; onChange: () => void }

/** The name of Moodoo: its last two letters are a switch, asleep at the left and awake at the right. */
export default function Wordmark({ on, label, disabled, onChange }: Props) {
  return (
    <button type="button" className="wordmark" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange}>
      <svg viewBox="0 0 738 161" aria-hidden="true">
        <path d={LETTERS} fillRule="evenodd" /><path d={STEM} />
        <g transform="translate(518 51)">
          <path className="wordmark-track" d={TRACK} fillRule="evenodd" />
          <g className="wordmark-knob">
            <circle cx="55" cy="55" r="44" />
            <path className="wordmark-asleep" d="M30 52q9 8 18 0M62 52q9 8 18 0M49 72h12" />
            <path className="wordmark-awake" d="M39 42v11M71 42v11M36 67q19 17 38 0" />
          </g>
        </g>
      </svg>
    </button>
  );
}
