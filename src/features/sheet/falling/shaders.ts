/** Every layer is a set of instanced rectangles, in CSS pixels, with premultiplied-alpha output (alpha 0 adds light). */
export const VERTEX = `#version 300 es
in vec2 corner;
in vec4 rect;
in vec4 color;
in vec4 params;
uniform vec2 resolution;
uniform float pad;
out vec2 local;
out vec2 halfSize;
out vec4 tint;
out vec4 p;
void main() {
  halfSize = rect.zw * 0.5;
  local = (corner * 2.0 - 1.0) * (halfSize + pad);
  float c = cos(params.z), s = sin(params.z);
  vec2 pos = rect.xy + halfSize + mat2(c, s, -s, c) * local;
  gl_Position = vec4(pos / resolution * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  tint = color;
  p = params;
}`;

const HEAD = `#version 300 es
precision highp float;
in vec2 local;
in vec2 halfSize;
in vec4 tint;
in vec4 p;
uniform float time;
uniform vec2 resolution;
out vec4 frag;
float box(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
`;

/** p.x: white key width, for the octave guide lines. p.y: y of the keys. */
export const BACKGROUND = `${HEAD}
float stars(vec2 px, float cell, float drift, float chance) {
  vec2 q = vec2(px.x, px.y - time * drift) / cell;
  vec2 id = floor(q);
  float h = hash(id);
  if (h > chance) return 0.0;
  vec2 at = vec2(hash(id + 1.7), hash(id + 4.3)) * 0.8 + 0.1;
  float d = length(fract(q) - at) * cell;
  float twinkle = 0.55 + 0.45 * sin(time * (1.0 + 3.0 * hash(id + 9.1)) + h * 80.0);
  return smoothstep(1.8, 0.0, d) * twinkle;
}
float noise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 px = local + halfSize;
  vec2 uv = px / resolution;
  vec3 col = mix(vec3(0.015, 0.018, 0.05), vec3(0.05, 0.045, 0.12), uv.y);
  vec2 q = uv * vec2(resolution.x / resolution.y, 1.0) * 2.5 + vec2(time * 0.012, -time * 0.02);
  float cloud = noise(q) * 0.6 + noise(q * 2.3) * 0.4;
  col += mix(vec3(0.10, 0.03, 0.16), vec3(0.01, 0.09, 0.16), noise(q * 0.7 + 5.0)) * smoothstep(0.45, 0.95, cloud);
  col += vec3(0.85, 0.9, 1.0) * (stars(px, 34.0, 5.0, 0.22) * 0.45 + stars(px, 90.0, 11.0, 0.3) * 0.9);
  float octave = mod(px.x / p.x - 2.0, 7.0) * p.x;
  float guide = 1.0 - smoothstep(0.0, 1.2, min(octave, 7.0 * p.x - octave));
  col += vec3(0.07, 0.08, 0.14) * guide * step(px.y, p.y);
  frag = vec4(col, 1.0);
}`;

/** p.x: 1 for a black-key note. p.y: 1 while its key is down. p.w: a per-note seed. */
export const NOTE = `${HEAD}
void main() {
  float r = min(min(halfSize.x, halfSize.y), 7.0);
  float d = box(local, halfSize, r);
  float inside = smoothstep(0.7, -0.7, d);
  float x = local.x / halfSize.x;
  float fromBottom = halfSize.y - local.y;
  vec3 body = tint.rgb * mix(1.0, 0.62, p.x);
  body *= 0.72 + 0.45 * (1.0 - x * x);
  float flow = 0.5 + 0.5 * sin((local.y * 0.09 - time * 7.0) + sin(local.x * 0.25 + p.w * 6.28) * 1.6);
  body += tint.rgb * pow(flow, 4.0) * 0.35;
  body += vec3(0.75) * exp(-fromBottom / 9.0) * (0.45 + 0.55 * p.y);
  body = mix(body, vec3(1.0), smoothstep(-2.4, -0.4, d) * 0.55);
  float halo = exp(-max(d, 0.0) / 6.0) * (0.35 + 0.35 * p.y) * (1.0 - inside);
  frag = vec4(body * inside + tint.rgb * halo, inside * 0.96);
}`;

/** tint: the lit colour. p.x: how lit, 0-1. p.y: 1 for a black key. */
export const KEY = `${HEAD}
void main() {
  float r = min(halfSize.x * 0.5, 5.0);
  vec2 q = local + vec2(0.0, r * 0.5);
  float d = box(q, halfSize - vec2(0.6, 0.0) + vec2(0.0, r * 0.5), r);
  float inside = smoothstep(0.6, -0.6, d) * step(-halfSize.y, local.y);
  float down = (local.y + halfSize.y) / (2.0 * halfSize.y);
  float x = local.x / halfSize.x;
  vec3 base = p.y > 0.5
    ? mix(vec3(0.03, 0.03, 0.05), vec3(0.13, 0.13, 0.17), smoothstep(0.82, 0.92, down) * (1.0 - x * x))
    : mix(vec3(0.66, 0.68, 0.76), vec3(0.93, 0.94, 0.97), down);
  base *= 0.55 + 0.45 * smoothstep(0.0, 0.09, down);
  float ripple = 0.5 + 0.5 * sin(down * 16.0 - time * 8.0);
  vec3 lit = tint.rgb * (0.9 + 0.2 * ripple) + vec3(0.7) * exp(-down * 4.5) * (1.0 - 0.6 * x * x);
  vec3 col = mix(base, lit, clamp(p.x, 0.0, 1.0));
  frag = vec4(col * inside, inside);
}`;

/** A soft ellipse of added light. */
export const GLOW = `${HEAD}
void main() {
  float d = length(local / halfSize);
  float a = pow(max(0.0, 1.0 - d), 2.0) * tint.a;
  frag = vec4(tint.rgb * a, 0.0);
}`;

export const SPARK = `${HEAD}
void main() {
  float d = length(local / halfSize);
  float a = max(0.0, 1.0 - d);
  vec3 col = mix(tint.rgb, vec3(1.0), a * a * 0.8);
  frag = vec4(col * a * tint.a * 1.6, 0.0);
}`;
