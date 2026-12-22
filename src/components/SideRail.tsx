"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  EnvelopeSimple,
  FlagCheckered,
  Graph,
  House,
  MagnifyingGlass,
  PawPrint,
  SpeakerHigh,
  SpeakerSlash,
  Trophy,
  Waves,
  type Icon,
} from "@phosphor-icons/react";
import { achievements, pages } from "@/content/site";
import { useExperience, useSeekEvent } from "@/components/experience/Experience";
import { LogoMark } from "./Logo";

const ICONS: Record<string, Icon> = { "/": House, "/kadalcast": Waves, "/neuropath": Graph, "/vetdiagno": PawPrint, "/lab": FlagCheckered };

/**
 * The menu. A glass rail down the left side on computers, a slim bar across the
 * top on phones. It stays put while pages change; a light tile marks the page you're on.
 */
export function SideRail() {
  const path = usePathname();
  const { unlocked, soundOn, toggleSound, setPaletteOpen } = useExperience();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const active = pages.findIndex((p) => p.href === path);

  useSeekEvent("open-secrets", () => setOpen(true));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      openerRef.current?.focus();
    };
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-secrets]")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const secrets = {
    type: "button" as const,
    "data-secrets": true,
    "aria-expanded": open,
    "aria-controls": "secrets-panel",
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      openerRef.current = e.currentTarget;
      setOpen((o) => !o);
    },
  };
  const Sound = soundOn ? SpeakerHigh : SpeakerSlash;
  const score = (
    <>
      <span className="sr-only">Secrets found:</span>
      {unlocked.length}/{achievements.length}
    </>
  );

  return (
    <header ref={rootRef} className="site-rail">
      {/* Computers */}
      <nav aria-label="Main" className="rail glass-panel">
        <Link href="/" aria-label="Hrwn09, home" className="rail-logo">
          <LogoMark className="size-9" />
        </Link>
        <ul className="relative">
          <li
            aria-hidden="true"
            className="rail-tile"
            style={{ transform: `translateY(${Math.max(0, active) * 100}%)`, opacity: active < 0 ? 0 : 1 }}
          />
          {pages.map((p) => {
            const Glyph = ICONS[p.href];
            const on = p.href === path;
            return (
              <li key={p.href} className="relative">
                <Link href={p.href} aria-current={on ? "page" : undefined} className={`rail-item ${on ? "text-paper" : "text-ink-soft hover:text-ink"}`}>
                  <Glyph size={22} weight={on ? "fill" : "regular"} aria-hidden="true" />
                  {p.label}
                </Link>
              </li>
            );
          })}
          <li>
            <Link href="/#contact" className="rail-item text-ink-soft hover:text-ink">
              <EnvelopeSimple size={22} aria-hidden="true" />
              Contact
            </Link>
          </li>
        </ul>
        <div className="mt-auto">
          <button type="button" onClick={() => setPaletteOpen(true)} className="rail-item text-ink-soft hover:text-ink" aria-label="Search and commands" title="Search (press /)">
            <MagnifyingGlass size={21} aria-hidden="true" />
            <span aria-hidden="true">Search</span>
          </button>
          <button {...secrets} className="rail-item tabular-nums text-ink-soft hover:text-ink" title="Secrets found">
            <Trophy size={21} aria-hidden="true" className={unlocked.length ? "text-signal-ink" : ""} />
            <span>{score}</span>
          </button>
          <button type="button" onClick={toggleSound} aria-pressed={soundOn} aria-label="Sound" title={soundOn ? "Sound on" : "Sound off"} className="rail-item text-ink-soft hover:text-ink">
            <Sound size={21} aria-hidden="true" />
          </button>
        </div>
      </nav>

      {/* Phones and small tablets */}
      <nav aria-label="Main" className="topbar">
        <Link href="/" aria-label="Hrwn09, home" className="glass pointer-events-auto inline-flex min-h-11 items-center gap-2.5 rounded-full py-1 pr-4 pl-1.5">
          <LogoMark className="size-8 shrink-0" />
          <span className="font-display text-sm font-light tracking-[0.06em] uppercase">{active > 0 ? pages[active].label : "Hrwn09"}</span>
        </Link>
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button {...secrets} className="glass inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold tabular-nums">
            <Trophy size={16} aria-hidden="true" className={unlocked.length ? "text-signal-ink" : ""} />
            {score}
          </button>
          <button type="button" onClick={() => setPaletteOpen(true)} className="glass inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold">
            Menu
          </button>
        </div>
      </nav>

      {open && (
        <div id="secrets-panel" data-secrets className="secrets-panel glass-panel toast-in">
          <p className="font-bold">Secrets found</p>
          <p className="text-sm text-ink-soft">They&apos;re hidden around the site. Progress is saved in this browser.</p>
          <ul className="mt-3 space-y-2">
            {achievements.map((a) => {
              const got = unlocked.includes(a.id);
              return (
                <li key={a.id} className="flex items-start gap-3">
                  <span aria-hidden="true" className={`mt-1 size-3.5 shrink-0 rounded-[4px] ${got ? "bg-pen" : "border border-ink/30"}`} />
                  <span>
                    <span className={got ? "font-semibold" : "text-ink-soft"}>{got ? a.title : "Locked"}</span>
                    <span className="block text-sm text-ink-soft">{a.hint}</span>
                    <span className="sr-only">{got ? "(found)" : "(not found yet)"}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <Link href="/lab#prize" onClick={() => setOpen(false)} className="lab-chip mt-4">
            {unlocked.length === achievements.length ? "Claim player card" : "See the reward"}
          </Link>
        </div>
      )}
    </header>
  );
}
