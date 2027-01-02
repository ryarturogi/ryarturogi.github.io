/** Metres in one unit of the drawing. */
const UNIT = 9.02;
const EXAGGERATION = 1.35;
const PINE = 5.2;
const STARS = 190;

/** `pines` holds x, y, size in hundredths and altitude of the terrace, one after another. */
export interface Land { step: number; size: number[]; layers: { m: number; rings: number[][] }[]; pines: number[] }
export interface Spot { x: number; y: number; m: number }
export interface Step extends Spot { km: number }
/** Centre, pixels per unit, tilt in radians and where the centre falls on the picture (0 to 1). */
export interface Camera extends Spot { scale: number; tilt: number; ox: number; oy: number }
export interface View { width: number; height: number; dpr: number }
export interface Lamp { x: number; y: number; reach: number }
/** `night` goes from 0 (sunset) to 1. `moon` is the phase in degrees: 0 new, 180 full. */
export interface Hour { night: number; lamps: Lamp[]; moon: number }

const DUSK = { low: [74, 47, 104], high: [246, 150, 108], lowSide: [47, 31, 80], highSide: [184, 74, 78], pine: [22, 34, 66], shine: [66, 84, 104] };
const NIGHT = { low: [17, 26, 72], high: [112, 138, 204], lowSide: [9, 14, 46], highSide: [50, 66, 134], pine: [7, 17, 44], shine: [30, 76, 94] };
const SKY = [[[22, 27, 86], [5, 8, 32]], [[74, 50, 120], [9, 14, 52]], [[190, 88, 112], [18, 29, 84]], [[243, 158, 108], [36, 50, 116]]] as const;

type Rgb = readonly number[];
const blend = (a: Rgb, b: Rgb, t: number) => a.map((value, i) => value + (b[i]! - value) * t);
const rgb = (color: Rgb) => `rgb(${color.map(Math.round).join(',')})`;
const noise = (i: number, k: number) => (((Math.sin(i * k) * 43758.5453) % 1) + 1) % 1;

export function toScreen(p: Spot, c: Camera, v: View) {
  const lift = ((p.m - c.m) / UNIT) * EXAGGERATION * Math.sin(c.tilt);
  return { x: v.width * c.ox + (p.x - c.x) * c.scale, y: v.height * c.oy + ((p.y - c.y) * Math.cos(c.tilt) - lift) * c.scale };
}

/** Builds the terraces once. The function it returns paints one picture. */
export function createRelief(land: Land) {
  const layers = land.layers.map(({ m, rings }, i) => {
    const path = new Path2D();
    for (const ring of rings) {
      path.moveTo(ring[0]!, ring[1]!);
      for (let k = 2; k < ring.length; k += 2) path.lineTo(ring[k]!, ring[k + 1]!);
      path.closePath();
    }
    return { m, path, share: (i / (land.layers.length - 1)) ** 1.15 };
  });
  const base = land.layers[0]!.m;

  return (ctx: CanvasRenderingContext2D, c: Camera, v: View, trail: Step[], until: number, { night, lamps, moon }: Hour) => {
    const hue = (key: keyof typeof DUSK) => blend(DUSK[key], NIGHT[key], night);
    const [low, high, lowSide, highSide] = [hue('low'), hue('high'), hue('lowSide'), hue('highSide')];
    const flat = () => ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    flat();
    ctx.clearRect(0, 0, v.width, v.height);
    const place = (m: number) => {
      const o = toScreen({ x: 0, y: 0, m }, c, v);
      ctx.setTransform(v.dpr * c.scale, 0, 0, v.dpr * c.scale * Math.cos(c.tilt), v.dpr * o.x, v.dpr * o.y);
    };
    layers.forEach((layer, i) => {
      const below = i ? layers[i - 1]!.m : layer.m - land.step * 1.6;
      ctx.fillStyle = rgb(blend(lowSide, highSide, layer.share));
      for (const k of [0, 0.5]) {
        place(below + (layer.m - below) * k);
        ctx.fill(layer.path, 'evenodd');
      }
      place(layer.m);
      ctx.fillStyle = rgb(blend(low, high, layer.share));
      ctx.fill(layer.path, 'evenodd');
    });

    flat();
    const [dark, light] = [new Path2D(), new Path2D()];
    for (let i = 0; i < land.pines.length; i += 4) {
      const q = toScreen({ x: land.pines[i]!, y: land.pines[i + 1]!, m: land.pines[i + 3]! }, c, v);
      const h = ((PINE * land.pines[i + 2]!) / 100) * c.scale * (0.75 + 0.5 * Math.sin(c.tilt));
      const w = h * 0.34;
      if (q.x < -w || q.x > v.width + w || q.y < 0 || q.y > v.height + h) continue;
      dark.moveTo(q.x - w, q.y); dark.lineTo(q.x, q.y - h); dark.lineTo(q.x + w, q.y); dark.closePath();
      light.moveTo(q.x - w, q.y); light.lineTo(q.x, q.y - h); light.lineTo(q.x - w * 0.1, q.y); light.closePath();
    }
    ctx.fillStyle = rgb(hue('pine')); ctx.fill(dark);
    ctx.fillStyle = rgb(hue('shine')); ctx.fill(light);

    // The piece of mountain floats: its edges dissolve into the mist.
    const near = toScreen({ x: 0, y: 0, m: base }, c, v);
    const far = toScreen({ x: land.size[0]!, y: land.size[1]!, m: base }, c, v);
    const haze = 46 * c.scale;
    ctx.globalCompositeOperation = 'destination-out';
    const melt = (x0: number, y0: number, x1: number, y1: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#000'); g.addColorStop(0.25, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      if (y0 === y1) ctx.fillRect(x1 > x0 ? 0 : x1, 0, x1 > x0 ? x1 : v.width - x1, v.height);
      else ctx.fillRect(0, y1, v.width, v.height - y1);
    };
    if (near.x > -haze) melt(near.x, 0, near.x + haze, 0);
    if (far.x < v.width + haze) melt(far.x, 0, far.x - haze, 0);
    if (far.y < v.height + haze) melt(0, far.y, 0, far.y - haze * 1.5);

    const glow = (mode: GlobalCompositeOperation, { x, y }: Lamp, reach: number, stops: string[]) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, reach);
      stops.forEach((stop, i) => g.addColorStop(i / (stops.length - 1), stop));
      ctx.globalCompositeOperation = mode;
      ctx.fillStyle = g;
      ctx.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    };
    for (const lamp of lamps) {
      if (lamp.reach < 2) continue;
      glow('color-dodge', lamp, lamp.reach, ['rgba(255,176,70,.62)', 'rgba(240,130,60,.34)', 'rgba(200,90,60,.1)', 'rgba(200,90,60,0)']);
      glow('screen', lamp, lamp.reach * 0.55, ['rgba(255,196,46,.5)', 'rgba(255,160,46,.14)', 'rgba(255,160,46,0)']);
    }
    ctx.globalCompositeOperation = 'source-over';
    paintTrail(ctx, trail, until, c, v);
    ctx.globalCompositeOperation = 'destination-over';
    paintSky(ctx, v, night, moon);
    ctx.globalCompositeOperation = 'source-over';
  };
}

