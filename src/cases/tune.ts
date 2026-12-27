/** A small band made of oscillators. It plays an endless, quiet piece that follows the energy and the warmth of a song. */
export interface Tune { seed: number; energy: number; warmth: number }

const MAJOR = [0, 2, 4, 7, 9];
const MINOR = [0, 3, 5, 7, 10];
/** The roots of four chords, in half steps from the key. */
const CHORDS = { warm: [0, 9, 5, 7], cold: [0, 8, 3, 10] };
/** Seconds of music written ahead, so that a hidden tab with slow timers does not stop it. */
const AHEAD = 1.6;
const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

export class Band {
  private out: GainNode;
  private step = 0;
  private next: number;
  private pace: number;
  private noise: AudioBuffer;

  constructor(private audio: BaseAudioContext, private tune: Tune) {
    this.pace = 60 / (62 + tune.energy * 62) / 2;
    this.next = audio.currentTime + 0.06;
    this.out = audio.createGain();
    this.out.gain.setValueAtTime(0, audio.currentTime);
    this.out.gain.linearRampToValueAtTime(0.5, audio.currentTime + 0.5);
    this.out.connect(audio.destination);
    this.noise = audio.createBuffer(1, audio.sampleRate * 0.05, audio.sampleRate);
    this.noise.getChannelData(0).forEach((_, i, data) => { data[i] = (Math.random() * 2 - 1) * (1 - i / data.length); });
  }

  /** A number between 0 and 1 that is always the same for this song and step. */
  private chance(salt: number) {
    const x = Math.sin((this.tune.seed + 1) * 91.7 + this.step * 13.13 + salt * 47.3) * 43758.5;
    return x - Math.floor(x);
  }

  private voice(type: OscillatorType, note: number, length: number, power: number, soft: number, bright: number) {
    const { audio, next } = this;
    const osc = audio.createOscillator();
    const tone = audio.createBiquadFilter();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = pitch(note);
    tone.type = 'lowpass';
    tone.frequency.value = bright;
    gain.gain.setValueAtTime(0, next);
    gain.gain.linearRampToValueAtTime(power, next + soft);
    gain.gain.exponentialRampToValueAtTime(0.0004, next + length);
    osc.connect(tone).connect(gain).connect(this.out);
    osc.start(next);
    osc.stop(next + length + 0.05);
  }

  /** Writes the notes for the next moments. Call it a few times per second. */
  write(until = this.audio.currentTime + AHEAD) {
    const { energy, warmth, seed } = this.tune;
    const scale = warmth > 0.5 ? MAJOR : MINOR;
    const key = 45 + ((seed * 5) % 12);
    for (; this.next < until; this.next += this.pace, this.step++) {
      const beat = this.step % 8;
      const root = key + CHORDS[warmth > 0.5 ? 'warm' : 'cold'][Math.floor(this.step / 8) % 4]! % 12;
      if (beat === 0) for (const tone of [0, warmth > 0.5 ? 4 : 3, 7]) this.voice('triangle', root + 12 + tone, this.pace * 9, 0.13, this.pace * 1.5, 700 + warmth * 900);
      if (beat === 0 || (energy > 0.45 && beat === 3) || (energy > 0.7 && beat === 6)) this.voice('sine', root - 12, this.pace * 3, 0.34, 0.02, 500);
      if (this.chance(1) < 0.35 + energy * 0.45) this.voice('sine', key + 24 + scale[Math.floor(this.chance(2) * 5)]! + (this.chance(3) > 0.75 ? 12 : 0), 0.9, 0.12, 0.008, 3200);
      if (energy > 0.5 && beat % 2 === 1) {
        const hat = this.audio.createBufferSource();
        const gain = this.audio.createGain();
        hat.buffer = this.noise;
        gain.gain.value = 0.045 * energy;
        hat.connect(gain).connect(this.out);
        hat.start(this.next);
      }
    }
  }

  stop() {
    const now = this.audio.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(0, now, 0.08);
    setTimeout(() => this.out.disconnect(), 600);
  }
}
