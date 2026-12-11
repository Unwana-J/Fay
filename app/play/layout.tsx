import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GAME_SEO_CONTENT, SITE_NAME } from "@/lib/seo";
import JsonLd, { breadcrumbJsonLd, faqJsonLd, gameJsonLd } from "@/components/seo/JsonLd";

const seo = GAME_SEO_CONTENT.articulate;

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

export default function PlayLayout({ children }: { children: ReactNode }) {
  const gameSchema = gameJsonLd("articulate");
  return (
    <>
      {gameSchema && <JsonLd data={gameSchema} />}
      <JsonLd data={faqJsonLd(seo.faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Smart Games", path: "/games" },
          { name: seo.breadcrumbName, path: seo.canonicalPath },
        ])}
      />
      {children}
    </>
  );
}
