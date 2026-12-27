import SCREEN from '../assets/cabin/screen.json';

/** The groups of lamps, each photographed alone, and the mask: red is the room, green is the glass of the screens. */
const PLATES = ['key', 'practical', 'screens', 'alarm', 'sun', 'mask', 'still'] as const;
export type Era = '1968' | '1969' | '1979' | '1984';
export interface Light { key: number; practical: number; screens: number; alarm: number; sun: number }
export interface Market { prices: number[]; line: number; low: number; high: number; name: string }

interface Look { exposure: number; contrast: number; saturation: number; shadows: number[]; lights: number[]; sun: number[]; key: number; screens: number; spill: number[]; picture: number; ink: string; soft: string; line: string; back: string }
/** The film stock, the lamps and the picture tubes of each era, as in the project. */
const LOOKS: Record<Era, Look> = {
  1968: { exposure: 1.25, contrast: 0.25, saturation: 0.98, shadows: [0, 0.004, 0.014], lights: [1, 1, 1], sun: [1, 0.96, 0.9], key: 0.42, screens: 0.5, spill: [0.5, 0.7, 1], picture: 1.6, ink: '#f1f6ff', soft: '#93a9cc', line: '#ff4a38', back: '#0a1a3c' },
  1969: { exposure: 1.45, contrast: 0.2, saturation: 0.72, shadows: [0.02, 0.018, 0.034], lights: [1.06, 1, 0.86], sun: [1, 0.9, 0.7], key: 1.35, screens: 0.5, spill: [0.75, 1, 0.6], picture: 1.6, ink: '#eaffd2', soft: '#9db585', line: '#ffd257', back: '#0d150c' },
  1979: { exposure: 1.5, contrast: 0.35, saturation: 0.94, shadows: [0, 0.016, 0.022], lights: [1.05, 1, 0.9], sun: [1, 0.72, 0.42], key: 1, screens: 0.55, spill: [0.22, 1, 0.38], picture: 1.7, ink: '#8dffab', soft: '#3fae62', line: '#ffb14a', back: '#04140a' },
  1984: { exposure: 1.6, contrast: 0.4, saturation: 1.12, shadows: [0.016, 0, 0.034], lights: [1, 0.96, 1.06], sun: [1, 0.4, 0.75], key: 1.7, screens: 0.6, spill: [0.12, 0.75, 1], picture: 1.8, ink: '#7be9ff', soft: '#2f93bd', line: '#ff5cae', back: '#070a24' },
};

const VERTEX = `#version 300 es
out vec2 at;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; at = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform sampler2D key, practical, screens, alarm, sun, mask, still, picture;
uniform vec3 powers, spill, sunColor, shadows, lights;
uniform vec2 events;
uniform float exposure, contrast, saturation, tube;
/** The photographs keep bright light squeezed into 0 to 1. This opens it again, so that it can be added. */
vec3 light(sampler2D plate) { vec3 y = pow(texture(plate, at).rgb, vec3(2.2)); return y / max(vec3(0.02), 1.0 - y); }
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec4 cover = texture(mask, at);
  vec3 room = light(key) * powers.x + light(practical) * powers.y + light(alarm) * events.x * vec3(1.6, 0.13, 0.06) + light(sun) * events.y + light(screens) * (1.0 - cover.g) * spill * powers.z;
  room += pow(texture(picture, at).rgb, vec3(2.2)) * cover.g * tube;
  vec2 off = at - 0.5;
  room *= exposure * mix(1.0, 0.42, smoothstep(0.22, 0.95, length(off * vec2(1.0, 0.86)) * 1.25));
  vec3 c = pow(film(max(vec3(0), room)), vec3(1.0 / 2.2));
  float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(grey), c, saturation);
  c = mix(c, c * c * (3.0 - 2.0 * c), contrast);
  c = mix(c + shadows * (1.0 - grey) * (1.0 - grey), c * lights, 0.5);
  // Behind the window: the finished film, and the sun when it comes over the edge of the planet.
  vec2 d = (at - vec2(0.794, 0.052)) * vec2(1.778, 1.0);
  float far = length(d);
  vec3 star = sunColor * (exp(-far * far * 5200.0) * 60.0 + 0.010 / (far + 0.012) + 0.05 / (1.0 + far * 9.0)) * events.y;
  vec3 sky = 1.0 - (1.0 - texture(still, at).rgb) * exp(-star * 1.6);
  color = vec4(mix(sky, c, cover.r), 1.0);
}`;

/** Where a point of the picture tube is in the photograph, from 0 to 1. The grid follows the curve of the glass, and its first row is the lowest. */
function onScreen(u: number, v: number): [number, number] {
  const row = Math.max(0, 0.9999 - v) * (SCREEN.length - 1);
  const col = Math.min(u, 0.9999) * (SCREEN[0]!.length - 1);
  const [r, c] = [Math.floor(row), Math.floor(col)];
  const mix = (axis: 0 | 1) => {
    const point = (y: number, x: number) => SCREEN[y]![x]![axis]!;
    const top = point(r, c) + (point(r, c + 1) - point(r, c)) * (col - c);
    const bottom = point(r + 1, c) + (point(r + 1, c + 1) - point(r + 1, c)) * (col - c);
    return top + (bottom - top) * (row - r);
  };
  return [mix(0), mix(1)];
}
/** The chart uses this part of the tube, from top to bottom. */
const CHART = [0.32, 0.9] as const;