/** Dotted while it waits for the climber, solid gold where they have been. */
function paintTrail(ctx: CanvasRenderingContext2D, trail: Step[], until: number, c: Camera, v: View) {
  const width = Math.min(3.5 + c.scale * 0.95, 11);
  const [all, done] = [new Path2D(), new Path2D()];
  trail.forEach((step, i) => {
    const q = toScreen(step, c, v);
    if (i) all.lineTo(q.x, q.y); else all.moveTo(q.x, q.y);
    if (!i) return done.moveTo(q.x, q.y);
    const from = trail[i - 1]!;
    if (from.km >= until) return;
    const u = Math.min(1, (until - from.km) / (step.km - from.km));
    const end = toScreen({ x: from.x + (step.x - from.x) * u, y: from.y + (step.y - from.y) * u, m: from.m + (step.m - from.m) * u }, c, v);
    done.lineTo(end.x, end.y);
  });
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(11,16,48,.72)'; ctx.lineWidth = width * 1.9; ctx.stroke(all);
  ctx.lineCap = 'butt'; ctx.setLineDash([width * 1.5, width * 0.9]);
  ctx.strokeStyle = '#f5e6cd'; ctx.lineWidth = width; ctx.stroke(all);
  ctx.lineCap = 'round'; ctx.setLineDash([]);
  if (until > 0) { ctx.strokeStyle = '#ffc42e'; ctx.stroke(done); }
}

/** Painted from front to back, because everything here goes behind what is already on the canvas. */
function paintSky(ctx: CanvasRenderingContext2D, v: View, night: number, phase: number) {
  const wide = v.width > 760;
  const r = Math.min(v.width * 0.085, v.height * 0.085, 74);
  const [mx, my] = [v.width * (wide ? 0.67 : 0.76), v.height * (0.4 - 0.25 * night) + (wide ? 0 : 6)];
  ctx.save();
  ctx.translate(mx, my);
  ctx.globalAlpha = 0.35 + 0.65 * night;
  // A negative scale turns the waxing shape into the waning one.
  if (phase > 180) ctx.scale(-1, 1);
  const bulge = Math.abs(Math.cos((phase * Math.PI) / 180)) * r;
  const crescent = phase < 90 || phase > 270;
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.ellipse(0, 0, bulge, r, 0, Math.PI / 2, -Math.PI / 2, crescent);
  ctx.fillStyle = '#fff1cf'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
  ctx.fillStyle = '#39458c'; ctx.fill();
  const halo = ctx.createRadialGradient(0, 0, r, 0, 0, r * 2.6);
  halo.addColorStop(0, 'rgba(255,241,207,.22)'); halo.addColorStop(1, 'rgba(255,241,207,0)');
  ctx.fillStyle = halo; ctx.fillRect(-r * 3, -r * 3, r * 6, r * 6);
  ctx.restore();

  if (night > 0.05) {
    ctx.fillStyle = '#f5e6cd';
    for (let i = 1; i <= STARS; i++) {
      const [x, y] = [noise(i, 12.9898) * v.width, noise(i, 78.233) * v.height * 0.75];
      ctx.globalAlpha = night * (0.35 + noise(i, 5.13) * 0.65);
      ctx.beginPath();
      if (i % 12) ctx.arc(x, y, 0.7 + noise(i, 37.719) * 1.2, 0, Math.PI * 2);
      else {
        const s = 5 + noise(i, 9.7) * 6;
        ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const g = ctx.createLinearGradient(0, 0, 0, v.height);
  SKY.forEach(([dusk, dark], i) => g.addColorStop([0, 0.3, 0.62, 1][i]!, rgb(blend(dusk, dark, night))));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.width, v.height);
}
