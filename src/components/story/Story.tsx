"use client";

import { useEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import type { StoryUi } from "./blocks";

export type StoryLabel = { name: string; className?: string };

/** Builds the scene. Returns its clean-up, or null when 3D isn't available. */
export type StoryLoader = (els: { section: HTMLElement; stage: HTMLElement; canvas: HTMLCanvasElement; ui: StoryUi; signal: AbortSignal }) => Promise<(() => void) | null | undefined>;

/**
 * A pinned 3D stage with copy scrolling over it. The scene is heavy, so it is
 * only fetched once the visitor gets close; `title` stays readable meanwhile.
 */
export function Story(props: {
  id: string;
  labels: StoryLabel[];
  load: StoryLoader;
  still: StaticImageData;
  stillAlt: string;
  /** The opening words, over the first scene. */
  title: ReactNode;
  open?: string;
  children: ReactNode;
}) {
  const { id, labels, still, stillAlt, title, open, children } = props;
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLElement | null)[]>([]);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const loadRef = useRef(props.load);
  const [state, setState] = useState<"idle" | "ready" | "off">("idle");

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const abort = new AbortController();
    let dispose: (() => void) | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const ui = { labels: labelRefs.current, readout: readoutRef.current, veil: veilRef.current, intro: introRef.current };
        loadRef
          .current({ section, stage, canvas, ui, signal: abort.signal })
          .then((d) => {
            if (abort.signal.aborted) return d?.();
            if (d) dispose = d;
            setState(d ? "ready" : "off");
          })
          .catch(() => !abort.signal.aborted && setState("off"));
      },
      { rootMargin: "120% 0px" },
    );
    io.observe(section);
    return () => {
      abort.abort();
      io.disconnect();
      dispose?.();
    };
  }, []);

  return (
    <article ref={sectionRef} id={id} aria-labelledby={`${id}-title`} data-state={state} className="story">
      <div
        ref={stageRef}
        className={`story-stage transition-opacity duration-700 ${state === "ready" ? "opacity-100" : "opacity-0"}`}
        aria-hidden="true"
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full" />
        <div ref={veilRef} className="story-veil" />
        {labels.map((l, i) => (
          <span
            key={l.name}
            ref={(el) => void (labelRefs.current[i] = el)}
            className={`pointer-events-none absolute top-0 left-0 whitespace-nowrap opacity-0 [text-shadow:0_0_8px_var(--paper),0_0_3px_var(--paper)] ${l.className ?? "text-sm text-ink"}`}
          >
            {l.name}
          </span>
        ))}
        <span
          ref={readoutRef}
          className="glass-panel pointer-events-none absolute top-0 left-0 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap tabular-nums opacity-0"
        />
      </div>

      {state === "off" && (
        <Image src={still} alt={stillAlt} sizes="100vw" className="mt-20 h-auto max-h-[60dvh] w-full object-contain pr-[var(--page-r)] pl-[var(--page-l)]" />
      )}

      <div className="story-copy">
        <div className="story-panel story-open" style={open ? ({ "--open": open } as React.CSSProperties) : undefined}>
          <div ref={introRef}>{title}</div>
        </div>
        {children}
      </div>
    </article>
  );
}

/** A panel that stays put while `len` of scroll goes by. */
export function Track({ len, gap, end = false, children }: { len: string; gap?: string; end?: boolean; children: ReactNode }) {
  return (
    <div className={`story-track ${end ? "story-end" : ""}`} style={{ "--len": len, ...(gap && { "--gap": gap }) } as React.CSSProperties}>
      <div className="story-panel">
        <div>{children}</div>
      </div>
    </div>
  );
}

/** The project's name and first line, over the opening scene. */
export function StoryTitle({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    <>
      <ViewTransition name={`title-${id}`} share="morph" default="none">
        <h1 id={`${id}-title`} className="font-display w-fit text-[2rem] leading-none font-extralight uppercase sm:text-6xl">
          {name}
        </h1>
      </ViewTransition>
      <p className="mt-5 max-w-[50ch] text-base leading-relaxed text-ink-soft sm:text-lg">{children}</p>
    </>
  );
}

export const storyHeading = "font-display text-2xl leading-tight font-light uppercase sm:text-4xl";
export const storyText = "mt-5 max-w-[42ch] text-base leading-relaxed text-ink-soft sm:text-lg";
