"use client";

import { useState } from "react";
import { Check, Copy } from "@phosphor-icons/react";
import { profile } from "@/content/site";
import { useExperience } from "./Experience";
import { Swap } from "./Swap";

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
      className="glass-signal inline-flex min-h-12 items-center rounded-full px-6 font-semibold"
    >
      <Swap on={copied}>
        {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
        {copied ? "Copied" : "Copy email"}
      </Swap>
    </button>
  );
}
