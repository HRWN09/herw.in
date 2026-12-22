// GLSL for the KadalCast block sea. One world unit is one forecast cell (0.25 degrees).
import * as THREE from "three";
import { HEAT } from "./legend";

const glsl = (hex: string) => {
  const c = new THREE.Color(hex); // hex is converted to linear light
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};

const heat = `vec3 heat(float p) {
  vec3 c = ${glsl(HEAT[0][1])};
  ${HEAT.slice(1)
    .map(([at, hex], i) => `c = mix(c, ${glsl(hex)}, clamp((p - ${HEAT[i][0].toFixed(3)}) / ${(at - HEAT[i][0]).toFixed(3)}, 0., 1.));`)
    .join("\n  ")}
  return c;
}`;

export const MALPE = new THREE.Vector2((74.7 - 64) / 0.25, (14 - 13.35) / 0.25);

export const blockVert = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray field;   // r = heatwave chance, g = temperature anomaly; one layer per lead
uniform float toSea, toBars, build, day, ignite, time, mirror;
uniform vec4 touch;             // pointer on the map: xz, strength
in vec4 aWord;                  // position, 1 when the block is part of the word
in vec2 aSea;
in vec4 aBar;                   // position, share of the tallest bar
in vec4 aRnd;
in float aId;
out vec3 vPos, vNormal2;
out vec2 vFace;
out vec4 vTone;                 // chance, lit, word amount, bar amount
out vec4 vMisc;                 // height on the block, random, burning edge, bar value

float ease(float t) { return t * t * (3. - 2. * t); }
float stage(float t, float delay, float spread) { return clamp(t * (1. + spread) - delay * spread, 0., 1.); }
mat3 spin(vec3 a, float r) {
  float c = cos(r), s = sin(r), k = 1. - c;
  return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
              a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}
