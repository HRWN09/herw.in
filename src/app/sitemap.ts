import type { MetadataRoute } from "next";
import { pages, site } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [...pages.map((p) => p.href), "/kadalcast/phone"].map((path) => ({ url: site + (path === "/" ? "" : path) }));
}
