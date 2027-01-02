import { endlessLook, PLACES, type Place } from './endless';
import { PATTERNS, TOOLS, type Pattern } from './patterns';

/** A drawn pattern costs much, and it is soft between its edges, so it needs fewer points than a screen has. */
const MOST_PIXELS = 1200 * 750;
/** Without a graphics card the first picture must still arrive soon. */
const FEW_PIXELS = 420 * 260;

/**
 * Three mirrors whose corners are 180° divided by `uMirrors`, a right angle, and the rest. With 3, 4 or 6 of them
 * their pictures fill the plane without a gap.
 */
const between = (chamber: string) => /* glsl */ `${chamber}
// Answers the point between the mirrors, and how close the nearest one is.
vec3 mirrored(vec2 p) {
  float corner = 3.14159265 / uMirrors;
  for (int i = 0; i < 9; i++) {
    float a = abs(mod(atan(p.y, p.x) + corner, 2.0 * corner) - corner);
    p = length(p) * vec2(cos(a), sin(a));
    if (p.x <= 1.0) break;
    p.x = 2.0 - p.x;
  }
  float side = p.x * sin(corner) - p.y * cos(corner);
  return vec3(p, min(min(p.y, side), 1.0 - p.x));
}
vec3 look(vec2 p) {
  vec3 at = mirrored(p);
  vec3 c = chamber(turned(at.xy - vec2(0.6, 0.25), uTurn) + uDrift);
  // Every reflection loses light, and a mirror's edge is never perfect.
  return c * (0.3 + 0.85 * exp(-length(p) * 0.42)) * (0.8 + 0.2 * smoothstep(0.0, 0.007, at.z));
}`;
const lookOf = (pattern: Pattern | Place) => (pattern in PLACES ? endlessLook(pattern as Place) : between(PATTERNS[pattern as Pattern]));
const picture = (look: string) => /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
uniform float uAspect, uMirrors, uCell, uTurn, uLean, uPower, uHit, uSaid;
uniform vec2 uDrift;
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c) * p; }
${TOOLS}
${look}
void main() {
  vec3 c = look(turned((vUv - 0.5) * vec2(uAspect, 1.0) / uCell, uLean));
  c = pow(min(max(c, 0.0), vec3(24.0)), vec3(1.2)) * 0.8 * (1.0 + uHit * 0.45);
  // Room for the name of the song.
  c *= 1.0 - 0.86 * uSaid * smoothstep(1.3, 0.35, length((vUv - 0.5) * vec2(uAspect, 1.0) / vec2(0.62, 0.2)));
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  color = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) * uPower, 1.0);
}`;
const corners = `#version 300 es
out vec2 vUv;
void main() { vUv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }`;

const linear = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

/** More energy, more mirrors: a star of 6, 8 or 12 points. */
export const mirrorsFor = (energy: number) => (energy < 0.45 ? 3 : energy < 0.72 ? 4 : 6);

export interface Look { pattern: Pattern | Place; colors: [string, string]; energy: number }

export function createStar(canvas: HTMLCanvasElement, calm: boolean) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const about = gl.getExtension('WEBGL_debug_renderer_info');
  const slow = /swiftshader|llvmpipe|software/i.test(about ? String(gl.getParameter(about.UNMASKED_RENDERER_WEBGL)) : '');

  const programs = new Map<Pattern | Place, { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null }>();
  const programFor = (pattern: Pattern | Place) => {
    const made = programs.get(pattern);
    if (made) return made;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, corners], [gl.FRAGMENT_SHADER, picture(lookOf(pattern))]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) console.warn(gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program)!.map((shader) => gl.getShaderInfoLog(shader)));
    const places = new Map<string, WebGLUniformLocation | null>();
    const entry = {
      program,
      at: (name: string) => {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
        return places.get(name)!;
      },
    };
    programs.set(pattern, entry);
    return entry;
  };

  // The same random numbers on every visit.
  let seed = 5;
  const noise = Uint8Array.from({ length: 256 * 256 * 2 }, () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed >>> 24;
  });
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 256, 256, 0, gl.RG, gl.UNSIGNED_BYTE, noise);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  let shown: Look | null = null;
  let wanted: Look | null = null;
  let hits: (() => number) | null = null;
  let visible = false;
  let request = 0;
  let last = 0;
  let [time, turn, power, pace, said] = [40, 0, 0, 0, 0];
  const hand = { x: 0, y: 0, goalX: 0, goalY: 0 };

  const sameStar = (a: Look, b: Look) => a.pattern === b.pattern && a.colors[0] === b.colors[0] && mirrorsFor(a.energy) === mirrorsFor(b.energy);
  const resize = () => {
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const share = Math.min(devicePixelRatio, Math.sqrt((slow ? FEW_PIXELS : MOST_PIXELS) / Math.max(1, width * height)));
    canvas.width = Math.max(1, Math.round(width * share));
    canvas.height = Math.max(1, Math.round(height * share));
  };
  const draw = (hit: number) => {
    if (!shown) return;
    const { program, at } = programFor(shown.pattern);
    const aspect = canvas.width / canvas.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    const numbers = { uAspect: aspect, uMirrors: mirrorsFor(shown.energy), uCell: aspect < 1 ? aspect : 0.56, uTurn: turn + hand.x * 0.5, uLean: Math.PI / 2 + Math.sin(time * 0.05) * 0.16, uPower: power, uHit: hit, uSaid: said, uTime: time };
    for (const [name, value] of Object.entries(numbers)) gl.uniform1f(at(name), value);
    gl.uniform2f(at('uDrift'), Math.sin(time * 0.071) * 0.16, Math.cos(time * 0.053) * 0.16 + hand.y * 0.08);
    gl.uniform3fv(at('uKey'), linear(shown.colors[0]));
    gl.uniform3fv(at('uCool'), linear(shown.colors[1]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const tick = (now: number) => {
    request = 0;
    const delta = Math.min(0.05, (now - last) / 1000);
    last = now;
    const to = (value: number, goal: number, speed: number) => (Math.abs(goal - value) < 0.002 ? goal : value + (goal - value) * (1 - Math.exp(-delta * speed)));
    if (!wanted) return;
    // Another star is another picture, so it changes in the dark.
    if (!shown || (calm && !sameStar(shown, wanted)) || (!sameStar(shown, wanted) && power < 0.02)) shown = wanted;
    const same = sameStar(shown, wanted);
    if (same) shown = wanted;
    power = calm ? 1 : to(power, same ? 1 : 0, same ? 3.4 : 9);
    pace = calm ? 0 : to(pace, hits ? 1 : 0, 1.6);
    said = calm ? Number(!!hits) : to(said, hits ? 1 : 0, 3);
    hand.x = to(hand.x, hand.goalX, 5);
    hand.y = to(hand.y, hand.goalY, 5);
    const hit = calm || !hits ? 0 : hits() * (0.35 + shown.energy * 0.65);
    // The tube turns slowly, and a little faster on every beat.
    turn += delta * pace * (0.045 + shown.energy * 0.075 + hit * 0.55);
    time += delta * pace;
    draw(hit);
    if (pace > 0 || power !== 1 || !same || hand.x !== hand.goalX || hand.y !== hand.goalY || said !== Number(!!hits)) play();
  };
  const play = () => {
    if (request || !visible || document.hidden) return;
    if (performance.now() - last > 100) last = performance.now() - 16;
    request = requestAnimationFrame(tick);
  };
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry!.isIntersecting;
    play();
  });
  const resizer = new ResizeObserver(() => {
    resize();
    play();
  });
  const controller = new AbortController();
  const { signal } = controller;
  const point = (event: PointerEvent) => {
    if (calm || slow) return;
    const box = canvas.getBoundingClientRect();
    hand.goalX = ((event.clientX - box.left) / box.width) * 2 - 1;
    hand.goalY = 1 - ((event.clientY - box.top) / box.height) * 2;
    play();
  };
  canvas.parentElement!.addEventListener('pointermove', point, { signal });
  document.addEventListener('visibilitychange', play, { signal });
  resize();
  watcher.observe(canvas);
  resizer.observe(canvas);

  return {
    show(look: Look) {
      wanted = look;
      play();
    },
    /** `beat` answers how close the last strong beat is. Without it the star rests. */
    listen(beat: (() => number) | null) {
      hits = beat;
      play();
    },
    dispose() {
      cancelAnimationFrame(request);
      watcher.disconnect();
      resizer.disconnect();
      controller.abort();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
export type Star = NonNullable<ReturnType<typeof createStar>>;
