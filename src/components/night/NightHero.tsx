"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { Logo } from "@/components/Logo";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ArrowDown, CloudRain, FileText, MoonStars, Snowflake, type Icon } from "@phosphor-icons/react";
import { launchPads, motion, tricks } from "@/lib/hunter";
import { search } from "@/lib/pathfinding";
import { textCells, textWidth, GLYPH_H } from "@/lib/pixelFont";
import { quietGlsl, quietUniforms, strokeSteps, type Point } from "@/lib/walls";
import { achievements } from "@/content/site";
import { useExperience, useSeekEvent } from "@/components/experience/Experience";
import { addSnow } from "./snow";
import { Title } from "@/components/Title";
import { lensGlsl } from "./lens.glsl";
import { waterGlsl } from "./water.glsl";
import { flowTo } from "@/components/experience/Choices";

type Weather = "rain" | "snow" | "clear";
const WEATHER: { id: Weather; label: string; Icon: Icon }[] = [
  { id: "snow", label: "Snow", Icon: Snowflake },
  { id: "rain", label: "Rain", Icon: CloudRain },
  { id: "clear", label: "Clear", Icon: MoonStars },
];

const CAPSULES = 5; // Nav, command, weather, race and X-ray.
const CELL = 0.5; // world units per grid cell
const REPLAN_MS = 90;
const FADE_MS = 700;

// The reward for finding every secret: gold letters, and a gold glow rolling along the grid.
const GOLD = {
  path: new THREE.Color("#fff0c2"),
  grid: new THREE.Color("#c98a2b"),
  flash: new THREE.Color("#ffb347"),
};
const ICE = {
  path: new THREE.Color("#8fb1ff"),
  grid: new THREE.Color("#2a3d5c"),
  flash: new THREE.Color("#6f9bff"),
};

// ---------------------------------------------------------------- shaders
const fullscreenVert = /* glsl */ `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }
`;

// Falling streaks drawn into the scene texture, so they bend behind the glass.
const rainFrag = /* glsl */ `
  uniform float clock, amount, wind;
  uniform vec2 res;
  varying vec2 vUv;
  float h(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  void main(){
    vec2 p = vUv * res;
    float a = 0.;
    for (int L = 0; L < 3; L++) {
      float f = float(L) / 2.;
      float colW = mix(7., 19., f);
      float speed = mix(820., 1500., f);
      float len = mix(12., 30., f);
      vec2 q = p;
      q.x += q.y * wind * .16;
      float col = floor(q.x / colW);
      float r = h(col + float(L) * 37.);
      if (r > .5) continue;
      float x = (fract(q.x / colW) - .5) * colW;
      float y = q.y + clock * speed + r * 3000.;
      float seg = mod(y, 520. + r * 420.);
      float streak = smoothstep(0., len * .25, seg) * (1. - smoothstep(len * .25, len, seg));
      a += streak * exp(-x * x / (.35 + f * .3)) * mix(.16, .42, f);
    }
    gl_FragColor = vec4(vec3(.62, .7, .82) * a * amount * .55, 1.);
  }
`;

// Final pass: scene texture through the liquid-glass lens, then rain on the controls.
const compositeFrag = /* glsl */ `
  uniform sampler2D sceneTex;
  uniform float clock;
  uniform vec4 seasonMix;
  varying vec2 vUv;
  ${lensGlsl}
  ${waterGlsl}
  vec3 acesFit(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
  vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
  void main(){
    vec2 uv = vUv;
    float face, rim;
    vec2 reflection, light;
    vec2 q = glassRay(uv, vec4(0.), 0., face, rim, reflection, light);
    vec2 d = (q - uv) * .045 * (1. - .85 * abs(face));
    vec3 rgb = vec3(texture2D(sceneTex, clamp(q + d, 0., 1.)).r,
                    texture2D(sceneTex, q).g,
                    texture2D(sceneTex, clamp(q - d, 0., 1.)).b);
    rgb = mix(rgb, texture2D(sceneTex, reflection).rgb, rim);
    // Lighter face for the first two capsules, smoked face for the rest.
    rgb = mix(rgb, rgb * 1.18 + .025, max(face, 0.) * .55);
    rgb = mix(rgb, rgb * .55, max(-face, 0.) * .55);
    rgb = toSRGB(acesFit(rgb * 1.15));
    rgb *= 1. - 1.4 * light.y;
    rgb += light.x;
    glassShower(uv * glassViewport, rgb);
    gl_FragColor = vec4(rgb, 1.);
  }
`;

