// Tiny UI sounds synthesized with Web Audio: no files to download.
// Off by default; the visitor turns them on from the nav or the command bar.

export type SoundName = "tick" | "caught" | "unlock" | "finish" | "copy";

let ctx: AudioContext | null = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain = 0.08, slideTo?: number) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playSound(name: SoundName) {
  try {
    switch (name) {
      case "tick":
        tone(1320, 0, 0.05, "triangle", 0.05);
        break;
      case "copy":
        tone(880, 0, 0.07, "triangle", 0.06);
        tone(1320, 0.06, 0.09, "triangle", 0.05);
        break;
      case "caught":
        tone(520, 0, 0.18, "square", 0.05, 180);
        tone(260, 0.05, 0.22, "triangle", 0.06, 120);
        break;
      case "finish":
        tone(660, 0, 0.08, "triangle", 0.06);
        tone(990, 0.08, 0.12, "triangle", 0.06);
        break;
      case "unlock":
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.16, "triangle", 0.06));
        break;
    }
  } catch {
    // Audio can fail on locked-down browsers; sound is decoration, so ignore.
  }
}
