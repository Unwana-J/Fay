/**
 * Reusable Landing Page View for Fey.
 *
 * Rendered both at `/about` (always) and at `/` for search engines, AI crawlers,
 * and first-time un-onboarded visitors. Designed as a bookish print editorial
 * broadside: alternating warm paper bands, hairline rules, light serif display
 * type, sharp print corners, and zero nested SaaS boxes.
 */

import Link from "next/link";
import { Flame, ShieldCheck, CheckCircle2 } from "lucide-react";
import FeyLogo from "@/components/ui/FeyLogo";
import { SITE_TAGLINE, SITE_FAQ, AUDIENCES } from "@/lib/seo";
import JsonLd, { faqJsonLd, gamesJsonLd } from "@/components/seo/JsonLd";
import LandingTopicSpinner from "./LandingTopicSpinner";
import ParlorShowcaseDeck from "./ParlorShowcaseDeck";
import InteractiveCategoryExplorer from "./InteractiveCategoryExplorer";
import InteractiveClassroomPreview from "./InteractiveClassroomPreview";
import LandingMobileMenu from "./LandingMobileMenu";

const QUICK_STRIP = [
  {
    step: "01",
    title: "Pick a prompt",
    detail: "A solo 90s topic, a 7-day friend Classroom, or a quick parlor game.",
  },
  {
    step: "02",
    title: "Make sense of it",
    detail: "Take 15 minutes to sketch the core idea in plain words—or go impromptu.",
  },
  {
    step: "03",
    title: "Say it out loud",
    detail: "Hit record and explain it in your own voice before the 90s clock ends.",
  },
  {
    step: "04",
    title: "Unlock & compare",
    detail: "Your take unlocks your friends' Classroom audio—or sends a duel link.",
  },
];

const FEATURED_ARCHETYPES = [
  {
    title: "The Architect",
    role: "Systems",
    avatar: "/avatars/avatar-architect.svg",
    trait: "Breaks complex systems down to first principles.",
  },
  {
    title: "The Orator",
    role: "Rhetoric",
    avatar: "/avatars/avatar-orator.svg",
    trait: "Holds a room with clear, persuasive spoken arguments.",
  },
  {
    title: "The Polymath",
    role: "Synthesis",
    avatar: "/avatars/avatar-scholar.svg",
    trait: "Connects mental models across history, science, and philosophy.",
  },
  {
    title: "The Visionary",
    role: "Frontiers",
    avatar: "/avatars/avatar-luminary.svg",
    trait: "Spots unconventional angles and emerging ideas early.",
  },
];

function Eyebrow({
  children,
  light = false,
}: {
  children: React.ReactNode;
  light?: boolean;
}) {
  return (
    <p
      className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] mb-4"
      style={{ color: light ? "rgba(247, 245, 240, 0.7)" : "var(--text-mute)" }}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ background: light ? "#D4A338" : "var(--terra)" }}
      />
      <span>{children}</span>
    </p>
  );
}

