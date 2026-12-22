import * as THREE from "three";
import { SPECIES } from "@/components/story/animals";
import { blockFrag, floorFrag, floorVert } from "@/components/story/shaders";
import { clamp, createStage, smooth, type Path } from "@/components/story/stage";
import { skillGraph } from "@/content/site";

// "What I work with": every skill is a stack with one layer for each project that uses it.
// The projects float above as small models. The chosen one shines its beams down on its skills.

const PROJECTS = skillGraph.projects;
export const ACCENTS = ["#ff8a5c", "#8fb1ff", "#5fe0bd", "#e8ebef", "#c9a2ff"];
export const SKILLS = (() => {
  const m = new Map<string, number[]>();
  PROJECTS.forEach((p, i) => p.skills.forEach((s) => m.set(s, [...(m.get(s) ?? []), i])));
  return [...m].map(([name, used]) => ({ name, used })).sort((a, b) => b.used.length - a.used.length);
})();
const EDGES = SKILLS.flatMap((s, k) => s.used.map((p, level) => ({ p, k, level })));

const LAYER = 2; // blocks per layer, upwards
const B = 0.92; // size of one block

type Spot = { x: number; z: number };
type Plan = { skills: Spot[]; icons: THREE.Vector3[]; scale: number };

/** From the middle outwards: 4 2 0 1 3. Puts the tallest stacks in the centre. */
const centred = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 ? (i + 1) / 2 : -i / 2)).map((o) => o - (n % 2 ? 0 : 0.5));

/** Places for everything. Spacing is wider than the longest label, so none can touch. `wide` stretches it to the screen. */
function plan(narrow: boolean, wide = 1): Plan {
  const n = SKILLS.length;
  if (narrow) {
    const skills = SKILLS.map((_, i) => ({ x: centred(3)[i % 3] * 11, z: -15 + Math.floor(i / 3) * 8.4 }));
    return { skills, icons: PROJECTS.map((_, i) => new THREE.Vector3((i - 2) * 7.6, 13, -19)), scale: 0.62 };
  }
  const back = Math.ceil(n / 2);
  const row = [centred(back), centred(n - back)];
  const skills = SKILLS.map((_, i) => {
    const o = i < back ? row[0][i] : row[1][i - back];
    // both rows bend gently round the projects
    return { x: o * 9 * wide, z: (i < back ? -7 : 6.5) + Math.abs(o) ** 2 * (i < back ? 0.34 : 0.2) };
  });
  return { skills, icons: PROJECTS.map((_, i) => new THREE.Vector3((i - 2) * 15.5 * wide, 20 - Math.abs(i - 2) ** 2 * 0.5, -6 + Math.abs(i - 2) ** 2 * 0.8)), scale: 1 };
}

// ------------------------------------------------------------------ the project models, a few units across
type Bit = { p: [number, number, number]; s: [number, number, number]; c: string };
const cube = (x: number, y: number, z: number, c: string, s = 0.94): Bit => ({ p: [x, y, z], s: [s, s, s], c });

