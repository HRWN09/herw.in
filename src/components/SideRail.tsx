"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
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
import { createFluid, openerOf, type Fluid } from "@/components/experience/fluid";
import { Swap } from "@/components/experience/Swap";
import { HunterFace } from "./HunterFace";
import { Logo } from "./Logo";

const ICONS: Record<string, Icon> = { "/": House, "/kadalcast": Waves, "/neuropath": Graph, "/vetdiagno": PawPrint, "/lab": FlagCheckered, "/resume": FileText };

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
  const panelRef = useRef<HTMLDivElement>(null);
  const fluid = useRef<Fluid | null>(null);
  const active = pages.findIndex((p) => p.href === path);
  // The tile's edge in front moves first, so it has to know which way it's going.
  const [tile, setTile] = useState({ at: Math.max(0, active), to: "end" });
  if (active >= 0 && active !== tile.at) setTile({ at: active, to: active > tile.at ? "end" : "start" });

  useSeekEvent("open-secrets", () => setOpen(true));

  // The list of secrets runs out of the trophy button like a drop, and back into it.
  useLayoutEffect(() => {
    if (!panelRef.current || (!open && !fluid.current)) return;
    fluid.current ??= createFluid(panelRef.current);
    const button = openerOf("secrets");
    if (open) fluid.current.open(button);
    else fluid.current.close(button, () => {});
  }, [open]);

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
    "data-opens": "secrets",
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
      <Swap on={unlocked.length}>
        {unlocked.length}/{achievements.length}
      </Swap>
    </>
  );

  return (
    <header ref={rootRef} className="site-rail">
      {/* Computers */}
      <nav aria-label="Main" className="rail glass-panel lit">
        <Link href="/" aria-label="Hrwn09, home" className="rail-logo">
          <Logo className="w-full" />
        </Link>
        <ul className="relative">
          <li
            aria-hidden="true"
            data-to={tile.to}
            className="flow rail-tile"
            style={{ top: `${(tile.at / pages.length) * 100}%`, bottom: `${((pages.length - 1 - tile.at) / pages.length) * 100}%`, opacity: active < 0 ? 0 : 1 }}
          />
          {pages.map((p) => {
            const Glyph = ICONS[p.href] as Icon | undefined; // the contact page has the hunter instead
            const on = p.href === path;
            return (
              <li key={p.href} className="relative">
                <Link href={p.href} aria-current={on ? "page" : undefined} className={`rail-item ${on ? "text-paper" : "text-ink-soft hover:text-ink"}`}>
                  {Glyph ? <Glyph size={22} weight={on ? "fill" : "regular"} aria-hidden="true" /> : <HunterFace />}
                  {p.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto">
          <button type="button" data-opens="menu" onClick={() => setPaletteOpen(true)} className="rail-item text-ink-soft hover:text-ink" aria-label="Search and commands" title="Search (press /)">
            <MagnifyingGlass size={21} aria-hidden="true" />
            <span aria-hidden="true">Search</span>
          </button>
          <button {...secrets} className="rail-item tabular-nums text-ink-soft hover:text-ink" title="Secrets found">
            <Trophy size={21} aria-hidden="true" className={unlocked.length ? "text-signal-ink" : ""} />
            <span>{score}</span>
          </button>
          <button type="button" onClick={toggleSound} aria-pressed={soundOn} aria-label="Sound" title={soundOn ? "Sound on" : "Sound off"} className="rail-item text-ink-soft hover:text-ink">
            <Swap on={soundOn}>
              <Sound size={21} aria-hidden="true" />
            </Swap>
          </button>
        </div>
      </nav>

      {/* Phones and small tablets */}
      <nav aria-label="Main" className="topbar">
        <Link href="/" aria-label="Hrwn09, home" className="glass pointer-events-auto inline-flex min-h-11 items-center rounded-full px-4">
          <Logo className="w-16 shrink-0" />
          <Swap on={active}>
            {active > 0 && <span className="font-display ml-2.5 border-l border-ink/20 pl-2.5 text-[0.8125rem] font-light tracking-[0.02em] uppercase max-[400px]:hidden">{pages[active].label}</span>}
          </Swap>
        </Link>
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button {...secrets} className="glass inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold tabular-nums">
            <Trophy size={16} aria-hidden="true" className={unlocked.length ? "text-signal-ink" : ""} />
            {score}
          </button>
          <button type="button" data-opens="menu" onClick={() => setPaletteOpen(true)} className="glass inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold">
            Menu
          </button>
        </div>
      </nav>

      <div ref={panelRef} id="secrets-panel" data-secrets data-open={open || undefined} inert={!open} className="secrets-panel">
        <div data-shell="" className="glass-panel absolute inset-0 rounded-[1.4rem]" />
        <div data-fill="" className="secrets-fill">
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
          <Link href="/lab#prize" onClick={() => setOpen(false)} className="lab-chip glass mt-4">
            {unlocked.length === achievements.length ? "Get your gold card" : "See the reward"}
          </Link>
        </div>
      </div>
    </header>
  );
}
