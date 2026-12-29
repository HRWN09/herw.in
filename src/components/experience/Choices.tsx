"use client";

import { useLayoutEffect, useRef } from "react";

/** Puts a tile behind the chosen button. Its front edge hurries and the back one follows, so it stretches like a drop (.flow in globals.css). */
export function flowTo(tile: HTMLElement, button: HTMLElement) {
  const row = tile.offsetParent as HTMLElement | null;
  if (!row) return;
  const left = button.offsetLeft;
  tile.dataset.to = left >= tile.offsetLeft ? "end" : "start";
  tile.style.left = `${left}px`;
  tile.style.right = `${row.clientWidth - left - button.offsetWidth}px`;
}

/** A few choices in one glass capsule. The coloured drop slides to the one you pick. */
export function Choices({ label, items, value, onPick }: { label: string; items: string[]; value: number; onPick: (i: number) => void }) {
  const tile = useRef<HTMLSpanElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  useLayoutEffect(() => {
    const t = tile.current;
    const b = buttons.current[value];
    if (!t || !b) return;
    const fit = () => flowTo(t, b);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    if (t.parentElement) ro.observe(t.parentElement);
    return () => ro.disconnect();
  }, [value]);
  return (
    <div role="group" aria-label={label} className="choices glass">
      <span ref={tile} aria-hidden="true" className="flow choices-tile" />
      {items.map((item, i) => (
        <button key={item} ref={(el) => void (buttons.current[i] = el)} type="button" aria-pressed={value === i} onClick={() => onPick(i)}>
          {item}
        </button>
      ))}
    </div>
  );
}
