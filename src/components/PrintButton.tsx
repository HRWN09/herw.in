"use client";

import { Printer } from "@phosphor-icons/react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="glass inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold">
      <Printer size={19} aria-hidden="true" />
      Print
    </button>
  );
}
