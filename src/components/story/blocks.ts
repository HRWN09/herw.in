import * as THREE from "three";
import { blockFrag, blockVert, floorFrag, floorVert } from "./shaders";
import { clamp, createStage, smooth, span, type Frame, type Path, type Stage } from "./stage";

// A story told by one set of blocks that flies from formation to formation as you scroll.

/** One arrangement of every block. Colours are linear light; shade darkens (0 to 1). */
export class Formation {
  readonly data: Float32Array;
  constructor(readonly n: number) {
    this.data = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) this.data.set([0, -40, 0, 0, 0, 0, 0, 0, 0.1, 0.1, 0.1, 1, 0, 0, 0, 0], i * 16);
  }
  place(
    i: number,
    at: { p: readonly [number, number, number]; size?: number | readonly [number, number, number]; color: THREE.Color; glow?: number; shade?: number; delay?: number; sway?: readonly [number, number, number, number] },
  ) {
    const s = at.size ?? 0.94;
    const [sx, sy, sz] = typeof s === "number" ? [s, s, s] : s;
    const { r, g, b } = at.color;
    this.data.set([...at.p, at.glow ?? 0, sx, sy, sz, at.delay ?? 0, r, g, b, at.shade ?? 1, ...(at.sway ?? [0, 0, 0, 0])], i * 16);
  }
}

export type Flight = {
  /** Scroll positions between which the blocks travel to this formation. */
  at: readonly [number, number];
  /** 0: everyone leaves together. Higher: they follow their delays one after another. */
  spread?: number;
  arc?: number;
  tumble?: number;
  swirl?: number;
};

export type Label = { p: readonly [number, number, number]; from: number; to: number };

export type StoryScene = {
  n: number;
  /** Size of one block compared with KadalCast's, for lighting and the floor grid. */
  unit: number;
  /** Height of the opening shape. */
  sky: number;
  forms: Formation[];
  /** flights[k] takes the blocks from forms[k] to forms[k + 1]. */
  flights: Flight[];
  flash: string;
  path: (narrow: boolean, short: boolean) => Path;
  rest: number;
  labels: Label[];
  /** Thin bars lying on the floor, such as the links of a network. */
  beams?: { a: readonly [number, number]; b: readonly [number, number]; from: number; to: number }[];
  /** Moves the hunter; may also drive the copy. */
  update: (f: Frame, stage: Stage) => void;
  /** Formations whose blocks answer the pointer, and what to say about each. */
  read?: (block: number, s: number) => string | null;
  touch?: number;
};

export type StoryUi = { labels: (HTMLElement | null)[]; readout: HTMLElement | null; veil: HTMLElement | null; intro: HTMLElement | null };

