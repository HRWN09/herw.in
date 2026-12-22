"use client";

import { useEffect, useRef, useState } from "react";
import { Command, SpeakerHigh, SpeakerSlash, Trophy } from "@phosphor-icons/react";
import { achievements } from "@/content/site";
import { Logo } from "./Logo";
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
    if (inHero) document.getElementById("reverse")?.scrollIntoView();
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
      className={`nav-fade pointer-events-none fixed inset-x-0 top-0 z-40 motion-safe:transition-[transform,opacity] motion-safe:duration-300 ${
        inHero ? "-translate-y-full opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <nav aria-label="Main" className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <a href="#top" aria-label="Hrwn09, back to the top" className="glass pointer-events-auto inline-flex min-h-11 items-center rounded-full py-1 pr-4 pl-1.5 max-[440px]:pr-1.5">
          <Logo />
        </a>

        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="glass inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold"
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
              className="glass inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold"
            >
              <Trophy size={16} aria-hidden="true" className={unlocked.length ? "text-signal-ink" : ""} />
              <span className="sr-only">Secrets found:</span>
              {unlocked.length}/{achievements.length}
            </button>
            {open && (
              <div
                id="secrets-panel"
                ref={panelRef}
                className="glass-panel toast-in absolute -right-12 mt-2 max-h-[calc(100dvh-6rem)] w-[min(20rem,calc(100vw-2rem))] overflow-auto rounded-[18px] p-4"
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
                <a href="#prize" onClick={() => setOpen(false)} className="lab-chip mt-4">
                  {unlocked.length === achievements.length ? "Claim player card" : "See the reward"}
                </a>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label="Sound"
            title={soundOn ? "Sound on" : "Sound off"}
            className="glass grid size-10 place-items-center rounded-full"
          >
            {soundOn ? <SpeakerHigh size={18} aria-hidden="true" /> : <SpeakerSlash size={18} aria-hidden="true" />}
          </button>
        </div>
      </nav>
    </header>
  );
}
