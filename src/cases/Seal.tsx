/**
 * A guilloche rosette, like the ones on banknotes, drawn from a text. The same
 * text always gives the same rosette, and one different character changes it.
 */
function hash(text: string) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0)!, 16777619);
  return value >>> 0;
}

function rings(text: string): string[] {
  let seed = hash(text) || 1;
  const next = (low: number, high: number) => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
    return low + (seed % (high - low + 1));
  };
  return [46, 33, 19].map((radius, ring) => {
    const petals = next(5, 13);
    const twist = next(2, 4) * 2 + 1;
    const wave = radius * (0.2 + next(0, 10) / 60);
    const turns = 7 - ring;
    let path = '';
    const steps = 150 * turns;
    for (let i = 0; i <= steps; i++) {
      const at = (i / steps) * Math.PI * 2 * turns;
      const r = radius - wave + wave * Math.cos((petals + twist / turns) * at);
      path += `${i ? 'L' : 'M'}${(50 + r * Math.cos(at)).toFixed(1)} ${(50 + r * Math.sin(at)).toFixed(1)}`;
    }
    return path;
  });
}

export default function Seal({ text }: { text: string }) {
  return <svg className="seal" viewBox="0 0 100 100" aria-hidden="true">{rings(text).map((d, i) => <path key={i} d={d} />)}</svg>;
}
