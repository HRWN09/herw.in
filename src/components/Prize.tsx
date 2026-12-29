"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowsClockwise, DownloadSimple } from "@phosphor-icons/react";
import { achievements } from "@/content/site";
import { Title } from "@/components/Title";
import { emit, useExperience } from "./experience/Experience";
import { drawFront, H, W, type CardInfo } from "./prize/face";
import type { createCard } from "./prize/card";

const fonts = () => {
  const css = getComputedStyle(document.documentElement);
  return { display: css.getPropertyValue("--font-lexend-peta") || "sans-serif", text: css.getPropertyValue("--font-geist") || "sans-serif" };
};

/** The reward for the six secrets: a metal card. Dark steel until they're all found, then gold. */
export function Prize({ score }: { score: number }) {
  const { unlocked, complete, toast } = useExperience();
  const [name, setName] = useState("");
  const [over, setOver] = useState(false);
  const [flat, setFlat] = useState(false); // no WebGL: the same face, drawn flat
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flatCanvas = useRef<HTMLCanvasElement>(null);
  const card = useRef<ReturnType<typeof createCard> | null>(null);
  const info: CardInfo = { name, score, found: unlocked, gold: complete };
  const live = useRef({ info, over });
  useEffect(() => {
    live.current = { info, over };
  });

  useEffect(() => {
    const el = stage.current;
    const surface = canvas.current;
    if (!el || !surface) return;
    let gone = false;
    // The card's code and textures wait until someone scrolls near it.
    const near = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        try {
          const f = fonts();
          const [{ createCard }] = await Promise.all([import("./prize/card"), document.fonts.load(`300 42px ${f.display}`), document.fonts.load(`500 60px ${f.text}`)]);
          if (gone) return;
          card.current = createCard(surface, el, live.current.info, f);
          card.current.turn(live.current.over);
        } catch {
          if (!gone) setFlat(true);
        }
      },
      { rootMargin: "50% 0px" },
    );
    near.observe(el);
    return () => {
      gone = true;
      near.disconnect();
      card.current?.dispose();
      card.current = null;
    };
  }, []);

  const found = unlocked.join();
  useEffect(() => {
    // Typing repaints the metal, so wait for a pause.
    const timer = window.setTimeout(() => {
      card.current?.set(live.current.info);
      const c = flat && flatCanvas.current?.getContext("2d");
      if (c) drawFront(c, "color", live.current.info, fonts());
    }, 120);
    return () => window.clearTimeout(timer);
  }, [name, score, found, complete, flat]);
  useEffect(() => card.current?.turn(over), [over]);

  function download() {
    const save = (blob: Blob | null) => {
      if (!blob) return toast("Card unavailable", "Try another browser.");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "herwin-after-dark.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    };
    if (card.current) card.current.picture(save);
    else if (flatCanvas.current) flatCanvas.current.toBlob(save, "image/png");
  }

  const left = achievements.length - unlocked.length;
  const label = `${complete ? "A gold and black" : "A brushed steel"} metal card for ${name.trim() || "Anonymous hunter"}: ${unlocked.length} of ${achievements.length} secrets, ${score} points in Reverse Hunt.`;

  return (
    <div id="prize" className="prize">
      <div ref={stage} className="prize-stage" data-gold={complete || undefined}>
        {flat ? (
          <canvas ref={flatCanvas} width={W} height={H} role="img" aria-label={label} className="prize-flat" />
        ) : (
          <canvas ref={canvas} role="img" aria-label={label} className="prize-canvas" />
        )}
      </div>
      <div>
        <Title as="h3" id="prize-title" lines={["After Dark"]} className="font-display text-[1.7rem] leading-[1.1] uppercase sm:text-4xl" />
        <p className="mt-5 max-w-[42ch] text-lg leading-relaxed text-ink-soft">
          {complete
            ? "You found all six secrets, so the card is yours. Put your name on it and keep it."
            : `${left === 6 ? "Six secrets are" : left === 1 ? "One secret is" : `${left} secrets are`} still hidden around this site. Find ${left === 1 ? "it" : "them all"} and this card turns gold, along with HRWN09 on the home page.`}
        </p>
        {complete && (
          <label className="mt-6 block max-w-sm font-semibold">
            Name on the card
            <input
              type="text"
              name="nickname"
              autoComplete="nickname"
              placeholder="Anonymous hunter"
              maxLength={28}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 block min-h-12 w-full rounded-full border border-grid bg-paper px-5 font-normal placeholder:text-ink-soft"
            />
          </label>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {complete ? (
            <button type="button" className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold" onClick={download}>
              <DownloadSimple size={19} weight="bold" aria-hidden="true" />
              Download card
            </button>
          ) : (
            <button type="button" className="glass-signal min-h-12 rounded-full px-5 font-semibold" onClick={() => emit("open-secrets")}>
              Show the clues
            </button>
          )}
          {!flat && (
            <button type="button" aria-pressed={over} className="glass inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold" onClick={() => setOver(!over)}>
              <ArrowsClockwise size={19} aria-hidden="true" className="spin-on" style={{ rotate: over ? "180deg" : "0deg" }} />
              Turn it over
            </button>
          )}
        </div>
        {complete && (
          <p className="mt-6">
            <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-pen-ink underline-offset-4 hover:underline">
              See HRWN09 in gold
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