void main() {
  int id = int(aId);
  ivec2 at = ivec2(id % 128, id / 128);
  float k = floor(day);
  vec2 f = mix(texelFetch(field, ivec3(at, int(k)), 0).rg, texelFetch(field, ivec3(at, min(int(k) + 1, 9)), 0).rg, day - k);
  float anomaly = f.g * 5. - 2.;

  // Heat catches at Malpe, on the Karnataka coast, and spreads across the basin.
  float d = distance(aSea, vec2(${MALPE.x.toFixed(2)}, ${MALPE.y.toFixed(2)}));
  float front = ignite * 150. - d + (aRnd.x - .5) * 7.;
  float lit = smoothstep(0., 18., front);
  float burn = exp(-pow((front - 4.) / 4.5, 2.)) * step(.001, ignite);

  float swell = sin(aSea.x * .10 + time * .9) + sin(aSea.y * .13 - time * .7 + aSea.x * .045) + .6 * sin((aSea.x + aSea.y) * .21 + time * 1.3);
  float near = exp(-dot(aSea - touch.xy, aSea - touch.xy) / 42.) * touch.z;
  float tall = 2.2 + swell * .42 + max(0., anomaly + .6) * 3.1 * mix(.18, 1., lit) + burn * 6. + near * 6.;

  // 1. Rain builds the word: lowest rows land first.
  float tb = stage(build, .62 * aWord.y / 47. + .38 * aRnd.y, 1.6);
  vec3 word = aWord.xyz;
  word.y += (1. - tb * tb) * 120.;
  float wordSize = .95 * aWord.w * smoothstep(0., .12, tb);

  // 2. The word falls apart into the sea.
  float ta = stage(toSea, .5 * (aWord.x / 168. + .5) + .22 * (1. - aWord.y / 47.) + .28 * aRnd.z, 1.1);
  float fall = 1. - pow(1. - ta, 2.4);
  float land = max(0., ta - .82) / .18;
  float splash = sin(land * 9.) * exp(-land * 3.5) * step(.82, ta) * 3.;
  vec3 sea = vec3(aSea.x, tall * .5, aSea.y);
  vec3 p = vec3(mix(word.xz, sea.xz, fall), 0.).xzy;
  p.y = mix(word.y + sin(ta * 3.1416) * 5. * aRnd.w, max(.4, sea.y + splash), ta * ta);
  float flat1 = smoothstep(.72, 1., ta);
  vec3 size = mix(vec3(mix(wordSize, .92, ta)), vec3(.965, tall + splash * 2., .965), flat1);
  p.y = mix(p.y, max(.2, size.y * .5), flat1);

  // 3. The sea stacks up into one bar per year.
  float tc = stage(toBars, .55 * aBar.y / 92. + .3 * (aBar.x / 165. + .5) + .15 * aRnd.y, 1.3);
  float up = ease(tc);
  p = mix(p, aBar.xyz, up);
  p.y += sin(tc * 3.1416) * (16. + 26. * aRnd.w);
  p.xz += vec2(sin(aRnd.x * 6.28), cos(aRnd.x * 6.28)) * sin(tc * 3.1416) * 9.;
  size = mix(size, vec3(.93), smoothstep(0., .4, tc));

  float tumble = sin(clamp(ta * 1.2, 0., 1.) * 3.1416) * (aRnd.x - .5) * 5. + sin(tc * 3.1416) * (aRnd.y - .5) * 6.;
  mat3 r = spin(normalize(aRnd.xyz - .5 + 1e-3), tumble);
  vec3 q = p + r * (position * size);
  vec3 n = r * normal;
  q.y *= mirror;
  n.y *= mirror;

  vPos = q;
  vNormal2 = n;
  vec3 a = abs(normal);
  vFace = a.x > .5 ? position.zy : a.y > .5 ? position.xz : position.xy;
  vTone = vec4(f.r, lit, 1. - smoothstep(.1, .9, ta), smoothstep(.2, .95, tc));
  vMisc = vec4(position.y + .5, aRnd.x, max(burn, near * .5) * (1. - tc) * flat1, aBar.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;

export const blockFrag = /* glsl */ `
precision highp float;
uniform vec3 eye, orb, fogColor;
uniform float orbPower, mirror, fogNear, fogFar, glint;
in vec3 vPos, vNormal2;
in vec2 vFace;
in vec4 vTone, vMisc;
out vec4 color;
${heat}
void main() {
  vec3 N = normalize(vNormal2), V = normalize(eye - vPos);
  float word = vTone.z, bar = vTone.w, seaAmt = 1. - max(word, bar);

  vec3 cold = mix(${glsl("#18222f")}, ${glsl("#2f4460")}, vMisc.x);
  vec3 seaCol = mix(cold, heat(vTone.x), vTone.y);
  vec3 wordCol = mix(${glsl("#7f97c4")}, ${glsl("#dfe8f7")}, vMisc.y);
  vec3 barCol = heat(.18 + .78 * pow(vMisc.w, .62));
  vec3 base = seaCol * seaAmt + wordCol * word * (1. - bar) + barCol * bar;
  base *= .9 + .2 * vMisc.y;

  vec3 K = normalize(vec3(-.5, .72, .48));
  float key = max(dot(N, K), 0.);
  float fill = max(dot(N, normalize(vec3(.75, .15, .62))), 0.);
  float shade = mix(1., mix(.30, 1., vMisc.x), seaAmt * (1. - abs(N.y)));   // columns darken towards their foot
  vec3 lightCol = vec3(.80, .90, 1.1);
  vec3 c = base * lightCol * (.13 + 1.05 * key + .16 * fill) * shade;

  // the orange hunter lights whatever it passes
  vec3 L = orb - vPos;
  float od = length(L);
  float ol = max(dot(N, L / od) * .7 + .3, 0.) * orbPower / (1. + pow(od / 8., 2.));
  vec3 orange = ${glsl("#ff6a3d")};
  c += (base * 1.7 + .05) * orange * ol;

  // lacquer: a moonlit highlight, a soft sky in the glancing faces, a bright bevel
  vec3 H = normalize(K + V);
  c += lightCol * pow(max(dot(N, H), 0.), 48.) * .55 * (1. - .5 * seaAmt);
  float fres = pow(1. - max(dot(N, V), 0.), 4.);
  c += mix(${glsl("#1b2a45")}, ${glsl("#6d86b5")}, clamp(reflect(-V, N).y, 0., 1.)) * fres * .55 * shade;
  vec2 e = abs(vFace) * 2.;
  float w = max(fwidth(vFace.x), fwidth(vFace.y)) * 2.;
  float bevel = smoothstep(.80, .97, max(e.x, e.y)) * (1. - smoothstep(.12, .40, w));
  c += (base * .8 + .05) * bevel * (.15 + .8 * key) * shade;

  // heat glows by itself
  float hot = smoothstep(.55, 1., vTone.x) * vTone.y * seaAmt;
  c += heat(vTone.x) * hot * (.06 + .16 * vMisc.x);
  c += barCol * bar * smoothstep(.25, 1., vMisc.w) * .26;
  c += vec3(1.5, .42, .13) * vMisc.z * (.2 + .6 * vMisc.x);

  // a glint sweeps across the word once it is built
  float g = vPos.x + vPos.y * .55 - glint;
  c += lightCol * exp(-g * g / 60.) * word * (.35 + bevel) * .9;

  if (mirror < 0.) c *= .26 * exp(vPos.y / 15.);
  float fog = smoothstep(fogNear, fogFar, distance(eye, vPos));
  color = vec4(mix(c, fogColor, mirror < 0. ? fog * .5 : fog), 1.);
  if (mirror < 0.) color.rgb += fogColor * (1. - .26);
}`;

export const floorVert = /* glsl */ `
varying vec3 vPos;
void main() { vPos = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`;

/** Wet grid floor (the hero's floor) with the coast drawn as low tiles while the map is up. */
export const floorFrag = /* glsl */ `
uniform sampler2D landMask;
uniform vec3 orb;
uniform float orbPower, mapAmt, grid, radius, time;
varying vec3 vPos;
float lines(vec2 p, float w) {
  vec2 g = abs(fract(p - .5) - .5) / fwidth(p);
  return 1. - smoothstep(0., w, min(g.x, g.y));
}
float land(vec2 c) {
  vec2 uv = (c + 56.) / 112.;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.;
  return texture2D(landMask, uv).r > .5 ? 1. : 0.;
}
void main() {
  float far = 1. - smoothstep(radius * .35, radius, length(vPos.xz));
  vec3 c = ${glsl("#38517c")} * lines(vPos.xz / 6., 1.1) * .42 * grid * far;
  float a = 0.;
  float od = length(orb - vPos);
  c += ${glsl("#ff6a3d")} * orbPower * .16 / (1. + pow(od / 7., 2.)) * (.35 + .65 * grid);

  vec2 cell = floor(vPos.xz) + .5, q = abs(vPos.xz - cell);
  float is = land(cell);
  if (is > .5) {
    float shore = 4. - land(cell + vec2(1, 0)) - land(cell - vec2(1, 0)) - land(cell + vec2(0, 1)) - land(cell - vec2(0, 1));
    float edge = max(abs(cell.x), abs(cell.y)) > 55. ? 0. : min(shore, 1.);
    float tile = 1. - smoothstep(.40, .40 + max(fwidth(vPos.x), .02), max(q.x, q.y));
    float n = fract(sin(dot(cell, vec2(12.98, 78.23))) * 43758.5);
    vec3 rock = mix(${glsl("#19212f")}, ${glsl("#2a3650")}, n * .6);
    c = mix(c, mix(rock, ${glsl("#8ea6d2")}, edge * .55) * tile, mapAmt);
    a = mapAmt * .9;
  }
  gl_FragColor = vec4(c, a);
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
