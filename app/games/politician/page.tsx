import type { Metadata } from "next";
import { Suspense } from "react";
import {
  decodePoliticianChallenge,
  POLITICIAN_MAP,
} from "@/lib/politician-quiz";
import PoliticianQuizClient from "./PoliticianQuizClient";

interface PageProps {
  searchParams: Promise<{ c?: string }>;
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const params = await searchParams;
  const challenge = decodePoliticianChallenge(params?.c);

  if (challenge) {
    const pol = POLITICIAN_MAP[challenge.p];
    const title = `${challenge.n} matched ${challenge.m}% ${pol.name} — Which Nigerian Politician Are You?`;
    const description = `“${pol.tagline}” Take the 12-question cultural test on Fey to see your match and check your Coalition Compatibility with ${challenge.n}.`;
    const ogImageUrl = `/api/og/politician?c=${encodeURIComponent(params.c || "")}`;
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: title }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [ogImageUrl],
      },
    };
  }

  return {
    title: "Which Nigerian Politician Are You? · Fey Parlor",
    description:
      "12 everyday Nigerian scenarios. 90 seconds. Discover your inner Nigerian politician, your running mate, and your Political DNA.",
    openGraph: {
      title: "Which Nigerian Politician Are You? · Fey",
      description:
        "12 everyday Nigerian scenarios. Discover your inner Nigerian politician, your running mate, and share your Electoral Match Card.",
      type: "website",
      images: [
        {
          url: "/api/og/politician",
          width: 1200,
          height: 630,
          alt: "Which Nigerian Politician Are You? · Fey",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "Which Nigerian Politician Are You? · Fey",
      description:
        "12 everyday Nigerian scenarios. Discover your inner Nigerian politician, your running mate, and challenge your group chat.",
      images: ["/api/og/politician"],
    },
  };
}

export default function PoliticianQuizPage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-dvh flex items-center justify-center p-6"
          style={{ color: "var(--text-dim)" }}
        >
          Loading Electoral Match…
        </div>
      }
    >
      <PoliticianQuizClient />
    </Suspense>
  );
}
