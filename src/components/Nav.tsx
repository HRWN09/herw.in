"use client";

import { useEffect, useRef, useState } from "react";
import { Command, SpeakerHigh, SpeakerSlash, Trophy } from "@phosphor-icons/react";
import { achievements } from "@/content/site";
import { useExperience, useSeekEvent } from "@/components/experience/Experience";

export function Nav() {
  const { unlocked, soundOn, toggleSound, setPaletteOpen } = useExperience();
  const [open, setOpen] = useState(false);
  // The hero has its own glass controls; this bar slides in once the hero is scrolled past.
  const [inHero, setInHero] = useState(true);
  useEffect(() => {
    const hero = document.getElementById("top");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setInHero(e.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, []);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useSeekEvent("open-secrets", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setOpen(true);
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node) && !buttonRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <header
      inert={inHero}
      className={`fixed inset-x-0 top-0 z-40 border-b border-grid bg-paper/85 backdrop-blur-md motion-safe:transition-transform motion-safe:duration-300 ${
        inHero ? "-translate-y-full" : "translate-y-0"
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2.5 py-2 text-lg font-bold tracking-[-0.02em]">
          <span aria-hidden="true" className="size-3 rounded-full bg-signal" />
          hrwn09
        </a>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-grid bg-sheet px-3.5 text-sm font-semibold transition-colors hover:border-ink/40"
          >
            <Command size={16} aria-hidden="true" />
            <span className="max-sm:hidden">Command bar</span>
            <span className="sm:hidden">Menu</span>
            <kbd className="rounded border border-grid px-1.5 text-xs font-normal text-ink-soft max-sm:hidden">/</kbd>
          </button>

          <div className="relative">
            <button
              ref={buttonRef}
              type="button"
              aria-expanded={open}
              aria-controls="secrets-panel"
              onClick={() => setOpen((o) => !o)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-grid bg-sheet px-3.5 text-sm font-semibold transition-colors hover:border-ink/40"
            >
              <Trophy size={16} aria-hidden="true" className={unlocked.length ? "text-signal-ink" : ""} />
              <span className="sr-only">Secrets found:</span>
              {unlocked.length}/{achievements.length}
            </button>
            {open && (
              <div
                id="secrets-panel"
                ref={panelRef}
                className="toast-in absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-[14px] border border-grid bg-sheet p-4 shadow-[0_24px_60px_-24px_rgb(14_26_43/0.45)]"
              >
                <p className="font-bold">Secrets found</p>
                <p className="text-sm text-ink-soft">They&apos;re hidden around the page. Progress is saved in this browser.</p>
                <ul className="mt-3 space-y-2">
                  {achievements.map((a) => {
                    const got = unlocked.includes(a.id);
                    return (
                      <li key={a.id} className="flex items-start gap-3">
                        <span
                          aria-hidden="true"
                          className={`mt-1 size-3.5 shrink-0 rounded-[4px] ${got ? "bg-pen" : "border border-ink/30"}`}
                        />
                        <span>
                          <span className={got ? "font-semibold" : "text-ink-soft"}>{got ? a.title : "Locked"}</span>
                          <span className="block text-sm text-ink-soft">{a.hint}</span>
                          <span className="sr-only">{got ? "(found)" : "(not found yet)"}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label="Sound"
            title={soundOn ? "Sound on" : "Sound off"}
            className="grid size-10 place-items-center rounded-full border border-grid bg-sheet transition-colors hover:border-ink/40"
          >
            {soundOn ? <SpeakerHigh size={18} aria-hidden="true" /> : <SpeakerSlash size={18} aria-hidden="true" />}
          </button>
        </div>
      </nav>
    </header>
  );
}
