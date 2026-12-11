import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ChevronDown } from "lucide-react";
import { PODIUM_TOPICS } from "@/lib/podium-topics";
import { getPodiumTopicsGrouped } from "@/lib/programmatic-seo";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import JsonLd, { breadcrumbJsonLd, faqJsonLd } from "@/components/seo/JsonLd";

const totalTopics = PODIUM_TOPICS.length;

const title = `${totalTopics}+ Funny PowerPoint Party & Hot-Take Presentation Topics · Fey`;
const description = `Browse ${totalTopics}+ curated PowerPoint party topics, funny debate prompts, and spicy hot-take presentation ideas with talking points. Pick any prompt and generate a free 5-slide deck in seconds on The Podium.`;

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    "PowerPoint party topics",
    "funny PowerPoint presentation ideas",
    "hot take presentation topics",
    "PowerPoint night ideas for friends",
    "impromptu speech topics",
    "smart party games",
    "The Podium Fey",
  ],
  alternates: { canonical: "/podium/topics" },
  openGraph: {
    title,
    description,
    siteName: SITE_NAME,
    type: "website",
    url: "/podium/topics",
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title, description },
};

const PODIUM_TOPICS_FAQ = [
  {
    q: "What makes a great PowerPoint party topic?",
    a: "The best PowerPoint party topics are bold, slightly controversial, and easy for everyone in the room to have an opinion on—like everyday habits, pop culture, work culture, or hilarious conspiracy theories.",
  },
  {
    q: "How long should a PowerPoint night presentation be?",
    a: "Aim for 3 to 5 minutes and 5 punchy slides. Short decks keep the room laughing, give everyone a turn, and leave time for Q&A and friendly debate.",
  },
  {
    q: "Can I turn any of these topics into a slide deck automatically?",
    a: "Yes. Open The Podium on Fey, spin one of these topics (or enter your own), jot your angle, and AI builds a bold 5-slide presentation you can edit, add memes to, and present live for free.",
  },
];

export default function PodiumTopicsPage() {
  const groups = getPodiumTopicsGrouped();

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "PowerPoint Party & Hot-Take Presentation Topics",
    numberOfItems: PODIUM_TOPICS.length,
    itemListElement: PODIUM_TOPICS.slice(0, 30).map((t, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: t.text,
      description: `${t.subtitle} — ${t.seedBullets.join("; ")}`,
      url: `${SITE_URL}/podium`,
    })),
  };

  return (
    <div className="min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto pb-20">
      <JsonLd data={itemListSchema} />
      <JsonLd data={faqJsonLd(PODIUM_TOPICS_FAQ)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Smart Games", path: "/games" },
          { name: "The Podium", path: "/podium" },
          { name: "Presentation Topics", path: "/podium/topics" },
        ])}
      />

      {/* Breadcrumb Back Link */}
      <div className="mb-6">
        <Link
          href="/podium"
          className="inline-flex items-center gap-1.5 text-xs font-semibold transition-colors hover:underline"
          style={{ color: "var(--olive)" }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to The Podium
        </Link>
      </div>

      {/* Hero */}
      <header className="mb-10 space-y-4">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--olive)" }}
        >
          PowerPoint Party Prompt Directory
        </p>
        <h1
          className="font-serif text-3xl sm:text-5xl font-normal tracking-[-0.02em] leading-tight"
          style={{ color: "var(--text)" }}
        >
          {totalTopics}+ PowerPoint Party &amp; Hot-Take Presentation Topics
        </h1>
        <p
          className="text-sm sm:text-base leading-relaxed max-w-2xl"
          style={{ color: "var(--text-dim)" }}
        >
          Need a sharp, funny, or delightfully unhinged topic for your next PowerPoint night, hangout, or team social? Browse {totalTopics} curated prompts with starter talking points—or launch The Podium to generate a 5-slide deck in seconds.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/podium"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: "var(--terra)" }}
          >
            Play The Podium Free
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
            Browse All Smart Games
          </Link>
        </div>
      </header>

      {/* Jump Nav */}
      <nav aria-label="Topic categories" className="mb-10 flex flex-wrap gap-2">
        {groups.map((g) => (
          <a
            key={g.category}
            href={`#cat-${g.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
            className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors hover:border-[var(--olive)]"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-dim)",
              color: "var(--text-dim)",
            }}
          >
            {g.category} ({g.topics.length})
          </a>
        ))}
      </nav>

      {/* Grouped Topic Cards */}
      <div className="space-y-12">
        {groups.map((group) => (
          <section
            key={group.category}
            id={`cat-${group.category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
            className="space-y-4 scroll-mt-8"
          >
            <div className="flex items-baseline justify-between border-b pb-2" style={{ borderColor: "var(--border-dim)" }}>
              <h2 className="font-serif text-2xl font-normal" style={{ color: "var(--text)" }}>
                {group.category}
              </h2>
              <span className="text-xs font-mono" style={{ color: "var(--olive)" }}>
                {group.topics.length} {group.topics.length === 1 ? "prompt" : "prompts"}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {group.topics.map((topic) => (
                <article
                  key={topic.id}
                  className="rounded-2xl p-5 border flex flex-col justify-between gap-4"
                  style={{
                    background: "var(--bg-card)",
                    borderColor: "var(--border-dim)",
                  }}
                >
                  <div className="space-y-2">
                    <p
                      className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                      style={{ color: "var(--olive)" }}
                    >
                      {topic.subtitle}
                    </p>
                    <h3
                      className="font-serif text-lg font-semibold leading-snug"
                      style={{ color: "var(--text)" }}
                    >
                      {topic.text}
                    </h3>
                    <ul className="space-y-1 pt-1">
                      {topic.seedBullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="text-xs leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0"
                          style={{ color: "var(--text-dim)" }}
                        >
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t flex items-center justify-between" style={{ borderColor: "var(--border-dim)" }}>
                    <span className="text-[11px] font-medium" style={{ color: "var(--text-dim)" }}>
                      5-slide deck ready in 10s
                    </span>
                    <Link
                      href="/podium"
                      className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                      style={{ color: "var(--terra)" }}
                    >
                      Present this
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* FAQ */}
      <section className="mt-16 pt-10 border-t space-y-4" style={{ borderColor: "var(--border-dim)" }}>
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
          {PODIUM_TOPICS_FAQ.map((item) => (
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
    </div>
  );
}
