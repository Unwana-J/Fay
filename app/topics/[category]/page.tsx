import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import {
  getAllTopicCategoryPages,
  getTopicCategoryPage,
} from "@/lib/programmatic-seo";
import { DIFFICULTIES } from "@/lib/topics";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import JsonLd, { breadcrumbJsonLd, faqJsonLd } from "@/components/seo/JsonLd";

export function generateStaticParams() {
  return getAllTopicCategoryPages().map((cat) => ({ category: cat.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const page = getTopicCategoryPage(category);
  if (!page) return {};

  const title = `${page.category} Speaking & Feynman Technique Topics (${page.count} Prompts) · Fey`;
  const description = `Explore ${page.count} curated ${page.category} questions and speaking prompts across Novice, Scholar, and Expert levels. Practise explaining ${page.category} concepts clearly in 90 seconds on Fey.`;
  const canonical = `/topics/${page.slug}`;

  return {
    title,
    description,
    keywords: [
      `${page.category} speaking topics`,
      `${page.category} Feynman Technique`,
      `${page.category} concepts to explain`,
      `learn ${page.category} daily`,
      "public speaking practice topics",
      "daily learning habit",
    ],
    alternates: { canonical },
    openGraph: {
      title,
      description,
      siteName: SITE_NAME,
      type: "website",
      url: canonical,
      locale: "en_NG",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TopicCategoryDetailPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const page = getTopicCategoryPage(category);
  if (!page) notFound();

  const allCategories = getAllTopicCategoryPages();
  const currentIdx = allCategories.findIndex((c) => c.slug === page.slug);
  const adjacentCategories = [
    ...allCategories.slice(currentIdx + 1, currentIdx + 4),
    ...allCategories.slice(0, Math.max(0, 3 - (allCategories.length - currentIdx - 1))),
  ].filter((c) => c.slug !== page.slug).slice(0, 3);

  const faq = [
    {
      q: `How do I use the Feynman Technique to learn ${page.category}?`,
      a: `Pick one ${page.category} prompt from this list, spend 5 to 10 minutes reading and writing concise notes, then record yourself explaining the core idea in 90 seconds using plain language. Anywhere you hesitate reveals a gap to tighten.`,
    },
    {
      q: `Are these ${page.category} prompts suitable for beginners and experts?`,
      a: `Yes. Every topic bank on Fey is organized into Novice (foundations), Scholar (applied mental models), and Expert (trade-offs and deeper debates) tiers.`,
    },
    {
      q: `Can I practise these ${page.category} topics with friends?`,
      a: `Yes. You can start a 3, 5, or 7-day Friend Classroom on Fey where everyone records a 90-second voice explanation before unlocking each other's takes.`,
    },
  ];

  const listSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${page.category} Speaking & Learning Prompts`,
    numberOfItems: page.count,
    itemListElement: page.topics.slice(0, 25).map((t, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: t.text,
      url: `${SITE_URL}/discover`,
    })),
  };

  return (
    <div className="min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto pb-20">
      <JsonLd data={listSchema} />
      <JsonLd data={faqJsonLd(faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Topics", path: "/topics" },
          { name: page.category, path: `/topics/${page.slug}` },
        ])}
      />

      {/* Back link */}
      <div className="mb-6">
        <Link
          href="/topics"
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: "var(--olive)" }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          All Topic Categories
        </Link>
      </div>

      {/* Hero */}
      <header className="mb-10 space-y-4">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--olive)" }}
        >
          {page.category} · {page.count} Curated Prompts
        </p>
        <h1
          className="font-serif text-3xl sm:text-5xl font-normal tracking-[-0.02em] leading-tight"
          style={{ color: "var(--text)" }}
        >
          {page.category} Speaking &amp; Feynman Technique Topics
        </h1>
        <p
          className="text-sm sm:text-base leading-relaxed max-w-2xl"
          style={{ color: "var(--text-dim)" }}
        >
          True understanding of {page.category} is proven when you can explain a concept clearly in 90 seconds without hiding behind jargon. Use these {page.count} prompts for daily voice practice, interview preparation, or a 7-day Friend Classroom.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/discover"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: "var(--terra)" }}
          >
            Practise on Fey Free
          </Link>
          <Link
            href="/classroom"
            className="inline-flex items-center justify-center px-4 py-3 rounded-xl text-sm font-semibold border transition-colors hover:border-[var(--olive)]"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-dim)",
              color: "var(--text)",
            }}
          >
            Start a Friend Classroom
          </Link>
        </div>
      </header>

      {/* Prompts grouped by Difficulty */}
      <div className="space-y-12">
        {DIFFICULTIES.map((difficulty) => {
          const items = page.topics.filter((t) => t.difficulty === difficulty);
          if (items.length === 0) return null;
          return (
            <section key={difficulty} className="space-y-4">
              <div
                className="flex items-baseline justify-between border-b pb-2"
                style={{ borderColor: "var(--border-dim)" }}
              >
                <h2 className="font-serif text-2xl font-normal" style={{ color: "var(--text)" }}>
                  {difficulty} Level
                </h2>
                <span className="text-xs font-mono" style={{ color: "var(--olive)" }}>
                  {items.length} {items.length === 1 ? "prompt" : "prompts"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {items.map((topic) => (
                  <article
                    key={topic.id}
                    className="rounded-2xl p-5 border flex flex-col justify-between gap-3"
                    style={{
                      background: "var(--bg-card)",
                      borderColor: "var(--border-dim)",
                    }}
                  >
                    <h3
                      className="font-serif text-base font-semibold leading-snug"
                      style={{ color: "var(--text)" }}
                    >
                      {topic.text}
                    </h3>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {topic.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-medium px-2 py-0.5 rounded-md border"
                            style={{
                              background: "var(--bg-base)",
                              borderColor: "var(--border-dim)",
                              color: "var(--text-dim)",
                            }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                      <Link
                        href="/discover"
                        className="inline-flex items-center gap-1 text-xs font-semibold shrink-0 hover:underline"
                        style={{ color: "var(--terra)" }}
                      >
                        Explain
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* FAQ */}
      <section className="mt-14 pt-10 border-t space-y-4" style={{ borderColor: "var(--border-dim)" }}>
        <h2 className="font-serif text-2xl font-normal" style={{ color: "var(--text)" }}>
          Frequently Asked Questions
        </h2>
        <div
          className="divide-y rounded-2xl border overflow-hidden"
          style={{
            background: "var(--bg-card)",
            borderColor: "var(--border-dim)",
          }}
        >
          {faq.map((item) => (
            <details key={item.q} className="group">
              <summary
                className="flex items-center justify-between gap-4 px-5 py-4 cursor-pointer list-none text-sm font-semibold select-none"
                style={{ color: "var(--text)" }}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={16}
                  className="shrink-0 transition-transform duration-150 group-open:rotate-180"
                  style={{ color: "var(--text-dim)" }}
                  aria-hidden="true"
                />
              </summary>
              <div className="px-5 pb-4 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* Adjacent Categories */}
      <section className="mt-12 space-y-3">
        <h2
          className="text-xs font-semibold uppercase tracking-[0.12em]"
          style={{ color: "var(--olive)" }}
        >
          Explore Adjacent Disciplines
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {adjacentCategories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/topics/${cat.slug}`}
              className="group flex items-start justify-between gap-3 rounded-xl p-4 border transition-colors hover:border-[var(--olive)]"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border-dim)",
              }}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold group-hover:underline" style={{ color: "var(--text)" }}>
                  {cat.category}
                </p>
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  {cat.count} curated prompts
                </p>
              </div>
              <ArrowUpRight
                size={15}
                className="shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                style={{ color: "var(--olive)" }}
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
