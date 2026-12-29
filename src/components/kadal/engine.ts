import * as THREE from "three";
import { blurFrag, brightFrag, finalFrag, screenVert } from "@/components/story/shaders";
import { blockFrag, blockVert, floorFrag, floorVert, MALPE } from "./shaders";
import { WORD_BITS, WORD_H, WORD_W } from "./word";

const GRID = 112;
const LEADS = 10; // 1, 4, 7 ... 28 days ahead
const PAPER = "#0e1115";

/** Scroll, in screens, at which each part of the story happens. */
const AT = { toSea: [0.3, 1.0], ignite: [0.98, 1.62], days: [1.95, 3.65], toBars: [3.75, 4.5], skyline: [4.3, 5.0] } as const;

const PLACES = [
  { lon: 74.7, lat: 13.35 }, // Malpe
  { lon: 72.85, lat: 19.0 }, // Mumbai
  { lon: 76.25, lat: 9.95 }, // Kochi
  { lon: 58.5, lat: 23.6 }, // Muscat
];
export const PLACE_NAMES = ["Malpe", "Mumbai", "Kochi", "Muscat"];
/** Labels after the place names: first year, last year, last year's total. */
export const CHART_LABELS = 3;

type Field = { land: Uint8Array; cells: number[]; p: Uint8Array[]; mu: Uint8Array[] };

async function loadField(signal: AbortSignal): Promise<Field | null> {
  // Today's forecast first, then the copy saved with the site.
  for (const url of ["/sea-field", "/sea-snapshot.bin"]) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok || !res.body) continue;
      const raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
      const land = raw.subarray(10, 10 + GRID * GRID);
      const cells: number[] = [];
      land.forEach((v, i) => !v && cells.push(i));
      const n = cells.length;
      let o = 10 + GRID * GRID;
      if (raw.length !== o + n * LEADS * 2) continue;
      const read = () => {
        const out: Uint8Array[] = [];
        for (let l = 0; l < LEADS; l++) {
          const a = raw.slice(o, o + n);
          if (l) for (let i = 0; i < n; i++) a[i] += out[l - 1][i];
          out.push(a);
          o += n;
        }
        return out;
      };
      return { land, cells, p: read(), mu: read() };
    } catch {
      if (signal.aborted) return null;
    }
  }
  return null;
}

const clamp = THREE.MathUtils.clamp;
const span = (s: number, [a, b]: readonly [number, number]) => clamp((s - a) / (b - a), 0, 1);
const smooth = (t: number) => t * t * (3 - 2 * t);
const cellX = (i: number) => (i % GRID) - (GRID - 1) / 2;
const cellZ = (i: number) => (GRID - 1) / 2 - Math.floor(i / GRID);

/** Where every block sits in each of its three lives: the word, the sea, the bar chart. */
function layout(cells: number[], years: number[]) {
  const n = cells.length;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const aSea = new Float32Array(n * 2);
  const aWord = new Float32Array(n * 4);
  const aBar = new Float32Array(n * 4);
  const aRnd = new Float32Array(n * 4).map(rnd);
  const aId = new Float32Array(n).map((_, i) => i);
  cells.forEach((c, i) => aSea.set([cellX(c), cellZ(c)], i * 2));

  // Sea cells from west to east, so blocks never cross the whole scene to find their place.
  const byX = cells.map((_, i) => i).sort((a, b) => aSea[a * 2] - aSea[b * 2] || a - b);

  // The word, three blocks deep. Its strokes fall into the strip of sea behind them: tops to the north.
  const bits = Uint8Array.from(atob(WORD_BITS), (c) => c.charCodeAt(0));
  const word: [number, number, number][] = [];
  for (let x = 0; x < WORD_W; x++)
    for (let y = 0; y < WORD_H; y++) {
      const b = y * WORD_W + x;
      if ((bits[b >> 3] >> (b & 7)) & 1) for (let z = -1; z <= 1; z++) word.push([x - (WORD_W - 1) / 2, WORD_H - y - 0.5, z]);
    }
  const strip = Math.ceil(n / 60);
  for (let s = 0; s < n; s += strip) {
    const w = word.slice(s, s + strip).sort((a, b) => b[1] - a[1]);
    const c = byX.slice(s, s + strip).sort((a, b) => aSea[a * 2 + 1] - aSea[b * 2 + 1]);
    c.forEach((i, k) => (w[k] ? aWord.set([...w[k], 1], i * 4) : aWord.set([0, 0.5, 0, 0], i * 4)));
  }

  // One bar per year; the blocks are shared out in proportion to heatwave days.
  const total = years.reduce((a, b) => a + b, 0);
  const most = Math.max(...years);
  const tops: [number, number][] = [];
  let used = 0;
  let sum = 0;
  years.forEach((days, yi) => {
    sum += days;
    const upTo = yi === years.length - 1 ? n : Math.round((sum / total) * n);
    const mine = byX.slice(used, upTo).sort((a, b) => aSea[b * 2 + 1] - aSea[a * 2 + 1]);
    const x = (yi - (years.length - 1) / 2) * 3.7;
    mine.forEach((i, k) => {
      const inLayer = k % 12;
      aBar.set([x + (inLayer % 3) - 1, Math.floor(k / 12) + 0.5, Math.floor(inLayer / 3) - 1.5, days / most], i * 4);
    });
    tops.push([x, Math.ceil(mine.length / 12)]);
    used = upTo;
  });
  return { aSea, aWord, aBar, aRnd, aId, tops };
}

