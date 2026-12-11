import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import {
  TRIVIA_CATEGORY_PAGES,
  getTriviaCategoryCount,
  getTriviaCategorySamples,
  getTriviaCategorySeo,
} from "@/lib/programmatic-seo";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import JsonLd, { breadcrumbJsonLd, faqJsonLd } from "@/components/seo/JsonLd";

export function generateStaticParams() {
  return TRIVIA_CATEGORY_PAGES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const seo = getTriviaCategorySeo(category);
  if (!seo) return {};

  const canonical = `/games/trivia/${seo.slug}`;
  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    alternates: { canonical },
    openGraph: {
      title: seo.title,
      description: seo.description,
      siteName: SITE_NAME,
      type: "website",
      url: canonical,
      locale: "en_NG",
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description },
  };
}

export default async function TriviaCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const seo = getTriviaCategorySeo(category);
  if (!seo) notFound();

  const totalInCategory = getTriviaCategoryCount(seo.category);
  const samples = getTriviaCategorySamples(seo.category, 4);
  const otherCategories = TRIVIA_CATEGORY_PAGES.filter((c) => c.slug !== seo.slug);

  const quizSchema = {
    "@context": "https://schema.org",
    "@type": "Quiz",
    name: seo.name,
    description: seo.description,
    url: `${SITE_URL}/games/trivia/${seo.slug}`,
    about: { "@type": "Thing", name: seo.category },
    hasPart: samples.map((q) => ({
      "@type": "Question",
      name: q.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: `${q.options[q.answer]}${q.explanation ? ` — ${q.explanation}` : ""}`,
      },
    })),
  };

  return (
    <div className="min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto pb-20">
      <JsonLd data={quizSchema} />
      <JsonLd data={faqJsonLd(seo.faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Smart Games", path: "/games" },
          { name: "Naija Trivia", path: "/games/trivia" },
          { name: seo.category, path: `/games/trivia/${seo.slug}` },
        ])}
      />

      {/* Back link */}
      <div className="mb-6">
        <Link
          href="/games/trivia"
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: "var(--olive)" }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Naija Trivia
        </Link>
      </div>

      {/* Hero */}
      <header className="mb-10 space-y-4">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--olive)" }}
        >
          {seo.category} Deck · {totalInCategory} Curated Questions
        </p>
        <h1
          className="font-serif text-3xl sm:text-5xl font-normal tracking-[-0.02em] leading-tight"
          style={{ color: "var(--text)" }}
        >
          {seo.heading}
        </h1>
        <p
          className="text-sm sm:text-base leading-relaxed max-w-2xl"
          style={{ color: "var(--text-dim)" }}
        >
          {seo.intro}
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/games/trivia"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: "var(--terra)" }}
          >
            Play Full Timed Quiz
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
            Explore All Smart Games
          </Link>
        </div>
      </header>

      {/* Interactive Sample Questions (SSR HTML + Zero-JS Reveal) */}
      <section aria-labelledby="sample-questions-heading" className="space-y-4">
        <div className="flex items-baseline justify-between border-b pb-2" style={{ borderColor: "var(--border-dim)" }}>
          <h2
            id="sample-questions-heading"
            className="font-serif text-2xl font-normal"
            style={{ color: "var(--text)" }}
          >
            Sample Questions &amp; Explanations
          </h2>
          <span className="text-xs font-mono" style={{ color: "var(--olive)" }}>
            Showing {samples.length} of {totalInCategory}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {samples.map((q, index) => (
            <article
              key={q.id}
              className="rounded-2xl p-5 border flex flex-col justify-between gap-4"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border-dim)",
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-semibold" style={{ color: "var(--olive)" }}>
                    Q{String(index + 1).padStart(2, "0")}
                  </span>
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                    style={{
                      borderColor: "var(--border-dim)",
                      color: "var(--text-dim)",
                      background: "var(--bg-base)",
                    }}
                  >
                    {q.difficulty}
                  </span>
                </div>

                <h3
                  className="font-serif text-base sm:text-lg font-semibold leading-snug"
                  style={{ color: "var(--text)" }}
                >
                  {q.question}
                </h3>

                <ol className="space-y-1.5 text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
                  {q.options.map((opt, optIdx) => (
                    <li
                      key={opt}
                      className="px-3 py-1.5 rounded-lg border"
                      style={{
                        background: "var(--bg-base)",
                        borderColor: "var(--border-dim)",
                      }}
                    >
                      <span className="font-mono text-[11px] mr-2" style={{ color: "var(--olive)" }}>
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      {opt}
                    </li>
                  ))}
                </ol>
              </div>

              <details
                className="group rounded-xl border px-3.5 py-2.5"
                style={{
                  background: "var(--bg-base)",
                  borderColor: "var(--border-dim)",
                }}
              >
                <summary
                  className="flex items-center justify-between gap-2 cursor-pointer list-none text-xs font-semibold select-none"
                  style={{ color: "var(--olive)" }}
                >
                  <span>Reveal Answer &amp; Explanation</span>
                  <ChevronDown
                    size={14}
                    className="shrink-0 transition-transform duration-150 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="pt-2.5 mt-2 border-t space-y-1 text-xs leading-relaxed" style={{ borderColor: "var(--border-dim)" }}>
                  <p className="font-semibold" style={{ color: "var(--text)" }}>
                    Answer: {q.options[q.answer]}
                  </p>
                  {q.explanation && (
                    <p style={{ color: "var(--text-dim)" }}>{q.explanation}</p>
                  )}
                </div>
              </details>
            </article>
          ))}
        </div>
      </section>

      {/* Mid-page CTA */}
      <div
        className="mt-10 rounded-2xl p-6 sm:p-8 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          background: "var(--bg-card)",
          borderColor: "var(--border-dim)",
        }}
      >
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-normal" style={{ color: "var(--text)" }}>
            Ready for the real timer?
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
            Play all {totalInCategory} {seo.category} questions (plus 1,000+ across every category), track your streak, and send a 1v1 challenge link.
          </p>
        </div>
        <Link
          href="/games/trivia"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white shrink-0 transition-opacity hover:opacity-90"
          style={{ background: "var(--terra)" }}
        >
          Start Timed Quiz
        </Link>
      </div>

      {/* FAQ */}
      <section className="mt-12 space-y-4">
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
          {seo.faq.map((item) => (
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

      {/* Other Trivia Categories */}
      <section className="mt-12 space-y-3">
        <h2
          className="text-xs font-semibold uppercase tracking-[0.12em]"
          style={{ color: "var(--olive)" }}
        >
          More Trivia Categories
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {otherCategories.map((cat) => (
            <Link
              key={cat.slug}
              href={`/games/trivia/${cat.slug}`}
              className="group flex items-start justify-between gap-3 rounded-xl p-4 border transition-colors hover:border-[var(--olive)]"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border-dim)",
              }}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold group-hover:underline" style={{ color: "var(--text)" }}>
                  {cat.name}
                </p>
                <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                  {getTriviaCategoryCount(cat.category)} curated questions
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