/** The height in the chart, 0 at the bottom and 1 at the top, of a point of the photograph. Null when it is not on the glass. */
export function chartHeightAt(x: number, y: number): number | null {
  const [left, top] = onScreen(0, 0);
  const [right, bottom] = onScreen(1, 1);
  if (x < left || x > right || y < top || y > bottom) return null;
  const u = (x - left) / (right - left);
  const from = onScreen(u, CHART[0])[1];
  const to = onScreen(u, CHART[1])[1];
  return 1 - Math.min(1, Math.max(0, (y - from) / (to - from)));
}

/** Draws the cabin: it adds the photographs of light on the graphics card, and draws the chart on the main screen. */
export class Cabin {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private sets = new Map<Era, WebGLTexture[]>();
  private picture = document.createElement('canvas');
  private tube: WebGLTexture;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) throw new Error('This browser has no WebGL 2');
    this.gl = gl;
    this.program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program) ?? 'The cabin did not compile');
    gl.useProgram(this.program);
    [...PLATES, 'picture'].forEach((name, i) => gl.uniform1i(this.at(name), i));
    this.picture.width = 1600;
    this.picture.height = 900;
    this.tube = this.texture(this.picture);
  }

  private at(name: string) {
    return this.gl.getUniformLocation(this.program, name);
  }

  private texture(source: TexImageSource) {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
    return texture;
  }

  /** Brings the photographs of one era. */
  async load(era: Era, urls: Record<string, string>) {
    if (this.sets.has(era)) return;
    const images = await Promise.all(PLATES.map(async (name) => {
      const answer = await fetch(urls[name]!);
      if (!answer.ok) throw new Error(`${name}: ${answer.status}`);
      return createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    }));
    this.sets.set(era, images.map((image) => {
      const texture = this.texture(image);
      image.close();
      return texture;
    }));
  }

  private chart(look: Look, { prices, line, low, high, name }: Market) {
    const pen = this.picture.getContext('2d')!;
    const { width, height } = this.picture;
    const place = (u: number, v: number): [number, number] => { const [x, y] = onScreen(u, v); return [x * width, y * height]; };
    const heightOf = (price: number) => CHART[1] - ((price - low) / (high - low)) * (CHART[1] - CHART[0]);
    const stroke = (points: [number, number][], style: string, thick: number) => {
      pen.beginPath();
      points.forEach(([u, v]) => pen.lineTo(...place(u, v)));
      Object.assign(pen, { strokeStyle: style, lineWidth: thick, lineJoin: 'round' });
      pen.stroke();
    };
    const across = Array.from({ length: 25 }, (_, i) => 0.05 + i * 0.0375);
    pen.fillStyle = look.back;
    pen.fillRect(0, 0, width, height);
    pen.globalAlpha = 0.4;
    for (let v = CHART[0]; v <= CHART[1] + 0.001; v += 0.145) stroke(across.map((u) => [u, v]), look.soft, 1);
    pen.globalAlpha = 1;
    stroke(across.map((u) => [u, heightOf(line)]), look.line, 3);
    stroke(prices.map((price, i) => [0.05 + (i / (prices.length - 1)) * 0.9, heightOf(price)]), look.ink, 4);
    pen.fillStyle = look.ink;
    pen.beginPath();
    pen.arc(...place(0.95, heightOf(prices.at(-1)!)), 7, 0, 7);
    pen.fill();
    pen.font = "400 21px 'Michroma', sans-serif";
    pen.fillText(name, ...place(0.06, 0.12));
    pen.font = "400 34px 'Michroma', sans-serif";
    pen.fillText(prices.at(-1)!.toFixed(2), ...place(0.06, 0.25));
  }

  draw(era: Era, light: Light, market: Market) {
    const set = this.sets.get(era);
    if (!set) return false;
    const { gl } = this;
    const look = LOOKS[era];
    this.chart(look, market);
    gl.bindTexture(gl.TEXTURE_2D, this.tube);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.picture);
    [...set, this.tube].forEach((texture, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, texture); });
    gl.uniform3f(this.at('powers'), look.key * 1.15 * light.key, light.practical, look.screens * light.screens);
    gl.uniform2f(this.at('events'), light.alarm, light.sun);
    for (const [name, value] of [['spill', look.spill], ['sunColor', look.sun], ['shadows', look.shadows], ['lights', look.lights]] as const) gl.uniform3fv(this.at(name), value);
    for (const name of ['exposure', 'contrast', 'saturation'] as const) gl.uniform1f(this.at(name), look[name]);
    gl.uniform1f(this.at('tube'), look.picture * Math.min(1.3, light.screens));
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  close() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
