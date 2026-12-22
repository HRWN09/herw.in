import * as THREE from "three";

// The gold reward: walls drawn along grid lines, with light running around them.
// Used on the home page's floor and, smaller, on the metal card. All positions are in grid cells.

export type Point = [number, number];
export type Wall = {
  points: Point[]; // a closed loop of right-angled turns
  level: number; // how brightly it glows between lights
  order: number; // 0 to 1: when it is drawn as the walls appear
  dir: 1 | -1;
  spacing: number; // cells between one light and the next
  halo: number; // how far its light spreads over the floor
};

/** A wall around a box, `d` cells away, with its corners stepped in by `notch` cells. */
export function boxWall([x0, y0, x1, y1]: [number, number, number, number], d: number, notch: number): Point[] {
  const [l, t, r, b, n] = [x0 - d, y0 - d, x1 + d, y1 + d, notch];
  if (!n) return [[l, t], [r, t], [r, b], [l, b]];
  return [
    [l + n, t], [r - n, t], [r - n, t + n], [r, t + n],
    [r, b - n], [r - n, b - n], [r - n, b], [l + n, b],
    [l + n, b - n], [l, b - n], [l, t + n], [l + n, t + n],
  ];
}

/** The outlines of filled cells, inner ones included, as closed loops along the grid lines. */
export function outlines(cells: Point[]): Point[][] {
  const filled = new Set(cells.map(([x, y]) => `${x},${y}`));
  const has = (x: number, y: number) => filled.has(`${x},${y}`);
  const from = new Map<string, Point[]>(); // edges by where they start, with the filled cell on the right
  const edge = (a: Point, b: Point) => from.set(a.join(), [...(from.get(a.join()) ?? []), b]);
  for (const [x, y] of cells) {
    if (!has(x, y - 1)) edge([x, y], [x + 1, y]);
    if (!has(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
    if (!has(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
    if (!has(x - 1, y)) edge([x, y + 1], [x, y]);
  }
  const loops: Point[][] = [];
  for (const [key] of from) {
    while (from.get(key)?.length) {
      const start = key.split(",").map(Number) as Point;
      const loop: Point[] = [];
      let at = start;
      let dx = 0;
      let dy = 0;
      do {
        const next = from.get(at.join())!;
        // Where two cells touch at a corner, turn right to stay on the same cell.
        const turn = next.findIndex(([x, y]) => x - at[0] === -dy && y - at[1] === dx);
        const [to] = next.splice(Math.max(0, turn), 1);
        if (to[0] - at[0] !== dx || to[1] - at[1] !== dy) loop.push(at);
        [dx, dy] = [to[0] - at[0], to[1] - at[1]];
        at = to;
      } while (at[0] !== start[0] || at[1] !== start[1]);
      loops.push(loop);
    }
  }
  return loops;
}

/** Areas on screen, in device pixels from the bottom left, where the light dims so words stay easy to read. */
export const quietGlsl = /* glsl */ `
  uniform vec4 quiet[2]; // centre and half size
  uniform float quietEdge;
  float hush(float least){
    float k = 1.;
    for (int i = 0; i < 2; i++) {
      vec2 q = abs(gl_FragCoord.xy - quiet[i].xy) - quiet[i].zw;
      k = min(k, mix(least, 1., smoothstep(0., quietEdge, length(max(q, 0.)))));
    }
    return k;
  }
`;
export const quietUniforms = () => ({
  quiet: { value: [new THREE.Vector4(-1e5, -1e5, 0, 0), new THREE.Vector4(-1e5, -1e5, 0, 0)] },
  quietEdge: { value: 1 },
});

const vertexShader = /* glsl */ `
  attribute vec2 spot;
  attribute vec4 span, look;
  varying vec2 vSpot;
  varying vec4 vSpan, vLook;
  varying float vFar;
  void main(){
    vSpot = spot; vSpan = span; vLook = look;
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vFar = -p.z;
    gl_Position = projectionMatrix * p;
  }
`;
const fragmentShader = /* glsl */ `
  uniform float clock, reveal, fog, strength, thick;
  varying vec2 vSpot;    // along the wall, across it
  varying vec4 vSpan;    // this side's start and end, the wall's length, how many lights
  varying vec4 vLook;    // direction, level, order, halo
  varying float vFar;
  ${quietGlsl}
  void main(){
    float along = clamp(vSpot.x, vSpan.x, vSpan.y);
    float dist = length(vec2(vSpot.x - along, vSpot.y));
    float u = along / vSpan.z;
    if (vLook.x < 0.) u = 1. - u;
    // The wall is drawn once around, then stays.
    float drawn = clamp(reveal * 2.2 - vLook.z * 1.2, 0., 1.);
    if (u > drawn) discard;
    float gap = vSpan.z / vSpan.w;
    float back = fract(clock * 6.5 / gap - u * vSpan.w) * gap; // cells behind the light in front
    float light = exp(-back * .42) + smoothstep(gap - .5, gap, back);
    light += (1. - step(1., drawn)) * exp(-(drawn - u) * vSpan.z * .5) * 1.4;
    float line = 1. - smoothstep(thick, thick + max(fwidth(vSpot.y), .012) * 1.4, dist);
    float halo = exp(-dist * dist / (vLook.w * vLook.w * .16));
    vec3 deep = vec3(.5, .22, .03), gold = vec3(1., .56, .12), hot = vec3(1., .8, .42);
    vec3 c = deep * vLook.y * (line + halo * .1);
    c += mix(gold, hot, light * light) * light * (line * 1.7 + halo * .3) * (.45 + .55 * vLook.y);
    c *= strength * hush(.07) * exp(-fog * fog * vFar * vFar);
    gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
  }
`;

/** One mesh for all the walls. `flat` lays them on the floor; otherwise they face the viewer with y up. */
export function buildWalls(walls: Wall[], unit: number, flat: boolean) {
  const position: number[] = [];
  const spot: number[] = [];
  const span: number[] = [];
  const look: number[] = [];
  const index: number[] = [];
  for (const w of walls) {
    const sides = w.points.map((a, i) => {
      const b = w.points[(i + 1) % w.points.length];
      return { a, b, long: Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) };
    });
    const total = sides.reduce((n, s) => n + s.long, 0);
    const lights = Math.max(1, Math.round(total / w.spacing));
    let s0 = 0;
    for (const { a, b, long } of sides) {
      const [ux, uy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      const k = position.length / 3;
      for (const [end, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) {
        const s = end ? long + w.halo : -w.halo;
        const x = (a[0] + ux * s - uy * side * w.halo) * unit;
        const y = (a[1] + uy * s + ux * side * w.halo) * unit;
        position.push(x, flat ? 0 : -y, flat ? y : 0);
        spot.push(s0 + s, side * w.halo);
        span.push(s0, s0 + long, total, lights);
        look.push(w.dir, w.level, w.order, w.halo);
      }
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      s0 += long;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("spot", new THREE.Float32BufferAttribute(spot, 2));
  geometry.setAttribute("span", new THREE.Float32BufferAttribute(span, 4));
  geometry.setAttribute("look", new THREE.Float32BufferAttribute(look, 4));
  geometry.setIndex(index);
  return geometry;
}

export function wallMaterial(thick: number, quiet = quietUniforms()) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { clock: { value: 0 }, reveal: { value: 0 }, fog: { value: 0 }, strength: { value: 1 }, thick: { value: thick }, ...quiet },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // The brighter light wins where two sides meet, so corners don't burn twice as bright.
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
}

/** For light that runs through the letters themselves: how far each cell is along its letter's strokes. */
export function strokeSteps(cells: Point[]) {
  const left = new Map(cells.map(([x, y]) => [`${x},${y}`, [x, y] as Point]));
  const steps = new Map<string, number>();
  let queue: Point[] = [];
  let base = 0;
  while (left.size) {
    // The next letter starts at its leftmost, topmost cell.
    const first = [...left.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
    queue = [first];
    left.delete(first.join());
    steps.set(first.join(), base);
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const key = `${x + dx},${y + dy}`;
          const cell = left.get(key);
          if (!cell) continue;
          left.delete(key);
          steps.set(key, steps.get(`${x},${y}`)! + 1);
          queue.push(cell);
        }
    }
    base += 5;
  }
  return steps;
}
