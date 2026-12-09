/**
 * The Hrwn09 mark: a tile with an A* route turning twice and ending at the
 * orange hunter. The route and tile pick up the page's ink colors, so the mark
 * works on light paper, the dark theme and over the night hero.
 */
export function LogoMark({ className = "", tone = "auto" }: { className?: string; tone?: "auto" | "night" }) {
  const tile = tone === "night" ? "#eef2f7" : "var(--ink)";
  const route = tone === "night" ? "#0b0f14" : "var(--paper)";
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="9" fill={tile} />
      <path
        d="M7.5 23.5h6v-8h6v-6h3.5"
        fill="none"
        stroke={route}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="0.1 0"
      />
      <circle cx="7.5" cy="23.5" r="2.2" fill={route} />
      <circle cx="24" cy="9.5" r="3.6" fill="#ff6a3d" />
    </svg>
  );
}

export function Logo({ tone = "auto" }: { tone?: "auto" | "night" }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="size-8 shrink-0" tone={tone} />
      <span className="font-display text-[15px] font-light tracking-[0.06em] uppercase max-[440px]:hidden">Hrwn09</span>
    </span>
  );
}
