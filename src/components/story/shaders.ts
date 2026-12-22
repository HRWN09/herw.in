// GLSL shared by every project story: the block, the floor and the glow pass.
import * as THREE from "three";

export const glsl = (hex: string) => {
  const c = new THREE.Color(hex); // hex is converted to linear light
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

/**
 * Blocks that fly from one formation to the next. A formation is four texels per block:
 * position + glow, size + delay, colour + shade, sway (xyz) + phase.
 */
export const blockVert = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray forms;
uniform int from;               // formation the blocks are leaving; they head for from + 1
uniform float move;             // 0 to 1 through that flight
uniform vec4 flight;            // spread of the delays, arc height, tumble, swirl
uniform float build, sky, time, mirror, glint, sweep;
uniform vec4 touch;             // pointer on the floor: xz, strength, radius
in float aId;
in vec4 aRnd;
out vec3 vPos, vNormal2, vColor;
out vec2 vFace;
out vec4 vMisc;                 // glow, landing flash, shade, height on the block

mat3 spin(vec3 a, float r) {
  float c = cos(r), s = sin(r), k = 1. - c;
  return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
              a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}
vec4 tx(int form, int part) {
  int i = int(aId) * 4 + part;
  return texelFetch(forms, ivec3(i % 256, i / 256, form), 0);
}
vec3 swayOf(vec4 w) { return w.xyz * vec3(sin(time * 2.1 + w.w), sin(time * 1.7 + w.w), sin(time * 5.2 + w.w)); }
void main() {
  vec4 a0 = tx(from, 0), a1 = tx(from, 1), a2 = tx(from, 2), a3 = tx(from, 3);
  vec4 b0 = tx(from + 1, 0), b1 = tx(from + 1, 1), b2 = tx(from + 1, 2), b3 = tx(from + 1, 3);

  float run = move * (1. + flight.x) - b1.w * flight.x;
  float t = clamp(run, 0., 1.);
  float e = t * t * (3. - 2. * t);
  vec3 p = mix(a0.xyz + swayOf(a3), b0.xyz + swayOf(b3), e);
  float up = sin(t * 3.1416);
  p.y += up * flight.y * (.55 + .9 * aRnd.w);
  p.xz += vec2(sin(aRnd.x * 6.28), cos(aRnd.x * 6.28)) * up * flight.w;
  vec3 size = mix(a1.xyz, b1.xyz, smoothstep(.15, .85, t));

  // it lands with a squash and a flash
  float after = max(0., run - 1.) * step(.0001, flight.x);
  float hit = step(1., run) * step(move, .9999) * exp(-after * 22.) * step(.001, flight.y);
  size.y *= 1. - .3 * hit;

  // the opening: blocks rain down, lowest first
  float tb = clamp(build * 2.4 - (.62 * clamp(a0.y / sky, 0., 1.) + .38 * aRnd.y) * 1.4, 0., 1.);
  p.y += (1. - tb * tb) * sky * 2.4;
  size *= smoothstep(0., .12, tb);

  float near = exp(-dot(p.xz - touch.xy, p.xz - touch.xy) / max(1., touch.w * touch.w)) * touch.z;
  p.y += near * touch.w * .22;

  mat3 r = spin(normalize(aRnd.xyz - .5 + 1e-3), up * (aRnd.y - .5) * flight.z);
  vec3 q = p + r * (position * size);
  vec3 n = r * normal;
  q.y *= mirror;
  n.y *= mirror;
  vPos = q;
  vNormal2 = n;
  vec3 a = abs(normal);
  vFace = a.x > .5 ? position.zy : a.y > .5 ? position.xz : position.xy;
  vColor = mix(a2.rgb, b2.rgb, smoothstep(.45, 1., t)) * (.9 + .2 * aRnd.x);
  vMisc = vec4(mix(a0.w, b0.w, smoothstep(.6, 1., t)) + near * .25, hit, mix(a2.a, b2.a, t), position.y + .5);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;

export const blockFrag = /* glsl */ `
precision highp float;
uniform vec3 eye, orb, fogColor, flash;
uniform float orbPower, mirror, fogNear, fogFar, glint, sweep, unit;
in vec3 vPos, vNormal2, vColor;
in vec2 vFace;
in vec4 vMisc;
out vec4 color;
void main() {
  vec3 N = normalize(vNormal2), V = normalize(eye - vPos);
  vec3 base = vColor;
  float shade = vMisc.z;
  vec3 K = normalize(vec3(-.5, .72, .48));
  float key = max(dot(N, K), 0.);
  float fill = max(dot(N, normalize(vec3(.75, .15, .62))), 0.);
  vec3 lightCol = vec3(.80, .90, 1.1);
  vec3 c = base * lightCol * (.13 + 1.05 * key + .18 * fill) * shade;

  // the orange hunter lights whatever it passes
  vec3 L = orb - vPos;
  float od = length(L);
  float ol = max(dot(N, L / od) * .7 + .3, 0.) * orbPower / (1. + pow(od / (8. * unit), 2.));
  c += (base * 1.7 + .05) * ${glsl("#ff6a3d")} * ol;

  // lacquer: a moonlit highlight, a soft sky in the glancing faces, a bright bevel
  vec3 H = normalize(K + V);
  c += lightCol * pow(max(dot(N, H), 0.), 48.) * .5 * shade;
  float fres = pow(1. - max(dot(N, V), 0.), 4.);
  c += mix(${glsl("#1b2a45")}, ${glsl("#6d86b5")}, clamp(reflect(-V, N).y, 0., 1.)) * fres * .5 * shade;
  vec2 e = abs(vFace) * 2.;
  float w = max(fwidth(vFace.x), fwidth(vFace.y)) * 2.;
  float bevel = smoothstep(.82, .97, max(e.x, e.y)) * (1. - smoothstep(.12, .40, w));
  c += (base * .8 + .05) * bevel * (.15 + .8 * key) * shade;

  c += base * vMisc.x * (.55 + .45 * vMisc.w);
  c += flash * vMisc.y * 1.6;
  float g = vPos.x + vPos.y * .55 - glint;
  c += lightCol * exp(-g * g / (60. * unit * unit)) * sweep * (.35 + bevel) * .9;

  if (mirror < 0.) c *= .26 * exp(vPos.y / (15. * unit));
  float fog = smoothstep(fogNear, fogFar, distance(eye, vPos));
  color = vec4(mix(c, fogColor, mirror < 0. ? fog * .5 : fog), 1.);
  if (mirror < 0.) color.rgb += fogColor * (1. - .26);
}`;

export const floorVert = /* glsl */ `
varying vec3 vPos;
void main() { vPos = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`;

/** The hero's wet grid floor, with the hunter's light on it. */
export const floorFrag = /* glsl */ `
uniform vec3 orb;
uniform float orbPower, reach, unit;
varying vec3 vPos;
float lines(vec2 p, float w) {
  vec2 g = abs(fract(p - .5) - .5) / fwidth(p);
  return 1. - smoothstep(0., w, min(g.x, g.y));
}
void main() {
  float far = 1. - smoothstep(reach * .35, reach, length(vPos.xz));
  vec3 c = ${glsl("#38517c")} * lines(vPos.xz / (6. * unit), 1.1) * .42 * far;
  c += ${glsl("#ff6a3d")} * orbPower * .16 / (1. + pow(length(orb - vPos) / (7. * unit), 2.));
  gl_FragColor = vec4(c, 0.);
}`;

export const screenVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

/** Keeps only what is brighter than the page, so the background never blooms. */
export const brightFrag = /* glsl */ `
uniform sampler2D src;
varying vec2 vUv;
void main() {
  vec3 c = min(texture2D(src, vUv).rgb, vec3(6.));
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(.55, 1.4, l), 1.);
}`;

export const blurFrag = /* glsl */ `
uniform sampler2D src;
uniform vec2 dir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(src, vUv).rgb * .2270;
  c += (texture2D(src, vUv + dir * 1.3846).rgb + texture2D(src, vUv - dir * 1.3846).rgb) * .3162;
  c += (texture2D(src, vUv + dir * 3.2308).rgb + texture2D(src, vUv - dir * 3.2308).rgb) * .0703;
  gl_FragColor = vec4(c, 1.);
}`;

export const finalFrag = /* glsl */ `
uniform sampler2D src, glowA, glowB;
uniform float bloom;
varying vec2 vUv;
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main() {
  vec3 c = texture2D(src, vUv).rgb + (texture2D(glowA, vUv).rgb * .32 + texture2D(glowB, vUv).rgb * .55) * bloom;
  // Highlights roll off; dark values pass straight through so the canvas meets the page without a seam.
  c = mix(c, 1. - exp(-c * 1.25), smoothstep(.35, 1.2, max(c.r, max(c.g, c.b))));
  c = toSRGB(clamp(c, 0., 1.));
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  gl_FragColor = vec4(c, 1.);
}`;
