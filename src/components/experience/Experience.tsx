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
import { followLinks } from "./fluid";
import { followLight } from "./light";
import { playSound, type SoundName } from "./sound";
import { CommandPalette } from "./CommandPalette";

type Toast = { id: number; title: string; body?: string; leaving?: boolean; low: boolean };

type ExperienceCtx = {
  unlocked: AchievementId[];
  unlock: (id: AchievementId) => void;
  complete: boolean; // every secret found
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
  const complete = unlocked.length === achievements.length;
  const [soundOn, setSoundOn] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const hydrated = useRef(false);
  const soundRef = useRef(false);
  const paletteRef = useRef(false);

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
    // On phones notes drop in under the top bar, but below the menu while that is open. They stay where they appeared.
    const low = paletteRef.current && window.innerWidth < 860;
    setToasts((t) => [...t.slice(-2), { id, title, body, low }]);
    window.setTimeout(() => setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x))), 4200);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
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
            toast("All six found: everything turns gold", "See HRWN09 on the home page, and pick up your metal card in the Lab.");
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

  // Every glass control lights up under the finger or cursor.
  useEffect(followLight, []);
  // The next page opens out of the link that was touched.
  useEffect(followLinks, []);

  // Global keys: "/" or Ctrl/Cmd+K opens the command bar; typing the handle unlocks a secret.
  useEffect(() => {
    let typed = "";
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !inField)) {
        e.preventDefault();
        paletteRef.current = true;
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
      paletteRef.current = open;
      setPaletteOpen(open);
      if (open) unlock("palette");
    },
    [unlock],
  );

  const value = useMemo(
    () => ({ unlocked, unlock, complete, soundOn, toggleSound, play, toast, paletteOpen, setPaletteOpen: openPalette }),
    [unlocked, unlock, complete, soundOn, toggleSound, play, toast, paletteOpen, openPalette],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <CommandPalette />
      {[false, true].map((low) => (
        <div
          key={String(low)}
          aria-live="polite"
          className={`pointer-events-none fixed right-4 bottom-4 left-[calc(var(--rail)+1rem)] z-50 flex flex-col items-center gap-2 ${low ? "" : "max-[859px]:top-20 max-[859px]:bottom-auto"}`}
        >
          {toasts
            .filter((t) => t.low === low)
            .map((t) => (
              <div key={t.id} data-leaving={t.leaving || undefined} className="toast-in glass-panel rounded-[1.4rem] px-5 py-3 text-center">
                <p className="font-semibold">{t.title}</p>
                {t.body && <p className="text-sm text-ink-soft">{t.body}</p>}
              </div>
            ))}
        </div>
      ))}
    </Ctx.Provider>
  );
}