export function createBlocks(section: HTMLElement, stageEl: HTMLElement, canvas: HTMLCanvasElement, ui: StoryUi, scene: StoryScene) {
  const { n, unit, forms, flights } = scene;
  const flight = new THREE.Vector4();
  const touch = new THREE.Vector4(0, 0, 0, scene.touch ?? 5);
  const own = {
    forms: { value: null as THREE.DataArrayTexture | null },
    from: { value: 0 },
    move: { value: 0 },
    flight: { value: flight },
    build: { value: 0 },
    sky: { value: scene.sky },
    glint: { value: -400 },
    sweep: { value: 1 },
    touch: { value: touch },
    unit: { value: unit },
    flash: { value: new THREE.Color(scene.flash) },
  };
  const v = new THREE.Vector3();
  const now = { from: 0, move: 0 };

  const stage = createStage({ section, stageEl, canvas, path: scene.path, rest: scene.rest, built: flights[0].at[0], update });
  if (!stage) return null;

  // ---------------------------------------------------------------- blocks
  const rows = Math.ceil((n * 4) / 256);
  const texels = new Float32Array(256 * rows * 4 * forms.length);
  forms.forEach((f, k) => texels.set(f.data, 256 * rows * 4 * k));
  const tex = new THREE.DataArrayTexture(texels, 256, rows, forms.length);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.FloatType;
  tex.needsUpdate = true;
  own.forms.value = tex;

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index;
  geo.setAttribute("position", box.getAttribute("position"));
  geo.setAttribute("normal", box.getAttribute("normal"));
  geo.setAttribute("aId", new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => i), 1));
  geo.setAttribute("aRnd", new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(rnd), 4));
  geo.instanceCount = n;
  const material = (mirror: number) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: blockVert,
      fragmentShader: blockFrag,
      uniforms: { ...stage.shared, ...own, mirror: { value: mirror } },
      side: mirror < 0 ? THREE.BackSide : THREE.FrontSide,
    });
  const blocks = new THREE.Mesh(geo, material(1));
  const reflection = new THREE.Mesh(geo, material(-1));
  blocks.frustumCulled = reflection.frustumCulled = false;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1400 * unit, 1400 * unit),
    new THREE.ShaderMaterial({
      vertexShader: floorVert,
      fragmentShader: floorFrag,
      uniforms: { orb: stage.shared.orb, orbPower: stage.shared.orbPower, reach: stage.shared.reach, unit: own.unit },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  stage.scene.add(blocks, reflection, floor);

  const beams = (scene.beams ?? []).map((b) => {
    const [ax, az] = b.a;
    const [bx, bz] = b.b;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(Math.hypot(bx - ax, bz - az), 0.12 * unit, 0.5 * unit),
      new THREE.MeshBasicMaterial({ color: "#5b7bb8", transparent: true, opacity: 0, depthWrite: false }),
    );
    m.position.set((ax + bx) / 2, 0.06 * unit, (az + bz) / 2);
    m.rotation.y = -Math.atan2(bz - az, bx - ax);
    stage.scene.add(m);
    return { m, ...b };
  });

  // ---------------------------------------------------------------- every frame
  const fade = (s: number, from: number, to: number) => smooth(clamp((s - from) / 0.12, 0, 1)) * (1 - smooth(clamp((s - to) / 0.12, 0, 1)));

  /** Where a block is right now, close enough for picking. */
  function spot(i: number, out: THREE.Vector3) {
    const k = now.move > 0.5 ? now.from + 1 : now.from;
    const d = forms[k].data;
    return out.set(d[i * 16], d[i * 16 + 1] + d[i * 16 + 5] / 2, d[i * 16 + 2]);
  }

  function update(f: Frame, st: Stage) {
    const { s, dt, reduce } = f;
    // The latest flight that has begun decides which two formations are in play.
    let k = 0;
    while (k < flights.length - 1 && s >= flights[k + 1].at[0]) k++;
    const fl = flights[k];
    now.from = k;
    now.move = span(s, fl.at);
    own.from.value = k;
    own.move.value = now.move;
    flight.set(fl.spread ?? 1.1, (fl.arc ?? 10) * unit, fl.tumble ?? 5, (fl.swirl ?? 4) * unit);
    own.build.value = f.build;
    own.glint.value = (-130 + ((f.clock * 34) % 620)) * unit;
    own.sweep.value = 1 - smooth(clamp((s - flights[0].at[0]) / 0.3, 0, 1));
    reflection.visible = st.quality < 2;
    scene.update(f, st);

    beams.forEach((b) => ((b.m.material as THREE.MeshBasicMaterial).opacity = fade(s, b.from, b.to) * 0.55));

    // The pointer lifts the blocks beneath it and reads out what they are.
    let hit = -1;
    if (st.pointer.on && scene.read) {
      let best = 26 * 26;
      for (let i = 0; i < n; i++) {
        if (scene.read(i, s) === null) continue;
        spot(i, v);
        st.project(v.x, v.y, v.z, v);
        const d = (v.x - st.pointer.cx) ** 2 + (v.y - st.pointer.cy) ** 2;
        if (v.z < 1 && d < best) {
          best = d;
          hit = i;
        }
      }
      if (hit >= 0) {
        spot(hit, v);
        const ease = touch.z < 0.05 ? 1 : 1 - Math.exp(-dt * 14);
        touch.x += (v.x - touch.x) * ease;
        touch.y += (v.z - touch.y) * ease;
      }
    }
    touch.z += ((hit >= 0 ? 1 : 0) - touch.z) * (1 - Math.exp(-dt * 8));
    if (ui.readout) {
      ui.readout.style.opacity = hit >= 0 ? "1" : "0";
      if (hit >= 0) {
        ui.readout.textContent = scene.read!(hit, s);
        const x = Math.min(st.pointer.cx + 18, st.w - ui.readout.offsetWidth - 40);
        ui.readout.style.transform = `translate3d(${x}px, ${st.pointer.cy - 42}px, 0)`;
      }
    }

    scene.labels.forEach((l, i) => {
      const el = ui.labels[i];
      if (!el) return;
      st.project(...l.p, v);
      const alpha = v.z < 1 && v.x > 4 && v.x < st.w - 4 ? fade(s, l.from, l.to) : 0;
      el.style.opacity = alpha.toFixed(2);
      el.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0)`;
    });

    const [start] = flights[0].at;
    if (ui.intro) ui.intro.style.opacity = String(reduce ? 1 : 1 - smooth(clamp((s - start + 0.04) / 0.24, 0, 1)));
    if (ui.veil) ui.veil.style.opacity = String(smooth(clamp((s - start - 0.4) / 0.4, 0, 1)));
  }

  stage.begin();
  return () => {
    stage.dispose();
    tex.dispose();
    box.dispose();
  };
}
