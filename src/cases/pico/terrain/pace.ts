/** Lets the page answer a touch between two pieces of long work. A timer would be held back in a hidden tab; a message is not. */
export const breathe = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(0);
  });

/** Slower than this, in seconds per frame, movement looks broken. Phones saving battery stay just under it on purpose. */
const SLOW = 0.04;
/** Longer than this the page was asleep, not slow. */
const ASLEEP = 1.5;
const PATIENCE = 12;

/** Watches the time between frames. When they stay slow it asks for fewer pixels: the slower, the fewer. */
export class Pace {
  private slow = 0;
  private time = 0;
  private skip = 0;

  constructor(private readonly lower: (share: number) => void) {}

  frame(gap: number) {
    if (gap > ASLEEP || this.skip-- > 0) return;
    if (gap <= SLOW) {
      this.slow = Math.max(0, this.slow - 1);
      if (!this.slow) this.time = 0;
      return;
    }
    this.slow++;
    this.time += gap;
    // A dozen slow frames, or a full second of very slow ones.
    if (this.slow < PATIENCE && (this.time < 1 || this.slow < 4)) return;
    const average = this.time / this.slow;
    // Work grows with the square of the sharpness.
    this.lower(Math.min(0.9, Math.max(0.6, Math.sqrt(0.03 / average))));
    this.slow = this.time = 0;
    // Changing size is itself a slow frame.
    this.skip = 3;
  }
}