type Shot = { t: [number, number, number]; az: number; el: number; w: number; h: number; cx: number; cy: number; fw: number; fh: number };
const deg = Math.PI / 180;
/** Camera positions by scroll. cx/cy place the subject on screen; fw/fh are the share of the screen it may fill. */
function shots(narrow: boolean, short: boolean): [number, Shot][] {
  const p = <T,>(wide: T, phone: T) => (narrow ? phone : wide);
  const word = (az: number): Shot => ({ t: [0, 20, 0], az: az * deg, el: 7 * deg, w: 168, h: 47, cx: short ? 0.72 : 0.5, cy: short ? 0.48 : p(0.37, 0.36), fw: short ? 0.46 : p(0.72, 0.88), fh: 0.42 });
  return [
    [-0.6, word(-13)],
    [0.3, word(5)],
    [1.05, { t: [0, 0, 4], az: 20 * deg, el: p(34, 46) * deg, w: 128, h: 74, cx: p(0.67, 0.5), cy: p(0.52, 0.34), fw: p(0.54, 1.05), fh: p(0.78, 0.5) }],
    [1.75, { t: [6, 0, 0], az: 8 * deg, el: p(46, 54) * deg, w: 122, h: 88, cx: p(0.68, 0.5), cy: p(0.52, 0.34), fw: p(0.52, 1.0), fh: p(0.8, 0.5) }],
    [2.5, { t: [22, 0, 2], az: -30 * deg, el: 27 * deg, w: 104, h: 48, cx: p(0.72, 0.5), cy: p(0.56, 0.34), fw: p(0.52, 1.1), fh: p(0.62, 0.46) }],
    [3.6, { t: [0, 0, 0], az: -4 * deg, el: p(60, 62) * deg, w: 116, h: 100, cx: p(0.68, 0.5), cy: p(0.5, 0.34), fw: p(0.5, 0.98), fh: p(0.8, 0.52) }],
    [4.45, { t: [0, 40, 0], az: 16 * deg, el: 9 * deg, w: 166, h: 92, cx: p(0.71, 0.5), cy: p(0.52, 0.36), fw: p(0.47, 0.84), fh: p(0.7, 0.4) }],
    [5.3, { t: [0, 40, 0], az: -9 * deg, el: 6 * deg, w: 166, h: 92, cx: p(0.71, 0.5), cy: p(0.52, 0.36), fw: p(0.48, 0.86), fh: p(0.72, 0.41) }],
  ];
}

export type SeaUi = {
  labels: (HTMLElement | null)[];
  readout: HTMLElement | null;
  /** Page colour behind the copy, needed only once the sea has spread out. */
  veil: HTMLElement | null;
  /** The opening copy, which clears the way as the word comes down. */
  intro: HTMLElement | null;
  /** Called when the forecast day under the scroll changes (0 to 27). */
  onDay: (day: number) => void;
};

