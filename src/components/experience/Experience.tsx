"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { achievements, type AchievementId } from "@/content/site";
import { playSound, type SoundName } from "./sound";
import { CommandPalette } from "./CommandPalette";

type Toast = { id: number; title: string; body?: string };

type ExperienceCtx = {
  unlocked: AchievementId[];
  unlock: (id: AchievementId) => void;
  neon: boolean;
  setNeon: (on: boolean) => void;
  soundOn: boolean;
  toggleSound: () => void;
  play: (name: SoundName) => void;
  toast: (title: string, body?: string) => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
};

const Ctx = createContext<ExperienceCtx | null>(null);

export function useExperience() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useExperience must be used inside <Experience>");
  return ctx;
}

// Small cross-component signals (hero, race, palette) without prop drilling.
export function emit(name: string) {
  window.dispatchEvent(new CustomEvent(`seek:${name}`));
}
/** For a signal meant for another page: kept until something there listens for it. */
const waiting = new Set<string>();
export function emitThere(name: string) {
  waiting.add(name);
}
export function useSeekEvent(name: string, handler: () => void) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const fn = () => ref.current();
    window.addEventListener(`seek:${name}`, fn);
    // Once the page has arrived and settled.
    const late = waiting.delete(name) ? window.setTimeout(fn, 800) : 0;
    return () => {
      window.clearTimeout(late);
      window.removeEventListener(`seek:${name}`, fn);
    };
  }, [name]);
}

const STORE_KEY = "seek:v1";

function load(): { unlocked: AchievementId[]; soundOn: boolean } {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        unlocked: achievements.filter(a => Array.isArray(parsed.unlocked) && parsed.unlocked.includes(a.id)).map(a => a.id),
        soundOn: Boolean(parsed.soundOn),
      };
    }
  } catch {
    // Private mode or blocked storage: start fresh, nothing is lost but progress.
  }
  return { unlocked: [], soundOn: false };
}

export function Experience({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState<AchievementId[]>([]);
  const [enabled, setNeon] = useState(true);
  const neon = enabled && achievements.every(a => unlocked.includes(a.id));
  const [soundOn, setSoundOn] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const hydrated = useRef(false);
  const soundRef = useRef(false);

  useEffect(() => {
    const saved = load();
    // Restore progress from the visitor's last visit once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnlocked(saved.unlocked);
    setSoundOn(saved.soundOn);
    hydrated.current = true;
  }, []);

  useEffect(() => {
    soundRef.current = soundOn;
    if (!hydrated.current) return;
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ unlocked, soundOn }));
    } catch {
      // Ignore: progress just won't persist.
    }
  }, [unlocked, soundOn]);

  const play = useCallback((name: SoundName) => {
    if (soundRef.current) playSound(name);
  }, []);

  const toast = useCallback((title: string, body?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, title, body }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const unlock = useCallback(
    (id: AchievementId) => {
      setUnlocked((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        const a = achievements.find((x) => x.id === id)!;
        // Defer side effects so they never run inside a state updater twice.
        queueMicrotask(() => {
          if (next.length === achievements.length) {
            toast("All six found: After Dark is open", "The city on the home page glows, and your player card is in the Lab.");
          } else toast(`Secret found: ${a.title}`, `${next.length} of ${achievements.length} found`);
          play("unlock");
        });
        return next;
      });
    },
    [toast, play],
  );

  const toggleSound = useCallback(() => {
    setSoundOn((on) => {
      const next = !on;
      soundRef.current = next;
      if (next) queueMicrotask(() => playSound("tick"));
      return next;
    });
  }, []);

  // Glass sheen: one delegated listener moves the specular spot on whichever glass control is under the pointer.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(".glass, .glass-signal") as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--gx", `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty("--gy", `${((e.clientY - r.top) / r.height) * 100}%`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // Global keys: "/" or Ctrl/Cmd+K opens the command bar; typing the handle unlocks a secret.
  useEffect(() => {
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !inField)) {
        e.preventDefault();
        setPaletteOpen(true);
        unlock("palette");
        return;
      }
      if (inField || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-6);
      if (typed === "hrwn09") {
        unlock("secret");
        emit("secret");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [unlock]);

  const openPalette = useCallback(
    (open: boolean) => {
      setPaletteOpen(open);
      if (open) unlock("palette");
    },
    [unlock],
  );

  const value = useMemo(
    () => ({ unlocked, unlock, neon, setNeon, soundOn, toggleSound, play, toast, paletteOpen, setPaletteOpen: openPalette }),
    [unlocked, unlock, neon, soundOn, toggleSound, play, toast, paletteOpen, openPalette],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <CommandPalette />
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 left-[calc(var(--rail)+1rem)] z-50 flex max-w-[calc(100vw-var(--rail)-2rem)] flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="toast-in rounded-[14px] border border-grid bg-sheet px-4 py-3 shadow-[0_8px_24px_-12px_rgb(14_26_43/0.35)]"
          >
            <p className="font-semibold">{t.title}</p>
            {t.body && <p className="text-sm text-ink-soft">{t.body}</p>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
