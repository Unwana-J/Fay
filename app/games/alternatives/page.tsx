import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { SITE_NAME, SITE_URL } from "@/lib/seo";
import JsonLd, { breadcrumbJsonLd, faqJsonLd } from "@/components/seo/JsonLd";

const title =
  "Best Free Smart Browser Games & Alternatives to Articulate, Kahoot, Lumosity & PowerPoint Night · Fey";
const description =
  "Compare free smart browser games you can play with no download. See how Fey's Online Articulate, Naija Trivia, Quant mental math, and The Podium compare to classic board games, trivia apps, and brain-training platforms.";

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    "smart games online",
    "free online alternative to Articulate",
    "PowerPoint party game online free",
    "smart games like Lumosity",
    "free trivia alternative to Kahoot",
    "browser party games for adults",
    "best brain games no download",
  ],
  alternates: { canonical: "/games/alternatives" },
  openGraph: {
    title,
    description,
    siteName: SITE_NAME,
    type: "website",
    url: "/games/alternatives",
    locale: "en_NG",
  },
  twitter: { card: "summary_large_image", title, description },
};

const COMPARISON_ROWS = [
  {
    lookingFor: "Online Articulate / Taboo / Heads Up",
    feyMode: "Online Articulate",
    href: "/play",
    howItCompares:
      "Free browser version of the fast team word-description game. Works pass-the-phone on one device or in live online rooms, with speech recognition and an AI referee.",
    players: "4+ (teams)",
    cost: "Free, no download",
  },
  {
    lookingFor: "PowerPoint Night / Jackbox Talking Points",
    feyMode: "The Podium",
    href: "/podium",
    howItCompares:
      "Skips the 2-hour slide-making prep. Spin one of 60+ hot-take prompts (or write your own), jot your thesis, and AI builds an editable 5-slide deck ready to present and share via link.",
    players: "2+ players",
    cost: "Free, no download",
  },
  {
    lookingFor: "Kahoot / Trivia Crack / QuizUp",
    feyMode: "Naija Trivia",
    href: "/games/trivia",
    howItCompares:
      "1,000+ curated questions across Nigerian history, Afrobeats & pop culture, science, general knowledge, and sports—with explanations after every round and instant 1v1 or group challenge links.",
    players: "1 or more",
    cost: "Free, no download",
  },
  {
    lookingFor: "Lumosity / Brilliant Drills / Zetamac",
    feyMode: "Quant",
    href: "/games/mathletics",
    howItCompares:
      "25-second rapid mental arithmetic, percentages, algebra, probability, and geometry duels with step-by-step mental math shortcuts and shareable 1v1 challenge links.",
    players: "1 or more",
    cost: "Free, no download",
  },
  {
    lookingFor: "Duolingo-style Daily Habit for Speaking & Thinking",
    feyMode: "Daily Speaking Challenge",
    href: "/discover",
    howItCompares:
      "Applies the Feynman Technique: research a curated topic across 22 disciplines and explain it out loud in 90 seconds, solo or in 7-day Speak-to-Unlock Friend Classrooms.",
    players: "1 to 8",
    cost: "Free, no download",
  },
];

const ALTERNATIVES_FAQ = [
  {
    q: "What is the best free online alternative to the Articulate board game?",
    a: "Online Articulate on Fey (fey.lokinlabs.com.ng/play) is a free browser-based version of the word-description party game. Teams can play pass-the-phone on one device or join a live online room on separate phones, complete with built-in speech recognition and an AI referee.",
  },
  {
    q: "What free smart games can adults play in a browser without downloading an app?",
    a: "Fey offers four free browser-based smart games in The Parlor: Naija Trivia (1,000+ timed quiz questions), Quant (25-second mental math and quantitative reasoning), Online Articulate (team word-description game), and The Podium (AI-assisted PowerPoint party game).",
  },
  {
    q: "Is there a free online game for hosting a PowerPoint party with friends?",
    a: "Yes. The Podium on Fey lets any player spin a hot-take topic (from 60+ curated prompts or a custom thesis), generate a 5-slide deck in seconds, edit slides or add memes inline, present full-screen, and share the deck with a link—all free in the browser.",
  },
  {
    q: "How is Fey different from typical brain-training apps?",
    a: "Instead of repetitive tile-matching puzzles behind a subscription paywall, Fey focuses on real-world intellectual agility: explaining real ideas out loud in 90 seconds (Feynman Technique), fast mental math shortcuts, curated trivia with explanations, and live social party games.",
  },
];

