import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Real last-modified dates: update one only when that page's content changes.
const ROUTES: Array<{
  path: string;
  lastModified: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
}> = [
  { path: "/", lastModified: "2027-01-01", changeFrequency: "weekly", priority: 1 },
  { path: "/dashboard", lastModified: "2027-01-01", changeFrequency: "weekly", priority: 0.9 },
  { path: "/playground", lastModified: "2027-01-01", changeFrequency: "weekly", priority: 0.85 },
  { path: "/how-it-works", lastModified: "2027-01-01", changeFrequency: "monthly", priority: 0.8 },
  { path: "/api-docs", lastModified: "2027-01-01", changeFrequency: "monthly", priority: 0.6 },
  { path: "/privacy", lastModified: "2027-01-01", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", lastModified: "2027-01-01", changeFrequency: "yearly", priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map(({ path, ...route }) => ({ url: `${SITE_URL}${path === "/" ? "" : path}`, ...route }));
}
