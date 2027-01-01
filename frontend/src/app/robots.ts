import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  // Google needs the OpenAPI file to render /api-docs.
  const access = { allow: ["/", "/api/openapi.json"], disallow: ["/api/"] };
  return {
    rules: [
      { userAgent: "*", ...access },
      { userAgent: AI_CRAWLERS, ...access },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
