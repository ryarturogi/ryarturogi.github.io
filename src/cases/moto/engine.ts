/** Turns of the crankshaft per minute, with the throttle closed and wide open. */
export const IDLE = 800;
export const RISE = 1.7;
export const rpm = (gas: number) => IDLE * (1 + RISE * gas);
/** Where the two cylinders fire inside the two turns of a cycle. They are not evenly spread, and that is the limp of a V-twin. */
export const FIRES = [[0, 1], [315 / 720, 0.82]] as const;
/** Seconds of a full cycle when idle. */
export const CYCLE = 120 / IDLE;

/** The sound of the engine, made here from nothing: each explosion is a thud that falls in pitch and a puff of air. Call it from a click. */
export function startEngine() {
  const audio = new AudioContext();
  const rate = audio.sampleRate;
  const cycles = 12;
  const buffer = audio.createBuffer(1, Math.round(rate * CYCLE * cycles), rate);
  const data = buffer.getChannelData(0);
  for (let cycle = 0; cycle < cycles; cycle++) for (const [phase, force] of FIRES) {
    const start = Math.round((cycle + phase) * CYCLE * rate + (Math.random() - 0.5) * 0.004 * rate) + data.length;
    const loud = force * (0.85 + Math.random() * 0.3) * 0.6;
    let air = 0;
    for (let i = 0; i < rate * 0.11; i++) {
      const t = i / rate;
      air += (Math.random() * 2 - 1 - air) * 0.16;
      const thud = Math.sin(2 * Math.PI * (54 + 60 * Math.exp(-t * 60)) * t) * Math.exp(-t * 26);
      data[(start + i) % data.length]! += (thud + air * Math.exp(-t * 48) * 1.5) * loud;
    }
  }
  const source = new AudioBufferSourceNode(audio, { buffer, loop: true });
  const pipe = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 900 });
  const drive = new WaveShaperNode(audio, { curve: Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 2.2)) });
  const volume = new GainNode(audio, { gain: 0 });
  source.connect(drive).connect(pipe).connect(volume).connect(audio.destination);
  source.start();
  volume.gain.linearRampToValueAtTime(0.5, audio.currentTime + 0.25);
  return {
    gas(amount: number) {
      source.playbackRate.setTargetAtTime(1 + amount * RISE, audio.currentTime, 0.08);
      pipe.frequency.setTargetAtTime(900 + amount * 2400, audio.currentTime, 0.08);
    },
    stop() {
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setTargetAtTime(0, audio.currentTime, 0.12);
      source.playbackRate.setTargetAtTime(0.4, audio.currentTime, 0.2);
      setTimeout(() => void audio.close(), 700);
    },
  };
}
export type Engine = ReturnType<typeof startEngine>;
