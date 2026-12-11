import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GAME_SEO_CONTENT, SITE_NAME } from "@/lib/seo";

const seo = GAME_SEO_CONTENT.hub;

export const metadata: Metadata = {
  title: seo.title,
  description: seo.description,
  keywords: seo.keywords,
  alternates: { canonical: seo.canonicalPath },
  openGraph: {
    title: seo.title,
    description: seo.description,
    siteName: SITE_NAME,
    type: "website",
    url: seo.canonicalPath,
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title: seo.title, description: seo.description },
};

export default function GamesLayout({ children }: { children: ReactNode }) {
  return children;
}
