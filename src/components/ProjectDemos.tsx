"use client";

import { useState } from "react";
import { neuropath } from "@/content/site";

// Recorded benchmark totals from the public NeuroPath results.
const runs = [
  { name: "Tiny", cost: 6, counts: [15, 12, 8] },
  { name: "Small", cost: 14, counts: [240, 188, 78] },
  { name: "Medium", cost: 15, counts: neuropath.result.bars.map(b => b.value) },
];

/** The real NeuroPath result, plotted like a bar chart on graph paper. */
export function ResultPlot() {
  const [index, select] = useState(2);
  const run = runs[index];
  const bars = neuropath.result.bars.map((bar, i) => ({ ...bar, value: run.counts[i] }));
  const title = index === 2 ? neuropath.result.title : "Nodes expanded · " + run.name;
  const saved = Math.round(100 * (1 - run.counts[2] / run.counts[0]));
  const note = "All three reached optimal cost " + run.cost + ".";
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <figure className="graph-paper chamfer border border-grid p-6">
      <figcaption className="font-bold">{title}</figcaption>
      <div className="my-5 flex flex-wrap gap-2" role="group" aria-label="Benchmark size">
        {runs.map((r,i) => <button className="lab-chip" key={r.name} aria-pressed={index === i} onClick={() => select(i)}>{r.name}</button>)}
      </div>
      <p aria-live="polite"><strong className="text-pen-ink">{saved}% fewer nodes</strong> with learned A* versus Dijkstra.</p>
      <ul className="mt-6 space-y-5">
        {bars.map((b) => (
          <li key={b.label}>
            <div className="flex items-baseline justify-between gap-4">
              <span className={b.highlight ? "font-semibold" : "text-ink-soft"}>{b.label}</span>
              <span className={`text-lg font-bold ${b.highlight ? "text-pen-ink" : ""}`}>{b.value}</span>
            </div>
            <div
              aria-hidden="true"
              className={`origin-left motion-safe:transition-transform mt-2 h-3 rounded-full ${b.highlight ? "bg-pen" : "bg-ink/25"}`}
              style={{ transform: `scaleX(${b.value / max})` }}
            />
          </li>
        ))}
      </ul>
      <p className="mt-5 text-ink-soft">{note}</p>
    </figure>
  );
}


const steps = [
  ["Intake", "A fictional case", "A dog’s owner reports low energy and reduced appetite. The form also accepts structured observations."],
  ["Review", "From notes to fields", "Gemini extracts symptom labels from the description. In this example the labels are lethargy and appetite loss."],
  ["Model", "Three votes", "Random Forest, Extra Trees and Gradient Boosting combine their predictions. The explanation layer translates the result into plain language."],
];

export function VetWalkthrough() {
  const [step, setStep] = useState(0);
  return <div className="chamfer border border-grid bg-sheet p-5">
    <p className="mb-4 text-sm text-ink-soft">Sample walkthrough · No clinical advice</p>
    <div className="flex flex-wrap gap-2">
      {steps.map(([label], i) => <button key={label} className="lab-chip" aria-pressed={step === i} onClick={() => setStep(i)}>{i+1} {label}</button>)}
    </div>
    <div aria-live="polite" className="mt-5">
      <strong>{steps[step][1]}</strong>
      <p className="mt-2 leading-relaxed text-ink-soft">{steps[step][2]}</p>
    </div>
  </div>;
}
