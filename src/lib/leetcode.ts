import { cacheLife } from "next/cache";

export type HeatCell = { date: string; count: number } | null;

export type LeetCodeStats =
  | {
      ok: true;
      checked: string;
      solved: { all: number; easy: number; medium: number; hard: number };
      activeDays: number;
      submissionsLastYear: number;
      // 53 columns (weeks, oldest first), 7 rows each (Sunday first). null = future day.
      weeks: HeatCell[][];
    }
  | { ok: false };

const QUERY = `query profile($u: String!) {
  matchedUser(username: $u) {
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    userCalendar { totalActiveDays submissionCalendar }
  }
}`;

const DAY = 86_400_000;

/**
 * Public LeetCode stats for one user, cached for about an hour.
 * Failures return { ok: false } instead of throwing, so the page can show
 * a friendly message and a link rather than an error.
 */
export async function getLeetCodeStats(username: string): Promise<LeetCodeStats> {
  "use cache";
  cacheLife("hours");

  try {
    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: `https://leetcode.com/u/${username}/`,
        "User-Agent": "Mozilla/5.0 (compatible; herw.in portfolio)",
      },
      body: JSON.stringify({ query: QUERY, variables: { u: username } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false };

    const json = await res.json();
    const user = json?.data?.matchedUser;
    if (!user?.userCalendar?.submissionCalendar) return { ok: false };

    const byDifficulty = Object.fromEntries(
      (user.submitStatsGlobal?.acSubmissionNum ?? []).map(
        (d: { difficulty: string; count: number }) => [d.difficulty, d.count],
      ),
    ) as Record<string, number>;

    if (!["All", "Easy", "Medium", "Hard"].every(k => Number.isInteger(byDifficulty[k]) && byDifficulty[k] >= 0) ||
        byDifficulty.All !== byDifficulty.Easy + byDifficulty.Medium + byDifficulty.Hard) {
      return { ok: false };
    }

    const calendar: Record<string, number> = JSON.parse(
      user.userCalendar?.submissionCalendar || "{}",
    );
    // LeetCode keys are unix seconds at UTC midnight.
    const counts = new Map<number, number>();
    for (const [secs, n] of Object.entries(calendar)) {
      if (!Number.isFinite(Number(secs)) || !Number.isInteger(n) || n < 0) return { ok: false };
      counts.set(Math.floor((Number(secs) * 1000) / DAY), n);
    }

    const now = new Date();
    const todayDay = Math.floor(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / DAY,
    );
    const weekday = new Date(todayDay * DAY).getUTCDay();
    const firstDay = todayDay - weekday - 52 * 7;

    const weeks: HeatCell[][] = [];
    let submissionsLastYear = 0;
    for (let w = 0; w < 53; w++) {
      const col: HeatCell[] = [];
      for (let d = 0; d < 7; d++) {
        const day = firstDay + w * 7 + d;
        if (day > todayDay) {
          col.push(null);
          continue;
        }
        const count = counts.get(day) ?? 0;
        submissionsLastYear += count;
        col.push({ date: new Date(day * DAY).toISOString().slice(0, 10), count });
      }
      weeks.push(col);
    }

    return {
      ok: true,
      checked: now.toISOString(),
      solved: {
        all: byDifficulty.All ?? 0,
        easy: byDifficulty.Easy ?? 0,
        medium: byDifficulty.Medium ?? 0,
        hard: byDifficulty.Hard ?? 0,
      },
      activeDays: user.userCalendar?.totalActiveDays ?? 0,
      submissionsLastYear,
      weeks,
    };
  } catch {
    return { ok: false };
  }
}
