import type { Metadata } from "next";
import { getClassroomWithSubmissions } from "@/lib/classroom-db";
import { formatClassroomCodeDisplay, normalizeClassroomCode } from "@/lib/classroom-types";
import { getRequestOrigin } from "@/lib/request-origin";
import ClassroomDetailClient from "./ClassroomDetailClient";

function parseRequestedTopic(raw?: string | string[]): number | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return undefined;
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 1 ? n : undefined;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ topic?: string | string[] }>;
}): Promise<Metadata> {
  const { code } = await params;
  const resolvedSearch = await searchParams;
  const requestedTopic = parseRequestedTopic(resolvedSearch?.topic);
  const cleanCode = normalizeClassroomCode(code);
  const displayCode = formatClassroomCodeDisplay(cleanCode);
  const origin = await getRequestOrigin();
  const pageUrl = requestedTopic
    ? `${origin}/classroom/${cleanCode}?topic=${requestedTopic}`
    : `${origin}/classroom/${cleanCode}`;
  const ogImageUrl = `${origin}/opengraph-image`;

  const bundle = await getClassroomWithSubmissions(cleanCode).catch(() => null);
  if (!bundle?.classroom) {
    const fallbackTitle = `Classroom ${displayCode} · Fey`;
    const fallbackDesc =
      "Join this Fey Classroom to learn, record your 90-second take, and unlock your friends' voice explanations.";
    return {
      title: fallbackTitle,
      description: fallbackDesc,
      openGraph: {
        title: fallbackTitle,
        description: fallbackDesc,
        url: pageUrl,
        type: "website",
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
  const targetSlot = requestedTopic
    ? classroom.slots.find((s) => s.slotNumber === requestedTopic)
    : undefined;

  if (targetSlot) {
    const slotCount = submissions.filter((s) => s.slotNumber === targetSlot.slotNumber).length;
    const shortTopic =
      targetSlot.topicText.length > 96
        ? `${targetSlot.topicText.slice(0, 93).trimEnd()}...`
        : targetSlot.topicText;
    const title = `Topic ${targetSlot.slotNumber}: ${shortTopic} · ${classroom.title}`;
    const description =
      classroom.isPublic
        ? `Public Fey Classroom ("${classroom.title}") · Topic ${targetSlot.slotNumber} (${targetSlot.category}): "${shortTopic}". Read the foundational brief or try a ${classroom.speakingDurationSec}s take.`
        : slotCount > 0
        ? `Topic ${targetSlot.slotNumber} in "${classroom.title}": "${shortTopic}". Record your ${classroom.speakingDurationSec}s take to unlock everyone's audio.`
        : `Topic ${targetSlot.slotNumber} in "${classroom.title}" (${classroom.totalTopics}-topic Classroom): "${shortTopic}".`;

    const topicOgParams = new URLSearchParams({
      mode: "topic",
      title: targetSlot.topicText,
      category: targetSlot.category,
      classroom: classroom.title,
      slot: `Topic ${targetSlot.slotNumber} of ${classroom.totalTopics}`,
      sec: String(classroom.speakingDurationSec || 90),
      public: classroom.isPublic ? "1" : "0",
    });
    const topicOgUrl = `${origin}/api/og/classroom?${topicOgParams.toString()}`;

    return {
      title,
      description,
      openGraph: {
        title: `Topic ${targetSlot.slotNumber} · ${classroom.title}`,
        description,
        url: pageUrl,
        type: "website",
        images: [{ url: topicOgUrl, width: 1200, height: 630, alt: title, type: "image/png" }],
      },
      twitter: {
        card: "summary_large_image",
        title: `Topic ${targetSlot.slotNumber} · ${classroom.title}`,
        description,
        images: [topicOgUrl],
      },
    };
  }

  const title = `${classroom.title} (${displayCode}) · Fey Classroom`;
  const description = classroom.isPublic
    ? `Browse all ${classroom.totalTopics} topics & curated briefs in "${classroom.title}", hosted by ${classroom.hostName} on Fey.`
    : `${classroom.hostName} invited you to "${classroom.title}" — a ${classroom.totalTopics}-topic Fey Classroom. Learn each topic and record a ${classroom.speakingDurationSec}s take to unlock your circle's audio.`;

  const classroomOgParams = new URLSearchParams({
    mode: "classroom",
    title: classroom.title,
    classroom: displayCode,
    by: classroom.hostName,
    topics: String(classroom.totalTopics),
    sec: String(classroom.speakingDurationSec || 90),
    public: classroom.isPublic ? "1" : "0",
  });
  const classroomOgUrl = `${origin}/api/og/classroom?${classroomOgParams.toString()}`;

  return {
    title,
    description,
    openGraph: {
      title: `${classroom.title} · Fey Classroom`,
      description,
      url: pageUrl,
      type: "website",
      images: [{ url: classroomOgUrl, width: 1200, height: 630, alt: title, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${classroom.title} · Fey Classroom`,
      description,
      images: [classroomOgUrl],
    },
  };
}

export default async function ClassroomCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ topic?: string | string[] }>;
}) {
  const { code } = await params;
  const resolvedSearch = await searchParams;
  const requestedTopic = parseRequestedTopic(resolvedSearch?.topic);
  return (
    <ClassroomDetailClient
      code={normalizeClassroomCode(code)}
      initialTopicSlot={requestedTopic}
    />
  );
}
