/** The day at the farm: five photographs that move, and the sounds of each hour. Brought from the home page of Oconuco. */
type Camera = [x: number, y: number, zoom: number];
type Layer = 'river' | 'wind' | 'fire' | 'crickets';
interface Scene {
  id: 'valley' | 'river' | 'bench' | 'tents' | 'stars';
  /** Minutes since midnight. */
  time: number;
  /** What moves in the photograph: 0 nothing, 1 water, 2 clouds, 3 stars, 4 mist. */
  flow: number;
  /** Strength of the lamps and the fire, 0 to 1. */
  light: number;
  sound: Partial<Record<Layer, number>>;
  wide: [Camera, Camera];
  tall: [Camera, Camera];
}

export const SCENES: Scene[] = [
  { id: 'valley', time: 370, flow: 4, light: 0, sound: { wind: 0.5, river: 0.15 }, wide: [[0.5, 0.46, 1.06], [0.62, 0.6, 1.4]], tall: [[0.66, 0.5, 1.05], [0.76, 0.6, 1.35]] },
  { id: 'river', time: 600, flow: 1, light: 0, sound: { river: 1 }, wide: [[0.5, 0.42, 1.08], [0.46, 0.56, 1.28]], tall: [[0.62, 0.5, 1.06], [0.42, 0.55, 1.25]] },
  { id: 'bench', time: 930, flow: 2, light: 0, sound: { wind: 0.8, river: 0.12 }, wide: [[0.42, 0.34, 1.08], [0.54, 0.58, 1.26]], tall: [[0.42, 0.45, 1.05], [0.56, 0.55, 1.2]] },
  { id: 'tents', time: 1260, flow: 0, light: 0.35, sound: { crickets: 0.9, river: 0.1 }, wide: [[0.42, 0.55, 1.22], [0.4, 0.46, 1.06]], tall: [[0.44, 0.55, 1.1], [0.5, 0.5, 1.02]] },
  { id: 'stars', time: 1310, flow: 3, light: 0.3, sound: { crickets: 0.7, wind: 0.15, fire: 0.2 }, wide: [[0.5, 0.42, 1], [0.5, 0.36, 1.06]], tall: [[0.5, 0.42, 1], [0.55, 0.34, 1.12]] },
];
export const LAST = SCENES.length - 1;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Which photograph is on screen at a point of the day, 0 to 4, and how far the next one has come in. Each one rests before it leaves. */
export function sceneAt(at: number) {
  const index = Math.min(LAST, Math.floor(at));
  return { index, mix: clamp((at - index - 0.4) / 0.6) };
}
/** The time at that point, as "06:10". */
export function clockAt(at: number) {
  const { index } = sceneAt(at);
  const start = SCENES[index]!.time;
  const minutes = Math.round(lerp(start, SCENES[index + 1]?.time ?? start, at - index));
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

const VERTEX = `#version 300 es
out vec2 st;
void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0; st = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

/** Draws one or two photographs as moving shots. In each mask, red is depth, green is what flows and blue is light. */
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 st;
out vec4 color;
uniform sampler2D photoA, maskA, photoB, maskB;
uniform vec4 camA, camB;
uniform vec3 moveA, moveB;
uniform vec2 lookA, lookB;
uniform float time, mixAB, aspect;
uniform bool tilt;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float sum = 0.0, size = 0.5; for (int i = 0; i < 4; i++) { sum += size * noise(p); p = p * 2.03 + 17.1; size *= 0.5; } return sum; }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

/** Out of focus: a ring of blurred samples. */
vec3 soft(sampler2D photo, vec2 uv, float blur, vec4 cam) {
  vec3 sum = texture(photo, uv, blur * 3.0).rgb;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854 + 0.39;
    sum += texture(photo, uv + vec2(cos(a) * cam.z / aspect, sin(a) * cam.w) * 0.016 * blur, blur * 3.0).rgb;
  }
  return sum / 9.0;
}

vec3 shot(sampler2D photo, sampler2D mask, vec4 cam, vec3 move, vec2 look, vec2 p, float blur) {
  // Near things move and grow more than far ones, as with a real camera.
  vec2 uv = cam.xy + (p - 0.5) * cam.zw;
  float depth = texture(mask, uv).r;
  for (int i = 0; i < 4; i++) {
    uv = cam.xy + (p - 0.5) * cam.zw * (1.0 - move.z * depth) + move.xy * (depth - 0.4);
    depth = mix(depth, texture(mask, uv).r, 0.6);
  }
  vec3 m = texture(mask, uv).rgb;
  int flow = int(look.x + 0.5);
  float glint = 0.0;
  if (flow == 1) {
    vec2 q = uv * vec2(34.0, 70.0) * mix(3.2, 1.0, m.r);
    float a = noise(q + vec2(time * 0.55, -time * 1.1));
    float b = noise(q * 1.7 + vec2(-time * 0.8, -time * 0.7) + 9.0);
    uv += (vec2(a, b) - 0.5) * vec2(0.0065, 0.0095) * m.g * mix(0.3, 1.0, m.r);
    glint = pow(a * b, 3.0) * m.g;
  }
  uv.x += sin(uv.y * 160.0 - time * 7.0) * m.b * m.b * look.y * 0.0018;
  vec3 c = blur > 0.01 ? soft(photo, uv, blur, cam) : texture(photo, uv).rgb;
  if (flow == 1) c += glint * 1.1 * smoothstep(0.2, 0.75, luma(c));
  if (flow == 2) {
    // Two copies drift and take turns, so the clouds never stretch.
    float one = fract(time * 0.035), two = fract(one + 0.5);
    vec2 drift = vec2(0.045, 0.004), u1 = uv - drift * (one - 0.5), u2 = uv - drift * (two - 0.5);
    float clear = smoothstep(0.4, 0.9, min(m.g, min(texture(mask, u1).g, texture(mask, u2).g)));
    c = mix(c, mix(texture(photo, u1).rgb, texture(photo, u2).rgb, abs(one - 0.5) * 2.0), clear);
  }
  if (flow == 3) c += c * smoothstep(0.42, 0.75, luma(c)) * (noise(uv * 380.0 + time * 1.3) - 0.45) * 2.2;
  if (flow == 4) {
    float valley = smoothstep(0.04, 0.2, m.r) * (1.0 - smoothstep(0.32, 0.55, m.r));
    float cloud = fbm(uv * vec2(4.0, 11.0) + vec2(time * 0.025, time * 0.006));
    c = mix(c, vec3(0.95, 0.86, 0.76), valley * smoothstep(0.32, 0.72, cloud) * (0.35 + 0.5 * smoothstep(0.34, 0.6, uv.y)));
  }
  float flicker = noise(vec2(time * 6.0, 0.3)) * 0.6 + noise(vec2(time * 15.0, 4.0)) * 0.4;
  c *= 1.0 + m.b * look.y * (flicker - 0.42) * 1.5;
  return c + m.b * vec3(1.0, 0.42, 0.1) * look.y * flicker * 0.09;
}

void main() {
  vec3 c;
  if (mixAB <= 0.001) c = shot(photoA, maskA, camA, moveA, lookA, st, 0.0);
  else if (tilt) {
    // From the tents to the stars, the camera looks up.
    float k = smoothstep(0.0, 1.0, mixAB) * 1.5 - 0.25;
    vec3 ground = shot(photoA, maskA, camA, moveA, lookA, vec2(st.x, st.y - mixAB * 0.35), 0.0);
    vec3 sky = shot(photoB, maskB, camB, moveB, lookB, vec2(st.x, st.y + (1.0 - mixAB) * 0.35), 0.0);
    c = mix(ground, sky, smoothstep(k + 0.25, k - 0.25, st.y));
  } else {
    // The lens loses focus, the picture changes, and focus comes back.
    float w = smoothstep(0.34, 0.66, mixAB);
    vec3 a = w < 1.0 ? shot(photoA, maskA, camA, moveA, lookA, st, smoothstep(0.08, 0.55, mixAB)) : vec3(0.0);
    vec3 b = w > 0.0 ? shot(photoB, maskB, camB, moveB, lookB, st, 1.0 - smoothstep(0.45, 0.92, mixAB)) : vec3(0.0);
    c = mix(a, b, w);
  }
  c *= 1.0 - smoothstep(0.42, 0.95, length((st - 0.5) * vec2(0.9, 1.0))) * 0.38;
  color = vec4(c + (hash(st * 913.0 + fract(time) * 61.0) - 0.5) * 0.035, 1.0);
}`;

export interface Photo { src: string; mask: string }
interface Shot { photo: WebGLTexture; mask: WebGLTexture; aspect: number }
const MAX_PIXELS = 2_200_000;

/** Draws the day on the graphics card. Throws if this device cannot do it well, and then the photographs stay as they are. */
export class Farm {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private shots = new Map<number, Shot>();
  private asked = new Set<number>();
  private quality = 1;
  private slow = 0;

  constructor(private canvas: HTMLCanvasElement, private photos: Photo[]) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('This browser has no fast WebGL 2');
    this.gl = gl;
    this.program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(this.program, shader);
    }
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program) ?? 'The farm did not compile');
    gl.useProgram(this.program);
    ['photoA', 'maskA', 'photoB', 'maskB'].forEach((name, i) => gl.uniform1i(this.at(name), i));
  }

  private at(name: string) {
    return this.gl.getUniformLocation(this.program, name);
  }

  private async load(index: number) {
    const urls = this.photos[index];
    if (!urls || this.asked.has(index)) return;
    this.asked.add(index);
    const [photo, mask] = await Promise.all([urls.src, urls.mask].map(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const { gl } = this;
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
      return { texture, aspect: image.naturalWidth / image.naturalHeight };
    }));
    this.shots.set(index, { photo: photo!.texture, mask: mask!.texture, aspect: photo!.aspect });
  }

  /** Draws fewer pixels when the device cannot keep up. */
  private fit(passed: number) {
    this.slow = passed > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 24 && this.quality > 0.5) { this.quality -= 0.17; this.slow = 0; }
    const { clientWidth, clientHeight } = this.canvas;
    const ratio = Math.min(devicePixelRatio, Math.sqrt(MAX_PIXELS / (clientWidth * clientHeight))) * this.quality;
    const [width, height] = [Math.round(clientWidth * ratio), Math.round(clientHeight * ratio)];
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.gl.viewport(0, 0, width, height);
  }

  private bind(slot: 'A' | 'B', index: number, shot: Shot, at: number, seconds: number) {
    const { gl } = this;
    [shot.photo, shot.mask].forEach((texture, i) => { gl.activeTexture(gl.TEXTURE0 + i + (slot === 'A' ? 0 : 2)); gl.bindTexture(gl.TEXTURE_2D, texture); });
    const scene = SCENES[index]!;
    const played = clamp((at - index + 0.8) / 1.8);
    const aspect = this.canvas.width / this.canvas.height;
    const [from, to] = aspect < 1 ? scene.tall : scene.wide;
    const [x, y, zoom] = from.map((value, i) => lerp(value, to[i]!, played)) as Camera;
    const width = Math.min(1, aspect / shot.aspect) / zoom;
    const height = Math.min(1, shot.aspect / aspect) / zoom;
    // The frame stays inside the photograph, with room for the camera to drift.
    const keep = (value: number, size: number) => { const edge = size / 2 + 0.014; return edge >= 0.5 ? 0.5 : Math.min(1 - edge, Math.max(edge, value)); };
    gl.uniform4f(this.at(`cam${slot}`), keep(x, width), keep(y, height), width, height);
    gl.uniform3f(this.at(`move${slot}`), Math.sin(seconds * 0.23) * 0.006, Math.cos(seconds * 0.19) * 0.004, lerp(-0.03, 0.12, played));
    gl.uniform2f(this.at(`look${slot}`), scene.flow, scene.light);
  }

  /** Draws one frame of the day. False until its photograph has arrived. */
  draw(at: number, seconds: number, passed: number) {
    const { index, mix } = sceneAt(at);
    this.load(index).then(() => this.load(index + 1)).catch(() => {});
    const current = this.shots.get(index);
    if (!current) return false;
    this.fit(passed);
    const { gl } = this;
    const next = mix > 0 ? this.shots.get(index + 1) : undefined;
    gl.uniform1f(this.at('time'), seconds);
    gl.uniform1f(this.at('mixAB'), next ? mix : 0);
    gl.uniform1f(this.at('aspect'), this.canvas.width / this.canvas.height);
    gl.uniform1i(this.at('tilt'), index === LAST - 1 ? 1 : 0);
    this.bind('A', index, current, at, seconds);
    this.bind('B', Math.min(LAST, index + 1), next ?? current, at, seconds);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  close() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** The sounds of the farm, made in the browser: nothing to download. Create it from a click, because browsers block it otherwise. */
export class FarmSound {
  private context = new AudioContext();
  private master = this.context.createGain();
  private layers: Record<Layer, GainNode>;

  constructor() {
    this.master.gain.value = 0;
    this.master.connect(this.context.destination);
    const noise = this.loop(7, (data) => { for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1; });
    this.layers = { river: this.river(noise), wind: this.wind(noise), fire: this.fire(), crickets: this.crickets() };
    this.fade(this.master.gain, 0.5);
  }

  /** Mixes the sounds of this photograph with those of the next one. */
  follow(at: number) {
    const { index, mix } = sceneAt(at);
    for (const layer of Object.keys(this.layers) as Layer[]) {
      const now = SCENES[index]!.sound[layer] ?? 0;
      this.fade(this.layers[layer].gain, lerp(now, SCENES[index + 1]?.sound[layer] ?? (index === LAST ? now : 0), mix));
    }
  }

  close() {
    this.fade(this.master.gain, 0);
    setTimeout(() => void this.context.close(), 1300);
  }

  private fade(param: AudioParam, value: number) {
    param.setTargetAtTime(value, this.context.currentTime, 0.3);
  }

  private gain(level: number) {
    const gain = this.context.createGain();
    gain.gain.value = level;
    return gain;
  }

  private layer(level: number) {
    const gain = this.gain(0);
    gain.connect(this.gain(level)).connect(this.master);
    return gain;
  }

  private loop(seconds: number, fill: (data: Float32Array) => void) {
    const buffer = this.context.createBuffer(1, this.context.sampleRate * seconds, this.context.sampleRate);
    fill(buffer.getChannelData(0));
    const source = new AudioBufferSourceNode(this.context, { buffer, loop: true });
    source.start();
    return source;
  }

  /** Slowly moves a value up and down, so nothing sounds like a loop. */
  private sway(param: AudioParam, frequency: number, depth: number) {
    const swing = new OscillatorNode(this.context, { frequency });
    swing.connect(this.gain(depth)).connect(param);
    swing.start();
  }

  private river(noise: AudioNode) {
    const out = this.layer(1);
    for (const [frequency, Q, level, speed] of [[420, 0.5, 0.35, 0.13], [1100, 0.8, 0.16, 0.31], [2600, 1.1, 0.05, 0.47]] as const) {
      const band = new BiquadFilterNode(this.context, { type: 'bandpass', frequency, Q });
      this.sway(band.frequency, speed, frequency * 0.18);
      noise.connect(band).connect(this.gain(level)).connect(out);
    }
    return out;
  }

  private wind(noise: AudioNode) {
    const out = this.layer(0.55);
    const low = new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 340, Q: 0.7 });
    const gust = this.gain(0.5);
    this.sway(gust.gain, 0.07, 0.3);
    this.sway(low.frequency, 0.05, 140);
    noise.connect(low).connect(gust).connect(out);
    return out;
  }

  private fire() {
    const out = this.layer(0.9);
    const rate = this.context.sampleRate;
    this.loop(9, (data) => {
      let rumble = 0;
      for (let i = 0; i < data.length; i++) data[i] = rumble = rumble * 0.995 + (Math.random() * 2 - 1) * 0.012;
      for (let pop = 0; pop < 70; pop++) {
        const start = Math.floor(Math.random() * (data.length - rate * 0.05));
        const loud = Math.random() ** 3 * 0.7 + 0.05;
        const length = rate * (0.004 + Math.random() * 0.02);
        for (let i = 0; i < length; i++) data[start + i]! += (Math.random() * 2 - 1) * loud * Math.exp((-5 * i) / length);
      }
    }).connect(new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 5200 })).connect(out);
    return out;
  }

  private crickets() {
    const out = this.layer(0.07);
    for (const [frequency, pulse, chirp, pan] of [[4350, 31, 0.9, -0.6], [4720, 27, 0.63, 0.5], [3980, 36, 0.41, 0.1]] as const) {
      const voice = new OscillatorNode(this.context, { frequency });
      const [trill, phrase] = [this.gain(0.5), this.gain(0.35)];
      this.sway(trill.gain, pulse, 0.5);
      this.sway(phrase.gain, chirp, 0.35);
      voice.connect(trill).connect(phrase).connect(new StereoPannerNode(this.context, { pan })).connect(out);
      voice.start();
    }
    return out;
  }
}
