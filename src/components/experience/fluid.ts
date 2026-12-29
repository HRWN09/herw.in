/**
 * Shapes that change like liquid.
 *
 * A panel grows out of the button that opened it and flows back into it. Each of its
 * four edges is on a spring of its own: the ones in front hurry and the ones behind
 * follow, so the glass stretches on the way. It can be turned round at any moment and
 * carries its speed with it.
 *
 * The panel (host) is laid out by the page as usual and never moves. Inside it are the
 * glass, [data-shell], and the words, [data-fill]. Only the empty glass changes size
 * while it flows; the words are uncovered by it, so no text has to be laid out again.
 */
const EDGES = ["left", "top", "right", "bottom", "round"] as const;
type Edge = (typeof EDGES)[number];
type Box = Record<Edge, number>;

export const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function boxOf(el: Element): Box {
  const { left, top, right, bottom } = el.getBoundingClientRect();
  const round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  return { left, top, right, bottom, round: Math.min(round, (right - left) / 2, (bottom - top) / 2) };
}

/** The button on screen that opens this panel. Phones and computers each have their own. */
export function openerOf(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-opens="${name}"]`)].find((el) => el.getBoundingClientRect().width > 0) ?? null;
}

export type Fluid = ReturnType<typeof createFluid>;

export function createFluid(host: HTMLElement) {
  const shell = host.querySelector<HTMLElement>("[data-shell]")!;
  const fill = host.querySelector<HTMLElement>("[data-fill]")!;
  let home = boxOf(host);
  let now: Box | null = null; // null while the panel is at rest
  let goal = home;
  let speed: Box = { left: 0, top: 0, right: 0, bottom: 0, round: 0 };
  let shown = 1; // how much of the words can be seen
  let closing = false;
  let after: (() => void) | undefined;
  let raf = 0;
  let last = 0;

  function draw(b: Box) {
    const inset = [b.top - home.top, home.right - b.right, home.bottom - b.bottom, b.left - home.left].map((n) => `${n.toFixed(1)}px`).join(" ");
    const round = `${Math.max(0, b.round).toFixed(1)}px`;
    shell.style.inset = inset;
    shell.style.borderRadius = round;
    // Near the end of the way back, the button itself takes over from the glass.
    shell.style.opacity = closing ? Math.min(1, shown * 6).toFixed(3) : "1";
    fill.style.clipPath = `inset(${inset} round ${round})`;
    fill.style.opacity = shown.toFixed(3);
  }

  function rest() {
    cancelAnimationFrame(raf);
    raf = 0;
    now = null;
    speed = { left: 0, top: 0, right: 0, bottom: 0, round: 0 };
    shell.style.cssText = fill.style.cssText = "";
    delete host.dataset.flowing;
    const done = after;
    after = undefined;
    done?.();
  }

  function frame(t: number) {
    const b = now;
    if (!b) return;
    const dt = Math.min(0.034, (t - last) / 1000 || 0.016);
    last = t;
    const dx = goal.left + goal.right - b.left - b.right;
    const dy = goal.top + goal.bottom - b.top - b.bottom;
    const ahead: Record<Edge, boolean> = { left: dx < 0, right: dx > 0, top: dy < 0, bottom: dy > 0, round: true };
    const steps = Math.ceil(dt / 0.006);
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      for (const e of EDGES) {
        const k = closing ? (ahead[e] ? 520 : 330) : ahead[e] ? 300 : 165;
        const damp = 2 * Math.sqrt(k) * (closing || e === "round" ? 1 : 0.78);
        speed[e] += ((goal[e] - b[e]) * k - speed[e] * damp) * h;
        b[e] += speed[e] * h;
      }
      shown += ((closing ? 0 : 1) - shown) * (1 - Math.exp(-h * (closing ? 16 : 11)));
    }
    // On the way back it's gone as soon as it reaches the button: the last pixels can't be seen, and the page is waiting.
    const near = closing ? 5 : 0.5;
    if (EDGES.every((e) => Math.abs(goal[e] - b[e]) < near && Math.abs(speed[e]) < near * 24) && (closing || shown > 0.99)) return rest();
    draw(b);
    raf = requestAnimationFrame(frame);
  }

  function go(from: Box, to: Box, done?: () => void) {
    now ??= { ...from };
    goal = to;
    after = done;
    host.dataset.flowing = "";
    draw(now);
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  return {
    /** Out of the button and into place. */
    open(from: Element | null) {
      home = boxOf(host);
      closing = false;
      if (still()) return;
      const { left, right, top } = home;
      const x = (left + right) / 2;
      if (!now) shown = 0;
      go(from ? boxOf(from) : { left: x - 40, right: x + 40, top, bottom: top + 40, round: 20 }, home);
    },
    /** Back into the button. */
    close(into: Element | null, done: () => void) {
      if (still()) return done();
      closing = true;
      const { left, right, top } = home;
      const x = (left + right) / 2;
      go(home, into ? boxOf(into) : { left: x - 40, right: x + 40, top, bottom: top + 40, round: 20 }, done);
    },
    /** The words inside changed, and with them the size of the panel. */
    reshape() {
      const was = home;
      home = boxOf(host);
      if (closing || still() || (Math.abs(was.bottom - home.bottom) < 1 && Math.abs(was.top - home.top) < 1)) return;
      go(was, home);
    },
    stop() {
      after = undefined;
      rest();
    },
  };
}

/** The site's spring, --spring in globals.css, for animations started from code. */
export function spring() {
  const curve = getComputedStyle(document.documentElement).getPropertyValue("--spring").trim();
  return curve && CSS.supports("transition-timing-function", curve) ? curve : "cubic-bezier(0.22, 1, 0.3, 1)";
}

/**
 * The next page opens out of whatever was touched: a card, a button, the menu. This
 * remembers its shape for the page change, which globals.css draws. Links in the side
 * menu keep their own wipe, and links into the middle of a page can't use this one.
 */
export function openFrom(el: Element | null) {
  const root = document.documentElement;
  if (!el) return void delete root.dataset.from;
  const b = boxOf(el);
  const set = (name: string, value: number) => root.style.setProperty(`--from-${name}`, `${value.toFixed(1)}px`);
  set("top", Math.max(0, b.top));
  set("left", Math.max(0, b.left));
  set("right", Math.max(0, root.clientWidth - b.right));
  set("bottom", Math.min(window.innerHeight, b.bottom));
  set("round", b.round);
  set("y", window.scrollY + (b.top + b.bottom) / 2);
  root.dataset.from = "";
}

export function followLinks() {
  const onClick = (e: MouseEvent) => {
    const link = (e.target as Element | null)?.closest?.("a");
    if (!link) return;
    const here = link.origin === location.origin && !link.hash && !link.closest(".rail");
    openFrom(here ? link : null);
  };
  // Before the link itself hears about it.
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
