const PLACE = `
uniform vec2 room;      // The canvas, in px.
uniform vec2 fold;      // Where the fold of the card starts on it.
uniform vec3 eye;       // Where the reader looks from.
vec4 onScreen(vec2 p, float z) {
  // What is nearer to the reader looks larger.
  float w = 1.0 - z / eye.z;
  vec2 clip = (eye.xy + (p - eye.xy) / w) / room * 2.0 - 1.0;
  return vec4(vec2(clip.x, -clip.y) * w, (0.5 - z / eye.z) * w, w);
}
`;

export const LEAF_VERTEX = `#version 300 es
${PLACE}
in vec2 cell;           // Its part of the length and of the height.
in vec3 point;
in vec3 normal;
out vec2 part;
out vec3 facing;
out float height;
void main() {
  part = cell;
  facing = normal;
  height = point.z;
  gl_Position = onScreen(point.xy + fold, point.z);
}`;

/** In front, the right half of one page; behind, the left half of the next one. */
export const LEAF_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D front;
uniform sampler2D back;
in vec2 part;
in vec3 facing;
in float height;
out vec4 colour;
const vec3 LIGHT = normalize(vec3(-0.5, -0.62, 0.95));

void main() {
  bool isBack = !gl_FrontFacing;
  vec4 paper = isBack ? texture(back, vec2(0.5 - 0.5 * part.x, part.y)) : texture(front, vec2(0.5 + 0.5 * part.x, part.y));
  if (paper.a < 0.04) discard;
  vec3 normal = normalize(facing) * (isBack ? -1.0 : 1.0);
  float direct = max(dot(normal, LIGHT), 0.0) / LIGHT.z;
  // A sheet lets some light of the window through when it falls on the other side.
  float behind = max(dot(-normal, LIGHT), 0.0);
  // The table gives some of its warm light back to what is in the shade.
  vec3 light = mix(vec3(0.83, 0.795, 0.735), vec3(1.0), min(direct, 1.12)) + vec3(0.13, 0.1, 0.05) * behind;
  // Less light reaches the fold when the page stands on it.
  light *= 1.0 - 0.22 * exp(-part.x * 14.0) * (1.0 - abs(normal.z));
  colour = vec4(paper.rgb * mix(vec3(1.0), light, smoothstep(0.0, 22.0, height)), paper.a);
}`;

/** The leaf flattened on the page below, away from the window. Higher paper leaves a fainter shadow. */
export const SHADOW_VERTEX = `#version 300 es
${PLACE}
in vec2 cell;
in vec3 point;
out float height;
void main() {
  height = point.z;
  float far = 90.0 * (1.0 - exp(-point.z / 170.0));
  gl_Position = onScreen(point.xy + fold + far * vec2(0.62, 0.5), 0.0);
}`;
export const SHADOW_FRAGMENT = `#version 300 es
precision highp float;
in float height;
out vec4 colour;
void main() {
  colour = vec4(0.0, 0.0, 0.0, smoothstep(0.5, 14.0, height) * (0.14 + 0.38 * exp(-height / 190.0)));
}`;

/** A picture laid flat: the left half that waits for the leaf, and the shadow. */
export const FLAT_VERTEX = `#version 300 es
uniform vec4 area;      // Left, top, width and height, from 0 to 1.
in vec2 cell;
out vec2 place;
void main() {
  place = cell;
  vec2 at = area.xy + cell * area.zw;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;
export const HALF_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D front;
in vec2 place;
out vec4 colour;
void main() {
  colour = texture(front, vec2(place.x * 0.5, place.y));
}`;
/** Softens the shadow in one direction. Only the paper of the card (`limits`) takes it. */
export const BLUR_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D shadow;
uniform vec2 reach;
uniform vec4 limits;
in vec2 place;
out vec4 colour;
void main() {
  float sum = 0.0;
  float all = 0.0;
  for (int i = -6; i <= 6; i++) {
    float weight = exp(-float(i * i) / 16.0);
    sum += weight * texture(shadow, vec2(place.x, 1.0 - place.y) + reach * float(i)).a;
    all += weight;
  }
  vec2 inside = smoothstep(limits.xy, limits.xy + 0.012, place) * smoothstep(limits.zw, limits.zw - 0.012, place);
  float dark = sum / all * inside.x * inside.y;
  colour = vec4(vec3(0.2, 0.12, 0.045) * dark, dark);
}`;
