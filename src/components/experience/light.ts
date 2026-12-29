/**
 * Light that follows the finger.
 *
 * Wherever a finger or cursor is, the glass near it lights up: a soft pool under
 * the touch, and a bright rim on the side that faces it, so neighbouring buttons
 * catch some of it too. A press sends a ripple through the glass and the button
 * swells and leans towards the finger, then springs back.
 *
 * This only moves numbers. globals.css draws with them:
 *   --gx --gy  where the light is, from the control's top left corner
 *   --gl       how lit it is, 0 to 1
 *   --gp       how pressed it is, 0 to 1
 *   --gr --ga  the ripple's radius and strength
 */
const GLASS = ".glass, .glass-signal, .lit";
/** How far the light reaches past a control's edge, in pixels. */
const REACH = 110;

type Lamp = {
  el: HTMLElement;
  gel: boolean; // whether the control itself moves (hero controls and the menu only light up)
  x: number;
  y: number;
  glow: number;
  press: number;
  speed: number; // of the press, for its spring
  dx: number;
  dy: number;
  ripple: number; // seconds since the press, or -1
  size: number;
};

export function followLight() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const lamps = new Map<HTMLElement, Lamp>();
  const at = { x: -9999, y: -9999, on: false, down: false };
  let held: HTMLElement | null = null;
  let glass: HTMLElement[] = [];
  let listed = 0;
  let raf = 0;
  let last = 0;

  const list = (now: number) => {
    if (now - listed < 250) return;
    listed = now;
    glass = [...document.querySelectorAll<HTMLElement>(GLASS)];
  };

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
    last = now;
    const still = reduce.matches;
    if (at.on) list(now);

    // Read every box first, then write, so the browser lays out once.
    const boxes: { lamp: Lamp; goal: number; nx: number; ny: number }[] = [];
    for (const el of new Set([...(at.on ? glass : []), ...lamps.keys()])) {
      const r = el.getBoundingClientRect();
      if (!r.width || !el.isConnected) {
        lamps.delete(el);
        continue;
      }
      const away = Math.hypot(Math.max(r.left - at.x, 0, at.x - r.right), Math.max(r.top - at.y, 0, at.y - r.bottom));
      const near = Math.max(0, 1 - away / REACH);
      const goal = !at.on || el.matches(":disabled") ? 0 : away === 0 ? 1 : near * near * (at.down ? 0.75 : 0.5);
      let lamp = lamps.get(el);
      if (!lamp && goal < 0.01) continue;
      const nx = at.x - r.left;
      const ny = at.y - r.top;
      if (!lamp) {
        lamp = { el, gel: !el.classList.contains("lit"), x: nx, y: ny, glow: 0, press: 0, speed: 0, dx: 0, dy: 0, ripple: -1, size: Math.hypot(r.width, r.height) };
        lamps.set(el, lamp);
      }
      boxes.push({ lamp, goal, nx, ny });
    }

    let busy = false; // once every light has settled, stop drawing until something moves
    for (const { lamp: l, goal, nx, ny } of boxes) {
      const { el } = l;
      const chase = still ? 1 : 1 - Math.exp(-dt * 24);
      if (at.on) {
        l.x += (nx - l.x) * chase;
        l.y += (ny - l.y) * chase;
      }
      l.glow += (goal - l.glow) * (still ? 1 : 1 - Math.exp(-dt * (goal > l.glow ? 16 : 5)));

      const pressed = held === el && at.down ? 1 : 0;
      if (pressed && l.ripple < 0 && l.press < 0.02) {
        l.ripple = 0;
        l.x = nx;
        l.y = ny;
      }
      // A slightly loose spring: it overshoots once, like jelly.
      l.speed += ((pressed - l.press) * 420 - l.speed * 24) * dt;
      l.press += l.speed * dt;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const pull = pressed ? 1 : 0;
      l.dx += (pull * Math.tanh((nx - w / 2) / 130) * 7 - l.dx) * chase;
      l.dy += (pull * Math.tanh((ny - h / 2) / 90) * 6 - l.dy) * chase;
      if (l.ripple >= 0) l.ripple += dt;
      const spread = l.ripple < 0 ? 0 : l.ripple / 0.7;
      if (spread >= 1) l.ripple = pressed ? 99 : -1;

      const idle = goal === 0 && l.glow < 0.01 && Math.abs(l.press) < 0.004 && Math.abs(l.speed) < 0.05 && !pressed;
      const moving = at.on && Math.abs(nx - l.x) + Math.abs(ny - l.y) > 0.4;
      busy ||= !idle && (moving || Math.abs(goal - l.glow) > 0.004 || Math.abs(pressed - l.press) > 0.004 || Math.abs(l.speed) > 0.05 || (l.ripple >= 0 && l.ripple < 0.7) || (!pressed && Math.abs(l.dx) + Math.abs(l.dy) > 0.05));
      const s = el.style;
      if (idle) {
        for (const p of ["--gx", "--gy", "--gl", "--gp", "--gr", "--ga", "transform"]) s.removeProperty(p);
        lamps.delete(el);
        continue;
      }
      s.setProperty("--gx", `${l.x.toFixed(1)}px`);
      s.setProperty("--gy", `${l.y.toFixed(1)}px`);
      s.setProperty("--gl", l.glow.toFixed(3));
      s.setProperty("--gp", Math.max(0, Math.min(1, l.press)).toFixed(3));
      const ring = still || spread <= 0 || spread >= 1 ? 0 : (1 - spread) ** 1.5;
      s.setProperty("--ga", ring.toFixed(3));
      s.setProperty("--gr", `${(l.size * (1 - (1 - Math.min(1, spread)) ** 2.4)).toFixed(1)}px`);
      if (l.gel && !still) {
        // Small buttons swell more than long ones, by about the same number of pixels.
        const swell = l.press * Math.min(0.07, 7 / Math.max(w, 1));
        const lean = Math.hypot(l.dx, l.dy) * 0.0018;
        const flat = Math.abs(l.dx) >= Math.abs(l.dy) ? 1 : -1;
        s.transform = `translate(${l.dx.toFixed(2)}px, ${l.dy.toFixed(2)}px) scale(${(1 + swell + lean * flat).toFixed(4)}, ${(1 + swell * 1.3 - lean * flat).toFixed(4)})`;
      }
    }
    if (busy) raf = requestAnimationFrame(frame);
  }
  const wake = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const move = (x: number, y: number) => {
    at.x = x;
    at.y = y;
    at.on = true;
    wake();
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "touch" || at.down) move(e.clientX, e.clientY);
  };
  const onDown = (e: PointerEvent) => {
    listed = 0;
    held = (e.target as Element | null)?.closest?.<HTMLElement>(GLASS) ?? null;
    at.down = true;
    move(e.clientX, e.clientY);
  };
  const onUp = (e: PointerEvent) => {
    held = null;
    at.down = false;
    // A finger takes its light with it. A cursor is still there.
    if (e.pointerType === "touch") at.on = false;
    wake();
  };
  // The browser is scrolling with this finger: the press is off, but the light keeps following it.
  const onCancel = () => {
    held = null;
    wake();
  };
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) move(t.clientX, t.clientY);
  };
  const onLift = () => {
    held = null;
    at.down = at.on = false;
    wake();
  };

  // The glass moves under a light that stays put.
  const onScroll = () => {
    if (at.on) wake();
  };

  const quiet = { passive: true };
  window.addEventListener("pointermove", onMove, quiet);
  window.addEventListener("pointerdown", onDown, quiet);
  window.addEventListener("pointerup", onUp, quiet);
  window.addEventListener("pointercancel", onCancel, quiet);
  window.addEventListener("touchmove", onTouch, quiet);
  window.addEventListener("touchend", onLift, quiet);
  window.addEventListener("touchcancel", onLift, quiet);
  window.addEventListener("blur", onLift);
  window.addEventListener("scroll", onScroll, quiet);
  document.documentElement.addEventListener("pointerleave", onLift);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onCancel);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("touchend", onLift);
    window.removeEventListener("touchcancel", onLift);
    window.removeEventListener("blur", onLift);
    window.removeEventListener("scroll", onScroll);
    document.documentElement.removeEventListener("pointerleave", onLift);
  };
}
