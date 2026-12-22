"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const MOVED: Record<string, string> = {
  "#kadalcast": "/kadalcast",
  "#neuropath": "/neuropath",
  "#vetdiagno": "/vetdiagno",
  "#lab": "/lab",
  "#reverse": "/lab#reverse",
  "#prize": "/lab#prize",
  "#practice": "/lab#practice",
  "#activity": "/lab#activity",
};

/** The site used to be one page. Links to its old sections still work. */
export function OldLinks() {
  const router = useRouter();
  useEffect(() => {
    const to = MOVED[window.location.hash];
    if (to) router.replace(to);
  }, [router]);
  return null;
}
