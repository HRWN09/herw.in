"use client";

import { useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";
import { profile } from "@/content/site";
import { useExperience } from "./Experience";

export function CopyEmail() {
  const { toast, play } = useExperience();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      play("copy");
      toast("Email copied", "Paste it into any mail app");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (old browser or no permission): fall back to opening the mail app.
      window.location.href = `mailto:${profile.email}`;
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex min-h-12 min-w-40 items-center justify-center gap-2 rounded-full bg-signal px-6 font-semibold text-on-signal transition-transform active:scale-[0.97]"
    >
      {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
      {copied ? "Copied" : "Copy email"}
    </button>
  );
}
