import { useRef, type PointerEvent } from 'react';

/** Pixels from the middle where one walks at full speed. */
const REACH = 40;

/** A stick for the thumb. Those who cannot use it touch the floor, or press the arrows of the keyboard. */
export function Joystick({ onPush }: { onPush: (push: { forward: number; side: number }) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const finger = useRef<number | null>(null);

  const move = (event: PointerEvent) => {
    if (finger.current !== event.pointerId) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - left - width / 2, event.clientY - top - height / 2];
    const part = Math.min(1, REACH / Math.max(1, Math.hypot(x, y)));
    knob.current!.style.translate = `${x * part}px ${y * part}px`;
    onPush({ side: (x * part) / REACH, forward: (-y * part) / REACH });
  };
  const stop = (event: PointerEvent) => {
    if (finger.current !== event.pointerId) return;
    finger.current = null;
    knob.current!.style.translate = '0px 0px';
    onPush({ side: 0, forward: 0 });
  };

  return (
    <div className="build-stick" aria-hidden="true" onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerDown={(event) => {
      if (finger.current !== null) return;
      finger.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      move(event);
    }}><span ref={knob} /></div>
  );
}
