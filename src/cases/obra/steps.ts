/** Work that stops often, so that the page can go on between one step and the next. */
export type Steps<Result = void> = Generator<void, Result>;

/** Milliseconds of work between two frames, at least. The visitor waits for some of it. */
const [QUIET, WAITED] = [4, 9];

/** The next moment in which the browser has little to do, and the milliseconds that are free. */
const pause = () =>
  new Promise<number>((resolve) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback((free) => resolve(free.timeRemaining()), { timeout: 50 });
    else setTimeout(() => resolve(0), 8);
  });

/** Does the work a little at a time. Returns whether it reached the end, or nobody needs it any more. */
export async function inSteps(work: Steps, isWaited: () => boolean, isNeeded: () => boolean): Promise<boolean> {
  for (;;) {
    const free = await pause();
    if (!isNeeded()) return false;
    const end = performance.now() + Math.max(isWaited() ? WAITED : QUIET, free);
    do {
      if (work.next().done) return true;
    } while (performance.now() < end);
  }
}
