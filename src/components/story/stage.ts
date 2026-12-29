import * as THREE from "three";
import { blurFrag, brightFrag, finalFrag, screenVert } from "./shaders";

// The pinned 3D stage behind every project story: renderer, camera path, glow, the
// orange hunter, and the rules for when to draw. Each story adds its own blocks.

export const PAPER = "#0e1115";
export const clamp = THREE.MathUtils.clamp;
export const span = (s: number, [a, b]: readonly [number, number]) => clamp((s - a) / (b - a), 0, 1);
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const deg = Math.PI / 180;

/** cx/cy place the subject on screen; fw/fh are the share of the screen it may fill. */
export type Shot = { t: [number, number, number]; az: number; el: number; w: number; h: number; cx: number; cy: number; fw: number; fh: number };
export type Path = [number, Shot][];

export type Frame = {
  /** Eased scroll, in screens. */
  s: number;
  dt: number;
  clock: number;
  /** 0 to 1 while the opening shape is being built. */
  build: number;
  still: boolean;
  reduce: boolean;
};

export type StageOptions = {
  section: HTMLElement;
  stageEl: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Camera positions by scroll. */
  path: (narrow: boolean, short: boolean) => Path;
  /** The scroll position shown under reduced motion. */
  rest: number;
  /** Past this scroll the opening is complete even if it never played. */
  built: number;
  /** Seconds the opening takes. */
  buildTime?: number;
  /** Lets a scene that isn't scroll-driven set its own position on the path. */
  scroll?: () => number;
  /** Called every frame after the camera is placed. Sets orbGoal, orbSize and orbPower. */
  update: (f: Frame, stage: Stage) => void;
};

export type Stage = NonNullable<ReturnType<typeof createStage>>;

