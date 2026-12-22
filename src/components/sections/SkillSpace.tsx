"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { skillGraph } from "@/content/site";
import { useExperience } from "@/components/experience/Experience";
import { Title } from "@/components/Title";
import { scanCycle, scanBounds, scanExposure } from "@/components/night/scan";
import { projectionGlsl } from "@/components/night/projection.glsl";

const PROJECTS = skillGraph.projects;

type GNode = { id: string; kind: "project" | "skill"; degree: number; p: THREE.Vector3; v: THREE.Vector3 };

// Skills in the order they first appear, with how many projects use each.
const SKILLS = (() => {
  const m = new Map<string, number>();
  for (const p of PROJECTS) for (const s of p.skills) m.set(s, (m.get(s) ?? 0) + 1);
  return [...m.entries()].map(([id, degree]) => ({ id, degree }));
})();
const LABELS = [...PROJECTS.map((p) => p.id), ...SKILLS.map((s) => s.id)];
const EDGES: [string, string][] = PROJECTS.flatMap((p) => p.skills.map((s) => [p.id, s] as [string, string]));

/** A deterministic 3D force layout, computed once. */
function layout(): Map<string, GNode> {
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const nodes = new Map<string, GNode>();
  PROJECTS.forEach((p, i) => {
    const a = (i / PROJECTS.length) * Math.PI * 2;
    nodes.set(p.id, { id: p.id, kind: "project", degree: p.skills.length, p: new THREE.Vector3(Math.cos(a) * 2.4, (i % 2 ? 0.6 : -0.6), Math.sin(a) * 2.4), v: new THREE.Vector3() });
  });
  for (const s of SKILLS) nodes.set(s.id, { id: s.id, kind: "skill", degree: s.degree, p: new THREE.Vector3(rnd() * 3, rnd() * 2, rnd() * 3), v: new THREE.Vector3() });
  const list = [...nodes.values()];
  const d = new THREE.Vector3();
  for (let it = 0; it < 700; it++) {
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];
        d.subVectors(b.p, a.p);
        const r2 = Math.max(0.05, d.lengthSq());
        const hub = a.kind === "project" && b.kind === "project" ? 34 : 1.7;
        d.multiplyScalar((0.9 * hub) / (r2 * Math.sqrt(r2)));
        a.v.sub(d);
        b.v.add(d);
      }
    for (const [pa, sb] of EDGES) {
      const a = nodes.get(pa)!;
      const b = nodes.get(sb)!;
      d.subVectors(b.p, a.p);
      const len = d.length();
      d.multiplyScalar(((len - 2) * 0.06) / Math.max(len, 0.001));
      a.v.add(d);
      b.v.sub(d);
    }
    for (const n of list) {
      n.v.addScaledVector(n.p, -0.012);
      n.v.y -= n.p.y * 0.02; // keep it a little flatter than a ball
      n.p.add(n.v.multiplyScalar(0.55));
    }
  }
  // Normalise to a radius of about 3.
  let r = 0;
  const c = new THREE.Vector3();
  list.forEach((n) => c.add(n.p));
  c.divideScalar(list.length);
  list.forEach((n) => {
    n.p.sub(c);
    r = Math.max(r, n.p.length());
  });
  list.forEach((n) => n.p.multiplyScalar(3 / r));
  return nodes;
}

// ---------------------------------------------------------------- shaders
const fullscreenVert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`;
const compositeFrag = /* glsl */ `
  uniform sampler2D sceneTex;
  uniform vec2 view;
  varying vec2 vUv;
  vec4 scanTap(sampler2D s, vec2 uv){ return textureLod(s, uv, 0.); }
  ${projectionGlsl.replaceAll("texture2D(scanModel", "scanTap(scanModel").replaceAll("texture2D(scanInk", "scanTap(scanInk")}
  vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  void main(){
    // Linear to sRGB only, so the background meets the page colour without a seam.
    vec3 c = toSRGB(clamp(texture2D(sceneTex, vUv).rgb, 0., 1.));
    projectStudy(vUv * view, c);
    gl_FragColor = vec4(c, 1.);
  }
