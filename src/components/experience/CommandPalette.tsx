"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowSquareOut,
  Briefcase,
  ChartBar,
  Code,
  EnvelopeSimple,
  GithubLogo,
  Graph,
  InstagramLogo,
  LinkedinLogo,
  Copy,
  Crosshair,
  FlagCheckered,
  MagnifyingGlass,
  SpeakerHigh,
  SpeakerSlash,
  Trophy,
  type Icon,
} from "@phosphor-icons/react";
import { profile } from "@/content/site";
import { emit, useExperience } from "./Experience";

type Command = {
  id: string;
  group: "Go to" | "Do" | "Open";
  label: string;
  keywords?: string;
  Icon: Icon;
  run: () => void;
};

function go(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, soundOn, toggleSound, toast, play } = useExperience();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const listId = useId();

  const commands = useMemo<Command[]>(
    () => [
      { id: "top", group: "Go to", label: "The hunter", keywords: "top home hero chase", Icon: Crosshair, run: () => go("top") },
      { id: "work", group: "Go to", label: "Work", keywords: "projects neuropath vetdiagno", Icon: Briefcase, run: () => go("work") },
      { id: "lab", group: "Go to", label: "Lab", keywords: "race algorithms game", Icon: FlagCheckered, run: () => go("lab") },
      { id: "skills", group: "Go to", label: "Skills", keywords: "about stack graph", Icon: Graph, run: () => go("skills") },
      { id: "practice", group: "Go to", label: "DSA practice", keywords: "leetcode stats", Icon: ChartBar, run: () => go("practice") },
      { id: "contact", group: "Go to", label: "Contact", keywords: "hire email reach", Icon: EnvelopeSimple, run: () => go("contact") },
      {
        id: "copy-email",
        group: "Do",
        label: `Copy email (${profile.email})`,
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
        keywords: "lab game astar dijkstra",
        Icon: FlagCheckered,
        run: () => {
          go("lab");
          window.setTimeout(() => emit("race"), 500);
        },
      },
      { id: "secrets", group: "Do", label: "Show secrets found", keywords: "achievements trophies", Icon: Trophy, run: () => emit("open-secrets") },
      {
        id: "sound",
        group: "Do",
        label: soundOn ? "Turn sound off" : "Turn sound on",
        keywords: "audio mute",
        Icon: soundOn ? SpeakerSlash : SpeakerHigh,
        run: toggleSound,
      },
      { id: "github", group: "Open", label: "GitHub", Icon: GithubLogo, run: () => window.open(profile.github, "_blank", "noopener") },
      { id: "linkedin", group: "Open", label: "LinkedIn", Icon: LinkedinLogo, run: () => window.open(profile.linkedin, "_blank", "noopener") },
      { id: "instagram", group: "Open", label: "Instagram", Icon: InstagramLogo, run: () => window.open(profile.instagram, "_blank", "noopener") },
      { id: "leetcode", group: "Open", label: "LeetCode", Icon: Code, run: () => window.open(profile.leetcode, "_blank", "noopener") },
    ],
    [soundOn, toggleSound, toast, play],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => `${c.label} ${c.keywords ?? ""} ${c.group}`.toLowerCase().includes(q));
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
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.body.style.overflow = prevOverflow;
      returnFocus.current?.focus?.();
    };
  }, [paletteOpen]);

  if (!paletteOpen) return null;

  const close = () => setPaletteOpen(false);
  const runAt = (i: number) => {
    const cmd = results[i];
    if (!cmd) return;
    close();
    cmd.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (results.length ? (i + 1) % results.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(Math.max(0, results.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runAt(active);
    } else if (e.key === "Tab") {
      // Keep focus inside the dialog; the list is driven by the arrow keys.
      e.preventDefault();
    }
  };

  let lastGroup = "";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command bar"
        className="toast-in w-full max-w-lg overflow-hidden rounded-[14px] border border-grid bg-sheet shadow-[0_24px_60px_-20px_rgb(14_26_43/0.45)]"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-grid px-4">
          <MagnifyingGlass size={18} aria-hidden="true" className="text-ink-soft" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${listId}-${results[active].id}` : undefined}
            aria-label="Type a command"
            placeholder="Type a command"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-ink-soft focus-visible:shadow-[inset_0_-2px_0_var(--pen)]"
          />
          <kbd className="rounded-md border border-grid px-1.5 py-0.5 text-xs text-ink-soft">Esc</kbd>
        </div>

        <ul id={listId} role="listbox" aria-label="Commands" className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-3 py-6 text-center text-ink-soft">
              Nothing matches &ldquo;{query}&rdquo;. Try &ldquo;email&rdquo; or &ldquo;race&rdquo;.
            </li>
          )}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {header && <p className="px-3 pt-3 pb-1 text-sm text-ink-soft">{header}</p>}
                <div
                  id={`${listId}-${c.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => runAt(i)}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 ${
                    i === active ? "bg-pen/12 text-ink" : "text-ink"
                  }`}
                >
                  <c.Icon size={18} aria-hidden="true" className={i === active ? "text-pen-ink" : "text-ink-soft"} />
                  <span>{c.label}</span>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-grid px-4 py-2.5 text-sm text-ink-soft">
          <span>
            <kbd className="rounded border border-grid px-1">↑</kbd> <kbd className="rounded border border-grid px-1">↓</kbd> to move
          </span>
          <span>
            <kbd className="rounded border border-grid px-1">Enter</kbd> to run
          </span>
        </div>
      </div>
    </div>
  );
}