export default function LandingPageView({
  onStartClick,
  onLoginClick,
}: {
  onStartClick?: () => void;
  onLoginClick?: () => void;
}) {
  return (
    <div
      className="min-h-svh w-full overflow-x-clip"
      style={{ background: "var(--bg-base)", color: "var(--text)" }}
    >
      <JsonLd data={faqJsonLd()} />
      <JsonLd data={gamesJsonLd()} />

      {/* ── Minimal Editorial Masthead Nav ── */}
      <nav
        className="sticky top-0 z-30 backdrop-blur-lg border-b pt-[env(safe-area-inset-top)] bg-[var(--bg-base)]/95"
        style={{ borderColor: "var(--border-dim)" }}
        aria-label="Main"
      >
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0" style={{ color: "var(--olive)" }}>
            <FeyLogo size={26} />
            <span className="font-serif text-xl font-semibold tracking-tight" style={{ color: "var(--text)" }}>
              Fey
            </span>
          </Link>

          <div
            className="flex items-center gap-3 sm:gap-6 font-mono text-[11px] uppercase tracking-[0.12em] shrink-0"
            style={{ color: "var(--text-dim)" }}
          >
            <Link href="/discover" className="hover:text-[var(--text)] transition-colors hidden md:inline">
              Daily Habit
            </Link>
            <Link href="/classroom" className="hover:text-[var(--text)] transition-colors hidden sm:inline">
              Classroom
            </Link>
            <Link href="/games" className="hover:text-[var(--text)] transition-colors hidden sm:inline">
              Games
            </Link>
            <a href="#why-fey" className="hover:text-[var(--text)] transition-colors hidden md:inline">
              Why Fey
            </a>

            {onLoginClick ? (
              <button
                type="button"
                onClick={onLoginClick}
                className="underline underline-offset-4 hover:text-[var(--text)] transition-colors whitespace-nowrap cursor-pointer"
                style={{ color: "var(--text)" }}
              >
                Sign in
              </button>
            ) : (
              <Link
                href="/?login=1"
                className="underline underline-offset-4 hover:text-[var(--text)] transition-colors whitespace-nowrap"
                style={{ color: "var(--text)" }}
              >
                Sign in
              </Link>
            )}

            {onStartClick ? (
              <button
                type="button"
                onClick={onStartClick}
                className="btn-terra !rounded-lg !px-3.5 !py-2 !text-xs !font-sans !normal-case !tracking-normal whitespace-nowrap cursor-pointer"
              >
                Get started
              </button>
            ) : (
              <Link
                href="/?onboard=1"
                className="btn-terra !rounded-lg !px-3.5 !py-2 !text-xs !font-sans !normal-case !tracking-normal whitespace-nowrap"
              >
                Get started
              </Link>
            )}

            <LandingMobileMenu />
          </div>
        </div>
      </nav>

      {/* ── Band 1: Hero (Archival Limestone Paper) ── */}
      <header className="max-w-5xl mx-auto px-5 pt-14 pb-16 sm:pt-20 sm:pb-24 grid lg:grid-cols-[1.1fr_1fr] gap-12 lg:gap-16 items-center">
        <div className="min-w-0">
          <Eyebrow>{SITE_TAGLINE}</Eyebrow>
          <h1
            className="font-serif text-[2.4rem] leading-[1.06] sm:text-[3.4rem] font-normal tracking-[-0.02em] mb-6"
            style={{ color: "var(--text)" }}
          >
            A quiet daily ritual to think deeper and{" "}
            <span
              className="italic"
              style={{
                textDecorationLine: "underline",
                textDecorationColor: "var(--terra)",
                textDecorationThickness: "3px",
                textUnderlineOffset: "6px",
              }}
            >
              speak clearly
            </span>
            .
          </h1>
          <p className="text-base sm:text-lg leading-relaxed max-w-lg mb-8" style={{ color: "var(--text-dim)" }}>
            Pick an idea outside your usual feed. Spend 15 minutes making sense of it, then explain
            it out loud in 90 seconds—solo, with close friends in a 7-day Classroom, or in quick
            parlor games.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            {onStartClick ? (
              <button type="button" onClick={onStartClick} className="btn-terra !rounded-lg cursor-pointer">
                Start today&apos;s topic
              </button>
            ) : (
              <Link href="/?onboard=1" className="btn-terra !rounded-lg">
                Start today&apos;s topic
              </Link>
            )}
            <Link
              href="/classroom"
              className="font-mono text-xs uppercase tracking-[0.1em] underline underline-offset-4 hover:text-[var(--terra)] transition-colors py-2 whitespace-nowrap"
              style={{ color: "var(--text)" }}
            >
              Or start a friend classroom →
            </Link>
          </div>

          <p className="mt-6 font-mono text-[11px] tracking-wide" style={{ color: "var(--text-mute)" }}>
            Free in your browser · 1,000+ curated topics ·{" "}
            <Link
              href="/games"
              className="underline underline-offset-4 hover:text-[var(--text)] transition-colors"
            >
              Games Parlor
            </Link>
          </p>
        </div>

        {/* Interactive Daily Speaking Sprint Plate */}
        <div className="min-w-0">
          <LandingTopicSpinner onStartClick={onStartClick} />
        </div>
      </header>

      <main>
        {/* ── Band 2: How It Works (Alternating Warm Sand Band — Zero Cards, Pure Print Columns) ── */}
        <section
          aria-labelledby="quick-strip-heading"
          className="border-y"
          style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)" }}
        >
          <div className="max-w-5xl mx-auto px-5 py-14 sm:py-16">
            <h2 id="quick-strip-heading" className="sr-only">
              How Fey works in four steps
            </h2>
            <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x divide-[var(--border)]">
              {QUICK_STRIP.map(({ step, title: stTitle, detail }, idx) => (
                <li
                  key={step}
                  className={idx === 0 ? "lg:pr-7" : idx === 3 ? "lg:pl-7" : "lg:px-7"}
                >
                  <span
                    className="font-serif text-3xl font-normal block mb-2.5 leading-none"
                    style={{ color: idx === 2 ? "var(--terra)" : "var(--olive)" }}
                  >
                    {step}
                  </span>
                  <h3 className="font-serif text-lg font-medium mb-1.5" style={{ color: "var(--text)" }}>
                    {stTitle}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {detail}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Band 3: Daily Habit & The Parlor (Archival Limestone Paper) ── */}
        <section id="experiences" className="max-w-5xl mx-auto px-5 py-16 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-xl">
              <Eyebrow>Inside Fey</Eyebrow>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em] leading-[1.1]">
                Start with today&apos;s topic, or step into the Parlor.
              </h2>
            </div>
            <Link
              href="/games"
              className="font-mono text-xs uppercase tracking-[0.1em] underline underline-offset-4 hover:text-[var(--terra)] transition-colors shrink-0"
              style={{ color: "var(--olive)" }}
            >
              Open Games Hub →
            </Link>
          </div>

          <ParlorShowcaseDeck />
        </section>

        {/* ── Band 4: The Philosophy (Deep Editorial Ink Chapter Break) ── */}
        <section
          id="why-fey"
          className="scroll-mt-16"
          style={{ background: "#16190D", color: "#F7F5F0" }}
        >
          <div className="max-w-3xl mx-auto px-5 py-20 sm:py-28">
            <Eyebrow light>Why Fey exists</Eyebrow>
            <h2 className="font-serif text-3xl sm:text-[2.75rem] font-normal leading-[1.1] tracking-[-0.02em] mb-6">
              Reading makes you feel informed. Speaking{" "}
              <span
                className="italic"
                style={{
                  textDecorationLine: "underline",
                  textDecorationColor: "#D4A338",
                  textDecorationThickness: "3px",
                  textUnderlineOffset: "6px",
                }}
              >
                proves
              </span>{" "}
              you understand.
            </h2>
            <p
              className="text-base sm:text-lg leading-relaxed max-w-2xl"
              style={{ color: "rgba(247, 245, 240, 0.78)" }}
            >
              You can read threads, essays, and watch explainers all week and still freeze when a
              friend asks how something actually works. Fey closes that gap—giving you one
              unfamiliar prompt a day and 90 seconds on the clock to explain it in plain words.
            </p>
          </div>
        </section>

        {/* ── Band 4b: Interactive 23-Discipline Explorer (Warm Sand Band) ── */}
        <section
          className="border-b"
          style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)" }}
        >
          <div className="max-w-5xl mx-auto px-5 py-14 sm:py-20">
            <InteractiveCategoryExplorer onStartClick={onStartClick} />
          </div>
        </section>

        {/* ── Band 5: Friend Classrooms (Archival Limestone Paper) ── */}
        <section
          id="classroom"
          className="max-w-5xl mx-auto px-5 py-16 sm:py-24 scroll-mt-16"
        >
          <div className="grid gap-10 lg:gap-12 lg:grid-cols-12 items-center">
            <div className="lg:col-span-5 min-w-0">
              <Eyebrow>Friend Classrooms</Eyebrow>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em] leading-[1.1] mb-4">
                Turn a 7-day study queue into a shared ritual.
              </h2>
              <p className="text-sm sm:text-base leading-relaxed mb-6" style={{ color: "var(--text-dim)" }}>
                Start a 3, 5, or 7-day Classroom with 2–8 friends around shared interests. Every
                friend&apos;s recording stays locked until you record yours—keeping your thinking
                independent and turning curiosity into daily accountability.
              </p>

              <ul
                className="divide-y text-sm mb-8 border-y"
                style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
              >
                <li className="py-3">
                  <strong className="font-semibold" style={{ color: "var(--text)" }}>
                    Speak-to-unlock audio.
                  </strong>{" "}
                  Hear how each friend explained the exact same topic as soon as your take is in.
                </li>
                <li className="py-3">
                  <strong className="font-semibold" style={{ color: "var(--text)" }}>
                    Co-curated &amp; evergreen.
                  </strong>{" "}
                  Swap unstarted topics or add +1, +3, or +7 new prompts to keep the circle going.
                </li>
                <li className="py-3">
                  <strong className="font-semibold" style={{ color: "var(--text)" }}>
                    One quiet archive.
                  </strong>{" "}
                  Keep your 7-day schedule, private solo takes, and shared circle audio together.
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-4">
                <Link href="/classroom" className="btn-terra !rounded-lg !px-5 !py-3 !text-xs sm:!text-sm">
                  Start a Classroom
                </Link>
                <Link
                  href="/classroom?tab=schedule"
                  className="font-mono text-xs uppercase tracking-[0.1em] underline underline-offset-4 hover:text-[var(--terra)] transition-colors py-2"
                  style={{ color: "var(--text)" }}
                >
                  Plan 7-day schedule →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <InteractiveClassroomPreview onStartClick={onStartClick} />
            </div>
          </div>
        </section>

        {/* ── Band 6: Who It's For + Archetypes & Score Card (Warm Sand Band — Zero Box-in-Box) ── */}
        <section
          id="who"
          className="border-y scroll-mt-16"
          style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)" }}
        >
          <div className="max-w-5xl mx-auto px-5 py-16 sm:py-24">
            <div className="max-w-xl mb-10">
              <Eyebrow>Who it&apos;s for</Eyebrow>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em] leading-[1.1]">
                Built for curious minds at every stage.
              </h2>
            </div>

            {/* Clean typographic 2x2 ledger — no rounded boxes, no tinted icon squares */}
            <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 mb-16 sm:mb-20">
              {AUDIENCES.map((a, i) => (
                <li
                  key={a.who}
                  className="pt-5 border-t"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <h3 className="font-serif text-xl font-medium" style={{ color: "var(--text)" }}>
                      {a.who}
                    </h3>
                    <span className="font-mono text-[11px]" style={{ color: "var(--text-mute)" }}>
                      0{i + 1}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {a.need}
                  </p>
                </li>
              ))}
            </ul>

            {/* Archetypes + Print Proof Card directly on the sand band */}
            <div
              className="pt-14 sm:pt-16 border-t grid gap-10 lg:grid-cols-12 items-center"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="lg:col-span-7 min-w-0">
                <Eyebrow>Your speaking profile</Eyebrow>
                <h3 className="font-serif text-2xl sm:text-3xl font-normal tracking-[-0.02em] leading-[1.15] mb-3">
                  Find your scholar archetype and build a lasting voice archive.
                </h3>
                <p className="text-sm leading-relaxed mb-7 max-w-xl" style={{ color: "var(--text-dim)" }}>
                  Answer three quick questions during setup to pick your archetype, unlock daily
                  quests, protect your streak with Scholar&apos;s Seals, and export clean score
                  cards after every session.
                </p>

                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 mb-8">
                  {FEATURED_ARCHETYPES.map((arch) => (
                    <div key={arch.title} className="flex items-start gap-3.5">
                      <img
                        src={arch.avatar}
                        alt={arch.title}
                        width={42}
                        height={42}
                        className="w-10.5 h-10.5 rounded-full border shrink-0 object-cover bg-[var(--bg-card)]"
                        style={{ borderColor: "var(--border-strong)" }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <h4 className="font-serif font-medium text-base" style={{ color: "var(--text)" }}>
                            {arch.title}
                          </h4>
                          <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--olive)" }}>
                            {arch.role}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed mt-0.5" style={{ color: "var(--text-dim)" }}>
                          {arch.trait}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {onStartClick ? (
                  <button
                    type="button"
                    onClick={onStartClick}
                    className="btn-terra !rounded-lg !px-5 !py-3 !text-xs sm:!text-sm cursor-pointer"
                  >
                    Take the 3-tap archetype quiz
                  </button>
                ) : (
                  <Link href="/?onboard=1" className="btn-terra !rounded-lg !px-5 !py-3 !text-xs sm:!text-sm">
                    Take the 3-tap archetype quiz
                  </Link>
                )}
              </div>

              {/* Right Column: Balanced Editorial Score Card */}
              <div className="lg:col-span-5 min-w-0">
                <div
                  className="rounded-xl p-6 border relative overflow-hidden shadow-[0_12px_32px_-16px_rgba(22,25,13,0.14)]"
                  style={{
                    background: "var(--bg-card)",
                    borderColor: "var(--border)",
                    borderTop: "4px solid var(--terra)",
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-2 pb-3 mb-4 border-b"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] font-semibold" style={{ color: "var(--terra)" }}>
                      Score Card
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 font-mono text-[11px]"
                      style={{ color: "var(--gold)" }}
                    >
                      <Flame size={12} /> 14d · <ShieldCheck size={12} /> Seal
                    </span>
                  </div>

                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] mb-1.5" style={{ color: "var(--olive)" }}>
                    Philosophy · 90s Speaking Sprint
                  </p>
                  <h4 className="font-serif font-medium text-lg leading-snug mb-4">
                    &ldquo;How does the Feynman Technique expose the illusion of explanatory depth?&rdquo;
                  </h4>

                  <blockquote
                    className="pl-3.5 border-l-2 text-xs leading-relaxed italic mb-5"
                    style={{
                      borderColor: "var(--terra)",
                      color: "var(--text-dim)",
                    }}
                  >
                    &ldquo;When we read passively, our brain mistakes familiarity with terms for
                    understanding the mechanism—until we explain cause and effect out loud in plain
                    words.&rdquo;
                  </blockquote>

                  <div
                    className="flex items-center justify-between text-xs pt-3 border-t"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/avatars/avatar-architect.svg"
                        alt="Scholar avatar"
                        width={28}
                        height={28}
                        className="w-7 h-7 rounded-full border bg-[var(--bg-panel)]"
                        style={{ borderColor: "var(--border-strong)" }}
                      />
                      <div>
                        <span className="font-medium block leading-none">Adaeze · The Architect</span>
                        <span className="font-mono text-[10px]" style={{ color: "var(--text-mute)" }}>
                          fey.lokinlabs.com.ng
                        </span>
                      </div>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold"
                      style={{ color: "var(--olive)" }}
                    >
                      <CheckCircle2 size={13} /> +150 XP
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Band 7: Collapsible Hairline FAQ (Archival Limestone Paper) ── */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="max-w-3xl mx-auto px-5 py-16 sm:py-24 scroll-mt-16"
        >
          <div className="f-faq-accordion">
            <details className="group/faq border-y" style={{ borderColor: "var(--border)" }}>
              <summary className="py-5 sm:py-6 cursor-pointer list-none flex items-center justify-between gap-4 [&::-webkit-details-marker]:hidden select-none">
                <div className="min-w-0">
                  <Eyebrow>Questions · {SITE_FAQ.length} Answers</Eyebrow>
                  <h2
                    id="faq-heading"
                    className="font-serif text-2xl sm:text-3xl font-normal tracking-[-0.02em] leading-tight -mt-2"
                  >
                    Frequently asked questions
                  </h2>
                </div>
                <span
                  aria-hidden="true"
                  className="text-2xl font-light leading-none shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-open/faq:rotate-45 px-2"
                  style={{ color: "var(--olive)" }}
                >
                  +
                </span>
              </summary>

              <div className="divide-y border-t pb-2" style={{ borderColor: "var(--border-dim)" }}>
                {SITE_FAQ.map((f) => (
                  <details key={f.q} className="py-4 group/item">
                    <summary className="font-serif text-base sm:text-lg font-normal cursor-pointer list-none flex items-center justify-between gap-4 [&::-webkit-details-marker]:hidden select-none">
                      <span>{f.q}</span>
                      <span
                        aria-hidden="true"
                        className="text-lg leading-none shrink-0 transition-transform duration-150 group-open/item:rotate-45"
                        style={{ color: "var(--text-mute)" }}
                      >
                        +
                      </span>
                    </summary>
                    <p
                      className="mt-3 pr-8 text-sm sm:text-[15px] leading-relaxed"
                      style={{ color: "var(--text-dim)" }}
                    >
                      {f.a}
                    </p>
                  </details>
                ))}
              </div>
            </details>
          </div>
        </section>

        {/* ── Band 8: Final Call to Action + Minimal Footer (Deep Archival Ink) ── */}
        <section style={{ background: "#16190D", color: "#F7F5F0" }}>
          <div className="max-w-3xl mx-auto px-5 pt-20 pb-16 sm:pt-24 sm:pb-20 text-center">
            <h2 className="font-serif text-3xl sm:text-[2.75rem] font-normal tracking-[-0.02em] leading-[1.1] mb-4">
              Think deeper. Articulate clearly.
            </h2>
            <p
              className="text-base sm:text-lg max-w-lg mx-auto mb-9 leading-relaxed"
              style={{ color: "rgba(247, 245, 240, 0.76)" }}
            >
              Start with today&apos;s 90-second speaking prompt, open a friend Classroom, or jump
              straight into the Parlor.
            </p>

            <div className="flex flex-wrap justify-center items-center gap-5">
              {onStartClick ? (
                <button
                  type="button"
                  onClick={onStartClick}
                  className="btn-terra !rounded-lg !px-7 !py-3.5 !text-sm cursor-pointer"
                >
                  Start today&apos;s topic
                </button>
              ) : (
                <Link href="/?onboard=1" className="btn-terra !rounded-lg !px-7 !py-3.5 !text-sm">
                  Start today&apos;s topic
                </Link>
              )}
              <Link
                href="/games"
                className="font-mono text-xs uppercase tracking-[0.12em] underline underline-offset-4 hover:opacity-100 opacity-85 transition-opacity py-2"
                style={{ color: "#F7F5F0" }}
              >
                Explore the Parlor →
              </Link>
            </div>
          </div>

          <footer
            className="border-t"
            style={{ borderColor: "rgba(247, 245, 240, 0.12)" }}
          >
            <div
              className="max-w-5xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[11px]"
              style={{ color: "rgba(247, 245, 240, 0.6)" }}
            >
              <span className="flex items-center gap-2">
                <FeyLogo size={16} /> Fey by Lokin Labs
              </span>
              <span className="flex flex-wrap justify-center gap-x-5 gap-y-2">
                <Link href="/discover" className="hover:text-white transition-colors">
                  Daily Habit
                </Link>
                <Link href="/classroom" className="hover:text-white transition-colors">
                  Classroom
                </Link>
                <Link href="/games" className="hover:text-white transition-colors">
                  Games
                </Link>
                <Link href="/games/trivia" className="hover:text-white transition-colors">
                  Naija Trivia
                </Link>
                <Link href="/games/mathletics" className="hover:text-white transition-colors">
                  Quant
                </Link>
                <Link href="/podium" className="hover:text-white transition-colors">
                  The Podium
                </Link>
                <Link href="/about" className="hover:text-white transition-colors">
                  About
                </Link>
              </span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