export default function GamesAlternativesPage() {
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Free Smart Browser Games & Party Game Alternatives on Fey",
    itemListElement: COMPARISON_ROWS.map((row, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: `${row.feyMode} — Alternative to ${row.lookingFor}`,
      description: row.howItCompares,
      url: `${SITE_URL}${row.href}`,
    })),
  };

  return (
    <div className="min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto pb-20">
      <JsonLd data={itemListSchema} />
      <JsonLd data={faqJsonLd(ALTERNATIVES_FAQ)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Smart Games", path: "/games" },
          { name: "Alternatives & Comparison", path: "/games/alternatives" },
        ])}
      />

      <div className="mb-6">
        <Link
          href="/games"
          className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: "var(--olive)" }}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Smart Games
        </Link>
      </div>

      <header className="mb-10 space-y-4">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--olive)" }}
        >
          Smart Browser Games Comparison Guide
        </p>
        <h1
          className="font-serif text-3xl sm:text-5xl font-normal tracking-[-0.02em] leading-tight"
          style={{ color: "var(--text)" }}
        >
          Free Smart Browser Games &amp; Party Game Alternatives
        </h1>
        <p
          className="text-sm sm:text-base leading-relaxed max-w-2xl"
          style={{ color: "var(--text-dim)" }}
        >
          Looking for a free online version of Articulate, a faster way to host PowerPoint night, a sharper trivia quiz, or quick 25-second mental math drills? Here is a straightforward breakdown of what Fey includes and how each mode compares—all free in your browser with no download.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/games"
            className="inline-flex items-center justify-center px-5 py-3 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
            style={{ background: "var(--terra)" }}
          >
            Open The Parlor
          </Link>
          <Link
            href="/about"
            className="inline-flex items-center justify-center px-4 py-3 rounded-xl text-sm font-semibold border transition-colors hover:border-[var(--olive)]"
            style={{
              background: "var(--bg-card)",
              borderColor: "var(--border-dim)",
              color: "var(--text)",
            }}
          >
            About Fey
          </Link>
        </div>
      </header>

      {/* Clean Semantic Comparison (Cards on Mobile, Table on Desktop) */}
      <section aria-labelledby="comparison-table-heading" className="mb-12 space-y-4">
        <h2
          id="comparison-table-heading"
          className="font-serif text-2xl font-normal"
          style={{ color: "var(--text)" }}
        >
          Side-by-Side Comparison
        </h2>

        {/* Mobile stacked cards */}
        <div className="space-y-3 md:hidden">
          {COMPARISON_ROWS.map((row) => (
            <article
              key={row.feyMode}
              className="rounded-2xl border p-4 space-y-3"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border-dim)",
              }}
            >
              <div className="space-y-1">
                <p
                  className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                  style={{ color: "var(--olive)" }}
                >
                  If You Are Looking For
                </p>
                <h3
                  className="text-sm font-semibold leading-snug"
                  style={{ color: "var(--text)" }}
                >
                  {row.lookingFor}
                </h3>
              </div>

              <div
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 border"
                style={{
                  background: "var(--bg-base)",
                  borderColor: "var(--border-dim)",
                }}
              >
                <span
                  className="text-[10px] font-semibold uppercase tracking-[0.1em]"
                  style={{ color: "var(--text-mute)" }}
                >
                  Play on Fey
                </span>
                <Link
                  href={row.href}
                  className="inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                  style={{ color: "var(--terra)" }}
                >
                  {row.feyMode}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </div>

              <p
                className="text-xs leading-relaxed"
                style={{ color: "var(--text-dim)" }}
              >
                {row.howItCompares}
              </p>

              <div
                className="flex items-center justify-between gap-3 pt-2.5 border-t text-xs"
                style={{ borderColor: "var(--border-dim)" }}
              >
                <span style={{ color: "var(--text-dim)" }}>
                  <span style={{ color: "var(--text-mute)" }}>Players: </span>
                  {row.players}
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: "var(--olive)" }}
                >
                  <Check size={13} aria-hidden="true" />
                  {row.cost}
                </span>
              </div>
            </article>
          ))}
        </div>

        {/* Desktop semantic table */}
        <div
          className="hidden md:block overflow-x-auto rounded-2xl border"
          style={{
            background: "var(--bg-card)",
            borderColor: "var(--border-dim)",
          }}
        >
          <table className="w-full min-w-[720px] text-left border-collapse text-sm">
            <thead>
              <tr
                className="border-b text-[11px] font-semibold uppercase tracking-[0.1em]"
                style={{
                  borderColor: "var(--border-dim)",
                  color: "var(--olive)",
                }}
              >
                <th className="py-3.5 px-4">If You Are Looking For</th>
                <th className="py-3.5 px-4">Play on Fey</th>
                <th className="py-3.5 px-4">How It Works</th>
                <th className="py-3.5 px-4">Players</th>
                <th className="py-3.5 px-4">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-dim)" }}>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feyMode} className="align-top">
                  <td className="py-4 px-4 font-semibold" style={{ color: "var(--text)" }}>
                    {row.lookingFor}
                  </td>
                  <td className="py-4 px-4 whitespace-nowrap">
                    <Link
                      href={row.href}
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                      style={{ color: "var(--terra)" }}
                    >
                      {row.feyMode}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  </td>
                  <td className="py-4 px-4 text-xs sm:text-sm leading-relaxed max-w-md" style={{ color: "var(--text-dim)" }}>
                    {row.howItCompares}
                  </td>
                  <td className="py-4 px-4 text-xs whitespace-nowrap" style={{ color: "var(--text-dim)" }}>
                    {row.players}
                  </td>
                  <td className="py-4 px-4 text-xs whitespace-nowrap" style={{ color: "var(--olive)" }}>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Check size={13} aria-hidden="true" />
                      {row.cost}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quick Fact Summary */}
      <section
        className="mb-12 rounded-2xl p-6 sm:p-8 border space-y-4"
        style={{
          background: "var(--bg-card)",
          borderColor: "var(--border-dim)",
        }}
      >
        <h2 className="font-serif text-xl sm:text-2xl font-normal" style={{ color: "var(--text)" }}>
          Why Players Choose Fey for Smart Games
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
          <div>
            <h3 className="font-semibold mb-1" style={{ color: "var(--text)" }}>
              Zero Friction
            </h3>
            <p>
              No app store download, no subscription wall, and instant link-based sharing so friends join from WhatsApp, iMessage, or desktop in seconds.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-1" style={{ color: "var(--text)" }}>
              Real Intellectual Substance
            </h3>
            <p>
              Every trivia answer includes an explanation, every Quant puzzle teaches a mental shortcut, and every speaking session builds lasting clarity.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-1" style={{ color: "var(--text)" }}>
              Solo &amp; Social Modes Together
            </h3>
            <p>
              Train solo on weekday mornings with Quant, Trivia, or the 90-second Feynman challenge, then switch to Online Articulate and The Podium on game night.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-4">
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
          {ALTERNATIVES_FAQ.map((item) => (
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