const MODELS: Bit[][] = [
  // KadalCast: a square of sea with a hot patch
  Array.from({ length: 64 }, (_, i) => {
    const x = (i % 8) - 3.5;
    const z = Math.floor(i / 8) - 3.5;
    const heat = Math.exp(-((x - 1) ** 2 + (z + 0.5) ** 2) / 7);
    const h = 0.7 + heat * 3.2 + Math.sin(x * 1.1 + z * 0.7) * 0.25;
    const c = new THREE.Color("#23507a").lerp(new THREE.Color("#ff6a3d"), clamp(heat * 1.5 - 0.15, 0, 1));
    return { p: [x, h / 2 - 2, z], s: [0.94, h, 0.94], c: `#${c.getHexString()}` };
  }),
  // NeuroPath: the horseshoe its search leaves, with the route up the middle
  [
    ...[3, 4].flatMap((r) =>
      Array.from({ length: r === 3 ? 13 : 17 }, (_, i, ) => {
        const a = ((i / (r === 3 ? 12 : 16)) * 2 - 1) * 2.1;
        const h = r - 1.4;
        return { p: [Math.sin(a) * r, h / 2 - 2, -Math.cos(a) * r], s: [0.9, h, 0.9], c: r === 3 ? "#5f8bff" : "#bcd0ff" } as Bit;
      }),
    ),
    ...[0, 1, 2, 3, 4].map((i) => ({ p: [0, (0.6 + i * 0.4) / 2 - 2, 1.4 - i], s: [0.9, 0.6 + i * 0.4, 0.9], c: "#ff6a3d" }) as Bit),
  ],
  // VetDiagno: the dog
  SPECIES[0].blocks(75).map((v) => cube(v.x * 0.92, v.y * 0.92 - 3, v.z * 0.92, v.color, 0.87)),
  // herw.in: the site's mark, a route across a tile that ends at the hunter
  Array.from({ length: 64 }, (_, i) => {
    const x = i % 8;
    const y = Math.floor(i / 8);
    const route = (y === 1 && x < 4) || (x === 3 && y < 5 && y > 0) || (y === 4 && x > 2 && x < 6) || (x === 5 && y > 3 && y < 7) || (y === 6 && x === 5);
    const dot = x === 6 && y === 6;
    const corner = (x % 7 === 0 && y % 7 === 0);
    return corner ? null : cube(x - 3.5, y - 3.2, dot ? 0.5 : route ? 0.35 : 0, dot ? "#ff6a3d" : route ? "#1a2230" : "#dfe5ec");
  }).filter((b): b is Bit => !!b),
  // DSA practice: a binary tree
  (() => {
    const out: Bit[] = [];
    const node = (x: number, y: number, c: string) => {
      for (const dx of [-0.5, 0.5]) for (const dy of [-0.5, 0.5]) for (const dz of [-0.5, 0.5]) out.push(cube(x + dx, y + dy, dz, c));
    };
    const link = (x: number, y: number, tx: number, ty: number) => {
      for (const t of [0.36, 0.52, 0.68]) out.push(cube(x + (tx - x) * t, y + (ty - y) * t, 0, "#6d5a94", 0.42));
    };
    node(0, 3.2, "#c9a2ff");
    for (const a of [-1, 1]) {
      link(0, 3.2, a * 2.9, 0.2);
      node(a * 2.9, 0.2, "#a57cf0");
      for (const b of [-1, 1]) {
        link(a * 2.9, 0.2, a * 2.9 + b * 1.5, -2.8);
        node(a * 2.9 + b * 1.5, -2.8, a === 1 && b === -1 ? "#ff6a3d" : "#7d5cc4");
      }
    }
    return out;
  })(),
];

