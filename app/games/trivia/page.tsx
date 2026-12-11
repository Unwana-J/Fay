/**
 * Server Component wrapper for /games/trivia
 *
 * Provides dynamic server-side Open Graph & Twitter card previews on WhatsApp,
 * X, iMessage, and LinkedIn when players share their trivia scores and challenge links.
 */

import type { Metadata } from "next";
import TriviaGameClient, { type ChallengerInfo } from "./TriviaGameClient";
import { decodeChallengeFromUrl, type TriviaChallenge } from "@/lib/trivia-challenge";
import { getRequestOrigin } from "@/lib/request-origin";
import FeatureGate from "@/components/ui/FeatureGate";
import GameSeoGuide from "@/components/seo/GameSeoGuide";
import JsonLd, { breadcrumbJsonLd, faqJsonLd, gameJsonLd } from "@/components/seo/JsonLd";
import { GAME_SEO_CONTENT } from "@/lib/seo";

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}): Promise<Metadata> {
  const sParams = searchParams ? await searchParams : {};
  const origin = await getRequestOrigin();

  const challengeCode = typeof sParams.challenge === "string" ? sParams.challenge : undefined;
  if (challengeCode) {
    const challenge = decodeChallengeFromUrl(challengeCode);
    if (challenge) {
      const title = `${challenge.title} · Timed Trivia Challenge · Fey`;
      const description = `Competed on Fey: ${challenge.questionCount} questions hosted by ${challenge.creatorName && challenge.creatorName !== "Scholar" ? challenge.creatorName : "Host"}. Join and beat the leaderboard!`;
      const canonicalUrl = `${origin}/games/trivia?challenge=${challengeCode}`;

      const ogParams = new URLSearchParams();
      ogParams.set("challengeTitle", challenge.title);
      ogParams.set("by", (challenge.creatorName && challenge.creatorName !== "Scholar") ? challenge.creatorName : "Player");
      ogParams.set("total", String(challenge.questionCount || 10));
      ogParams.set("difficulty", challenge.difficulty || "Mixed");
      const ogImageUrl = `${origin}/api/og/trivia?${ogParams.toString()}`;

      return {
        title,
        description,
        alternates: { canonical: "/games/trivia" },
        openGraph: {
          title,
          description,
          siteName: "Fey — Think Deeper, Articulate Clearly",
          type: "website",
          url: canonicalUrl,
          images: [
            {
              url: ogImageUrl,
              width: 1200,
              height: 630,
              alt: title,
              type: "image/png",
            },
          ],
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: [ogImageUrl],
        },
      };
    }
  }

  const scoreRaw = typeof sParams.score === "string" ? sParams.score : undefined;
  const totalRaw = typeof sParams.total === "string" ? sParams.total : undefined;
  const byRaw = typeof sParams.by === "string" ? sParams.by : undefined;
  const gradeRaw = typeof sParams.grade === "string" ? sParams.grade : undefined;
  const pctRaw = typeof sParams.pct === "string" ? sParams.pct : undefined;
  const qRaw = typeof sParams.q === "string" ? sParams.q : undefined;

  const isChallenge = Boolean(scoreRaw && totalRaw);

  const score = scoreRaw ? parseInt(scoreRaw, 10) : 0;
  const total = totalRaw ? parseInt(totalRaw, 10) : 15;
  const pct = pctRaw ? parseInt(pctRaw, 10) : Math.round((score / total) * 100) || 0;
  const author = byRaw && byRaw !== "Scholar" ? byRaw : "Challenger";
  const grade = gradeRaw || (pct >= 80 ? "Naija Expert" : pct >= 60 ? "Sharp Sharp" : pct >= 40 ? "Not bad o" : "Keep studying");

  const seo = GAME_SEO_CONTENT.trivia;
  const title = isChallenge
    ? `${author} scored ${pct}% on Naija Trivia · Can you beat this? · Fey`
    : seo.title;

  const description = isChallenge
    ? `${author} scored ${score}/${total} (${pct}% accuracy) on Naija Trivia. Answer the exact same questions and see if you can top their score.`
    : seo.description;

  const queryParams = new URLSearchParams();
  if (isChallenge) {
    queryParams.set("score", String(score));
    queryParams.set("total", String(total));
    queryParams.set("pct", String(pct));
    queryParams.set("by", author);
    queryParams.set("grade", grade);
    if (qRaw) queryParams.set("q", qRaw);
  }

  const ogImageUrl = `${origin}/api/og/trivia${
    queryParams.toString() ? `?${queryParams.toString()}` : ""
  }`;
  const canonicalUrl = `${origin}/games/trivia${
    queryParams.toString() ? `?${queryParams.toString()}` : ""
  }`;

  return {
    title,
    description,
    keywords: seo.keywords,
    alternates: { canonical: seo.canonicalPath },
    openGraph: {
      title,
      description,
      siteName: "Fey — Think Deeper, Articulate Clearly",
      type: "website",
      url: canonicalUrl,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
    other: {
      "og:site_name": "Fey",
      "article:author": author,
    },
  };
}

export default async function TriviaPage({
  searchParams,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sParams = searchParams ? await searchParams : {};

  // Check if opening an invitational group challenge
  const challengeCode = typeof sParams.challenge === "string" ? sParams.challenge : undefined;
  let initialChallenge: TriviaChallenge | null = null;
  if (challengeCode) {
    initialChallenge = decodeChallengeFromUrl(challengeCode);
  }

  const scoreRaw = typeof sParams.score === "string" ? parseInt(sParams.score, 10) : undefined;
  const totalRaw = typeof sParams.total === "string" ? parseInt(sParams.total, 10) : undefined;
  const byRaw = typeof sParams.by === "string" ? sParams.by : undefined;
  const gradeRaw = typeof sParams.grade === "string" ? sParams.grade : undefined;
  const pctRaw = typeof sParams.pct === "string" ? parseInt(sParams.pct, 10) : undefined;
  const agilityRaw = typeof sParams.agility === "string" ? parseInt(sParams.agility, 10) : undefined;
  const qRaw = typeof sParams.q === "string" ? sParams.q : undefined;

  let challenger: ChallengerInfo | null = null;
  if (scoreRaw !== undefined && totalRaw !== undefined) {
    const qIds = qRaw
      ? qRaw.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;

    challenger = {
      score: scoreRaw,
      total: totalRaw,
      pct: pctRaw ?? Math.round((scoreRaw / totalRaw) * 100),
      by: byRaw && byRaw !== "Scholar" ? byRaw : "Challenger",
      grade: gradeRaw,
      agilityScore: agilityRaw ?? scoreRaw * 115,
      questionIds: qIds,
    };
  }

  const seo = GAME_SEO_CONTENT.trivia;
  const gameSchema = gameJsonLd("trivia");

  return (
    <FeatureGate
      flag="enableTrivia"
      title="Naija Trivia is under revamp"
      message="We're refreshing the question decks and arcade. Trivia will be back shortly."
    >
      {gameSchema && <JsonLd data={gameSchema} />}
      <JsonLd data={faqJsonLd(seo.faq)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Fey", path: "/" },
          { name: "Smart Games", path: "/games" },
          { name: seo.breadcrumbName, path: seo.canonicalPath },
        ])}
      />
      <TriviaGameClient challenger={challenger} initialChallenge={initialChallenge} />
      <div className="px-4 sm:px-8 pb-16">
        <GameSeoGuide gameKey="trivia" />
      </div>
    </FeatureGate>
  );
}
