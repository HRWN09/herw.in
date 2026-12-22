"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { achievements } from "@/content/site";
import { useExperience, emit } from "./experience/Experience";
import { textCells } from "@/lib/pixelFont";

function drawCard(canvas: HTMLCanvasElement, name: string, score: number) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const sky = c.createLinearGradient(0, 0, 1200, 740);
  sky.addColorStop(0, "#0a1423");
  sky.addColorStop(0.55, "#21113e");
  sky.addColorStop(1, "#061920");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1200, 740);
  c.strokeStyle = "#9b7eff24";
  c.lineWidth = 2;
  c.beginPath();
  for (let x = -1200; x <= 2400; x += 105) {
    c.moveTo(600 + (x - 600) / 5, 365);
    c.lineTo(x, 740);
  }
  for (let i = 0; i < 13; i++) {
    c.moveTo(0, 365 + 2.8 * i * i);
    c.lineTo(1200, 365 + 2.8 * i * i);
  }
  c.stroke();
  c.strokeStyle = "#c4d6ff52";
  c.strokeRect(22, 22, 1156, 696);
  c.font = "bold 25px monospace";
  c.fillStyle = "#85f9ff";
  c.fillText("HERW.IN   /   AFTER DARK", 70, 93);
  c.fillText("06 / 06 SECRETS", 900, 93);
  c.shadowColor = "#8247ff";
  c.shadowBlur = 22;
  for (const [x,y] of textCells("HRWN09", 0, 0)) {
    c.fillStyle = y < 3 ? "#9af9ff" : y === 3 ? "#e9ddff" : "#d290ff";
    c.fillRect(77 + x * 30, 147 + y * 30, 25, 25);
  }
  c.shadowBlur = 0;
  for (let i = 0; i < 6; i++) {
    c.fillStyle = "#ff8559";
    c.fillRect(72 + i * 35, 430, 24, 6);
  }
  c.font = "bold 70px sans-serif";
  c.fillStyle = "white";
  c.fillText(name.trim() || "Anonymous hunter", 70, 535, 1050);
  c.font = "bold 26px monospace";
  c.fillStyle = "#bcd5ff";
  c.fillText("REVERSE HUNT   /   PERSONAL BEST", 72, 650);
  c.fillStyle = "#8ffaff";
  c.textAlign = "right";
  c.fillText(score + " PTS", 1128, 650);
  c.textAlign = "left";
}

export function Prize({ score }: { score: number }) {
  const { unlocked, neon, setNeon, toast } = useExperience();
  const ready = achievements.every(a => unlocked.includes(a.id));
  const router = useRouter();
  const [name, setName] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ready && canvas.current) drawCard(canvas.current, name, score);
  }, [ready, name, score]);

  function download() {
    canvas.current?.toBlob(blob => {
      if (!blob) return toast("Card unavailable", "Try another browser.");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "herwin-after-dark.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }, "image/png");
  }

  return (
    <div id="prize" className="mt-14 scroll-mt-24 border-t border-grid pt-8">
      {!ready ? (
        <button onClick={() => emit("open-secrets")} className="flex w-full flex-wrap items-center justify-between gap-4 text-left">
          <span><strong>After Dark · {unlocked.length}/6</strong>
            <span className="mt-1 block text-ink-soft">Find all six secrets to unlock the neon city and your player card.</span>
          </span>
          <span className="lab-chip">View clues</span>
        </button>
      ) : (
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="font-mono text-sm tracking-widest text-cyan-200">06 / 06 · UNLOCKED</p>
            <h3 className="my-3 font-display text-3xl uppercase">After Dark</h3>
            <p className="text-ink-soft">You found every secret. Your best Reverse Hunt score goes on the card.</p>
            <label className="mt-6 block text-sm">Player name
              <input type="text" name="nickname" autoComplete="nickname" placeholder="Anonymous hunter" maxLength={28}
                value={name} onChange={e => setName(e.target.value)}
                className="mt-2 block w-full max-w-sm rounded-xl border border-grid bg-paper px-4 py-3 text-base" />
            </label>
            <div className="mt-5 flex flex-wrap gap-3">
              <button className="glass-signal rounded-full px-5 py-3 font-semibold" onClick={download}>Download PNG</button>
              <button className="lab-chip" onClick={() => { setNeon(true); router.push("/"); }}>
                {neon ? "Visit neon city" : "Enter neon city"}
              </button>
            </div>
          </div>
          <canvas width="1200" height="740" ref={canvas} role="img" className="w-full rounded-2xl"
            aria-label={"After Dark card for " + (name.trim() || "Anonymous hunter") + ", six secrets, " + score + " points"} />
        </div>
      )}
    </div>
  );
}
