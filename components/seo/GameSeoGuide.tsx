import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { GAME_SEO_CONTENT, type GameSeoKey } from "@/lib/seo";

/**
 * Editorial below-the-fold guide, FAQ, and internal cross-links for Fey's game routes.
 * Renders clean semantic HTML (headings, paragraphs, native <details> FAQs, internal links)
 * so search engines and AI crawlers index rich context without cluttering active gameplay.
 */
export default function GameSeoGuide({
  gameKey,
  className = "",
}: {
  gameKey: GameSeoKey;
  className?: string;
}) {
  const content = GAME_SEO_CONTENT[gameKey];

  return (
    <section
      aria-labelledby={`seo-guide-heading-${gameKey}`}
      className={`mt-14 pt-10 border-t ${className}`}
      style={{ borderColor: "var(--border-dim)" }}
    >
      <div className="max-w-4xl mx-auto space-y-10">
        {/* Intro */}
        <div className="space-y-3">
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--olive)" }}
          >
            {content.eyebrow}
          </p>
          <h2
            id={`seo-guide-heading-${gameKey}`}
            className="font-serif text-2xl sm:text-3xl font-normal tracking-[-0.02em]"
            style={{ color: "var(--text)" }}
          >
            {content.heading}
          </h2>
          <p
            className="text-sm sm:text-base leading-relaxed max-w-3xl"
            style={{ color: "var(--text-dim)" }}
          >
            {content.intro}
          </p>
        </div>

        {/* How to Play / Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {content.howToPlay.map((item, idx) => (
            <div
              key={item.title}
              className="rounded-2xl p-5 border"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border-dim)",
              }}
            >
              <p
                className="text-[11px] font-mono font-semibold mb-2"
                style={{ color: "var(--olive)" }}
              >
                0{idx + 1}
              </p>
              <h3
                className="font-serif text-base font-semibold mb-1.5"
                style={{ color: "var(--text)" }}
              >
                {item.title}
              </h3>
              <p
                className="text-xs sm:text-sm leading-relaxed"
                style={{ color: "var(--text-dim)" }}
              >
                {item.body}
              </p>
            </div>
          ))}
        </div>

        {/* FAQ */}
        <div className="space-y-3">
          <h3
            className="font-serif text-lg sm:text-xl font-normal"
            style={{ color: "var(--text)" }}
          >
            Frequently Asked Questions
          </h3>
          <div
            className="divide-y rounded-2xl border overflow-hidden"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-dim)",
            }}
          >
            {content.faq.map((item) => (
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
                <div
                  className="px-5 pb-4 text-xs sm:text-sm leading-relaxed"
                  style={{ color: "var(--text-dim)" }}
                >
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </div>

        {/* Internal Cross-Links */}
        <div className="space-y-3">
          <h3
            className="text-xs font-semibold uppercase tracking-[0.12em]"
            style={{ color: "var(--olive)" }}
          >
            Explore More on Fey
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {content.relatedLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="group flex items-start justify-between gap-3 rounded-xl p-4 border transition-colors hover:border-[var(--olive)]"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border-dim)",
                }}
              >
                <div className="space-y-1">
                  <p
                    className="text-sm font-semibold group-hover:underline"
                    style={{ color: "var(--text)" }}
                  >
                    {link.label}
                  </p>
                  <p
                    className="text-xs leading-snug"
                    style={{ color: "var(--text-dim)" }}
                  >
                    {link.summary}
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
        </div>
      </div>
    </section>
  );
}
