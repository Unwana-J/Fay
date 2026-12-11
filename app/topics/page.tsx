import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TOPIC_BANK } from "@/lib/topics";
import { getAllTopicCategoryPages } from "@/lib/programmatic-seo";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import JsonLd, { breadcrumbJsonLd } from "@/components/seo/JsonLd";

const totalTopics = TOPIC_BANK.length;

const title = `Feynman Technique & Public Speaking Topics (${totalTopics}+ Prompts) · Fey`;
const description = `Browse ${totalTopics}+ curated Feynman Technique and 90-second speaking prompts across AI, economics, philosophy, product management, science, history, and more. Practise explaining ideas clearly on Fey.`;

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    "Feynman Technique topics",
    "public speaking practice topics",
    "90 second speech topics",
    "critical thinking prompts",
    "topics to explain out loud",
    "daily learning topics",
    "intellectual growth",
  ],
  alternates: { canonical: "/topics" },
  openGraph: {
    title,
    description,
    siteName: SITE_NAME,
    type: "website",
    url: "/topics",
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title, description },
};

export default function TopicsDirectoryPage() {
  const categories = getAllTopicCategoryPages();

  const listSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Feynman Technique & Public Speaking Topic Categories",
    numberOfItems: categories.length,
    itemListElement: categories.map((cat, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${cat.category} Speaking & Learning Topics`,
      url: `${SITE_URL}/topics/${cat.slug}`,
    })),
  };

  return (
    <div className="min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto pb-20">
      <JsonLd data={listSchema} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Topics", path: "/topics" },
        ])}
      />

      <header className="mb-10 space-y-4">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--olive)" }}
        >
          Feynman Technique Topic Library
        </p>
        <h1
          className="font-serif text-3xl sm:text-5xl font-normal tracking-[-0.02em] leading-tight"
          style={{ color: "var(--text)" }}
        >
          {totalTopics}+ Topics to Research &amp; Explain Out Loud
        </h1>
        <p
          className="text-sm sm:text-base leading-relaxed max-w-2xl"
          style={{ color: "var(--text-dim)" }}
        >
          Pick any subject below to explore curated Novice, Scholar, and Expert prompts designed for the Feynman Technique. Research a prompt for a few focused minutes, then explain it clearly in 90 seconds on Fey.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/discover"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: "var(--terra)" }}
          >
            Start Daily Speaking Session
          </Link>
          <Link
            href="/games"
            className="inline-flex items-center justify-center px-4 py-3 rounded-xl text-sm font-semibold border transition-colors hover:border-[var(--olive)]"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-dim)",
              color: "var(--text)",
            }}
          >
            Play Smart Games
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <Link
            key={cat.slug}
            href={`/topics/${cat.slug}`}
            className="group rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-colors hover:border-[var(--olive)]"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-dim)",
            }}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold" style={{ color: "var(--olive)" }}>
                  {cat.count} prompts
                </span>
                <ArrowUpRight
                  size={15}
                  className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  style={{ color: "var(--olive)" }}
                  aria-hidden="true"
                />
              </div>
              <h2
                className="font-serif text-xl font-semibold group-hover:underline"
                style={{ color: "var(--text)" }}
              >
                {cat.category}
              </h2>
              <p className="text-xs leading-relaxed line-clamp-2" style={{ color: "var(--text-dim)" }}>
                {cat.topics[0]?.text}
              </p>
            </div>
            <p className="text-[11px] font-semibold" style={{ color: "var(--olive)" }}>
              Browse Novice, Scholar &amp; Expert prompts
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