const vert = /* glsl */ `
in vec3 aPos, aSize, aCol, aLit;
in vec4 aState;                 // model (or -1), lit, lift, grown
uniform vec4 icon[5];
uniform vec2 pose[5];           // turn, on
uniform float mirror;
out vec3 vPos, vNormal2, vColor;
out vec2 vFace;
out vec4 vMisc;
void main() {
  vec3 q, n = normal;
  float lit = aState.y, shade = 1.;
  if (aState.x > -.5) {
    if (mirror < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } // the models float, so only stacks reflect
    int g = int(aState.x + .5);
    float c = cos(pose[g].x), s = sin(pose[g].x);
    mat3 r = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
    q = r * (aPos + position * aSize) * icon[g].w + icon[g].xyz;
    n = r * n;
    lit = pose[g].y;
    vColor = aCol;
    shade = mix(.42, 1.1, lit);
    vMisc = vec4(.1 * lit, 0., shade, position.y + .5);
  } else {
    q = aPos + position * aSize;
    q.y = q.y * aState.w + aState.z;
    vColor = mix(aCol, aLit, lit);
    vMisc = vec4(lit * .55, 0., 1., position.y + .5);
  }
  q.y *= mirror;
  n.y *= mirror;
  vPos = q;
  vNormal2 = n;
  vec3 a = abs(normal);
  vFace = a.x > .5 ? position.zy : a.y > .5 ? position.xz : position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;

const beamVert = /* glsl */ `
attribute float aT;
varying float vT;
varying vec3 vN, vV;
void main() {
  vT = aT;
  vec4 w = modelMatrix * vec4(position, 1.);
  vN = normal;
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const beamFrag = /* glsl */ `
uniform vec3 tone;
uniform float on, time, phase;
varying float vT;
varying vec3 vN, vV;
void main() {
  // The beam shoots down from the project; pulses keep running along it.
  float head = on * 1.25;
  float body = smoothstep(head, head - .25, vT);
  float pulse = pow(fract(vT * 1.4 - time * .55 - phase) , 14.);
  float core = pow(abs(dot(normalize(vN), vV)), 1.4);
  gl_FragColor = vec4(tone * (.5 + 2.6 * pulse) * core * body * smoothstep(0., .2, on), 0.);
}`;

export type SkillUi = {
  /** Five project labels, then one for each skill in SKILLS order. */
  labels: (HTMLElement | null)[];
  onShow: (project: number) => void;
};

export function createSkills(section: HTMLElement, stageEl: HTMLElement, canvas: HTMLCanvasElement, ui: SkillUi) {
  let places = plan(false);
  let small = false;
  let show = 0; // the project whose beams are on
  let skill = -1; // or a skill the visitor points at
  let hold = 0; // seconds before the tour goes on
  let wait = 0;
  const v = new THREE.Vector3();

  const path = (narrow: boolean): Path => {
    small = narrow;
    const wide = clamp(stageEl.clientWidth / Math.max(1, stageEl.clientHeight) / 2.25, 1, 1.4);
    places = plan(narrow, wide);
    const rail = stageEl.clientWidth >= 900 ? 92 / stageEl.clientWidth : 0; // the menu covers this much on the left
    arrange();
    const shot = narrow
      ? { t: [0, 1.5, 0] as [number, number, number], az: 0, el: 0.86, w: 39, h: 57, cx: 0.5, cy: 0.52, fw: 0.98, fh: 0.96 }
      : { t: [0, 9.6, 0] as [number, number, number], az: 0, el: 0.34, w: 84 * wide, h: 38, cx: 0.5 + rail / 2, cy: 0.52, fw: 0.96 - rail, fh: 0.9 };
    return [[0, shot], [1, shot]];
  };

  // ---------------------------------------------------------------- blocks
  const nStack = EDGES.length * LAYER * 9;
  const nModel = MODELS.reduce((a, m) => a + m.length, 0);
  const n = nStack + nModel;
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n * 3);
  const colour = new Float32Array(n * 3);
  const litCol = new Float32Array(n * 3);
  const state = new Float32Array(n * 4);
  const c = new THREE.Color();
  EDGES.forEach((e, i) => {
    for (let q = 0; q < LAYER * 9; q++) {
      const at = i * LAYER * 9 + q;
      size.set([B, B, B], at * 3);
      c.set(q % 9 === 4 || (Math.floor(q / 9) === 0) ? "#2f4468" : "#3b5583").toArray(colour, at * 3);
      c.set(ACCENTS[e.p]).toArray(litCol, at * 3);
      state.set([-1, 0, 0, 0], at * 4);
    }
  });
  let o = nStack;
  MODELS.forEach((m, g) =>
    m.forEach((b) => {
      pos.set(b.p, o * 3);
      size.set(b.s, o * 3);
      c.set(b.c).toArray(colour, o * 3);
      state.set([g, 0, 0, 1], o * 4);
      o++;
    }),
  );
  const box = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index;
  geo.setAttribute("position", box.getAttribute("position"));
  geo.setAttribute("normal", box.getAttribute("normal"));
  const posAttr = new THREE.InstancedBufferAttribute(pos, 3);
  const stateAttr = new THREE.InstancedBufferAttribute(state, 4);
  stateAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aPos", posAttr);
  geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 3));
  geo.setAttribute("aCol", new THREE.InstancedBufferAttribute(colour, 3));
  geo.setAttribute("aLit", new THREE.InstancedBufferAttribute(litCol, 3));
  geo.setAttribute("aState", stateAttr);
  geo.instanceCount = n;

  // ---------------------------------------------------------------- beams, one tube for each project and skill
  const beams = EDGES.map((e, i) => {
    const m = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        vertexShader: beamVert,
        fragmentShader: beamFrag,
        uniforms: { tone: { value: new THREE.Color(ACCENTS[e.p]) }, on: { value: 0 }, time: { value: 0 }, phase: { value: (i * 0.37) % 1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    m.frustumCulled = false;
    return m;
  });

  const icons = PROJECTS.map(() => new THREE.Vector4(0, 0, 0, 1));
  const poses = PROJECTS.map((_, i) => new THREE.Vector2(i * 0.3 - 0.6, 0));
  const lift = SKILLS.map(() => ({ y: 0, v: 0 }));
  const height = (k: number) => SKILLS[k].used.length * LAYER;

  function arrange() {
    EDGES.forEach((e, i) => {
      const s = places.skills[e.k];
      for (let q = 0; q < LAYER * 9; q++) {
        const at = i * LAYER * 9 + q;
        pos.set([s.x + (q % 3) - 1, e.level * LAYER + Math.floor(q / 9) + 0.5, s.z + Math.floor((q % 9) / 3) - 1], at * 3);
      }
      const a = places.icons[e.p];
      const top = new THREE.Vector3(a.x, a.y - 3 * places.scale, a.z);
      const end = new THREE.Vector3(s.x, height(e.k) + 0.2, s.z);
      const mid = new THREE.Vector3(s.x * 0.86 + a.x * 0.14, a.y * 0.86, s.z * 0.8 + a.z * 0.2);
      const curve = new THREE.QuadraticBezierCurve3(top, mid, end);
      const tube = new THREE.TubeGeometry(curve, 36, small ? 0.09 : 0.11, 6);
      const uv = tube.getAttribute("uv");
      tube.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(uv.count).map((_, j) => uv.getX(j)), 1));
      beams[i].geometry.dispose();
      beams[i].geometry = tube;
    });
    places.icons.forEach((p, i) => icons[i].set(p.x, p.y, p.z, places.scale));
    posAttr.needsUpdate = true;
  }

  const stage = createStage({
    section,
    stageEl,
    canvas,
    path,
    rest: 0,
    built: 9,
    buildTime: 1.6,
    scroll: () => 0,
    update({ dt, clock, build, still, reduce }, st) {
      const frozen = still || reduce;
      const ease = (r: number) => (frozen ? 1 : 1 - Math.exp(-dt * r));

      // Pointing at a stack shows who uses it.
      let near = -1;
      if (st.pointer.on) {
        let best = small ? 0 : 58 * 58;
        SKILLS.forEach((_, k) => {
          const s = places.skills[k];
          st.project(s.x, height(k) / 2, s.z, v);
          const d = (v.x - st.pointer.cx) ** 2 + (v.y - st.pointer.cy) ** 2;
          if (d < best) {
            best = d;
            near = k;
          }
        });
      }
      const focus = near >= 0 ? near : skill;
      if (focus >= 0) hold = Math.max(hold, 1.5);
      else if (!frozen && build >= 1) {
        hold -= dt;
        wait += dt;
        if (hold <= 0 && wait > 3.8) pick((show + 1) % PROJECTS.length, 0);
      }
      const on = (p: number, k: number) => (focus >= 0 ? focus === k : p === show);

      beams.forEach((b, i) => {
        const u = (b.material as THREE.ShaderMaterial).uniforms;
        const goal = build > 0.85 && on(EDGES[i].p, EDGES[i].k) ? 1 : 0;
        u.on.value = goal ? Math.min(1, u.on.value + (frozen ? 1 : dt * 1.9)) : u.on.value * (1 - ease(9));
        u.time.value = clock;
        b.visible = u.on.value > 0.01;
        // The layer lights when the beam arrives, and the whole stack jumps.
        const arrived = u.on.value > 0.8;
        const e = EDGES[i];
        const from = i * LAYER * 9;
        const lit = state[from * 4 + 1] + ((arrived ? 1 : 0) - state[from * 4 + 1]) * ease(arrived ? 12 : 6);
        if (arrived && lit < 0.35 && !frozen) lift[e.k].v = Math.max(lift[e.k].v, 5.5);
        const born = smooth(clamp(build * 2.2 - (Math.abs(places.skills[e.k].x) / 40) * 0.8 - 0.2, 0, 1));
        for (let q = 0; q < LAYER * 9; q++) {
          const at = (from + q) * 4;
          state[at + 1] = lit;
          state[at + 2] = lift[e.k].y * (0.6 + 0.4 * (e.level + 1));
          state[at + 3] = Math.max(0.001, born);
        }
      });
      stateAttr.needsUpdate = true;
      lift.forEach((l) => {
        l.v += (-l.y * 90 - l.v * 9) * dt;
        l.y = Math.max(0, l.y + l.v * dt);
        if (l.y === 0) l.v = Math.max(0, l.v);
      });

      places.icons.forEach((p, i) => {
        const lit = focus >= 0 ? SKILLS[focus].used.includes(i) : i === show;
        poses[i].y += ((lit ? 1 : 0) - poses[i].y) * ease(7);
        if (!frozen) poses[i].x = lit && focus < 0 ? poses[i].x + dt * 0.8 : poses[i].x + (Math.sin(clock * 0.5 + i) * 0.35 - angle(poses[i].x)) * ease(2);
        const bob = frozen ? 0 : Math.sin(clock * 1.1 + i * 1.7) * 0.3;
        icons[i].set(p.x, p.y + bob + (1 - smooth(clamp(build * 1.6 - i * 0.1, 0, 1))) * 18, p.z, places.scale * (0.86 + 0.2 * poses[i].y));
      });

      const a = places.icons[show];
      const spin = frozen ? 0.6 : clock * 1.3;
      const r = 6 * places.scale;
      st.orbGoal.set(a.x + Math.cos(spin) * r, a.y + Math.sin(spin * 0.7) * 1.2, a.z + Math.sin(spin) * r * 0.7);
      st.orbSize = 0.75 * places.scale;
      st.orbSpeed = 4;
      st.shared.orbPower.value = 0.8;
      own.glint.value = -70 + ((clock * 20) % 260);

      // Labels: projects above their model, skills on the floor in front of their stack.
      const seen = build > 0.7 ? 1 : 0;
      places.icons.forEach((p, i) => {
        const el = ui.labels[i];
        if (!el) return;
        st.project(p.x, p.y + 5.4 * places.scale, p.z, v);
        if (small && i % 2) v.y -= 20; // on a phone the names take turns on two lines
        el.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = String(seen * (poses[i].y > 0.5 ? 1 : 0.85));
        el.style.color = poses[i].y > 0.5 ? ACCENTS[i] : "";
      });
      SKILLS.forEach((s, k) => {
        const el = ui.labels[PROJECTS.length + k];
        if (!el) return;
        const q = places.skills[k];
        st.project(q.x, 0, q.z + 2.3, v);
        el.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0) translate(-50%, 0)`;
        const lit = focus >= 0 ? focus === k : s.used.includes(show);
        el.style.opacity = String(seen * (lit ? 1 : 0.85));
        el.style.color = lit ? "var(--ink)" : "";
      });
    },
  });
  if (!stage) return null;

  const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
  const own = { glint: { value: -400 }, sweep: { value: 0.7 }, unit: { value: 0.5 }, flash: { value: new THREE.Color("#ffffff") } };
  const material = (mirror: number) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vert,
      fragmentShader: blockFrag,
      uniforms: { ...stage.shared, ...own, icon: { value: icons }, pose: { value: poses }, mirror: { value: mirror } },
      side: mirror < 0 ? THREE.BackSide : THREE.FrontSide,
    });
  const blocks = new THREE.Mesh(geo, material(1));
  const reflection = new THREE.Mesh(geo, material(-1));
  blocks.frustumCulled = reflection.frustumCulled = false;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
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
  stage.scene.add(blocks, reflection, floor, ...beams);

  /** Shows a project; `seconds` keeps the tour from moving on. */
  function pick(p: number, seconds: number) {
    show = p;
    wait = 0;
    hold = seconds;
    ui.onShow(p);
  }

  /** A click or tap on a model picks it; on a stack, shows who uses it. */
  const onTap = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const far = (px: number, py: number, pz: number) => {
      stage.project(px, py, pz, v);
      return Math.hypot(v.x - x, v.y - y);
    };
    const icon = places.icons.map((p, i) => [far(p.x, p.y, p.z), i]).sort((a, b) => a[0] - b[0])[0];
    const stack = places.skills.map((s, k) => [far(s.x, height(k) / 2, s.z), k]).sort((a, b) => a[0] - b[0])[0];
    skill = -1;
    if (icon[0] < 80 && icon[0] < stack[0]) pick(icon[1], 14);
    else if (stack[0] < 48) {
      skill = stack[1];
      hold = 6;
    }
    stage.redraw();
  };
  canvas.addEventListener("pointerup", onTap);

  stage.begin();
  return {
    pick: (p: number) => {
      skill = -1;
      pick(p, 14);
      stage.redraw();
    },
    point: (k: number) => {
      skill = k;
      stage.redraw();
    },
    dispose: () => {
      canvas.removeEventListener("pointerup", onTap);
      stage.dispose();
      box.dispose();
    },
  };
}
