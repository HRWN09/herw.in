import { Suspense } from "react";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { practiceFocus, profile } from "@/content/site";
import { getLeetCodeStats, type HeatCell } from "@/lib/leetcode";

function level(count: number) {
  if (count === 0) return "bg-surface-2";
  if (count <= 2) return "bg-accent/30";
  if (count <= 5) return "bg-accent/55";
  if (count <= 10) return "bg-accent/80";
  return "bg-accent";
}

// Phones show the most recent 26 weeks so the squares stay readable.
const MOBILE_WEEKS = 26;

function Heatmap({ weeks }: { weeks: HeatCell[][] }) {
  const firstMobileWeek = weeks.length - MOBILE_WEEKS;
  return (
    <div
      aria-hidden="true"
      className="grid grid-flow-col grid-cols-[repeat(26,minmax(0,1fr))] grid-rows-7 gap-1 sm:grid-cols-[repeat(53,minmax(0,1fr))]"
    >
      {weeks.flatMap((week, w) =>
        week.map((day, d) => {
          const hideOnPhone = w < firstMobileWeek ? "max-sm:hidden" : "";
          return day ? (
            <span
              key={`${w}-${d}`}
              title={`${day.count} submission${day.count === 1 ? "" : "s"} on ${day.date}`}
              className={`aspect-square rounded-xs ${level(day.count)} ${hideOnPhone}`}
            />
          ) : (
            <span key={`${w}-${d}`} className={hideOnPhone} />
          );
        }),
      )}
    </div>
  );
}

function ProfileLink() {
  return (
    <a
      href={profile.leetcode}
      className="group inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-fg underline-offset-4 hover:underline"
    >
      My LeetCode profile
      <ArrowUpRight
        size={18}
       
        aria-hidden="true"
        className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
      />
    </a>
  );
}

async function Stats() {
  const stats = await getLeetCodeStats(profile.leetcodeHandle);

  if (!stats.ok) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8">
        <p className="text-lg">LeetCode isn&apos;t answering right now, so the live numbers can&apos;t load.</p>
        <p className="mt-2 text-muted">They usually come back within the hour.</p>
        <div className="mt-6">
          <ProfileLink />
        </div>
      </div>
    );
  }

  const { solved } = stats;
  const split = [
    { label: "Easy", value: solved.easy, tone: "bg-muted/30" },
    { label: "Medium", value: solved.medium, tone: "bg-muted/55" },
    { label: "Hard", value: solved.hard, tone: "bg-muted/80" },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:grid-rows-[auto_auto]">
      <div className="reveal flex flex-col justify-between rounded-2xl border border-line bg-surface p-7 lg:row-span-2">
        <div>
          <p className="font-mono text-6xl font-medium tracking-tight sm:text-7xl">{solved.all}</p>
          <p className="mt-2 text-muted">problems solved on LeetCode</p>
        </div>
        <div className="mt-10">
          <div className="flex h-2 gap-1" aria-hidden="true">
            {split.map((s) => (
              <span
                key={s.label}
                className={`rounded-full ${s.tone}`}
                style={{ flexGrow: Math.max(s.value, 1) }}
              />
            ))}
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {split.map((s) => (
              <div key={s.label}>
                <dt className="text-sm text-muted">{s.label}</dt>
                <dd className="font-mono text-xl">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="reveal rounded-2xl border border-line bg-surface p-7 lg:col-span-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-medium">
            <span className="sm:hidden">Last 6 months</span>
            <span className="max-sm:hidden">Last 12 months</span>
          </h3>
          <p className="text-sm text-muted">
            {stats.submissionsLastYear} submissions in the past year
          </p>
        </div>
        <div
          className="mt-6"
          role="img"
          aria-label={`LeetCode activity heatmap: ${stats.submissionsLastYear} submissions on ${stats.activeDays} days in the last 12 months.`}
        >
          <Heatmap weeks={stats.weeks} />
        </div>
      </div>

      <div className="reveal flex flex-col gap-6 rounded-2xl border border-line bg-surface p-7 sm:flex-row sm:items-center sm:justify-between lg:col-span-2">
        <div>
          <h3 className="font-medium">Practising now</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {practiceFocus.map((t) => (
              <li key={t} className="rounded-md bg-surface-2 px-3 py-1.5 text-sm">
                {t}
              </li>
            ))}
          </ul>
        </div>
        <ProfileLink />
      </div>
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3" aria-busy="true" aria-label="Loading LeetCode stats">
      <div className="h-72 motion-safe:animate-pulse rounded-2xl bg-surface lg:row-span-2" />
      <div className="h-40 motion-safe:animate-pulse rounded-2xl bg-surface lg:col-span-2" />
      <div className="h-28 motion-safe:animate-pulse rounded-2xl bg-surface lg:col-span-2" />
    </div>
  );
}

export function Practice() {
  return (
    <section
      id="practice"
      aria-labelledby="practice-title"
      className="scroll-mt-16 border-y border-line bg-surface/40 py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="practice-title" className="reveal text-3xl font-medium tracking-tight sm:text-4xl">
          DSA practice
        </h2>
        <p className="reveal mt-4 max-w-[55ch] text-lg leading-relaxed text-muted">
          Working through the core patterns in Python. These numbers come live from LeetCode.
        </p>
        <div className="mt-12">
          <Suspense fallback={<StatsSkeleton />}>
            <Stats />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