/** Builds the scene. Resolves to null when there is no WebGL 2 or no data. */
export async function createSea(section: HTMLElement, stageEl: HTMLElement, canvas: HTMLCanvasElement, ui: SeaUi, years: number[], signal: AbortSignal) {
  const field = await loadField(signal);
  if (!field || signal.aborted) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.resetState(); // the canvas may have been drawn on before this page was hidden and shown again
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const n = field.cells.length;
  const map = layout(field.cells, years);

  // ---------------------------------------------------------------- data on the GPU
  const TW = 128;
  const TH = Math.ceil(n / TW);
  const texels = new Uint8Array(TW * TH * 2 * LEADS);
  for (let l = 0; l < LEADS; l++)
    for (let i = 0; i < n; i++) {
      const o = (l * TW * TH + i) * 2;
      texels[o] = field.p[l][i];
      texels[o + 1] = field.mu[l][i];
    }
  const fieldTex = new THREE.DataArrayTexture(texels, TW, TH, LEADS);
  fieldTex.format = THREE.RGFormat;
  fieldTex.unpackAlignment = 1;
  fieldTex.needsUpdate = true;
  const mask = new Uint8Array(GRID * GRID);
  for (let i = 0; i < mask.length; i++) mask[(GRID - 1 - Math.floor(i / GRID)) * GRID + (i % GRID)] = field.land[i] ? 255 : 0;
  const landTex = new THREE.DataTexture(mask, GRID, GRID, THREE.RedFormat);
  landTex.unpackAlignment = 1;
  landTex.needsUpdate = true;

  // ---------------------------------------------------------------- scene
  const scene = new THREE.Scene();
  const paper = new THREE.Color(PAPER);
  scene.background = paper;
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 2000);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index;
  geo.setAttribute("position", box.getAttribute("position"));
  geo.setAttribute("normal", box.getAttribute("normal"));
  for (const [name, size] of [["aSea", 2], ["aWord", 4], ["aBar", 4], ["aRnd", 4], ["aId", 1]] as const)
    geo.setAttribute(name, new THREE.InstancedBufferAttribute(map[name], size));
  geo.instanceCount = n;

  const orb = new THREE.Vector3(-90, 14, 12);
  const shared = {
    field: { value: fieldTex },
    toSea: { value: 0 },
    toBars: { value: 0 },
    build: { value: 0 },
    day: { value: 0 },
    ignite: { value: 0 },
    time: { value: 0 },
    touch: { value: new THREE.Vector4() },
    eye: { value: camera.position },
    orb: { value: orb },
    orbPower: { value: 1 },
    glint: { value: -400 },
    fogColor: { value: paper },
    fogNear: { value: 200 },
    fogFar: { value: 600 },
  };
  const block = (mirror: number) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: blockVert,
      fragmentShader: blockFrag,
      uniforms: { ...shared, mirror: { value: mirror } },
      side: mirror < 0 ? THREE.BackSide : THREE.FrontSide,
    });
  const blocks = new THREE.Mesh(geo, block(1));
  const reflection = new THREE.Mesh(geo, block(-1));
  blocks.frustumCulled = reflection.frustumCulled = false;
  scene.add(blocks, reflection);

  const floorMat = new THREE.ShaderMaterial({
    vertexShader: floorVert,
    fragmentShader: floorFrag,
    uniforms: {
      landMask: { value: landTex },
      orb: shared.orb,
      orbPower: shared.orbPower,
      time: shared.time,
      mapAmt: { value: 0 },
      grid: { value: 1 },
      radius: { value: 260 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // The hunter from the hero, now carrying the story.
  const orbMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff8a50").multiplyScalar(3) }));
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 128;
  const g2 = glowCanvas.getContext("2d")!;
  const grad = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 16; i++) grad.addColorStop(i / 16, `rgba(255,112,62,${(0.7 * Math.exp(-((i / 16) ** 2) * 14) + 0.12 * (1 - i / 16) ** 2).toFixed(3)})`);
  g2.fillStyle = grad;
  g2.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  scene.add(orbMesh, glow);

  // ---------------------------------------------------------------- post: soft glow, then the screen
  const half = { type: THREE.HalfFloatType, depthBuffer: false } as const;
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 });
  const [a1, a2, b1, b2] = Array.from({ length: 4 }, () => new THREE.WebGLRenderTarget(1, 1, half));
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
    new THREE.ShaderMaterial({ vertexShader: screenVert, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const bright = pass(brightFrag, { src: { value: rt.texture } });
  const blur = pass(blurFrag, { src: { value: null }, dir: { value: new THREE.Vector2() } });
  const final = pass(finalFrag, { src: { value: rt.texture }, glowA: { value: a1.texture }, glowB: { value: b1.texture }, bloom: { value: 1 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright);
  quad.frustumCulled = false;
  const screen = new THREE.Scene().add(quad);
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const draw = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => {
    quad.material = m;
    renderer.setRenderTarget(to);
    renderer.render(screen, flat);
  };
  const soften = (from: THREE.WebGLRenderTarget, a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, r: number) => {
    blur.uniforms.src.value = from.texture;
    blur.uniforms.dir.value.set(r / a.width, 0);
    draw(blur, b);
    blur.uniforms.src.value = b.texture;
    blur.uniforms.dir.value.set(0, r / a.height);
    draw(blur, a);
  };

  // ---------------------------------------------------------------- state
  let w = 1;
  let h = 1;
  let quality = 0; // 0 full, 1 lighter, 2 lightest
  let slow = 0;
  let s = 0; // eased scroll, in screens
  let started = false;
  let buildT = 0;
  let clock = 0;
  let last = performance.now();
  let raf = 0;
  let running = false;
  let visible = false;
  let lastDay = -1;
  let path: [number, Shot][] = shots(false, false);
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, on: false, cx: 0, cy: 0 };
  const orbGoal = new THREE.Vector3();
  const v = new THREE.Vector3();
  const ray = new THREE.Raycaster();
  const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -5);
  const cellIndex = new Int32Array(GRID * GRID).fill(-1);
  field.cells.forEach((c, i) => (cellIndex[c] = i));

  const scrolled = () => -section.getBoundingClientRect().top / Math.max(1, stageEl.clientHeight);

  function resize() {
    w = stageEl.clientWidth;
    h = stageEl.clientHeight;
    if (!w || !h) return;
    const cap = [coarse ? 1.75 : 2, 1.25, 1][quality];
    const dpr = Math.min(window.devicePixelRatio || 1, cap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    rt.setSize(pw, ph);
    a1.setSize(pw >> 2, ph >> 2);
    a2.setSize(pw >> 2, ph >> 2);
    b1.setSize(pw >> 4, ph >> 4);
    b2.setSize(pw >> 4, ph >> 4);
    const short = h <= 500 && w / h >= 1.4; // a phone held sideways
    path = shots(!short && (w < 860 || w / h < 1), short);
    if (!running) frame(performance.now(), true);
  }

  function placeCamera(at: number) {
    let i = 0;
    while (i < path.length - 2 && at > path[i + 1][0]) i++;
    const [t0, a] = path[i];
    const [t1, b] = path[i + 1];
    const t = smooth(clamp((at - t0) / (t1 - t0), 0, 1));
    const mix = (k: "az" | "el" | "w" | "h" | "cx" | "cy" | "fw" | "fh") => a[k] + (b[k] - a[k]) * t;
    const tan = Math.tan((camera.fov * deg) / 2);
    const distOf = (k: Shot) => Math.max(k.w / (2 * tan * (w / h) * k.fw), k.h / (2 * tan * k.fh));
    const dist = Math.exp(Math.log(distOf(a)) + (Math.log(distOf(b)) - Math.log(distOf(a))) * t);
    const az = mix("az") + pointer.sx * 0.05;
    const el = clamp(mix("el") - pointer.sy * 0.025, 0.03, 1.4);
    v.set(a.t[0] + (b.t[0] - a.t[0]) * t, a.t[1] + (b.t[1] - a.t[1]) * t, a.t[2] + (b.t[2] - a.t[2]) * t);
    camera.position.set(v.x + dist * Math.sin(az) * Math.cos(el), v.y + dist * Math.sin(el), v.z + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(v);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, -(mix("cx") - 0.5) * w, -(mix("cy") - 0.5) * h, w, h);
    camera.updateMatrixWorld();
    shared.fogNear.value = dist * 1.05;
    shared.fogFar.value = dist * 2.6;
    floorMat.uniforms.radius.value = dist * 0.75;
  }

  /** Position of the bar tops, 0 = 1982 and 1 = this year. */
  function skyline(t: number, out: THREE.Vector3) {
    const f = t * (map.tops.length - 1);
    const i = Math.min(map.tops.length - 2, Math.floor(f));
    const k = f - i;
    const [x0, y0] = map.tops[i];
    const [x1, y1] = map.tops[i + 1];
    return out.set(x0 + (x1 - x0) * k, y0 + (y1 - y0) * smooth(k) + 3.2 + Math.sin(k * Math.PI) * 2.5, 0);
  }

  function frame(now: number, still = false) {
    const elapsed = (now - last) / 1000;
    const dt = still ? 0 : clamp(elapsed, 0, 0.1);
    last = now;
    clock += dt;
    const reduce = reduceMq.matches;

    // Step the picture down on machines that can't keep up.
    if (!still && quality < 2) {
      slow = elapsed > 0.03 ? slow + 1 : Math.max(0, slow - 1.5);
      if (slow > 24) {
        quality++;
        slow = 0;
        rt.samples = 0;
        rt.dispose();
        resize();
      }
    }

    // Reduced motion: one settled view of the forecast two weeks out.
    const goal = reduce ? 1.75 : scrolled();
    s = reduce || still || Math.abs(goal - s) > 1.6 ? goal : s + (goal - s) * (1 - Math.exp(-dt * 7));
    if (started && !reduce) buildT = Math.min(1, buildT + dt / 2.3);
    if (reduce || s > AT.toSea[0]) buildT = 1;
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 4));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 4));
    placeCamera(s);

    const toSea = span(s, AT.toSea);
    const toBars = span(s, AT.toBars);
    const days = reduce ? 13 / 27 : span(s, AT.days);
    shared.time.value = clock;
    shared.build.value = buildT;
    shared.toSea.value = toSea;
    shared.toBars.value = toBars;
    shared.ignite.value = reduce ? 1 : span(s, AT.ignite);
    shared.day.value = days * (LEADS - 1);
    shared.glint.value = -130 + ((clock * 34) % 620);
    const mapAmt = smooth(clamp((toSea - 0.35) / 0.5, 0, 1)) * (1 - smooth(clamp(toBars / 0.4, 0, 1)));
    floorMat.uniforms.mapAmt.value = mapAmt;
    reflection.visible = quality < 2 && (toSea < 0.98 || toBars > 0.02);

    const day = Math.round(days * 27);
    if (day !== lastDay) {
      lastDay = day;
      ui.onDay(day);
    }

    // The hunter: along the word as it is built, down to Malpe, then across the skyline of years.
    const bob = Math.sin(clock * 2.1) * 0.7;
    if (toSea < 0.45) {
      const sweep = -92 + 184 * smooth(buildT);
      orbGoal.set(buildT < 1 ? sweep : 60 + pointer.sx * 70, 13 + bob * 2 - pointer.sy * 9, 13);
    } else if (toBars < 0.55) {
      orbGoal.set(MALPE.x, 13 + bob, MALPE.y);
    } else skyline(smooth(span(s, AT.skyline)), orbGoal);
    if (reduce || still) orb.copy(orbGoal);
    else {
      const far = orb.distanceTo(orbGoal);
      orb.lerp(orbGoal, 1 - Math.exp(-dt * (toBars > 0.6 ? 9 : 4.5)));
      orb.y += Math.min(6, far * 0.12) * dt * 6; // long hops arc upwards
    }
    const grown = toBars > 0.55 ? 1.25 : toSea > 0.45 ? 1.15 : 1.7;
    orbMesh.position.copy(orb);
    orbMesh.scale.setScalar(grown);
    glow.position.copy(orb);
    glow.scale.setScalar(grown * 13);
    shared.orbPower.value = toBars > 0.55 ? 1.3 : toSea > 0.45 ? 0.55 : 2.4;

    // Pointer over the water: the cells under it rise, and their forecast is read out.
    const touch = shared.touch.value;
    let cell = -1;
    if (pointer.on && mapAmt > 0.9) {
      ray.setFromCamera(new THREE.Vector2(pointer.x, -pointer.y), camera);
      if (ray.ray.intersectPlane(waterPlane, v)) {
        const col = Math.round(v.x + (GRID - 1) / 2);
        const row = Math.round((GRID - 1) / 2 - v.z);
        if (col >= 0 && row >= 0 && col < GRID && row < GRID) cell = cellIndex[row * GRID + col];
        if (cell >= 0) {
          touch.x += (v.x - touch.x) * (touch.z < 0.05 ? 1 : 1 - Math.exp(-dt * 14));
          touch.y += (v.z - touch.y) * (touch.z < 0.05 ? 1 : 1 - Math.exp(-dt * 14));
        }
      }
    }
    touch.z += ((cell >= 0 ? 1 : 0) - touch.z) * (1 - Math.exp(-dt * 8));
    if (ui.readout) {
      ui.readout.style.opacity = cell >= 0 ? "1" : "0";
      if (cell >= 0) {
        const f = shared.day.value;
        const k = Math.min(LEADS - 2, Math.floor(f));
        const chance = (field!.p[k][cell] * (1 - (f - k)) + field!.p[k + 1][cell] * (f - k)) / 2.55;
        const c = field!.cells[cell];
        ui.readout.textContent = `${Math.round(chance)}% at ${(Math.floor(c / GRID) * 0.25 + 0.125).toFixed(1)}°N ${((c % GRID) * 0.25 + 50.125).toFixed(1)}°E`;
        ui.readout.style.transform = `translate3d(${pointer.cx + 18}px, ${pointer.cy - 42}px, 0)`;
      }
    }

    // Place names stay beside their towns.
    PLACES.forEach((pl, i) => {
      const el = ui.labels[i];
      if (!el) return;
      v.set((pl.lon - 64) / 0.25, 6, (14 - pl.lat) / 0.25).project(camera);
      const x = (v.x * 0.5 + 0.5) * w;
      el.style.opacity = String(v.z < 1 && x > 4 && x < w - 64 ? mapAmt : 0);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px, 0)`;
    });

    const chart = smooth(clamp((toBars - 0.85) / 0.15, 0, 1));
    const [firstX] = map.tops[0];
    const [lastX, lastY] = map.tops[map.tops.length - 1];
    const marks = [[firstX, -4.5], [lastX, -4.5], [lastX, lastY + 9]];
    marks.forEach(([barX, barY], i) => {
      const el = ui.labels[PLACES.length + i];
      if (!el) return;
      v.set(barX, barY, 3).project(camera);
      el.style.opacity = String(chart);
      // Offsets in the markup centre each label; keep them all inside the screen.
      const x = clamp((v.x * 0.5 + 0.5) * w, 24, w - (i === 2 ? 44 : 30));
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px, 0)`;
    });

    if (ui.intro) ui.intro.style.opacity = String(reduce ? 1 : 1 - smooth(clamp((s - 0.26) / 0.24, 0, 1)));
    if (ui.veil) ui.veil.style.opacity = String(smooth(clamp((s - 0.75) / 0.4, 0, 1)));

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    const bloom = quality < 2 ? 1 : 0;
    final.uniforms.bloom.value = bloom;
    if (bloom) {
      draw(bright, a1);
      soften(a1, a1, a2, 1);
      soften(a1, b1, b2, 1);
      soften(b1, b1, b2, 1.6);
    }
    draw(final, null);
  }

  function loop(now: number) {
    frame(now);
    if (running) raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduceMq.matches || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  // ---------------------------------------------------------------- events
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = stageEl.getBoundingClientRect();
    pointer.cx = e.clientX - r.left;
    pointer.cy = e.clientY - r.top;
    pointer.x = (pointer.cx / w) * 2 - 1;
    pointer.y = (pointer.cy / h) * 2 - 1;
    pointer.on = !(e.target as HTMLElement).closest("a,button");
  };
  const onLeave = () => {
    pointer.on = false;
    pointer.x = pointer.y = 0;
  };
  section.addEventListener("pointermove", onMove);
  section.addEventListener("pointerleave", onLeave);
  // A new size wipes the canvas, so it is drawn again right away instead of flashing empty.
  const ro = new ResizeObserver(() => {
    resize();
    if (running) frame(performance.now());
  });
  ro.observe(stageEl);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start();
    else stop();
  });
  io.observe(stageEl);
  // The rain starts building the word once a good part of the stage is on screen.
  const begin = new IntersectionObserver(([e]) => e.isIntersecting && (started = true), { threshold: 0.35 });
  begin.observe(stageEl);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVis);
  const onReduce = () => {
    stop();
    resize();
    if (reduceMq.matches) frame(performance.now(), true);
    else start();
  };
  reduceMq.addEventListener("change", onReduce);
  s = scrolled();
  resize();
  start();

  return () => {
    stop();
    ro.disconnect();
    io.disconnect();
    begin.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    reduceMq.removeEventListener("change", onReduce);
    section.removeEventListener("pointermove", onMove);
    section.removeEventListener("pointerleave", onLeave);
    for (const d of [geo, box, blocks.material, reflection.material, floor.geometry, floorMat, orbMesh.geometry, orbMesh.material, glow.material, glowTex, fieldTex, landTex, rt, a1, a2, b1, b2, bright, blur, final, quad.geometry]) d.dispose();
    renderer.dispose();
  };
}
