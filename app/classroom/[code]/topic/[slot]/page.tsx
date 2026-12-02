import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getClassroomWithSubmissions } from "@/lib/classroom-db";
import {
  formatClassroomCodeDisplay,
  isSubmissionPublicOnSlot,
  normalizeClassroomCode,
} from "@/lib/classroom-types";
import { getRequestOrigin } from "@/lib/request-origin";
import TopicPrimerClient from "./TopicPrimerClient";

function formatStudiedBy(hostName: string, memberNames: string[]): string {
  const unique = Array.from(
    new Set(memberNames.map((n) => n.trim()).filter((n) => n && n !== "Scholar"))
  );
  if (unique.length === 0) return hostName || "a Fey scholar";
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} & ${unique[1]}`;
  return `${unique[0]}, ${unique[1]} & ${unique.length - 2} more`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string; slot: string }>;
}): Promise<Metadata> {
  const { code, slot } = await params;
  const cleanCode = normalizeClassroomCode(code);
  const slotNum = Math.max(1, Number.parseInt(slot, 10) || 1);
  const origin = await getRequestOrigin();
  const pageUrl = `${origin}/classroom/${cleanCode}/topic/${slotNum}`;
  const ogImageUrl = `${origin}/opengraph-image`;

  const bundle = await getClassroomWithSubmissions(cleanCode).catch(() => null);
  const slotObj = bundle?.classroom?.slots.find((s) => s.slotNumber === slotNum);

  if (!bundle?.classroom || !slotObj) {
    const fallbackTitle = `Topic Guide · Fey`;
    const fallbackDesc =
      "Read the quick overview and curated sources on Fey, then test your understanding in 90 seconds.";
    return {
      title: fallbackTitle,
      description: fallbackDesc,
      openGraph: {
        title: fallbackTitle,
        description: fallbackDesc,
        url: pageUrl,
        type: "article",
        images: [{ url: ogImageUrl, width: 1200, height: 630, alt: fallbackTitle, type: "image/png" }],
      },
      twitter: {
        card: "summary_large_image",
        title: fallbackTitle,
        description: fallbackDesc,
        images: [ogImageUrl],
      },
    };
  }

  const { classroom, submissions } = bundle;
  const studiedBy = formatStudiedBy(
    classroom.hostName,
    classroom.members.map((m) => m.username)
  );
  const hasPublicAudio = submissions.some(
    (s) =>
      s.slotNumber === slotNum &&
      Boolean(s.audioUrl) &&
      isSubmissionPublicOnSlot(slotObj, s.userId, s.username)
  );
  const shortTopic =
    slotObj.topicText.length > 90
      ? `${slotObj.topicText.slice(0, 87).trimEnd()}...`
      : slotObj.topicText;
  const title = `${shortTopic} · Fey`;
  const description = `Quick overview & curated reading on ${slotObj.category} — studied by ${studiedBy} in "${classroom.title}" (${formatClassroomCodeDisplay(cleanCode)}).`;

  const ogParams = new URLSearchParams({
    mode: "primer",
    title: slotObj.topicText,
    category: slotObj.category,
    classroom: classroom.title,
    by: studiedBy,
    sec: String(classroom.speakingDurationSec || 90),
    audio: hasPublicAudio ? "1" : "0",
  });
  const dynamicOgImageUrl = `${origin}/api/og/classroom?${ogParams.toString()}`;

  return {
    title,
    description,
    openGraph: {
      title: shortTopic,
      description,
      url: pageUrl,
      type: "article",
      images: [{ url: dynamicOgImageUrl, width: 1200, height: 630, alt: title, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: shortTopic,
      description,
      images: [dynamicOgImageUrl],
    },
  };
}

export default async function ClassroomTopicPrimerPage({
  params,
}: {
  params: Promise<{ code: string; slot: string }>;
}) {
  const { code, slot } = await params;
  const cleanCode = normalizeClassroomCode(code);
  const slotNum = Math.max(1, Number.parseInt(slot, 10) || 1);

  const bundle = await getClassroomWithSubmissions(cleanCode).catch(() => null);
  const slotObj = bundle?.classroom?.slots.find((s) => s.slotNumber === slotNum);

  if (!bundle?.classroom || !slotObj) {
    notFound();
  }

  const { classroom, submissions } = bundle;

  // Strictly filter to ONLY submissions whose author explicitly opted in for public playback
  const publicTakes = submissions
    .filter(
      (s) =>
        s.slotNumber === slotNum &&
        Boolean(s.audioUrl) &&
        isSubmissionPublicOnSlot(slotObj, s.userId, s.username)
    )
    .map((s) => ({
      id: s.id,
      username: s.username,
      avatar: s.avatar,
      durationSeconds: s.durationSeconds,
      audioUrl: s.audioUrl as string,
      submittedAt: s.submittedAt,
    }));

  const studiedBy = formatStudiedBy(
    classroom.hostName,
    classroom.members.map((m) => m.username)
  );

  return (
    <TopicPrimerClient
      classroomCode={cleanCode}
      classroomTitle={classroom.title}
      isClassroomPublic={Boolean(classroom.isPublic)}
      totalTopics={classroom.totalTopics}
      speakingDurationSec={classroom.speakingDurationSec || 90}
      researchDurationMin={classroom.researchDurationMin || 10}
      studiedBy={studiedBy}
      slot={slotObj}
      publicTakes={publicTakes}
    />
  );
}
