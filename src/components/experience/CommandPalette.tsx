"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition, ViewTransition } from "react";
import {
  ArrowElbowDownLeft,
  ArrowUpRight,
  Briefcase,
  Code,
  Copy,
  Crosshair,
  EnvelopeSimple,
  FileText,
  FlagCheckered,
  GithubLogo,
  Graph,
  House,
  InstagramLogo,
  LinkedinLogo,
  MagnifyingGlass,
  Path,
  PawPrint,
  SpeakerHigh,
  SpeakerSlash,
  Trophy,
  Waves,
  X,
  type Icon,
} from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { profile } from "@/content/site";
import { Logo } from "@/components/Logo";
import { emit, emitThere, useExperience } from "./Experience";
import { createFluid, openerOf, openFrom, type Fluid } from "./fluid";

type Group = "Go to" | "Do" | "Open";
type Command = {
  id: string;
  group: Group;
  label: string;
  hint: string;
  keywords?: string;
  Icon: Icon;
  external?: boolean;
  /** Where it goes, for the ones that lead somewhere on this site. */
  to?: string;
  run?: () => void;
};

function open(url: string) {
  window.open(url, "_blank", "noopener");
}

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, soundOn, toggleSound, toast, play, unlocked, unlock } = useExperience();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [closing, setClosing] = useState(false);
  const [leaving, startLeaving] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const fluid = useRef<Fluid | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const listId = useId();

  const router = useRouter();
  const path = usePathname();

  const commands = useMemo<Command[]>(
    () => [
      { id: "top", group: "Go to", label: "Home", hint: "Me, my work and my links", keywords: "top hero chase hunter start", Icon: House, to: "/" },
      { id: "about", group: "Go to", label: "About Herwin", hint: "Who I am", keywords: "education bio", Icon: Briefcase, to: "/#about" },
      { id: "resume", group: "Go to", label: "Résumé", hint: "One page, ready to download", keywords: "resume cv hire intern internship freelance pdf", Icon: FileText, to: "/resume" },
      { id: "journey", group: "Go to", label: "Journey", hint: "From 2024 to now", keywords: "experience timeline education", Icon: Path, to: "/#journey" },
      { id: "work", group: "Go to", label: "Projects", hint: "Everything I've built", keywords: "work projects", Icon: Briefcase, to: "/#work" },
      { id: "kadalcast", group: "Go to", label: "KadalCast", hint: "The sea, 28 days ahead", keywords: "kadal ocean heatwave forecast project ml", Icon: Waves, to: "/kadalcast" },
      { id: "neuropath", group: "Go to", label: "NeuroPath", hint: "A search that learned where to look", keywords: "project search heuristic ml", Icon: Graph, to: "/neuropath" },
      { id: "vetdiagno", group: "Go to", label: "VetDiagno", hint: "431 animals, three models", keywords: "project animals ml", Icon: PawPrint, to: "/vetdiagno" },
      { id: "skills", group: "Go to", label: "Skills", hint: "What I work with", keywords: "about stack graph tools", Icon: Graph, to: "/#skills" },
      { id: "lab", group: "Go to", label: "Lab", hint: "Four algorithms, one maze", keywords: "race algorithms game", Icon: FlagCheckered, to: "/lab" },
      { id: "reverse", group: "Go to", label: "Reverse Hunt", hint: "Catch the AI", keywords: "hunt game reverse lab", Icon: Crosshair, to: "/lab#reverse" },
      { id: "prize", group: "Go to", label: "After Dark", hint: "Your metal card for the six secrets", keywords: "prize reward score", Icon: Trophy, to: "/lab#prize" },
      { id: "activity", group: "Go to", label: "GitHub activity", hint: "Recent project pushes", keywords: "code commits", Icon: GithubLogo, to: "/lab#activity" },
      { id: "contact", group: "Go to", label: "Say hi", hint: "Write me a note", keywords: "contact hire email reach links message", Icon: EnvelopeSimple, to: "/contact" },
      {
        id: "copy-email",
        group: "Do",
        label: "Copy email",
        hint: profile.email,
        keywords: "hire contact mail",
        Icon: Copy,
        run: () => {
          void navigator.clipboard?.writeText(profile.email);
          play("copy");
          toast("Email copied", profile.email);
        },
      },
      {
        id: "race",
        group: "Do",
        label: "Race the algorithms",
        hint: "Jump to the lab and start",
        keywords: "lab game astar dijkstra",
        Icon: FlagCheckered,
        to: path === "/lab" ? "/lab#lab" : "/lab",
        run: () => {
          if (path === "/lab") window.setTimeout(() => emit("race"), 500);
          else emitThere("race");
        },
      },
      { id: "secrets", group: "Do", label: "Secrets found", hint: `${unlocked.length} of 6 so far`, keywords: "achievements trophies", Icon: Trophy, run: () => emit("open-secrets") },
      {
        id: "sound",
        group: "Do",
        label: soundOn ? "Turn sound off" : "Turn sound on",
        hint: soundOn ? "Sound is on" : "Sound is off",
        keywords: "audio mute",
        Icon: soundOn ? SpeakerSlash : SpeakerHigh,
        run: toggleSound,
      },
      { id: "linkedin", group: "Open", label: "LinkedIn", hint: "Work and experience", Icon: LinkedinLogo, external: true, run: () => open(profile.linkedin) },
      { id: "github", group: "Open", label: "GitHub", hint: profile.githubHandle, Icon: GithubLogo, external: true, run: () => open(profile.github) },
      { id: "instagram", group: "Open", label: "Instagram", hint: "The less serious side", Icon: InstagramLogo, external: true, run: () => open(profile.instagram) },
      { id: "leetcode", group: "Open", label: "LeetCode", hint: profile.leetcodeHandle, Icon: Code, external: true, run: () => open(profile.leetcode) },
    ],
    [soundOn, toggleSound, toast, play, unlocked.length, path],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.hint} ${c.keywords ?? ""} ${c.group}`.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    if (!paletteOpen) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Fresh palette each time it opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery("");
    setActive(0);
    setClosing(false);
    // On a phone, focusing the field would throw the keyboard over the list.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    requestAnimationFrame(() => (touch ? dialogRef : inputRef).current?.focus({ preventScroll: true }));
    return () => {
      document.body.style.overflow = prevOverflow;
      returnFocus.current?.focus?.({ preventScroll: true });
    };
  }, [paletteOpen]);

  // The menu button turns into the menu, so while it is open the button itself is gone.
  useLayoutEffect(() => {
    if (!paletteOpen || !dialogRef.current) return;
    const panel = createFluid(dialogRef.current);
    const button = openerOf("menu");
    fluid.current = panel;
    opener.current = button;
    panel.open(button);
    if (button) button.style.opacity = "0";
    return () => {
      panel.stop();
      if (button) button.style.opacity = "";
    };
  }, [paletteOpen]);

  // Fewer results make a smaller menu.
  useLayoutEffect(() => fluid.current?.reshape(), [results.length]);

  // On phones no link to the other pages is on screen, so get them ready while the menu is being read.
  useEffect(() => {
    if (paletteOpen) for (const c of commands) if (c.to && !c.to.includes("#")) router.prefetch(c.to);
  }, [paletteOpen, commands, router]);

  // Keep the active row in view while moving with the keyboard.
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!paletteOpen) return null;

  /** It flows back into its button first, then it's gone. */
  const close = (then?: () => void) => {
    if (closing || leaving) return;
    setClosing(true);
    if (opener.current) opener.current.style.opacity = "";
    fluid.current?.close(opener.current, () => {
      setPaletteOpen(false);
      then?.();
    });
  };
  const runAt = (i: number) => {
    const cmd = results[i];
    if (!cmd || closing || leaving) return;
    const { to, run } = cmd;
    if (to && to.split("#")[0] !== path) {
      // Another page: it opens out of the menu, which stays until that page is here.
      openFrom(to.includes("#") ? null : dialogRef.current);
      run?.();
      startLeaving(() => {
        router.push(to);
        setPaletteOpen(false);
      });
    } else if (to || cmd.id === "secrets") {
      close(() => {
        run?.();
        if (to) router.push(to);
      });
    } else {
      run?.();
      close();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const n = results.length;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (n ? (i + 1) % n : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (n ? (i - 1 + n) % n : 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(Math.max(0, n - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runAt(active);
    } else if (e.key === "Tab") {
      // Focus stays in the input; the list is driven by the arrow keys.
      e.preventDefault();
    }
  };

  let lastGroup = "";

  return (
    <ViewTransition exit="menu-out" default="none">
      <div data-closing={closing || undefined} className="bar-veil fixed inset-0 z-50 flex items-start justify-center bg-[#05070a]/45" onMouseDown={() => close()}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label="Command bar"
          aria-busy={leaving}
          tabIndex={-1}
          className="bar relative flex w-full max-w-xl flex-col rounded-[22px] outline-none"
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={onKeyDown}
        >
          <div data-shell="" className="glass-panel absolute inset-0 rounded-[22px]" />
          <div data-fill="" className="relative flex min-h-0 flex-col rounded-[22px] [clip-path:inset(0_round_22px)]">
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <Logo className="w-16 shrink-0 max-sm:w-14" />
          <label className="glass flex h-12 flex-1 items-center gap-2.5 rounded-full px-4 focus-within:ring-2 focus-within:ring-pen/60">
            <MagnifyingGlass size={18} aria-hidden="true" className="text-ink-soft" />
            <input
              ref={inputRef}
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
              aria-label="Type a command"
              placeholder="Where to?"
              value={query}
              onChange={(e) => {
                if (e.target.value.trim().toLowerCase() === profile.githubHandle.toLowerCase()) {
                  unlock("secret");
                  emit("secret");
                  close();
                  return;
                }
                setQuery(e.target.value);
                setActive(0);
              }}
              className="h-full w-full bg-transparent text-base outline-none placeholder:text-ink-soft"
            />
          </label>
          <button
            type="button"
            onClick={() => close()}
            className="glass grid h-9 shrink-0 place-items-center rounded-full px-3 text-xs font-semibold text-ink-soft pointer-coarse:size-12 pointer-coarse:px-0"
            aria-label="Close command bar"
          >
            <span className="pointer-coarse:hidden">Esc</span>
            <X size={18} aria-hidden="true" className="hidden pointer-coarse:block" />
          </button>
        </div>

        <ul id={listId} ref={listRef} role="listbox" aria-label="Commands" className="flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
          {results.length === 0 && (
            <li className="px-4 py-10 text-center text-ink-soft">
              Nothing matches &ldquo;{query}&rdquo;. Try &ldquo;email&rdquo; or &ldquo;race&rdquo;.
            </li>
          )}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            const on = i === active;
            return (
              <li key={c.id} role="presentation" className="bar-row" style={{ "--n": Math.min(i, 9) } as React.CSSProperties}>
                {header && <p className="px-3 pt-3 pb-1.5 text-xs font-semibold text-ink-soft">{header}</p>}
                <div
                  id={`${listId}-${c.id}`}
                  role="option"
                  aria-selected={on}
                  onMouseMove={() => setActive(i)}
                  onClick={() => runAt(i)}
                  className={`relative flex min-h-14 cursor-pointer items-center gap-3 rounded-[14px] px-3 transition-colors ${
                    on ? (leaving ? "animate-pulse bg-ink/15" : "bg-ink/[0.07]") : ""
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-1/2 left-0 h-6 w-[3px] -translate-y-1/2 rounded-full bg-signal transition-opacity ${on ? "opacity-100" : "opacity-0"}`}
                  />
                  <span className={`grid size-9 shrink-0 place-items-center rounded-[11px] ${on ? "glass text-pen-ink" : "text-ink-soft"}`}>
                    <c.Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.label}</span>
                    <span className="block truncate text-sm text-ink-soft">{c.hint}</span>
                  </span>
                  {c.external ? (
                    <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-ink-soft" />
                  ) : (
                    on && <ArrowElbowDownLeft size={16} aria-hidden="true" className="shrink-0 text-ink-soft" />
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-ink/10 px-5 py-3 text-xs text-ink-soft max-sm:hidden">
          <span>
            <kbd className="rounded border border-ink/15 px-1">↑</kbd> <kbd className="rounded border border-ink/15 px-1">↓</kbd> to move
          </span>
          <span>
            <kbd className="rounded border border-ink/15 px-1">Enter</kbd> to open
          </span>
          <span className="ml-auto">
            Press <kbd className="rounded border border-ink/15 px-1">/</kbd> anywhere
          </span>
        </div>
          </div>
        </div>
      </div>
    </ViewTransition>
  );
}
