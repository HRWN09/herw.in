"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowUpRight, Copy, EnvelopeSimple, GoogleLogo, PaperPlaneTilt } from "@phosphor-icons/react";
import { useExperience } from "@/components/experience/Experience";
import { Title } from "@/components/Title";
import { profile } from "@/content/site";
import type { Phase } from "./scene";
import { Reshape } from "@/components/experience/Reshape";
import { Swap } from "@/components/experience/Swap";

type Maze = { write: (t: string) => void; send: () => void; edit: () => void; post: () => void; dispose: () => void };
type App = "Gmail" | "your mail app" | "copy" | "direct";

/**
 * Write a note, and its letters become a maze the hunter has to cross to reach the envelope.
 * With `direct`, the site posts the note itself; otherwise the visitor's own mail app does.
 */
export function Messenger({ as, direct }: { as: "h1" | "h2"; direct: boolean }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const firstRef = useRef<HTMLAnchorElement>(null);
  const replyRef = useRef<HTMLInputElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  const back = useRef(false); // returning to the box, so give it the keyboard
  const maze = useRef<Maze | null>(null);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("write");
  const [app, setApp] = useState<App>("Gmail");
  const [blocked, setBlocked] = useState(false);
  const [reply, setReply] = useState(""); // where to answer
  const [trap, setTrap] = useState("");
  const [posting, setPosting] = useState(false);
  const [own, setOwn] = useState(!direct); // use the visitor's own mail app
  const [trouble, setTrouble] = useState("");
  const replyId = useId();
  const fieldId = useId(); // hidden pages stay mounted, so a fixed id could exist twice
  const { play } = useExperience();
  const live = useRef({ text, play });

  useEffect(() => {
    live.current = { text, play };
  });

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    let gone = false;
    let seen = false;
    const near = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        import("./scene")
          .then(({ createMaze }) => {
            if (gone) return;
            const room = () => {
              const s = stage.getBoundingClientRect();
              const r = roomRef.current!.getBoundingClientRect();
              return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
            };
            maze.current = createMaze(section, stage, canvas, { room, onPhase: setPhase, play: (s) => live.current.play(s) }, live.current.text);
          })
          .catch(() => {}); // the form works without the scene
      },
      { rootMargin: "60% 0px" },
    );
    near.observe(section);
    const inView = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.6 });
    inView.observe(section);
    // Just start typing: no need to click the box first.
    const onKey = (e: KeyboardEvent) => {
      const busy = document.activeElement && document.activeElement !== document.body;
      if (!seen || busy || e.key.length !== 1 || e.key === "/" || e.key === " " || e.ctrlKey || e.metaKey || e.altKey) return;
      fieldRef.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey);
    return () => {
      gone = true;
      near.disconnect();
      inView.disconnect();
      window.removeEventListener("keydown", onKey);
      maze.current?.dispose();
      maze.current = null;
      setPhase("write");
    };
  }, []);

  useEffect(() => {
    // Each step swaps the buttons, so the keyboard has to be handed on.
    if (phase === "ready") (firstRef.current ?? replyRef.current)?.focus({ preventScroll: true });
    if ((phase === "post" || phase === "thanks") && document.activeElement === document.body) againRef.current?.focus({ preventScroll: true });
    if (phase === "write" && back.current) fieldRef.current?.focus({ preventScroll: true });
    if (phase === "write") back.current = false;
  }, [phase, own]);

  const write = (next: string) => {
    setText(next);
    maze.current?.write(next);
  };
  const send = () => {
    if (!text.trim() || phase !== "write") return;
    if (maze.current) maze.current.send();
    else setPhase("ready");
  };
  const posted = (to: App) => {
    setApp(to);
    if (maze.current) maze.current.post();
    else setPhase("thanks");
  };
  const postDirect = async () => {
    if (posting) return;
    setPosting(true);
    setTrouble("");
    let status = 0;
    try {
      const res = await fetch("/api/message", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, from: reply, website: trap }),
        signal: AbortSignal.timeout(12_000),
      });
      status = res.status;
    } catch {}
    setPosting(false);
    if (status === 200) return posted("direct");
    if (status === 400) return setTrouble("That email address doesn't look right. Check it and post again.");
    setTrouble(status === 429 ? "That's a lot of notes for one hour. Send this one from your own app." : "It didn't go through. Your note is safe: send it from your own app.");
    setOwn(true);
  };
  const again = () => {
    back.current = true;
    setBlocked(false);
    setOwn(!direct);
    setTrouble("");
    write("");
    setPhase("write");
  };
  const change = () => {
    back.current = true;
    setBlocked(false);
    setTrouble("");
    maze.current?.edit();
    setPhase("write");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      play("copy");
      posted("copy");
    } catch {
      setBlocked(true);
    }
  };

  const subject = encodeURIComponent("Hello from herw.in");
  const body = encodeURIComponent(text);
  const to = encodeURIComponent(profile.email);
  const writing = phase === "write" || phase === "run" || phase === "pack";
  const choice = "glass inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold";

  return (
    <div ref={sectionRef} className="messenger">
      <div ref={stageRef} aria-hidden="true" className="melt-y absolute inset-0">
        <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      </div>

      <div className="page relative grid items-end gap-x-14 gap-y-4 lg:grid-cols-[1.25fr_1fr]">
        <Title as={as} id="contact-title" lines={["Your move"]} className="font-display text-4xl leading-[1.05] tracking-[0.01em] uppercase sm:text-7xl" />
        <p className="max-w-[46ch] text-lg leading-relaxed text-ink-soft">
          Got an internship, or something you need built? Write to me. Your letters turn into a maze, and the orange light has to carry them through it to my inbox.
        </p>
      </div>

      <div className="page relative flex-1">
        <div ref={roomRef} className="absolute inset-y-4 right-[var(--page-r)] left-[var(--page-l)]" />
      </div>

      <div className="page relative">
        <Reshape inside=".messenger" on={writing ? "write" : phase === "ready" ? `ready ${own}` : phase} className="messenger-glass glass-panel">
        {writing ? (
          <form
            data-fresh=""
            className="messenger-bar"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor={fieldId} className="sr-only">
              Your message to Herwin
            </label>
            <textarea
              ref={fieldRef}
              id={fieldId}
              rows={1}
              value={text}
              readOnly={phase !== "write"}
              maxLength={1500}
              placeholder="Type here and watch the floor"
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send();
              }}
            />
            <button type="submit" disabled={!text.trim() || phase !== "write"} className="glass-signal inline-flex min-h-12 shrink-0 items-center gap-3 rounded-full py-1.5 pr-1.5 pl-6 font-semibold">
              <Swap on={phase === "write"}>{phase === "write" ? "Send it" : "On its way"}</Swap>
              <span className="grid size-9 place-items-center rounded-full bg-white text-[#0b0f14]">
                <ArrowUpRight size={18} aria-hidden="true" />
              </span>
            </button>
          </form>
        ) : (
          <div data-fresh="" className="messenger-bar messenger-done">
            {phase === "ready" && !own ? (
              <form
                className="messenger-reply"
                onSubmit={(e) => {
                  e.preventDefault();
                  postDirect();
                }}
              >
                <label htmlFor={replyId} className="text-lg font-semibold">
                  All packed. Where should I reply?
                </label>
                <input
                  ref={replyRef}
                  id={replyId}
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={reply}
                  placeholder="you@example.com"
                  aria-describedby={trouble ? `${replyId}-trouble` : undefined}
                  onChange={(e) => setReply(e.target.value)}
                />
                <input type="text" name="website" value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
                <button type="submit" disabled={posting} className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-semibold">
                  <PaperPlaneTilt size={18} weight="fill" aria-hidden="true" />
                  <Swap on={posting}>{posting ? "Posting" : "Post it"}</Swap>
                </button>
                <span className="messenger-other">
                  <button type="button" onClick={() => setOwn(true)}>
                    Use my own mail app
                  </button>
                  <button type="button" onClick={change}>
                    Change it
                  </button>
                </span>
                {trouble && (
                  <p id={`${replyId}-trouble`} role="alert" className="basis-full pb-1 text-signal-ink">
                    {trouble}
                  </p>
                )}
              </form>
            ) : phase === "ready" ? (
              <>
                <p role={trouble ? "alert" : undefined} className="max-w-[44ch] text-lg font-semibold">{blocked ? "Copying is blocked here. Pick an app instead." : trouble || "All packed. What should post it?"}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <a ref={firstRef} href={`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`} target="_blank" rel="noopener noreferrer" onClick={() => posted("Gmail")} className={choice}>
                    <GoogleLogo size={18} weight="bold" aria-hidden="true" />
                    Gmail
                  </a>
                  <a href={`mailto:${profile.email}?subject=${subject}&body=${body}`} onClick={() => posted("your mail app")} className={choice}>
                    <EnvelopeSimple size={18} aria-hidden="true" />
                    Mail app
                  </a>
                  <button type="button" onClick={copy} className={choice}>
                    <Copy size={18} aria-hidden="true" />
                    Copy it
                  </button>
                  <button type="button" onClick={change} className="min-h-12 px-3 font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                    Change it
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-lg">
                  {app === "direct" ? (
                    <>
                      <span className="font-semibold">Posted.</span> It&apos;s on its way to my inbox. I&apos;ll reply to {reply}.
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">Last step:</span> {app === "copy" ? `it's copied, so paste it into an email to ${profile.email}.` : `press send in ${app}, and it's on its way to me.`}
                    </>
                  )}
                </p>
                <button ref={againRef} type="button" onClick={again} className={choice}>
                  Write another
                </button>
              </>
            )}
          </div>
        )}
        </Reshape>
        <p role="status" className="sr-only">
          {phase === "run" ? "Your message is on its way." : phase === "ready" ? "Your message is packed." : ""}
        </p>
      </div>
    </div>
  );
}
