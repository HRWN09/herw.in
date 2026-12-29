"use client";

import { useState } from "react";

const steps = [
  ["Intake", "A fictional case", "A dog’s owner reports low energy and reduced appetite. The form also accepts structured observations."],
  ["Review", "From notes to fields", "Gemini extracts symptom labels from the description. In this example the labels are lethargy and appetite loss."],
  ["Model", "Three votes", "Random Forest, Extra Trees and Gradient Boosting combine their predictions. The explanation layer translates the result into plain language."],
];

export function VetWalkthrough() {
  const [step, setStep] = useState(0);
  return <div className="chamfer border border-grid bg-sheet p-5">
    <p className="mb-4 text-sm text-ink-soft">A sample walkthrough, not clinical advice</p>
    <div className="flex flex-wrap gap-2">
      {steps.map(([label], i) => <button key={label} type="button" className="lab-chip glass" aria-pressed={step === i} onClick={() => setStep(i)}>{label}</button>)}
    </div>
    <div aria-live="polite" className="mt-5">
      <strong>{steps[step][1]}</strong>
      <p className="mt-2 leading-relaxed text-ink-soft">{steps[step][2]}</p>
    </div>
  </div>;
}