`;

export function SkillSpace() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const capsuleRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<(HTMLElement | null)[]>([]);
  const ruleRef = useRef<HTMLSpanElement>(null);
  const tickRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const pickRef = useRef<(i: number) => void>(() => {});
  const redrawRef = useRef<() => void>(() => {});
  const heldRef = useRef({ hover: false, focus: false });
  const selRef = useRef(0);
  const [sel, setSel] = useState(0);
  const [gl, setGl] = useState(true);
  const [announce, setAnnounce] = useState("");
  const { paletteOpen, play } = useExperience();
  const blockedRef = useRef(false);
  const playRef = useRef(play);

  useEffect(() => {
    blockedRef.current = paletteOpen;
    playRef.current = play;
  });

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGl(false);
      return;
    }
    const reduceMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    // ---------------------------------------------------------- scene
    const scene = new THREE.Scene();
    const paper = new THREE.Color("#0e1115");
    scene.background = paper;
    scene.fog = new THREE.FogExp2(paper, 0.035);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
    scene.add(new THREE.HemisphereLight("#7f93b3", "#0a0d12", 1.2));
    const key = new THREE.DirectionalLight("#c3d4ee", 2.4);
    key.position.set(-6, 9, 7);
    scene.add(key);

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    const world = new THREE.Group();
    scene.add(world);

    // Graph paper far below, the same A* grid as the hero, fading into the fog.
    {
      const pts: number[] = [];
      const n = 90;
      const s = 0.5;
      for (let i = -n; i <= n; i++) {
        pts.push(i * s, 0, -n * s, i * s, 0, n * s);
        pts.push(-n * s, 0, i * s, n * s, 0, i * s);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      const grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2a3d5c", transparent: true, opacity: 0.32 }));
      grid.position.y = -3.6;
      scene.add(grid);
    }

    const nodes = layout();
    const order = LABELS.map((id) => nodes.get(id)!);

    const hubMat = () =>
      new THREE.MeshPhysicalMaterial({
        color: "#2b3442",
        roughness: 0.2,
        metalness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.07,
        emissive: new THREE.Color("#ff6a3d"),
        emissiveIntensity: 0,
      });
    const hubGeo = new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.09);
    const skillGeo = new THREE.SphereGeometry(1, 24, 12);
    const meshes: THREE.Mesh[] = order.map((n) => {
      const m =
        n.kind === "project"
          ? new THREE.Mesh(hubGeo, hubMat())
          : new THREE.Mesh(
              skillGeo,
              new THREE.MeshStandardMaterial({ color: "#1b2433", emissive: new THREE.Color("#8fb1ff"), emissiveIntensity: 0.55, roughness: 0.35 }),
            );
      if (n.kind === "skill") m.scale.setScalar(0.085 + 0.03 * n.degree);
      m.position.copy(n.p);
      m.userData.index = order.indexOf(n);
      world.add(m);
      return m;
    });

    // Edges: one segment per project-skill pair, coloured per frame.
    const edgeGeo = new THREE.BufferGeometry();
    const edgePos = new Float32Array(EDGES.length * 6);
    const edgeCol = new Float32Array(EDGES.length * 6);
    EDGES.forEach(([a, b], i) => {
      nodes.get(a)!.p.toArray(edgePos, i * 6);
      nodes.get(b)!.p.toArray(edgePos, i * 6 + 3);
    });
    edgeGeo.setAttribute("position", new THREE.BufferAttribute(edgePos, 3));
    edgeGeo.setAttribute("color", new THREE.BufferAttribute(edgeCol, 3));
    world.add(new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 })));

    // Pulses running from the selected project out to its skills.
    const MAX_PULSE = 12;
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_PULSE * 3), 3));
    const pulses = new THREE.Points(
      pulseGeo,
      new THREE.PointsMaterial({ color: "#ffb39c", size: 0.11, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    world.add(pulses);

    // ---------------------------------------------------------- scan pass
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    blank.needsUpdate = true;
    const composite = new THREE.ShaderMaterial({
      vertexShader: fullscreenVert,
      fragmentShader: compositeFrag,
      uniforms: {
        sceneTex: { value: rt.texture },
        view: { value: new THREE.Vector2(1, 1) },
        pickerRect: { value: new THREE.Vector4() },
        pickerReveal: { value: 0 },
        scanBox: { value: new THREE.Vector4() },
        scanEyes: { value: new THREE.Vector4() },
        scanShape: { value: new THREE.Vector4() },
        scanShutter: { value: new THREE.Vector3() },
        scanDetail: { value: 0 },
        scanModel: { value: blank },
        scanInk: { value: blank },
      },
      depthTest: false,
      depthWrite: false,
    });
    const screen = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), composite);
    quad.frustumCulled = false;
    screen.add(quad);
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // ---------------------------------------------------------- state
    const cycle = scanCycle();
    let w = 1;
    let h = 1;
    let yaw = 0.4;
    let pitch = 0.16;
    let yawVel = 0;
    let targetYaw: number | null = null;
    let hover = -1;
    let drag: { x: number; y: number; moved: boolean; id: number } | null = null;
    let wasOpen = false;
    let manual = false;
    let firstRun = true;
    let prevShape: { width: number; reveal: number } | null = null;
    let running = false;
    let visible = false;
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    let labelSize: number[][] = [];
    const shown = new Float32Array(order.length); // 1 while a label is on screen, so near ties do not flicker
    const box = new THREE.Vector4();
    const view = new THREE.Vector2();
    const anchor = new THREE.Vector4();
    const v = new THREE.Vector3();
    const right = new THREE.Vector3();
    const tmpCol = new THREE.Color();

    function resize() {
      w = section!.clientWidth;
      h = section!.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const px = new THREE.Vector2();
      renderer.getDrawingBufferSize(px);
      rt.setSize(px.x, px.y);
      composite.uniforms.view.value.set(w, h);
      // Frame the graph: a little left of centre on wide screens (the scan panel lands on the right).
      const narrow = w < 720;
      const cx = narrow ? 0.5 * w : 0.47 * w;
      const cy = narrow ? 0.53 * h : 0.54 * h;
      const rpx = narrow ? Math.min(0.44 * w, 0.2 * h) : Math.min(0.44 * h, 0.32 * w);
      camera.aspect = w / h;
      const dist = (3.3 * (h / 2)) / (rpx * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      camera.position.set(0, dist * 0.42, dist);
      camera.lookAt(0, 0, 0);
      camera.setViewOffset(w, h, -(cx - w / 2), -(cy - h / 2), w, h);
      camera.updateProjectionMatrix();
      (scene.fog as THREE.FogExp2).density = 0.62 / dist;
      labelSize = labelRefs.current.map((el) => (el ? [el.offsetWidth, el.offsetHeight] : [0, 0]));
      if (!running) frame(performance.now(), true);
    }

    function faceYaw(i: number) {
      const p = order[i].p;
      let t = Math.atan2(-p.x, p.z) - 0.35; // turn it to face us, slightly to the right of centre
      while (t - yaw > Math.PI) t -= Math.PI * 2;
      while (t - yaw < -Math.PI) t += Math.PI * 2;
      return t;
    }

    function measureAnchor() {
      const c = canvas!.getBoundingClientRect();
      const b = capsuleRef.current?.getBoundingClientRect();
      if (!b) return false;
      view.set(w, h);
      anchor.set(b.left - c.left, c.bottom - b.bottom, b.width, b.height);
      scanBounds(view, anchor, box);
      return true;
    }

    function frame(now: number, still = false) {
      const dt = still ? 0 : Math.min(0.1, (now - last) / 1000);
      last = now;
      clock += dt;
      const reduce = reduceMq.matches;

      // One clock for the turn, the light, the panel and its lettering.
      const held = heldRef.current.hover || heldRef.current.focus || !!drag;
      const pose = cycle.tick(dt, blockedRef.current, reduce, held);
      const open = !!pose;
      if (open && !wasOpen) {
        // A new pass: automatic passes walk through the projects in turn.
        if (!manual && !firstRun) {
          selRef.current = (selRef.current + 1) % PROJECTS.length;
          setSel(selRef.current);
        }
        manual = false;
        firstRun = false;
        targetYaw = faceYaw(selRef.current);
        const p = PROJECTS[selRef.current];
        setAnnounce(`${p.id}: ${p.skills.join(", ")}`);
      }
      if (!open && wasOpen) targetYaw = null;
      wasOpen = open;

      // Rotation: drag, inertia, the glance towards the scanned project, or a slow idle turn.
      if (!drag) {
        if (targetYaw !== null) yaw += (targetYaw - yaw) * Math.min(1, dt * 3.2);
        else if (!reduce) {
          yaw += yawVel * dt + dt * 0.08;
          yawVel *= Math.pow(0.04, dt);
        }
      }
      world.rotation.set(pitch, yaw, 0);
      world.updateMatrixWorld(true);
      camera.updateMatrixWorld();

      // Node states.
      const selId = PROJECTS[selRef.current].id;
      const selSkills = new Set(PROJECTS[selRef.current].skills);
      const hoverId = hover >= 0 ? order[hover].id : "";
      const related = (id: string) =>
        hoverId && (id === hoverId || EDGES.some(([a, b]) => (a === hoverId && b === id) || (b === hoverId && a === id)));
      order.forEach((n, i) => {
        const m = meshes[i];
        if (n.kind === "project") {
          m.rotation.y = clock * 0.25 + i;
          m.rotation.x = Math.sin(clock * 0.4 + i) * 0.15;
          const on = (open && n.id === selId) || related(n.id);
          const mat = m.material as THREE.MeshPhysicalMaterial;
          mat.emissiveIntensity += ((on ? 0.55 : 0) - mat.emissiveIntensity) * Math.min(1, dt * 6 || 1);
        } else {
          const on = (open && selSkills.has(n.id)) || related(n.id);
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity += ((on ? 1.6 : 0.5) - mat.emissiveIntensity) * Math.min(1, dt * 6 || 1);
        }
      });
      EDGES.forEach(([a, b], i) => {
        const lit = (open && a === selId) || (hoverId && (a === hoverId || b === hoverId));
        tmpCol.set(lit ? (open && a === selId ? "#ff8a6b" : "#8fb1ff") : "#2a3d5c");
        tmpCol.toArray(edgeCol, i * 6);
        tmpCol.toArray(edgeCol, i * 6 + 3);
      });
      (edgeGeo.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;

      // Pulses travel out along the selected project's edges while it is being scanned.
      const pp = pulseGeo.getAttribute("position") as THREE.BufferAttribute;
      const mine = EDGES.filter(([a]) => a === selId);
      const hub = nodes.get(selId)!.p;
      mine.forEach(([, b], k) => {
        const t = reduce ? 0.6 : (clock * 0.55 + k * 0.17) % 1;
        v.copy(hub).lerp(nodes.get(b)!.p, t);
        pp.setXYZ(k, v.x, v.y, v.z);
      });
      pp.needsUpdate = true;
      pulseGeo.setDrawRange(0, open ? mine.length : 0);

      // Labels follow their nodes; nearer labels are brighter. Where two would overlap, the
      // more important one stays: what is lit, then project names, then whatever is nearest.
      const spots: { el: HTMLElement; i: number; rank: number; alpha: number; l: number; t: number; r: number; b: number }[] = [];
      order.forEach((n, i) => {
        const el = labelRefs.current[i];
        if (!el) return;
        v.copy(n.p).applyMatrix4(world.matrixWorld);
        const depth = v.distanceTo(camera.position);
        v.project(camera);
        if (v.z > 1) {
          el.style.opacity = "0";
          return;
        }
        // Labels start where their block or light ends on screen.
        const isProject = n.kind === "project";
        const px = h / 2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * depth);
        const x = (v.x * 0.5 + 0.5) * w + (isProject ? 0 : px * (0.085 + 0.03 * n.degree) + 6);
        const y = (-v.y * 0.5 + 0.5) * h + (isProject ? px * 0.52 : 0);
        const near = THREE.MathUtils.clamp(1 - (depth - camera.position.length() + 3) / 6, 0.25, 1);
        const lit = (open && (n.id === selId || selSkills.has(n.id))) || related(n.id);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        // Narrow screens: only project names and the lit skills, so labels don't pile up.
        const quiet = w < 720 && n.kind === "skill";
        const alpha = lit ? 1 : quiet ? 0 : hoverId || open ? near * 0.45 : near;
        const [lw, lh] = labelSize[i] ?? [0, 0];
        const left = isProject ? x - lw / 2 : x;
        const top = isProject ? y : y - 9;
        const rank = (lit ? 4 : 0) + (isProject ? 2 : 0) + near + shown[i] * 0.15;
        spots.push({ el, i, rank, alpha, l: left, t: top, r: left + lw, b: top + lh });
      });
      spots.sort((a, b) => b.rank - a.rank);
      const kept: typeof spots = [];
      for (const s of spots) {
        const clear = s.alpha > 0 && !kept.some((k) => s.l < k.r + 6 && s.r > k.l - 6 && s.t < k.b + 1 && s.b > k.t - 1);
        if (clear) kept.push(s);
        shown[s.i] = clear ? 1 : 0;
        s.el.style.opacity = clear ? s.alpha.toFixed(2) : "0";
      }

      // ------------------------------------------------ the scan
      const u = composite.uniforms;
      const panel = panelRef.current;
      if (pose && measureAnchor()) {
        // Emitters: two points either side of the project's block, projected to bottom-left CSS px.
        right.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(0.16);
        const hubW = v.copy(hub).applyMatrix4(world.matrixWorld).clone();
        const e1 = hubW.clone().sub(right).project(camera);
        const e2 = hubW.clone().add(right).project(camera);
        const onScreen = e1.z < 1 && Math.abs(e1.x) < 1.1 && Math.abs(e1.y) < 1.1;
        u.scanEyes.value.set((e1.x * 0.5 + 0.5) * w, (e1.y * 0.5 + 0.5) * h, (e2.x * 0.5 + 0.5) * w, (e2.y * 0.5 + 0.5) * h);
        u.scanBox.value.copy(box);
        u.scanShape.value.set(onScreen ? pose.beam : 0, pose.width, pose.reveal, pose.alpha);
        u.scanDetail.value = pose.detail;
        const ex = prevShape && dt > 0 ? scanExposure(dt, pose.width - prevShape.width, pose.reveal - prevShape.reveal) : [0, 0, 0];
        u.scanShutter.value.set(ex[0], ex[1], ex[2]);
        prevShape = { width: pose.width, reveal: pose.reveal };

        if (panel) {
          // The DOM panel shares the rectangle and the top-fixed reveal edge.
          panel.style.left = `${box.x - box.z / 2}px`;
          panel.style.top = `${h - box.y - box.w / 2}px`;
          panel.style.width = `${box.z}px`;
          panel.style.height = `${box.w}px`;
          const side = ((1 - pose.width) / 2) * 100;
          panel.style.clipPath = `inset(0 ${side}% ${(1 - pose.reveal) * 100}% ${side}%)`;
          panel.style.opacity = String(pose.alpha);
          panel.style.visibility = "visible";
          panel.style.pointerEvents = pose.reveal > 0.5 ? "auto" : "none";
        }
        // Lettering on the shared clock: words every ~90 ms, the rule, then ticks from the middle out.
        const d = pose.detail;
        wordRefs.current.forEach((el, k) => {
          if (!el) return;
          const t = THREE.MathUtils.clamp((d - (k === 0 ? 0.02 : 0.28 + (k - 1) * 0.072)) / 0.06, 0, 1);
          el.style.opacity = String(t);
          el.style.transform = `translateY(${(1 - t) * 4}px)`;
        });
        if (ruleRef.current) ruleRef.current.style.transform = `scaleX(${THREE.MathUtils.clamp((d - 0.08) / 0.22, 0, 1)})`;
        const ticks = tickRefs.current;
        const mid = (ticks.length - 1) / 2;
        ticks.forEach((el, k) => {
          if (!el) return;
          const rank = Math.abs(k - mid);
          el.style.opacity = String(THREE.MathUtils.clamp((d - 0.3 - rank * 0.045) / 0.05, 0, 1));
        });
      } else {
        u.scanShape.value.set(0, 0, 0, 0);
        prevShape = null; // reset the shutter after a cut or a hidden frame
        if (panel) {
          panel.style.visibility = "hidden";
          panel.style.pointerEvents = "none";
        }
      }

      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, ortho);
    }

    // When nothing is animating, paint once more after React has swapped in the new project's words.
    redrawRef.current = () => {
      if (!running) frame(performance.now(), true);
    };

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

    // Choosing a project cuts any pass in progress and starts a fresh one.
    pickRef.current = (i: number) => {
      const reduce = reduceMq.matches;
      if (reduce && wasOpen && i !== selRef.current) {
        selRef.current = i;
        setSel(i);
        targetYaw = faceYaw(i);
        yaw = targetYaw;
        frame(performance.now(), true);
        return;
      }
      if (i === selRef.current && wasOpen && !reduce) return;
      selRef.current = i;
      setSel(i);
      manual = true;
      cycle.tick(0, true, false); // cut
      wasOpen = false;
      cycle.request();
      if (reduce) {
        yaw = faceYaw(i);
        frame(performance.now(), true);
      }
    };

    // ---------------------------------------------------------- input
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    function pick(e: PointerEvent) {
      const r = canvas!.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (hit) return hit.object.userData.index as number;
      // Small skill nodes get a little extra reach.
      let best = -1;
      let bd = 18;
      order.forEach((n, i) => {
        v.copy(n.p).applyMatrix4(world.matrixWorld).project(camera);
        const dx = (v.x * 0.5 + 0.5) * r.width - (e.clientX - r.left);
        const dy = (-v.y * 0.5 + 0.5) * r.height - (e.clientY - r.top);
        const dd = Math.hypot(dx, dy);
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      });
      return best;
    }
    const onDown = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
      if (e.pointerType === "mouse") canvas!.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (drag && drag.id === e.pointerId) {
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) > 4) {
          drag.moved = true;
          targetYaw = null;
          if (e.pointerType !== "mouse") canvas!.setPointerCapture(e.pointerId);
        }
        if (drag.moved) {
          yaw += dx * 0.006;
          yawVel = dx * 0.006 * 40;
          pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -0.5, 0.7);
          drag.x = e.clientX;
          drag.y = e.clientY;
          if (!running) frame(performance.now(), true);
        }
        return;
      }
      if (e.pointerType !== "mouse") return;
      const i = pick(e);
      if (i !== hover) {
        hover = i;
        canvas!.style.cursor = i >= 0 && order[i].kind === "project" ? "pointer" : "grab";
        if (!running) frame(performance.now(), true);
      }
    };
    const onUp = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = !drag.moved;
      drag = null;
      if (tap) {
        const i = pick(e);
        if (i >= 0) {
          const pi = PROJECTS.findIndex((p) => p.id === order[i].id);
          if (pi >= 0) {
            pickRef.current(pi);
            playRef.current("tick");
          }
        }
      }
    };
    const onCancel = () => {
      drag = null;
    };
    const onLeave = () => {
      hover = -1;
      if (!running) frame(performance.now(), true);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("lostpointercapture", onCancel);
    canvas.addEventListener("pointerleave", onLeave);

    const ro = new ResizeObserver(resize);
    ro.observe(section);
    resize();
    document.fonts?.ready.then(() => !running && frame(performance.now(), true));
    let seen = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && entry.intersectionRatio > 0.35 && !seen && !reduceMq.matches) {
          seen = true;
          cycle.request(); // the first pass starts as the section comes into view
        }
        if (visible) start();
        else stop();
      },
      { threshold: [0, 0.35] },
    );
    io.observe(section);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    const onReduce = () => (reduceMq.matches ? (stop(), frame(performance.now(), true)) : start());
    reduceMq.addEventListener("change", onReduce);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduceMq.removeEventListener("change", onReduce);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("lostpointercapture", onCancel);
      canvas.removeEventListener("pointerleave", onLeave);
      hubGeo.dispose();
      skillGeo.dispose();
      edgeGeo.dispose();
      pulseGeo.dispose();
      rt.dispose();
      blank.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    redrawRef.current();
  }, [sel]);

  const project = PROJECTS[sel];
  const TICKS = 9;

  return (
    <section
      ref={sectionRef}
      id="skills"
      aria-labelledby="skills-title"
      className="edge-frame relative scroll-mt-20 overflow-hidden bg-paper"
      style={
        {
          height: "clamp(680px, 100svh, 940px)",
          "--inner": "max(calc(var(--edge) + 12px), calc((100% - 72rem) / 2 + 1.5rem))",
        } as CSSProperties
      }
    >
      <canvas ref={canvasRef} aria-hidden="true" className={`absolute inset-0 size-full cursor-grab touch-pan-y ${gl ? "" : "hidden"}`} />

      {/* Labels are drawn over the scene and follow their nodes. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
        {LABELS.map((id, i) => {
          const isProject = i < PROJECTS.length;
          return (
            <span
              key={id}
              ref={(el) => void (labelRefs.current[i] = el)}
              className={`absolute top-0 left-0 whitespace-nowrap opacity-0 will-change-transform motion-safe:transition-opacity motion-safe:duration-200 ${
                isProject
                  ? "-translate-x-1/2 font-display text-[11px] font-light tracking-[0.12em] text-ink uppercase sm:text-xs"
                  : "text-[12px] font-medium text-ink-soft sm:text-[13px]"
              }`}
              style={isProject ? undefined : { marginTop: "-0.55em" }}
            >
              {id}
            </span>
          );
        })}
      </div>

      {/* Copy, aligned to the inner rail. */}
      <div className="pointer-events-none relative z-10 pt-24 pr-[var(--edge)] pl-[var(--inner)] sm:pt-28">
        <Title id="skills-title" lines={["What I work with"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
        <p className="mt-4 max-w-[38ch] text-base leading-relaxed text-ink-soft sm:text-lg">
          Each block is a project, and the lights around it are what it&apos;s built with.{" "}
          <span className="max-sm:hidden">Drag to turn it, pick a project to scan it.</span>
          <span className="sm:hidden">Swipe sideways to turn it.</span>
        </p>
        <p className="mt-3 max-w-[38ch] text-sm leading-relaxed text-ink-soft md:hidden">
          <span className="font-semibold text-ink">Next up:</span> Bayesian belief states, more DSA in Python, my first
          hackathon.
        </p>
      </div>

      {!gl && (
        <ul className="relative z-10 mt-8 grid gap-4 pr-[var(--edge)] pl-[var(--inner)] sm:grid-cols-2">
          {PROJECTS.map((p) => (
            <li key={p.id} className="glass-panel chamfer p-4">
              <p className="font-display text-sm uppercase">{p.id}</p>
              <p className="mt-1 text-sm text-ink-soft">{p.skills.join(", ")}</p>
            </li>
          ))}
        </ul>
      )}

      {/* Next up, bottom left on the outer rail. */}
      <p className="absolute bottom-[max(28px,3vh)] left-[var(--edge)] z-10 max-w-[22rem] text-sm leading-relaxed text-ink-soft max-md:hidden">
        <span className="font-semibold text-ink">Next up:</span> Bayesian belief states for NeuroPath, more DSA in Python,
        and my first hackathon.
      </p>

      {/* Project picker: the anchor the scan panel opens above. */}
      {gl && (
        <div
          ref={capsuleRef}
          role="group"
          aria-label="Scan a project"
          onFocus={() => (heldRef.current.focus = true)}
          onBlur={() => (heldRef.current.focus = false)}
          className="glass absolute right-[var(--edge)] bottom-[max(28px,3vh)] z-10 flex h-12 items-center gap-1 rounded-full px-1.5 max-sm:left-[var(--edge)] max-sm:justify-between max-sm:gap-0 max-sm:overflow-x-auto max-sm:[scrollbar-width:none]"
        >
          {PROJECTS.map((p, i) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={i === sel}
              onClick={() => {
                pickRef.current(i);
                play("tick");
              }}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold whitespace-nowrap motion-safe:transition-colors max-sm:px-2 max-sm:text-xs ${
                i === sel ? "bg-ink text-paper" : "text-ink-soft hover:text-ink"
              }`}
            >
              {p.id === "DSA practice" ? (
                <>
                  DSA<span className="max-sm:hidden"> practice</span>
                </>
              ) : (
                p.id
              )}
            </button>
          ))}
        </div>
      )}

      {/* The scanned panel. Its glass, beam and scope are drawn by the shader; the words are real text. */}
      <div
        ref={panelRef}
        onPointerEnter={() => (heldRef.current.hover = true)}
        onPointerLeave={() => (heldRef.current.hover = false)}
        className="invisible absolute z-10 overflow-hidden rounded-[22px]"
        style={{ left: 0, top: 0, width: 0, height: 0 }}
        aria-hidden="true"
      >
        <div className="absolute inset-y-0 left-0 flex w-[55%] flex-col justify-center gap-2 pr-2 pl-5 sm:pl-6">
          <p className="text-[11px] text-white/55 sm:text-xs">
            Project {String(sel + 1).padStart(2, "0")} / {String(PROJECTS.length).padStart(2, "0")}
          </p>
          <p ref={(el) => void (wordRefs.current[0] = el)} className="font-display text-lg leading-tight font-light text-white uppercase sm:text-[22px]">
            {project.id}
          </p>
          <div className="relative h-2">
            <span ref={ruleRef} className="absolute top-0 left-0 h-px w-full origin-left bg-[#ff6a3d]" />
            <span className="absolute top-0 left-0 flex w-full justify-between">
              {Array.from({ length: TICKS }, (_, k) => (
                <span key={k} ref={(el) => void (tickRefs.current[k] = el)} className="h-1.5 w-px bg-white/60 opacity-0" />
              ))}
            </span>
          </div>
          <p className="flex flex-wrap gap-x-2 gap-y-0.5 text-[12px] leading-snug text-white/85 sm:text-[13px]">
            {project.skills.map((s, k) => (
              <span key={s} ref={(el) => void (wordRefs.current[k + 1] = el)} className="inline-block opacity-0">
                {s}
              </span>
            ))}
          </p>
          <p className="text-[11px] text-white/55 max-sm:hidden sm:text-xs">{project.line}</p>
        </div>
        {/* Inside the shader's scope: how many skills this project pulls in. */}
        <div className="absolute top-1/2 left-[72.5%] -translate-x-1/2 -translate-y-1/2 text-center">
          <p className="font-display text-3xl font-extralight text-white tabular-nums sm:text-4xl">{String(project.skills.length).padStart(2, "0")}</p>
          <p className="text-[11px] text-white/60 sm:text-xs">skills</p>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
      <ul className="sr-only">
        {PROJECTS.map((p) => (
          <li key={p.id}>
            {p.id}: {p.skills.join(", ")}
          </li>
        ))}
      </ul>
    </section>
  );
}