export function createStage(o: StageOptions) {
  const { section, stageEl, canvas } = o;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.resetState(); // the canvas may have been drawn on before this page was hidden and shown again
  const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  const scene = new THREE.Scene();
  const paper = new THREE.Color(PAPER);
  scene.background = paper;
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  const orb = new THREE.Vector3();
  const shared = {
    time: { value: 0 },
    eye: { value: camera.position },
    orb: { value: orb },
    orbPower: { value: 1 },
    fogColor: { value: paper },
    fogNear: { value: 200 },
    fogFar: { value: 600 },
    /** How far the floor grid reaches. */
    reach: { value: 260 },
  };

  // The hunter from the hero, carrying the story.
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
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, on: false, cx: 0, cy: 0 };
  const stage = {
    renderer,
    scene,
    camera,
    shared,
    pointer,
    orb,
    /** Where the hunter is heading, how big it is and how fast it follows. */
    orbGoal: new THREE.Vector3(),
    orbSize: 1.5,
    orbSpeed: 4.5,
    w: 1,
    h: 1,
    /** 0 full, 1 lighter, 2 lightest. Steps down on machines that can't keep up. */
    quality: 0,
    /** World position to stage pixels; z is above 1 when it is behind the camera. */
    project,
    begin,
    dispose,
    /** Draws once when nothing is animating. */
    redraw: () => void (running || frame(performance.now(), true)),
  };
  let slow = 0;
  let s = 0;
  let started = false;
  let build = 0;
  let clock = 0;
  let last = performance.now();
  let raf = 0;
  let running = false;
  let visible = false;
  let warm = false; // shaders compiled
  let path: Path = o.path(false, false);
  const v = new THREE.Vector3();
  const undo: (() => void)[] = [];

  const scrolled = o.scroll ?? (() => -section.getBoundingClientRect().top / Math.max(1, stageEl.clientHeight));

  function project(x: number, y: number, z: number, out: THREE.Vector3) {
    out.set(x, y, z).project(camera);
    return out.set((out.x * 0.5 + 0.5) * stage.w, (-out.y * 0.5 + 0.5) * stage.h, out.z);
  }

  function resize() {
    const w = (stage.w = stageEl.clientWidth);
    const h = (stage.h = stageEl.clientHeight);
    if (!w || !h) return;
    const cap = [coarse ? 1.75 : 2, 1.25, 1][stage.quality];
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
    path = o.path(!short && (w < 860 || w / h < 1), short);
    if (!running) frame(performance.now(), true);
  }

  function placeCamera(at: number) {
    const { w, h } = stage;
    let i = 0;
    while (i < path.length - 2 && at > path[i + 1][0]) i++;
    const [t0, a] = path[i];
    const [t1, b] = path[Math.min(path.length - 1, i + 1)];
    const t = t1 > t0 ? smooth(clamp((at - t0) / (t1 - t0), 0, 1)) : 0;
    const mix = (k: "az" | "el" | "cx" | "cy") => a[k] + (b[k] - a[k]) * t;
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
    shared.reach.value = dist * 0.75;
  }

  function frame(now: number, still = false) {
    if (!stage.w || !stage.h) return;
    const elapsed = (now - last) / 1000;
    const dt = still ? 0 : clamp(elapsed, 0, 0.1);
    last = now;
    clock += dt;
    const reduce = reduceMq.matches;

    if (!still && stage.quality < 2) {
      slow = elapsed > 0.03 ? slow + 1 : Math.max(0, slow - 1.5);
      if (slow > 24) {
        stage.quality++;
        slow = 0;
        rt.samples = 0;
        rt.dispose();
        resize();
      }
    }

    const goal = reduce ? o.rest : scrolled();
    s = reduce || still || Math.abs(goal - s) > 1.6 ? goal : s + (goal - s) * (1 - Math.exp(-dt * 7));
    if (started && !reduce) build = Math.min(1, build + dt / (o.buildTime ?? 2.3));
    if (reduce || s > o.built) build = 1;
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 4));
    pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 4));
    placeCamera(s);
    shared.time.value = clock;
    o.update({ s, dt, clock, build, still, reduce }, stage);

    if (reduce || still) orb.copy(stage.orbGoal);
    else {
      const far = orb.distanceTo(stage.orbGoal);
      orb.lerp(stage.orbGoal, 1 - Math.exp(-dt * stage.orbSpeed));
      orb.y += Math.min(6, far * 0.12) * dt * 6; // long hops arc upwards
    }
    orbMesh.position.copy(orb);
    orbMesh.scale.setScalar(stage.orbSize);
    glow.position.copy(orb);
    glow.scale.setScalar(stage.orbSize * 13);

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    const bloom = stage.quality < 2 ? 1 : 0;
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
    if (running || !warm || reduceMq.matches || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  /** Starts drawing. Call once the scene has its blocks. */
  function begin() {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = stageEl.getBoundingClientRect();
      pointer.cx = e.clientX - r.left;
      pointer.cy = e.clientY - r.top;
      pointer.x = (pointer.cx / stage.w) * 2 - 1;
      pointer.y = (pointer.cy / stage.h) * 2 - 1;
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
    // The opening plays once a good part of the stage is on screen.
    const near = new IntersectionObserver(([e]) => e.isIntersecting && (started = true), { threshold: 0.35 });
    near.observe(stageEl);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    const onReduce = () => {
      stop();
      resize();
      if (reduceMq.matches) frame(performance.now(), true);
      else start();
    };
    reduceMq.addEventListener("change", onReduce);
    undo.push(() => {
      ro.disconnect();
      io.disconnect();
      near.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduceMq.removeEventListener("change", onReduce);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
    });
    s = scrolled();
    resize();
    // Compile in the background first, so the page never stutters when the scene scrolls in.
    let gone = false;
    undo.push(() => (gone = true));
    const jobs = [[rt, scene, camera] as const, ...([[bright, a1], [blur, a1], [final, null]] as const).map(([m, to]) => [to, new THREE.Scene().add(new THREE.Mesh(quad.geometry, m)), flat] as const)].map(([to, what, cam]) => {
      renderer.setRenderTarget(to);
      return renderer.compileAsync(what, cam);
    });
    renderer.setRenderTarget(null);
    void Promise.allSettled(jobs).then(() => {
      if (gone) return;
      warm = true;
      start();
    });
  }

  function dispose() {
    stop();
    undo.forEach((f) => f());
    scene.traverse((obj) => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of [m.material].flat()) mat?.dispose();
    });
    for (const d of [glowTex, rt, a1, a2, b1, b2, bright, blur, final, quad.geometry]) d.dispose();
    renderer.dispose();
  }

  return stage;
}
