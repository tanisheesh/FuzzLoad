import type { Metadata } from "next";

export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://fuzzload.tanisheesh.in").replace(/\/$/, "");
export const GITHUB_URL = "https://github.com/tanisheesh/FuzzLoad";

// A page that sets its own openGraph object loses the image inherited from app/opengraph-image.tsx.
const SOCIAL_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "FuzzLoad: adaptive load balancing with ANFIS and genetic programming",
};

/** Page metadata with its own canonical URL and matching social text. */
export function pageMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "en_US", siteName: "FuzzLoad", url: path, title, description, images: [SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image", creator: "@tanisheeshh", title, description, images: [SOCIAL_IMAGE] },
  };
}
