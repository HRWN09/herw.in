import * as THREE from "three";
import { buildWalls, boxWall, outlines, wallMaterial, type Wall } from "@/lib/walls";
import { CELL, drawBack, drawFront, H, LETTER_BOX, LETTERS, ORIGIN, RINGS, W, type CardInfo, type Fonts } from "./face";

const UNIT = 1 / 500; // pixels on the card's face to world units
const cw = W * UNIT;
const ch = H * UNIT;
const RADIUS = 0.15;
const THICK = 0.07;

/** A dark photo studio with a few long lamps: what the metal reflects. */
function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color("#23272e");
  const lamp = (color: string, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  lamp("#ffffff", 6, 10, 1.4, 0, 6, 5);
  lamp("#eaf0ff", 1.5, 3, 9, -6.5, 1, 5.5);
  lamp("#eaf0ff", 5, 0.6, 9, -4.2, 0, 7.5);
  lamp("#fff1dc", 1.7, 3, 9, 6.5, 0, 5.5);
  lamp("#fff1dc", 5, 0.5, 9, 3.4, 0, 8);
  lamp("#ffffff", 0.95, 5, 7, -0.6, 1.5, 9);
  lamp("#ffffff", 2.4, 8, 0.8, 1, -5, 6);
  lamp("#ffffff", 2, 9, 5, 0, 3, -8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  room.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  return target;
}

function roundedCard() {
  const s = new THREE.Shape();
  const [x, y, r] = [cw / 2, ch / 2, RADIUS];
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

export function createCard(canvas: HTMLCanvasElement, stage: HTMLElement, info: CardInfo, fonts: Fonts) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.resetState(); // the canvas may have been drawn on before this page was hidden and shown again
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps gold gold where it is brightest
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  const env = studio(renderer);
  scene.environment = env.texture;
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40);
  const key = new THREE.DirectionalLight("#fff3df", 1.2);
  key.position.set(-2, 3, 5);
  scene.add(key);

  const card = new THREE.Group();
  scene.add(card);
  const shape = roundedCard();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: THICK, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3, curveSegments: 20 });
  bodyGeo.translate(0, 0, -THICK / 2);
  const bodyMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.18 });
  card.add(new THREE.Mesh(bodyGeo, bodyMat));

  const faceGeo = new THREE.ShapeGeometry(shape, 20);
  const pos = faceGeo.getAttribute("position");
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) uv.set([pos.getX(i) / cw + 0.5, pos.getY(i) / ch + 0.5], i * 2);
  faceGeo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));

  const layers = ["color", "polish", "height"] as const;
  const makeFace = (draw: typeof drawFront) => {
    const maps = layers.map((layer) => {
      const el = document.createElement("canvas");
      el.width = W;
      el.height = H;
      const t = new THREE.CanvasTexture(el);
      if (layer === "color") t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return { layer, ctx: el.getContext("2d")!, t };
    });
    const mat = new THREE.MeshPhysicalMaterial({
      map: maps[0].t,
      roughnessMap: maps[1].t,
      metalnessMap: maps[1].t,
      bumpMap: maps[2].t,
      bumpScale: 9,
      metalness: 1,
      roughness: 1,
      anisotropy: 0.55, // brushed metal stretches its reflections across the grain
      anisotropyRotation: Math.PI / 2,
    });
    return {
      mat,
      paint(now: CardInfo) {
        for (const m of maps) {
          draw(m.ctx, m.layer, now, fonts);
          m.t.needsUpdate = true;
        }
      },
      dispose: () => (maps.forEach((m) => m.t.dispose()), mat.dispose()),
    };
  };
  const front = makeFace(drawFront);
  const back = makeFace(drawBack);
  const z = THICK / 2 + 0.0125;
  const frontMesh = new THREE.Mesh(faceGeo, front.mat);
  frontMesh.position.z = z;
  const backMesh = new THREE.Mesh(faceGeo, back.mat);
  backMesh.position.z = -z;
  backMesh.rotation.y = Math.PI;
  card.add(frontMesh, backMesh);

  // The same walls of light as on the home page, running in the card's grooves.
  const walls: Wall[] = [
    ...outlines(LETTERS).map((points, i): Wall => ({ points, level: 0.5, order: 0, dir: i % 2 ? 1 : -1, spacing: 15, halo: 0.8 })),
    ...RINGS.map(([d, notch], i): Wall => ({ points: boxWall(LETTER_BOX, d, notch), level: i % 2 ? 0.3 : 0.65, order: 0.2 + i * 0.2, dir: i % 2 ? -1 : 1, spacing: 24 + i * 5, halo: 0.9 })),
  ];
  const wallGeo = buildWalls(walls, CELL * UNIT, false);
  const wallMat = wallMaterial(0.055);
  const light = new THREE.Mesh(wallGeo, wallMat);
  light.position.set((ORIGIN.x - W / 2) * UNIT, (H / 2 - ORIGIN.y) * UNIT, z + 0.002);
  card.add(light);

  let now = info;
  const paint = () => {
    front.paint(now);
    // The back has no name or score on it.
    const secrets = now.found.join();
    if (secrets !== backShows) back.paint(now);
    backShows = secrets;
    bodyMat.color.set(now.gold ? "#ffc65c" : "#b9bfc8");
  };
  let backShows = "none yet";
  paint();

  // ---------------------------------------------------------------- movement
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const at = { x: 0.06, y: -0.3, side: 0 };
  const lean = { x: 0, y: 0, held: false };
  let side = 0; // half turns
  let clock = 0;
  let reveal = 0;
  let last = 0;
  let raf = 0;
  let visible = false;
  let w = 0;
  let h = 0;

  function place(aspect: number, room: number) {
    camera.aspect = aspect;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.z = Math.max((cw * room) / 2 / half / aspect, (ch * room) / 2 / half);
    camera.updateProjectionMatrix();
  }
  function draw() {
    card.rotation.set(at.x, at.y + at.side * Math.PI, 0);
    light.visible = now.gold && Math.cos(card.rotation.y) > 0;
    wallMat.uniforms.clock.value = clock;
    wallMat.uniforms.reveal.value = reveal;
    renderer.render(scene, camera);
  }
  function step(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    clock += dt;
    const ease = 1 - Math.exp(-dt * 7);
    // Left alone it sways, so the light keeps sliding over the metal.
    const wantY = lean.held ? lean.x * 0.42 : Math.sin(clock * 0.55) * 0.3;
    const wantX = lean.held ? lean.y * 0.3 : Math.sin(clock * 0.8 + 1) * 0.09;
    at.x += (wantX - at.x) * ease;
    at.y += (wantY - at.y) * ease;
    at.side += (side - at.side) * (1 - Math.exp(-dt * 5.5));
    reveal = now.gold ? Math.min(1, reveal + dt / 1.8) : 0;
    draw();
    raf = requestAnimationFrame(step);
  }
  function still() {
    at.x = 0.05;
    at.y = -0.2;
    at.side = side;
    reveal = now.gold ? 1 : 0;
    draw();
  }
  function run() {
    cancelAnimationFrame(raf);
    if (!w) return;
    if (reduce.matches) return still();
    if (!visible || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(step);
  }

  const move = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    lean.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    lean.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    lean.held = true;
  };
  const leave = () => (lean.held = false);
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerdown", move);
  stage.addEventListener("pointerleave", leave);
  stage.addEventListener("pointercancel", leave);
  const ro = new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    place(w / h, 1.14);
    run();
  });
  ro.observe(stage);
  const io = new IntersectionObserver((seen) => {
    visible = seen[seen.length - 1].isIntersecting; // several can arrive at once: the last one is now
    run();
  });
  io.observe(stage);
  document.addEventListener("visibilitychange", run);
  reduce.addEventListener("change", run);

  return {
    set(next: CardInfo) {
      now = next;
      paint();
      if (reduce.matches && w) still();
    },
    turn(over: boolean) {
      side = over ? 1 : 0;
      if (reduce.matches && w) still();
    },
    /** The front, straight from the card itself, as a picture to keep. */
    picture(done: (blob: Blob | null) => void) {
      const was = { ...at, reveal };
      const size = renderer.getSize(new THREE.Vector2());
      const ratio = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      renderer.setSize(2000, 1320, false);
      place(2000 / 1320, 1.13);
      scene.background = new THREE.Color("#0b0d11");
      Object.assign(at, { x: 0.05, y: -0.16, side: 0 });
      reveal = now.gold ? 1 : 0;
      draw();
      canvas.toBlob(done, "image/png");
      scene.background = null;
      Object.assign(at, { x: was.x, y: was.y, side: was.side });
      reveal = was.reveal;
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y, false);
      place(size.x / size.y, 1.14);
      draw();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
      reduce.removeEventListener("change", run);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerdown", move);
      stage.removeEventListener("pointerleave", leave);
      stage.removeEventListener("pointercancel", leave);
      front.dispose();
      back.dispose();
      bodyGeo.dispose();
      bodyMat.dispose();
      faceGeo.dispose();
      wallGeo.dispose();
      wallMat.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
