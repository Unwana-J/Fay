import type { Metadata } from "next";
import { Suspense } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  getInMemoryTreeNodes,
  type CampaignTreeNode,
} from "@/app/api/campaigns/tree/route";
import {
  POLITICIAN_MAP,
  type PoliticianChallengePayload,
  type PoliticianId,
  type SavedPoliticianRecord,
} from "@/lib/politician-quiz";
import PoliticianQuizClient from "@/app/games/politician/PoliticianQuizClient";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function resolveNodeById(id: string): Promise<CampaignTreeNode | null> {
  const cleanId = (id || "").trim().slice(0, 24);
  if (!cleanId) return null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("campaign_tree_nodes")
      .select("*")
      .eq("id", cleanId)
      .maybeSingle();
    if (!error && data) {
      return data as CampaignTreeNode;
    }
  }

  return getInMemoryTreeNodes().find((n) => n.id === cleanId) ?? null;
}

function nodeToChallengePayload(
  node: CampaignTreeNode
): PoliticianChallengePayload | null {
  if (!(node.matched_result in POLITICIAN_MAP)) return null;
  const primaryId = node.matched_result as PoliticianId;
  const savedPayload = node.result_payload as Partial<SavedPoliticianRecord> | null;
  const savedMateId = savedPayload?.result?.runningMate?.id;
  const runningMateId: PoliticianId =
    savedMateId && savedMateId in POLITICIAN_MAP ? savedMateId : primaryId;

  return {
    n: node.display_name || "A friend",
    p: primaryId,
    m: Math.max(50, Math.min(99, Math.round(node.match_pct || 88))),
    r: runningMateId,
  };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const node = await resolveNodeById(id);
  const challenge = node ? nodeToChallengePayload(node) : null;

  if (challenge) {
    const pol = POLITICIAN_MAP[challenge.p];
    const title = `${challenge.n} matched ${challenge.m}% ${pol.name} — Which Nigerian Politician Are You?`;
    const description = `“${pol.tagline}” Take the 12-question cultural test on Fey to see your match and grow ${challenge.n}'s Constituency Tree.`;
    const ogImageUrl = `/api/og/politician?id=${encodeURIComponent(id)}`;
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
      "12 everyday Nigerian scenarios. 90 seconds. Discover your inner Nigerian politician, your running mate, and grow your Constituency Tree.",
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

export default async function ShortPoliticianSharePage({ params }: PageProps) {
  const { id } = await params;
  const node = await resolveNodeById(id);
  const challenge = node ? nodeToChallengePayload(node) : null;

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
      <PoliticianQuizClient
        initialChallenge={challenge}
        initialRefId={node?.id ?? id}
      />
    </Suspense>
  );
}