export function NightHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlRefs = useRef<(HTMLElement | null)[]>(Array(CAPSULES).fill(null));
  const copyRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const caughtRef = useRef<HTMLSpanElement>(null);
  const escapeRef = useRef<HTMLSpanElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [xray, setXray] = useState(false);
  const scan = useRef(false);
  const metrics = useRef<HTMLSpanElement>(null);
  const weatherRef = useRef<Weather>("rain");
  const quip = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const goldRef = useRef(false);
  const flashRef = useRef(-1e9);
  const redrawRef = useRef<() => void>(() => {});
  const weatherBtns = useRef<(HTMLButtonElement | null)[]>([]);
  const [weather, setWeather] = useState<Weather>("rain");
  const [gl, setGl] = useState(true);
  const { unlock, play, unlocked, complete } = useExperience();
  const unlockRef = useRef(unlock);
  const playRef = useRef(play);

  useEffect(() => {
    goldRef.current = complete;
    unlockRef.current = unlock;
    playRef.current = play;
    weatherRef.current = weather;
  });

  useSeekEvent("secret", () => {
    flashRef.current = performance.now();
  });

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    } catch {
      // No WebGL: the controls fall back to translucent CSS glass.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGl(false);
      return;
    }
    renderer.resetState(); // the canvas may have been drawn on before this page was hidden and shown again
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // ---------------------------------------------------------- 3D scene
    const scene = new THREE.Scene();
    const bg = new THREE.Color("#10161f");
    scene.background = bg;
    scene.fog = new THREE.FogExp2(bg, 0.04);
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);

    scene.add(new THREE.HemisphereLight("#7f93b3", "#0a0d12", 0.8));
    const moon = new THREE.DirectionalLight("#c3d4ee", 2.8);
    moon.position.set(-9, 14, -6);
    moon.castShadow = true;
    moon.shadow.autoUpdate = false;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -18;
    moon.shadow.camera.right = 18;
    moon.shadow.camera.top = 12;
    moon.shadow.camera.bottom = -12;
    moon.shadow.bias = -0.0008;
    scene.add(moon);

    // Grid of the world: same A* grid as the 2D version, in world space.
    let cols = 72;
    let rows = 44;
    // Cell coordinates of the world origin (the centre of the letter core), and the
    // extra cells added on each side so the grid reaches every edge of the view.
    let cx0 = 36;
    let cz0 = 22;
    let coreCols = 72;
    let coreRows = 44;
    let ext = { l: 0, r: 0, t: 0, b: 0 };
    let letters = new Uint8Array(0);
    let pads: Int32Array = new Int32Array(0);
    let instance = new Int32Array(0);
    // Every block's resting place, for the entrance: x, z, height, delay.
    let rests = new Float32Array(0);
    let intro = 0; // 0 to 1: the letters rise out of the floor as the hunter runs past
    let introStart = 0;
    const fit = { frac: 0.62, lift: 0 };
    let dive = 0; // how far the page has scrolled past the hero
    // 0 to 1 once every secret is found: the letters turn to gold and the grid glows around them.
    let gold = 0;
    const goldNow = { value: 0 };
    const goldClock = { value: 0 };
    const letterRect = { value: new THREE.Vector4() }; // centre and half size, in world units
    const quiet = quietUniforms();
    const gridMat = new THREE.LineBasicMaterial({ color: "#2a3d5c", transparent: true, opacity: 0.35 });
    gridMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { goldNow, goldClock, letterRect, ...quiet });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vFloor;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloor = position.xz;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vFloor;\nuniform float goldNow, goldClock;\nuniform vec4 letterRect;\n" + quietGlsl)
        // Lighter and darker bands roll outwards, so the whole grid breathes.
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          vec2 away = abs(vFloor - letterRect.xy) - letterRect.zw;
          float cells = max(away.x, away.y) / ${CELL.toFixed(2)};
          float band = .5 + .5 * sin(cells * .52 - goldClock * 1.1);
          diffuseColor.rgb *= mix(1., mix(.14, .7, band * band) * hush(.4), goldNow);`,
        );
    };
    // Only draw cells that still have an active search highlight.
    const trail = new Map<number, number>();
    const tileTransform = new THREE.Matrix4();
    let lastSearch = 0;

    const floorMat = new THREE.MeshStandardMaterial({ color: "#0c1118", roughness: 0.72, metalness: 0.1, envMapIntensity: 0.06 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    let gridLines: THREE.LineSegments | null = null;

    const blockMat = new THREE.MeshPhysicalMaterial({
      color: "#c4d6f4",
      roughness: 0.22,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
      vertexColors: true,
      emissive: new THREE.Color("#6f9bff"),
      emissiveIntensity: 0,
    });
    blockMat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { goldNow, goldClock });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 stroke;\nvarying vec2 vStroke;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStroke = stroke;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vStroke;\nuniform float goldNow, goldClock;")
        .replace(
          "#include <color_fragment>",
          `// Gold pours in from the first letter to the last.
          float turned = smoothstep(0., 1., goldNow * 2.4 - vStroke.y * 1.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .47, .07), turned);
          #include <color_fragment>`,
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .2, turned);")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - turned;")
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1., turned);")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // Light runs through the strokes of the letters.
          float behind = fract(goldClock * .34 - vStroke.x / 20.) * 20.;
          float run = exp(-behind * .4) + smoothstep(19., 20., behind);
          float edge = smoothstep(.0, .35, turned) * (1. - smoothstep(.65, 1., turned));
          totalEmissiveRadiance += turned * (vColor.r * vec3(.1, .035, .003) + (.25 + .75 * vColor.r) * vec3(1.5, .62, .1) * run) + vec3(1., .75, .35) * edge * 1.6;`,
        );
    };
    let blocks: THREE.InstancedMesh | null = null;
    let tiles: THREE.InstancedMesh | null = null;
    const tileColor = new THREE.Color();

    const hunterLight = new THREE.PointLight("#ff6a3d", 26, 8, 2);
    hunterLight.castShadow = !coarse;
    hunterLight.shadow.mapSize.set(512, 512);
    const hunter = new THREE.Mesh(
      new THREE.SphereGeometry(CELL * 0.42, 32, 16),
      new THREE.MeshStandardMaterial({ color: "#ff6a3d", emissive: "#ff5a2c", emissiveIntensity: 4 }),
    );
    scene.add(hunter, hunterLight);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(CELL * 0.3, CELL * 0.42, 40),
      new THREE.MeshBasicMaterial({ color: "#8fb1ff", transparent: true, opacity: 0.9, toneMapped: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    ring.visible = false;
    scene.add(ring);

    // Preallocated so the path can grow without reallocating the buffer.
    const MAX_PATH = 4096;
    const pathGeo = new THREE.BufferGeometry();
    pathGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(MAX_PATH * 3), 3));
    pathGeo.setDrawRange(0, 0);
    pathGeo.setAttribute("lineDistance", new THREE.Float32BufferAttribute(
      Float32Array.from({ length: MAX_PATH }, (_, i) => i * CELL), 1,
    ));
    const pathLine = new THREE.Line(
      pathGeo,
      new THREE.LineDashedMaterial({ color: "#8fb1ff", dashSize: 0.12, gapSize: 0.1, transparent: true, opacity: 0.8 }),
    );
    scene.add(pathLine);

    const toWorld = (i: number) =>
      new THREE.Vector3(((i % cols) - cx0 + 0.5) * CELL, 0, (Math.floor(i / cols) - cz0 + 0.5) * CELL);
    const idx = (x: number, z: number) => z * cols + x;

    // ---------------------------------------------------------- layout of the world
    /** Height of a letter block, in cells. Nearly level, so the roofs read as clean strokes. */
    const roofAt = (i: number) => 1.7 + (((i * 7919) % 13) / 13) * 0.34;
    let letterBox = new THREE.Box3();
    function buildWorld(portrait: boolean) {
      coreCols = portrait ? 34 : 72;
      coreRows = portrait ? 54 : 44;
      cols = coreCols + ext.l + ext.r;
      rows = coreRows + ext.t + ext.b;
      cx0 = ext.l + coreCols / 2;
      cz0 = ext.t + coreRows / 2;
      letters = new Uint8Array(cols * rows);
      instance = new Int32Array(cols * rows).fill(-1);
      trail.clear();
      moon.shadow.needsUpdate = true;
      const lines = portrait ? ["HRW", "N09"] : ["HRWN09"];
      const top = portrait ? 10 : 9;
      lines.forEach((line, li) => {
        const ox = ext.l + Math.floor((coreCols - textWidth(line)) / 2);
        for (const [gx, gy] of textCells(line, ox, ext.t + top + li * (GLYPH_H + 2))) letters[idx(gx, gy)] = 1;
      });

      pads = launchPads(cols, rows, letters);
      trick = null;
      target = -1;
      escapeStart = 0;
      lastGoal = -1;
      changed.length = 0;
      if (blocks) {
        blocks.dispose();
        scene.remove(blocks);
        blocks.geometry.dispose();
      }
      const count = letters.reduce((a, b) => a + b, 0);
      // Moonlit roofs over dark sides, so the letters stay readable from the camera's height.
      const geo = new RoundedBoxGeometry(CELL * 0.94, 1, CELL * 0.94, 1, 0.045);
      const normals = geo.getAttribute("normal");
      const heights = geo.getAttribute("position");
      const shade = new Float32Array(normals.count * 3);
      for (let v = 0; v < normals.count; v++) {
        const side = 0.05 + 0.2 * (heights.getY(v) + 0.5) ** 2;
        shade.fill(side + (1 - side) * THREE.MathUtils.smoothstep(normals.getY(v), 0.3, 0.8), v * 3, v * 3 + 3);
      }
      geo.setAttribute("color", new THREE.BufferAttribute(shade, 3));
      blocks = new THREE.InstancedMesh(geo, blockMat, count);
      blocks.castShadow = true;
      blocks.receiveShadow = true;
      const m = new THREE.Matrix4();
      letterBox = new THREE.Box3();
      let k = 0;
      rests = new Float32Array(count * 4);
      for (let i = 0; i < letters.length; i++) {
        if (!letters[i]) continue;
        const p = toWorld(i);
        const h = CELL * roofAt(i);
        m.compose(new THREE.Vector3(p.x, h / 2, p.z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
        instance[i] = k;
        const along = ((i % cols) - ext.l) / coreCols;
        rests.set([p.x, p.z, h, along * 0.72 + (((i * 7919) % 17) / 17) * 0.28], k * 4);
        blocks.setMatrixAt(k++, m);
        letterBox.expandByPoint(p);
      }
      const cells: Point[] = [];
      for (let i = 0; i < letters.length; i++) if (letters[i]) cells.push([(i % cols) - cx0, Math.floor(i / cols) - cz0]);
      const steps = strokeSteps(cells);
      const x0c = letterBox.min.x / CELL - 0.5;
      const x1c = letterBox.max.x / CELL + 0.5;
      const z0c = letterBox.min.z / CELL - 0.5;
      const z1c = letterBox.max.z / CELL + 0.5;
      // In the order the instances were made: how far along its letter's strokes, and how far across the name.
      geo.setAttribute("stroke", new THREE.InstancedBufferAttribute(
        new Float32Array(cells.flatMap((c) => [steps.get(c.join())!, (c[0] - x0c) / (x1c - x0c)])), 2,
      ));
      letterRect.value.set(((x0c + x1c) / 2) * CELL, ((z0c + z1c) / 2) * CELL, ((x1c - x0c) / 2) * CELL, ((z1c - z0c) / 2) * CELL);
      scene.add(blocks);

      if (tiles) {
        tiles.dispose();
        scene.remove(tiles);
        tiles.geometry.dispose();
        (tiles.material as THREE.Material).dispose();
      }
      const tileGeo = new THREE.PlaneGeometry(CELL * 0.9, CELL * 0.9);
      tileGeo.rotateX(-Math.PI / 2);
      tiles = new THREE.InstancedMesh(
        tileGeo,
        new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
        cols * rows,
      );
      tiles.count = 0;
      tiles.frustumCulled = false;
      tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      tiles.setColorAt(0, tileColor);
      scene.add(tiles);

      if (gridLines) {
        scene.remove(gridLines);
        gridLines.geometry.dispose();
      }
      const pts: number[] = [];
      const x0 = -cx0 * CELL;
      const z0 = -cz0 * CELL;
      const x1 = x0 + cols * CELL;
      const z1 = z0 + rows * CELL;
      for (let x = 0; x <= cols; x++) pts.push(x0 + x * CELL, 0.006, z0, x0 + x * CELL, 0.006, z1);
      for (let z = 0; z <= rows; z++) pts.push(x0, 0.006, z0 + z * CELL, x1, 0.006, z0 + z * CELL);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      gridLines = new THREE.LineSegments(g, gridMat);
      scene.add(gridLines);

      const start = nearestFree(idx(ext.l + Math.round(coreCols * 0.72), ext.t + Math.round(coreRows * 0.62)));
      hx = start % cols;
      hz = Math.floor(start / cols);
      path = [];
    }

    function nearestFree(i: number) {
      return pads[i];
    }

    // ---------------------------------------------------------- post passes
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: coarse ? 0 : 4 });
    const quad = new THREE.PlaneGeometry(2, 2);
    const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 16);

    const rainMat = new THREE.ShaderMaterial({
      vertexShader: fullscreenVert,
      fragmentShader: rainFrag,
      uniforms: { clock: { value: 0 }, amount: { value: 1 }, wind: { value: 0.6 }, res: { value: new THREE.Vector2(1, 1) } },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
    });
    const overlay = new THREE.Scene();
    const rainMesh = new THREE.Mesh(quad, rainMat);
    rainMesh.frustumCulled = false;
    overlay.add(rainMesh);
    const storm = addSnow(THREE, overlay);
    // The snow is a screen-space overlay; it must not test against the 3D depth buffer.
    storm.snow.material.depthTest = false;

    const glassRects = Array.from({ length: CAPSULES }, () => new THREE.Vector4());
    const composite = new THREE.ShaderMaterial({
      vertexShader: fullscreenVert,
      fragmentShader: compositeFrag,
      defines: { CAPSULES },
      uniforms: {
        sceneTex: { value: rt.texture },
        clock: { value: 0 },
        seasonMix: { value: new THREE.Vector4(1, 0, 0, 0) },
        glassRects: { value: glassRects },
        glassContact: { value: new THREE.Vector4() },
        glassViewport: { value: new THREE.Vector2(1, 1) },
        pickerRect: { value: new THREE.Vector4() },
        pickerTiles: { value: [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector4()) },
        pickerReveal: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const screen = new THREE.Scene();
    const screenMesh = new THREE.Mesh(quad, composite);
    screenMesh.frustumCulled = false;
    screen.add(screenMesh);

    // ---------------------------------------------------------- hunter state
    let hx = 0;
    let hz = 0;
    let path: number[] = [];
    let pathIdx = 0;
    let lastPlan = 0;
    let lastGoal = -1;
    let lastScan = false;
    let trick: { goal: number; kind: number; progress: number } | null = null;
    let nextTrick = 0;
    let lastTalk = -6000;
    let line = 0;
    let showUntil = 0;
    const screenPoint = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const changed: { id: number; matrix: THREE.Matrix4 }[] = [];
    const scratch = new THREE.Matrix4();
    const echo = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 32),
      new THREE.MeshBasicMaterial({ color: "#ffc47a", transparent: true, depthTest: false, depthWrite: false }),
    );
    echo.rotation.x = -Math.PI / 2;
    echo.renderOrder = 5;
    scene.add(echo);

    function say(message: string, now: number) {
      if (!quip.current) return;
      quip.current.textContent = message;
      lastTalk = now;
      showUntil = now + 1450;
    }

    // Only touch the handful of instances in the breach corridor.
    function breach(goal: number) {
      if (!blocks) return;
      const gx = goal % cols, gz = Math.floor(goal / cols);
      for (let z = Math.floor(Math.min(hz, gz)); z <= Math.ceil(Math.max(hz, gz)); z++) {
        for (let x = Math.floor(Math.min(hx, gx)); x <= Math.ceil(Math.max(hx, gx)); x++) {
          const id = instance[idx(x, z)];
          if (id < 0) continue;
          const matrix = new THREE.Matrix4();
          blocks.getMatrixAt(id, matrix);
          changed.push({ id, matrix });
        }
      }
    }

    function sinkWalls(amount: number) {
      if (!blocks || !changed.length) return;
      for (const { id, matrix } of changed) {
        scratch.copy(matrix);
        scratch.elements[13] -= amount * matrix.elements[5];
        blocks.setMatrixAt(id, scratch);
      }
      blocks.instanceMatrix.needsUpdate = true;
      moon.shadow.needsUpdate = true;
      if (!amount) changed.length = 0;
    }

    /** The letters at `t` of their entrance. */
    const riseMatrix = new THREE.Matrix4();
    function rise(t: number) {
      if (!blocks) return;
      for (let k = 0; k < rests.length / 4; k++) {
        const u = Math.min(1, Math.max(0, t * 2.1 - rests[k * 4 + 3] * 1.1));
        const over = 1 + 2.1 * Math.pow(u - 1, 3) + 1.1 * Math.pow(u - 1, 2); // settles with a small overshoot
        const tall = Math.max(0.002, rests[k * 4 + 2] * (u <= 0 ? 0 : over));
        riseMatrix.makeScale(1, tall, 1).setPosition(rests[k * 4], tall / 2, rests[k * 4 + 1]);
        blocks.setMatrixAt(k, riseMatrix);
      }
      blocks.instanceMatrix.needsUpdate = true;
      moon.shadow.needsUpdate = true;
    }

    /** Everything the gold touches besides the letters. */
    function gild(amount: number) {
      goldNow.value = gold = amount;
      gridMat.color.lerpColors(ICE.grid, GOLD.grid, amount);
      gridMat.opacity = 0.35 + 0.2 * amount;
      blockMat.emissive.lerpColors(ICE.flash, GOLD.flash, amount);
      pathLine.material.color.lerpColors(ICE.path, GOLD.path, amount);
      ring.material.color.copy(pathLine.material.color);
    }

    let target = -1;
    let pointerActive = false;
    let pausedUntil = 0;
    let chaseStart = performance.now();
    let escapeStart = 0;
    let escapeAwarded = false;
    let caught = 0;
    let best = 0;
    let lastHud = 0;
    let burstAt = -1e9;
    let raf = 0;
    let running = false;
    let visible = true;
    let w = 1;
    let h = 1;
    let rain = 1;
    let snow = 0;

    function plan(now: number) {
      if (target < 0) return;
      const from = nearestFree(idx(Math.round(hx), Math.round(hz)));
      const goal = pads[target];
      lastPlan = now;
      if (goal === lastGoal && lastScan === scan.current && path.length) return;
      lastGoal = goal;
      lastScan = scan.current;
      const res = search({ cols, rows, walls: letters, start: from, goal }, "astar");
      if (scan.current && metrics.current) {
        metrics.current.textContent = res.order.length + " explored · " + Math.max(0, res.path.length - 1) + " steps";
      }
      const n = scan.current ? res.order.length : Math.min(res.order.length, 520);
      lastSearch = now;
      for (let k = 0; k < n; k++) trail.set(res.order[k], now);
      path = res.path;
      pathIdx = res.path.length === 1 ? 0 : 1;
      const attr = pathGeo.getAttribute("position") as THREE.BufferAttribute;
      const n2 = Math.min(path.length, MAX_PATH);
      for (let k = 0; k < n2; k++) {
        const i = path[k];
        attr.setXYZ(k, (i % cols - cx0 + 0.5) * CELL, 0.04, (Math.floor(i / cols) - cz0 + 0.5) * CELL);
      }
      attr.needsUpdate = true;
      pathGeo.setDrawRange(0, n2);
      // All grid edges are one cell long. Reuse the attribute instead of
      // computing distances across 4096 vertices for every pointer move.
    }

    function capture(now: number) {
      caught++;
      burstAt = now;
      pausedUntil = now + 900;
      escapeStart = 0;
      if (!pointerActive) target = -1;
      path = [];
      say(["Gotcha!", "Found you!", "Boop."][caught % 3], now);
      if (statusRef.current) statusRef.current.textContent = "Found you. That's " + caught + ".";
      unlockRef.current("caught");
      playRef.current("caught");
      hud(now, true);
    }

    function respawn() {
      sinkWalls(0);
      trick = null;
      lastPlan = 0;
      chaseStart = performance.now();
      const want = Math.min(coreCols, coreRows) * 0.55;
      const t = target >= 0 ? target : idx(Math.round(cx0), Math.round(cz0));
      const tx = t % cols;
      const tz = Math.floor(t / cols);
      let bestCell = -1;
      let bestScore = -Infinity;
      for (let k = 0; k < 40; k++) {
        const x = ext.l + 1 + Math.floor(Math.random() * (coreCols - 2));
        const z = ext.t + 1 + Math.floor(Math.random() * (coreRows - 2));
        if (pads[idx(x, z)] !== idx(x, z)) continue;
        const s = -Math.abs(Math.hypot(x - tx, z - tz) - want);
        if (s > bestScore) {
          bestScore = s;
          bestCell = idx(x, z);
        }
      }
      if (bestCell >= 0) {
        hx = bestCell % cols;
        hz = Math.floor(bestCell / cols);
      }
      path = [];
    }

    // ---------------------------------------------------------- sizing + glass
    const pixels = new THREE.Vector2();
    // A phone held sideways has no room above the headline, so the letters stand next to it.
    const beside = () => h < 520 && w / h > 1.4;
    function placeCamera(frac: number, lift: number) {
      const aspect = w / h;
      camera.aspect = aspect;
      const portrait = aspect < 0.9;
      const span = (letterBox.max.x - letterBox.min.x + CELL) / frac;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const dist = (span / 2 / Math.tan(vFov / 2) / aspect) * (1 - 0.34 * dive);
      const center = letterBox.getCenter(new THREE.Vector3());
      // Scrolling on tips the camera down towards the floor and into the letters.
      const pitch = THREE.MathUtils.degToRad((portrait ? 64 : 52) - 26 * dive);
      // Push the letters into the upper part of the frame; the copy sits below.
      const look = new THREE.Vector3(center.x, 0, center.z + (portrait ? 3.6 : 2.6) + lift);
      camera.position.set(look.x, Math.sin(pitch) * dist, look.z + Math.cos(pitch) * dist);
      camera.lookAt(look);
      if (beside()) camera.setViewOffset(w, h, -0.23 * w, 0, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      (scene.fog as THREE.FogExp2).density = 0.5 / dist;
    }

    // Screen-space top and bottom (CSS px) of the lettering, blocks included.
    const corner = new THREE.Vector3();
    function letterSpan() {
      let top = Infinity;
      let bottom = -Infinity;
      for (const x of [letterBox.min.x, letterBox.max.x])
        for (const y of [0, CELL * 2.6])
          for (const z of [letterBox.min.z - CELL / 2, letterBox.max.z + CELL / 2]) {
            corner.set(x, y, z).project(camera);
            const sy = (1 - corner.y) * 0.5 * h;
            top = Math.min(top, sy);
            bottom = Math.max(bottom, sy);
          }
      return { top, bottom };
    }

    // Keep the letters between the top controls and the headline on every screen:
    // first lift them into free space above, and only shrink them if that is not enough.
    function fitCamera() {
      const portrait = w / h < 0.9;
      const base = beside() ? 0.44 : portrait ? 0.82 : 0.62;
      const c = canvas!.getBoundingClientRect();
      const copyTop = copyRef.current ? copyRef.current.getBoundingClientRect().top - c.top : h;
      const navBottom = controlRefs.current[0] ? controlRefs.current[0].getBoundingClientRect().bottom - c.top : 80;
      const floorY = beside() ? h - 170 : copyTop - (portrait ? 20 : 32);
      const ceilY = navBottom + (portrait ? 18 : 40);
      const was = dive;
      dive = 0;
      settle(base, floorY, ceilY);
      dive = was;
      if (dive) placeCamera(fit.frac, fit.lift);
    }
    function settle(base: number, floorY: number, ceilY: number) {
      for (let frac = base; frac >= 0.36; frac -= 0.02) {
        placeCamera(frac, 0);
        Object.assign(fit, { frac, lift: 0 });
        if (letterSpan().bottom <= floorY) return;
        // Lift until the top meets the ceiling (lifting moves the letters up the screen).
        let lo = 0;
        let hi = 12;
        for (let k = 0; k < 14; k++) {
          const mid = (lo + hi) / 2;
          placeCamera(frac, mid);
          if (letterSpan().top < ceilY) hi = mid;
          else lo = mid;
        }
        placeCamera(frac, lo);
        Object.assign(fit, { frac, lift: lo });
        if (letterSpan().bottom <= floorY) return;
      }
    }

    function measure() {
      const c = canvas!.getBoundingClientRect();
      controlRefs.current.forEach((el, i) => {
        const v = glassRects[i];
        if (!el || !el.offsetParent) return v.set(0, 0, 0, 0);
        const r = el.getBoundingClientRect();
        v.set(r.left - c.left + r.width / 2, c.bottom - r.bottom + r.height / 2, r.width / 2, r.height / 2);
      });
      measureWords();
    }

    /** Where the words are, so the gold can dim behind them. */
    function measureWords() {
      const c = canvas!.getBoundingClientRect();
      const dpr = pixels.x / w;
      [copyRef.current, hudRef.current].forEach((el, i) => {
        const v = quiet.quiet.value[i];
        if (!el || !el.offsetParent) return v.set(-1e5, -1e5, 0, 0);
        const r = el.getBoundingClientRect();
        v.set(r.left - c.left + r.width / 2, c.bottom - r.bottom + r.height / 2, r.width / 2, r.height / 2).multiplyScalar(dpr);
      });
      quiet.quietEdge.value = 70 * dpr;
    }

    const coverRay = new THREE.Raycaster();
    const coverHit = new THREE.Vector3();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const MAX_EXT = 90; // cells per side; beyond this the fog has swallowed the grid anyway
    function coverage() {
      camera.updateMatrixWorld();
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let gy = -1; gy <= 1; gy += 0.5)
        for (let gx = -1; gx <= 1; gx += 0.5) {
          coverRay.setFromCamera(new THREE.Vector2(gx, gy), camera);
          if (!coverRay.ray.intersectPlane(groundPlane, coverHit)) {
            minZ = -Infinity;
            continue;
          }
          minX = Math.min(minX, coverHit.x);
          maxX = Math.max(maxX, coverHit.x);
          minZ = Math.min(minZ, coverHit.z);
          maxZ = Math.max(maxZ, coverHit.z);
        }
      const side = (d: number) => Math.min(MAX_EXT, Math.max(0, Math.ceil(d / CELL) + 3));
      return {
        l: side(-coreCols / 2 * CELL - minX),
        r: side(maxX - coreCols / 2 * CELL),
        t: side(-coreRows / 2 * CELL - minZ),
        b: side(maxZ - coreRows / 2 * CELL),
      };
    }

    let portraitNow: boolean | null = null;
    let lowPower = false;
    let slowFrames = 0;
    function resize() {
      w = section!.clientWidth;
      h = section!.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1 : coarse ? 1.5 : 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      renderer.getDrawingBufferSize(pixels);
      rt.setSize(pixels.x, pixels.y);
      rainMat.uniforms.res.value.set(w, h);
      composite.uniforms.glassViewport.value.set(w, h);
      const portrait = w / h < 0.9;
      if (portrait !== portraitNow) {
        portraitNow = portrait;
        ext = { l: 0, r: 0, t: 0, b: 0 };
        buildWorld(portrait);
      }
      fitCamera();
      // Grow the grid (never shrink, so the chase isn't reset by small resizes) until it fills the view.
      const need = coverage();
      if (need.l > ext.l || need.r > ext.r || need.t > ext.t || need.b > ext.b) {
        ext = { l: Math.max(ext.l, need.l), r: Math.max(ext.r, need.r), t: Math.max(ext.t, need.t), b: Math.max(ext.b, need.b) };
        buildWorld(portrait);
        fitCamera();
      }
      measure();
      if (!running) frame(performance.now(), true);
    }
    // With reduced motion there is no loop, so a weather change paints one settled frame.
    redrawRef.current = () => {
      measure();
      if (!running) frame(performance.now(), true);
    };

    // ---------------------------------------------------------- frame
    let last = performance.now();
    let clock = 0;
    function frame(now: number, still = false) {
      const elapsed = (now - last) / 1000;
      const dt = still ? 0 : Math.max(0, Math.min(0.12, elapsed));
      last = now;
      // Back off expensive multisampling and the six moving shadow faces
      // only under sustained load. HTML labels remain at native resolution.
      if (!still && !lowPower) {
        slowFrames = elapsed > 0.034 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        if (slowFrames >= 12) {
          lowPower = true;
          hunterLight.castShadow = false;
          rt.samples = 0;
          rt.dispose();
          resize();
        }
      }
      clock += dt;
      const past = reduce.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / h));
      if (Math.abs(past - dive) > 0.0015) {
        dive = past;
        placeCamera(fit.frac, fit.lift);
      }
      // Entrance: plays once, by the clock, so a slow first frame can't leave it half built.
      if (intro < 1) {
        if (reduce.matches) intro = 1;
        else if (!still) {
          introStart ||= now;
          intro = Math.min(1, (now - introStart) / 2100);
        }
        rise(intro);
      }
      contact.w += (pressTarget - contact.w) * (1 - Math.exp(-26 * dt));

      // Ease the weather.
      const wx = weatherRef.current;
      const ease = still ? 1 : Math.min(1, dt * 2.2);
      rain += ((wx === "rain" ? 1 : 0) - rain) * ease;
      snow += ((wx === "snow" ? 1 : 0) - snow) * ease;

      // Gold arrives once the letters are standing, and takes about three seconds.
      const want = goldRef.current ? 1 : 0;
      if (gold !== want) gild(still ? want : intro < 0.8 ? 0 : Math.min(want, gold + dt / 3.2));
      goldClock.value = clock;
      if (pausedUntil && now >= pausedUntil) {
        respawn();
        pausedUntil = 0;
      }
      if (!still && now >= pausedUntil && intro === 1) {
        if (!trick && target >= 0 && now - lastPlan > REPLAN_MS) plan(now);
        const speed = 10 + Math.min(7, ((now - chaseStart) / 1000) * 0.7);
        // Advance through every intervening cell even when the browser
        // throttles animation frames. The weather keeps its shorter timestep.
        const chaseDt = Math.max(0, Math.min(1.25, elapsed));
        const activeTrick = trick;
        let budget = trick ? 0 : speed * chaseDt;
        while (budget > 0 && pathIdx < path.length) {
          const nx = path[pathIdx] % cols;
          const nz = Math.floor(path[pathIdx] / cols);
          const dx = nx - hx;
          const dz = nz - hz;
          const dist = Math.hypot(dx, dz);
          if (dist <= budget) {
            hx = nx;
            hz = nz;
            budget -= dist;
            pathIdx++;
          } else {
            hx += (dx / dist) * budget;
            hz += (dz / dist) * budget;
            budget = 0;
          }
        }
        if (target >= 0 && !trick) {
          const g = pads[target];
          const reached = Math.hypot(hx - g % cols, hz - Math.floor(g / cols)) < 0.35;
          if (reached && target !== g) {
            hx = g % cols;
            hz = Math.floor(g / cols);
            path = [];
            const kind = nextTrick++ % tricks.length;
            trick = { goal: target, kind, progress: 0 };
            if (kind === 3) breach(target);
            say(tricks[kind][1], now);
            if (scan.current && metrics.current) metrics.current.textContent = tricks[kind][0] + " · locked on";
          } else if (reached) capture(now);
          else if (now - lastTalk > 5100) {
            say(["I see you.", "Haha, nice try.", "You can’t hide!", "One more turn…"][line++ % 4], now);
          }
        }
        if (trick) {
          // Reverse a missed move so the hunter always returns to reachable ground.
          const locked = target === trick.goal;
          // Always paint the launch before spending time on a new move.
          if (activeTrick === trick) {
            trick.progress = Math.max(0, Math.min(1, trick.progress + chaseDt * (locked ? 1.22 : -3)));
          }
          if (trick.progress === 1) capture(now);
          else if (!locked && trick.progress === 0) {
            sinkWalls(0);
            trick = null;
            lastPlan = 0;
          }
        }
        if (target >= 0 && now >= pausedUntil) {
          if (!escapeStart) escapeStart = now;
          if (!escapeAwarded && now - escapeStart > 10_000) {
            escapeAwarded = true;
            unlockRef.current("escape");
          }
        }
        hud(now);
      }

      // Hunter, its light and the catch burst.
      pos.set((hx - cx0 + 0.5) * CELL, CELL * 0.5, (hz - cz0 + 0.5) * CELL);
      if (intro < 1) {
        // The hunter runs under the letters, which stand up behind it.
        const u = 1 - Math.pow(1 - intro, 1.8);
        pos.x = (ext.l - cx0) * CELL + u * (pos.x - (ext.l - cx0) * CELL);
        pos.y += Math.abs(Math.sin(intro * 14)) * CELL * 1.2 * (1 - intro);
      }
      echo.visible = false;
      if (trick) {
        const { kind, goal, progress } = trick;
        const { slide, lift, sink } = motion(kind, progress);
        const roof = letters[goal] && kind !== 3 ? roofAt(goal) : 0;
        pos.x += (goal % cols - hx) * CELL * slide;
        pos.z += (Math.floor(goal / cols) - hz) * CELL * slide;
        pos.y += (lift + roof * slide) * CELL;
        if (kind === 3) sinkWalls(sink * (pausedUntil ? Math.min(1, (pausedUntil - now) / 440) : 1));
        echo.visible = true;
        echo.position.set(pos.x, 0.04, pos.z);
        const pulse = pausedUntil ? Math.min(1, (now - burstAt) / 550) : (progress * 3) % 1;
        echo.scale.setScalar(CELL * (0.45 + pulse * (pausedUntil ? 4 : 1)));
        echo.material.opacity = 1 - pulse;
      }
      if (quip.current) {
        const bubble = quip.current;
        const show = now < showUntil && !still;
        bubble.hidden = !show;
        if (show) {
          screenPoint.copy(pos).project(camera);
          const x = Math.max(84, Math.min(w - 84, (screenPoint.x + 1) * w / 2));
          const y = Math.max(90, Math.min(h - 112, (1 - screenPoint.y) * h / 2 - 54));
          bubble.style.transform = "translate3d(" + x + "px," + y + "px,0) translateX(-50%)";
        }
      }
      const burst = Math.max(0, 1 - (now - burstAt) / 650);
      // Keep the hunter legible behind the front row of a closed glyph.
      hunter.material.depthTest = !trick || pos.y < 0;
      hunter.renderOrder = trick ? 4 : 0;
      hunter.position.copy(pos);
      hunter.scale.setScalar(now < pausedUntil ? 0.7 + burst * 0.8 : 1 + 0.06 * Math.sin(now / 160));
      hunterLight.position.set(pos.x, pos.y + 0.35, pos.z);
      hunterLight.intensity = 22 + 60 * burst;

      if (target >= 0) {
        ring.visible = true;
        ring.position.set((target % cols - cx0 + 0.5) * CELL,
          letters[target] ? 1.3 : 0.03, (Math.floor(target / cols) - cz0 + 0.5) * CELL);
      } else ring.visible = false;
      pathLine.visible = target >= 0 && path.length > 1 && pathIdx < path.length;

      // X-ray separates the current search from its fading trail.
      pathLine.material.opacity = scan.current ? 1 : 0.8;
      pathLine.material.gapSize = scan.current ? 0 : 0.1;
      if (tiles) {
        let count = 0;
        for (const [i, t] of trail) {
          const a = 1 - (now - t) / FADE_MS;
          if (a <= 0) {
            trail.delete(i);
            continue;
          }
          tileTransform.makeTranslation((i % cols - cx0 + 0.5) * CELL, 0.012, (Math.floor(i / cols) - cz0 + 0.5) * CELL);
          tiles.setMatrixAt(count, tileTransform);
          tiles.setColorAt(count++, (gold ? tileColor.setRGB(0.085 * a, 0.045 * a, 0.01 * a) : tileColor.setRGB(0.02 * a, 0.045 * a, 0.12 * a)).multiplyScalar(scan.current && t === lastSearch ? 4 : 1));
        }
        tiles.count = count;
        if (count && tiles.instanceColor) {
          tiles.instanceMatrix.addUpdateRange(0, count * 16);
          tiles.instanceColor.addUpdateRange(0, count * 3);
          tiles.instanceMatrix.needsUpdate = tiles.instanceColor.needsUpdate = true;
        }
      }
      blockMat.emissiveIntensity = Math.max(0, 1 - (now - flashRef.current) / 1600) * 1.4;

      // Render: scene → texture (+ rain, snow) → lens and rain-on-glass to screen.
      renderer.autoClear = true;
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.autoClear = false;
      rainMat.uniforms.clock.value = clock;
      rainMat.uniforms.amount.value = rain;
      rainMesh.visible = rain > 0.01;
      storm.step(dt, pixels.x, pixels.y, { focus: 6.5, wind: 0.6, amount: snow, night: 1 });
      renderer.render(overlay, orthoCam);
      renderer.setRenderTarget(null);
      composite.uniforms.clock.value = clock;
      composite.uniforms.seasonMix.value.x = rain;
      renderer.render(screen, orthoCam);
      renderer.autoClear = true;
    }

    function hud(now: number, force = false) {
      if (!force && now - lastHud < 200) return;
      lastHud = now;
      const current = escapeStart ? (now - escapeStart) / 1000 : 0;
      if (current > best) best = current;
      if (caughtRef.current) caughtRef.current.textContent = String(caught);
      if (escapeRef.current) escapeRef.current.textContent = `${best.toFixed(1)}s`;
    }

    function loop(now: number) {
      frame(now);
      if (running) raf = requestAnimationFrame(loop);
    }
    function start() {
      if (running || reduce.matches || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      escapeStart = 0;
      if (quip.current) quip.current.hidden = true;
      running = false;
      cancelAnimationFrame(raf);
    }

    // ---------------------------------------------------------- input
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    function cellAt(e: PointerEvent) {
      const r = canvas!.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(ground, hit)) return -1;
      const x = Math.floor(hit.x / CELL + cx0);
      const z = Math.floor(hit.z / CELL + cz0);
      return idx(Math.max(0, Math.min(cols - 1, x)), Math.max(0, Math.min(rows - 1, z)));
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || (e.target as HTMLElement).closest("button,a")) return;
      if (!pointerActive) chaseStart = performance.now();
      pointerActive = true;
      const c = cellAt(e);
      if (c >= 0) target = c;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerActive = false;
      escapeStart = 0;
      target = -1;
      path = [];
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a,button")) return;
      const c = cellAt(e);
      if (c < 0) return;
      if (e.pointerType !== "mouse" || reduce.matches) {
        pointerActive = false;
        target = c;
        if (reduce.matches) {
          const now = performance.now();
          sinkWalls(0);
          plan(now);
          hx = pads[c] % cols;
          hz = Math.floor(pads[c] / cols);
          trick = { goal: c, kind: 0, progress: 1 };
          capture(now);
          frame(now, true);
        }
        if (statusRef.current) statusRef.current.textContent = "The orange light is on its way.";
      }
    };
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    section.addEventListener("pointerdown", onDown);

    // Thumb or cursor on a glass control bends the lens under it.
    const contact = composite.uniforms.glassContact.value as THREE.Vector4;
    let pressTarget = 0;
    const cleanups: (() => void)[] = [];
    controlRefs.current.forEach((el, i) => {
      if (!el) return;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        contact.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height, i + 1, contact.w);
      };
      const down = (e: PointerEvent) => {
        move(e);
        pressTarget = 1;
      };
      const up = () => (pressTarget = 0);
      const leave = () => {
        pressTarget = 0;
        contact.set(0, 0, 0, 0);
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerdown", down);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", leave);
      el.addEventListener("lostpointercapture", leave);
      el.addEventListener("pointerleave", leave);
      cleanups.push(() => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerdown", down);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", leave);
        el.removeEventListener("lostpointercapture", leave);
        el.removeEventListener("pointerleave", leave);
      });
    });

    // A new size wipes the canvas, so it is drawn again right away instead of flashing empty.
    const ro = new ResizeObserver(() => {
      resize();
      if (running) frame(performance.now());
    });
    ro.observe(section);
    if (copyRef.current) ro.observe(copyRef.current);
    controlRefs.current.forEach((el) => el && ro.observe(el));
    document.fonts?.ready.then(resize);
    const io = new IntersectionObserver((seen) => {
      visible = seen[seen.length - 1].isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(section);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    const onMotion = () => (reduce.matches ? (stop(), frame(performance.now(), true)) : start());
    reduce.addEventListener("change", onMotion);

    resize();
    if (reduce.matches) frame(performance.now(), true);
    else start();

    return () => {
      stop();
      cleanups.forEach((f) => f());
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduce.removeEventListener("change", onMotion);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      section.removeEventListener("pointerdown", onDown);
      echo.geometry.dispose();
      echo.material.dispose();
      gridMat.dispose();
      storm.dispose();
      rt.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  // Re-render a still frame when something changes under reduced motion.
  useEffect(() => {
    weatherRef.current = weather;
    redrawRef.current();
  }, [weather, xray, complete]);

  // The white pill sits behind the chosen weather, and slides when it changes or the row resizes.
  useLayoutEffect(() => {
    const pill = pillRef.current;
    const i = WEATHER.findIndex((x) => x.id === weather);
    const button = weatherBtns.current[i];
    const row = pill?.parentElement;
    if (!pill || !button || !row) return;
    const fit = () => flowTo(pill, button);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(row);
    ro.observe(button);
    return () => ro.disconnect();
  }, [weather]);

  const pickWeather = (id: Weather) => {
    if (id === weather) return;
    setWeather(id);
    play("tick");
  };
  // Radio group keys: arrows move and select, focus follows.
  const onWeatherKey = (e: React.KeyboardEvent) => {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const i = (WEATHER.findIndex((x) => x.id === weather) + dir + WEATHER.length) % WEATHER.length;
    pickWeather(WEATHER[i].id);
    weatherBtns.current[i]?.focus();
  };
  const capsule = gl
    ? "lit text-[#eef2f7]"
    : "lit border border-white/20 bg-white/10 text-[#eef2f7] backdrop-blur-md";

  const toggle = `inline-flex h-12 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium max-sm:gap-1.5 max-sm:px-3 max-sm:text-sm ${capsule}`;

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-labelledby="hero-title"
      className="relative isolate h-[100dvh] min-h-[560px] short:min-h-[440px] touch-manipulation overflow-hidden bg-[#0a0d12] text-[#eef2f7]"
    >
      <canvas
        ref={canvasRef}
        hidden={!gl}
        className="absolute inset-0 size-full"
        role="img"
        aria-label="A night scene: the letters HRWN09 built from glossy blocks on a wet floor in the rain. An orange light chases your cursor around them."
      />

      {!gl && <Logo className="absolute inset-x-0 top-[14%] mx-auto w-[min(76%,34rem)] text-[#dbe4f0]" />}
      <div aria-hidden="true" className="hero-melt" />
      <div aria-hidden="true" className="hero-edge" />
      <div hidden aria-hidden="true" ref={quip}
        className="pointer-events-none absolute top-0 left-0 z-[5] whitespace-nowrap rounded-2xl rounded-bl-sm border border-white/25 bg-black/85 px-3 py-1.5 text-sm font-medium text-white" />
      <div ref={hudRef} className="absolute top-[max(28px,3vh)] right-[var(--page-r)] z-10 max-[899px]:hidden short:hidden">
        <div className="text-right text-sm text-white/70 max-sm:hidden">
          <p>
            Times caught: <span ref={caughtRef} className="font-semibold text-white">0</span>
          </p>
          <p>
            Best escape: <span ref={escapeRef} className="font-semibold text-white">0.0s</span>
          </p>
          <p>
            Secrets: <span className="font-semibold text-white">{unlocked.length}/{achievements.length}</span>
          </p>
        </div>
      </div>

      {/* The copy. Thin, wide type in the spirit of a field study. */}
      <div ref={copyRef} className="pointer-events-none absolute bottom-[calc(max(28px,3vh)+76px)] left-[var(--page-l)] z-10 max-w-[min(40rem,calc(100%-var(--page-l)-var(--page-r)))] short:max-w-[48%]">
        <Title
          as="h1"
          id="hero-title"
          lines={["Hi, I'm", "Herwin Ian", "Quadras"]}
          delay={0.9}
          className="pointer-events-auto w-fit font-display text-[1.75rem] leading-[1.1] tracking-[0.01em] uppercase min-[400px]:text-[2rem] sm:text-5xl lg:text-[3.3rem] short:text-[1.75rem]"
        />
        <p className="mt-4 max-w-[31rem] text-base leading-relaxed text-white/75 sm:text-lg short:mt-2 short:text-sm">
          I study AI and Data Science in Karnataka, India. I build machine learning models and turn them into apps people can use. Open to internships and freelance work.
        </p>
        <div className="pointer-events-auto mt-3 flex flex-wrap items-center gap-x-4 text-sm">
          <Link ref={(el) => void (controlRefs.current[4] = el)} href="/resume" className={toggle}>
            <FileText size={17} aria-hidden="true" />
            My résumé
          </Link>
          {/* The orange light: what it is up to, and how it does it. */}
          <button hidden={!gl} type="button" aria-pressed={xray} className="group inline-flex min-h-11 items-center gap-2 text-left text-white/75 transition-colors hover:text-white"
            onClick={() => {
              scan.current = !scan.current;
              setXray(scan.current);
            }}>
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-signal" />
            <span className="underline decoration-white/30 underline-offset-4 group-hover:decoration-white">
              {xray ? "Hide how it finds you" : "How does the light find you?"}
            </span>
          </button>
          {complete && <Link className="inline-flex min-h-11 items-center underline underline-offset-4" href="/lab#prize">My card</Link>}
          <span hidden={!xray} ref={metrics} className="basis-full text-xs tabular-nums text-pen-ink">Tap the floor</span>
        </div>
        <p ref={statusRef} aria-live="polite" className="sr-only" />
      </div>

      {/* Bottom: weather capsule and the main call to action. */}
      <div className="absolute bottom-[max(28px,3vh)] left-[var(--page-l)] z-10">
        <div
          ref={(el) => void (controlRefs.current[2] = el)}
          role="radiogroup"
          aria-label="Weather"
          onKeyDown={onWeatherKey}
          className={`flex h-12 items-center gap-1 rounded-full px-1.5 ${capsule}`}
        >
          <span ref={pillRef} aria-hidden="true" className="flow weather-pill" />
          {WEATHER.map((x, i) => {
            const on = x.id === weather;
            return (
              <button
                key={x.id}
                ref={(el) => void (weatherBtns.current[i] = el)}
                type="button"
                role="radio"
                aria-checked={on}
                tabIndex={on ? 0 : -1}
                onClick={() => pickWeather(x.id)}
                className={`relative inline-flex h-12 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-medium motion-safe:transition-colors max-sm:min-w-11 max-sm:justify-center max-sm:px-3 max-sm:text-sm ${
                  on ? "text-[#0b0f14]" : "text-[#eef2f7]/85 hover:text-white"
                }`}
              >
                <x.Icon size={16} weight={on ? "fill" : "regular"} aria-hidden="true" />
                <span className={on ? "" : "max-[445px]:sr-only"}>{x.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="absolute right-[var(--page-r)] bottom-[max(28px,3vh)] z-10">
        <a
          ref={(el) => void (controlRefs.current[3] = el)}
          href="#work"
          className={`inline-flex h-14 items-center gap-4 rounded-full pr-1.5 pl-6 text-lg font-medium max-sm:gap-3 max-sm:pl-5 max-sm:text-base ${capsule}`}
        >
          <span className="max-sm:hidden">See my work</span>
          <span className="sm:hidden">My work</span>
          <span className="grid size-11 place-items-center rounded-full bg-white text-[#0b0f14]">
            <ArrowDown size={20} aria-hidden="true" />
          </span>
        </a>
      </div>
    </section>
  );
}
