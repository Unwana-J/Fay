"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Headphones,
  Mic,
  Pause,
  Play,
  RefreshCw,
  Share2,
  Users,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { type ClassroomSlot } from "@/lib/classroom-types";
import { CATEGORY_COLORS, type Topic } from "@/lib/topics";
import {
  type ResearchPack,
  cacheResearch,
  getCachedResearch,
} from "@/lib/research-types";
import { copyTextToClipboard } from "@/lib/clipboard";
import { toXSafeUrl } from "@/lib/share-origin";
import UserAvatar from "@/components/ui/UserAvatar";

interface PublicTakeItem {
  id: string;
  username: string;
  avatar: string;
  durationSeconds: number;
  audioUrl: string;
  submittedAt: string;
}

interface TopicPrimerClientProps {
  classroomCode: string;
  classroomTitle: string;
  isClassroomPublic: boolean;
  totalTopics: number;
  speakingDurationSec: number;
  researchDurationMin: number;
  studiedBy: string;
  slot: ClassroomSlot;
  publicTakes: PublicTakeItem[];
}

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function TopicPrimerClient({
  classroomCode,
  classroomTitle,
  isClassroomPublic,
  totalTopics,
  speakingDurationSec,
  researchDurationMin,
  studiedBy,
  slot,
  publicTakes,
}: TopicPrimerClientProps) {
  const router = useRouter();
  const { startSession } = useAppStore();

  const [pack, setPack] = useState<ResearchPack | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Audio playback state for opted-in public takes
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25 | 1.5>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Quick check quiz answers
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  const catColor = CATEGORY_COLORS[slot.category] || "var(--olive)";

  async function loadResearchPack(forceRefresh = false) {
    setError(null);
    if (!forceRefresh) {
      const cached = getCachedResearch(slot.topicId);
      if (cached && cached.sections && cached.sections.length > 0) {
        setPack(cached);
        setLoading(false);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await fetch("/api/ai/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId: slot.topicId,
          topic: slot.topicText,
          category: slot.category,
          difficulty: slot.difficulty || "Novice",
          tags: slot.tags || [],
        }),
      });
      if (!res.ok) {
        throw new Error("Could not load the reading brief right now.");
      }
      const data = (await res.json()) as ResearchPack;
      setPack(data);
      if (!data.degraded) {
        cacheResearch(data);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load the curated reading brief right now."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResearchPack(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot.topicId, slot.topicText]);

  function getPrimerUrl() {
    if (typeof window === "undefined") {
      return `https://fey.lokinlabs.com.ng/classroom/${classroomCode}/topic/${slot.slotNumber}`;
    }
    return `${window.location.origin}/classroom/${classroomCode}/topic/${slot.slotNumber}`;
  }

  async function handleCopyPrimerLink() {
    await copyTextToClipboard(getPrimerUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleWhatsAppShare() {
    const url = getPrimerUrl();
    const msg = `Want a quick foundation on "${slot.topicText}"? Here is the curated brief & sources on Fey: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function handleXShare() {
    const xUrl = toXSafeUrl(getPrimerUrl());
    const msg = `Quick foundation & curated reading on "${slot.topicText}" (studied with ${studiedBy} on Fey):`;
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}&url=${encodeURIComponent(xUrl)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  function handleTogglePlay(take: PublicTakeItem) {
    if (!audioRef.current) return;
    if (playingId === take.id) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    setPlayingId(take.id);
    audioRef.current.src = take.audioUrl;
    audioRef.current.playbackRate = playbackRate;
    audioRef.current.currentTime = 0;
    audioRef.current.play().catch(() => setPlayingId(null));
  }

  function cycleSpeed() {
    const next: 1 | 1.25 | 1.5 =
      playbackRate === 1 ? 1.25 : playbackRate === 1.25 ? 1.5 : 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  }

  function handlePracticeSolo(stage: "research" | "speaking") {
    const topicObj: Topic = {
      id: slot.topicId,
      text: slot.topicText,
      category: slot.category,
      difficulty: slot.difficulty || "Novice",
      tags: slot.tags || [],
    };
    const sessionId = startSession(
      topicObj,
      researchDurationMin || 10,
      stage,
      speakingDurationSec || 90
    );
    router.push(`/session/${sessionId}`);
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <audio
        ref={audioRef}
        onEnded={() => setPlayingId(null)}
        onError={() => setPlayingId(null)}
        className="hidden"
      />

      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap mb-6">
        <div className="flex items-center gap-3">
          {isClassroomPublic ? (
            <Link
              href={`/classroom/${classroomCode}?topic=${slot.slotNumber}`}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold hover:text-[var(--olive)] transition-colors"
              style={{ color: "var(--text-dim)" }}
            >
              <ArrowLeft size={14} />
              <span>Browse Full Classroom</span>
            </Link>
          ) : (
            <Link
              href="/discover"
              className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold hover:text-[var(--olive)] transition-colors"
              style={{ color: "var(--text-dim)" }}
            >
              <ArrowLeft size={14} />
              <span>Explore Fey</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopyPrimerLink}
            className="px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          >
            {copied ? (
              <Check size={13} className="text-[var(--olive)]" />
            ) : (
              <Copy size={13} />
            )}
            <span>{copied ? "Link Copied" : "Copy Primer Link"}</span>
          </button>

          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-[var(--olive)] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 size={12} />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleXShare}
            className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-[#14171A] text-white cursor-pointer"
          >
            Share on X
          </button>
        </div>
      </div>

      {/* Editorial Topic Header Card */}
      <div
        className="rounded-2xl border-[1.5px] p-5 sm:p-7 mb-6 surface"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-[var(--bg-input)] text-[var(--olive)]">
            <Globe size={11} />
            <span>Public Topic Primer</span>
          </span>
          <span
            className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md"
            style={{
              backgroundColor: `${catColor}15`,
              color: catColor,
              border: `1px solid ${catColor}30`,
            }}
          >
            {slot.category}
          </span>
          <span
            className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border"
            style={{ borderColor: "var(--border-dim)", color: "var(--text-mute)" }}
          >
            {slot.difficulty || "Novice"}
          </span>
        </div>

        <h1
          className="font-serif font-bold text-2xl sm:text-3xl leading-snug mb-3"
          style={{ color: "var(--text)" }}
        >
          {slot.topicText}
        </h1>

        <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
          Studied by <span className="font-semibold" style={{ color: "var(--text)" }}>{studiedBy}</span>{" "}
          in{" "}
          {isClassroomPublic ? (
            <Link
              href={`/classroom/${classroomCode}?topic=${slot.slotNumber}`}
              className="underline underline-offset-2 font-semibold hover:text-[var(--olive)]"
              style={{ color: "var(--text)" }}
            >
              {classroomTitle}
            </Link>
          ) : (
            <span className="font-semibold" style={{ color: "var(--text)" }}>
              {classroomTitle}
            </span>
          )}{" "}
          (Topic {slot.slotNumber} of {totalTopics}). Read the foundation below, then try articulating it in your own words.
        </p>
      </div>

      {/* Opt-in Public Voice Explainers (only shown when authors opted in) */}
      {publicTakes.length > 0 && (
        <div
          className="rounded-2xl border-[1.5px] p-5 sm:p-6 mb-6 surface"
          style={{ borderColor: "var(--olive)" }}
        >
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <Headphones size={15} className="text-[var(--olive)]" />
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--olive)]">
                Shared Voice Explainers ({publicTakes.length})
              </span>
            </div>
            <button
              type="button"
              onClick={cycleSpeed}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text-dim)" }}
            >
              {playbackRate}x Speed
            </button>
          </div>

          <div className="space-y-3">
            {publicTakes.map((take) => {
              const isPlaying = playingId === take.id;
              return (
                <div
                  key={take.id}
                  className="rounded-xl border p-3.5 flex items-center justify-between gap-3"
                  style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePlay(take)}
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-white transition-transform active:scale-95 cursor-pointer"
                      style={{ background: "var(--terra)" }}
                      aria-label={isPlaying ? "Pause voice take" : "Play voice take"}
                    >
                      {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <UserAvatar avatar={take.avatar} size="xs" />
                        <span className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>
                          {take.username}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono mt-0.5" style={{ color: "var(--text-mute)" }}>
                        {formatDuration(take.durationSeconds)} voice explanation
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Foundational Brief & Curated Reading */}
      <div
        className="rounded-2xl border-[1.5px] p-5 sm:p-7 mb-6 surface"
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen size={15} className="text-[var(--olive)]" />
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--olive)]">
              Foundational Brief & Curated Sources
            </span>
          </div>
          {!loading && error && (
            <button
              type="button"
              onClick={() => loadResearchPack(true)}
              className="px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold flex items-center gap-1 cursor-pointer"
              style={{ borderColor: "var(--border)", color: "var(--text-dim)" }}
            >
              <RefreshCw size={11} />
              <span>Retry</span>
            </button>
          )}
        </div>

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-4 rounded bg-[var(--bg-input)] w-3/4" />
            <div className="h-3 rounded bg-[var(--bg-input)] w-full" />
            <div className="h-3 rounded bg-[var(--bg-input)] w-5/6" />
            <div className="h-24 rounded-xl bg-[var(--bg-input)] w-full mt-4" />
            <div className="h-24 rounded-xl bg-[var(--bg-input)] w-full" />
          </div>
        ) : error || !pack ? (
          <div
            className="rounded-xl border p-4 text-xs sm:text-sm"
            style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
          >
            {error || "Could not load the reading brief right now. Try refreshing in a moment."}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Core Idea / Gist */}
            <div
              className="rounded-xl border p-4 sm:p-5"
              style={{ background: "rgba(68, 78, 44, 0.06)", borderColor: "var(--olive)" }}
            >
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--olive)] mb-1.5">
                Core Takeaway
              </div>
              <p className="font-serif font-semibold text-base sm:text-lg leading-snug mb-2" style={{ color: "var(--text)" }}>
                {pack.gist}
              </p>
              {pack.summary && (
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                  {pack.summary}
                </p>
              )}
            </div>

            {/* Structured Sections */}
            {Array.isArray(pack.sections) && pack.sections.length > 0 && (
              <div className="space-y-5">
                {pack.sections.map((section, idx) => (
                  <div key={idx}>
                    <h2
                      className="font-serif font-bold text-base sm:text-lg mb-2"
                      style={{ color: "var(--text)" }}
                    >
                      {section.heading}
                    </h2>
                    <div className="space-y-2.5">
                      {section.body
                        .split(/\n\n+/)
                        .map((p) => p.trim())
                        .filter(Boolean)
                        .map((para, pIdx) => (
                          <p
                            key={pIdx}
                            className="text-sm leading-relaxed"
                            style={{ color: "var(--text-dim)" }}
                          >
                            {para}
                          </p>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick Comprehension Check */}
            {Array.isArray(pack.quiz) && pack.quiz.length > 0 && (
              <div
                className="pt-5 border-t"
                style={{ borderColor: "var(--border-dim)" }}
              >
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--olive)] mb-3">
                  Quick Comprehension Check
                </div>
                <div className="space-y-4">
                  {pack.quiz.map((q, qIdx) => {
                    const picked = selectedAnswers[qIdx];
                    const answered = typeof picked === "number";
                    return (
                      <div
                        key={qIdx}
                        className="rounded-xl border p-4"
                        style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)" }}
                      >
                        <p className="text-sm font-semibold mb-2.5" style={{ color: "var(--text)" }}>
                          {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const isPicked = picked === oIdx;
                            const isCorrect = oIdx === q.correctIndex;
                            let borderColor = "var(--border)";
                            let bg = "var(--bg-card)";
                            if (answered) {
                              if (isCorrect) {
                                borderColor = "var(--olive)";
                                bg = "rgba(68, 78, 44, 0.12)";
                              } else if (isPicked) {
                                borderColor = "var(--red)";
                                bg = "rgba(181, 58, 58, 0.08)";
                              }
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() =>
                                  setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                }
                                className="text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer"
                                style={{ borderColor, background: bg, color: "var(--text)" }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {answered && q.explanation && (
                          <p className="text-xs mt-2.5 leading-relaxed" style={{ color: "var(--text-dim)" }}>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Curated Sources */}
            {Array.isArray(pack.sources) && pack.sources.length > 0 && (
              <div
                className="pt-5 border-t"
                style={{ borderColor: "var(--border-dim)" }}
              >
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--olive)] mb-3">
                  Curated Sources ({pack.sources.length})
                </div>
                <div className="space-y-2">
                  {pack.sources.map((src) => (
                    <a
                      key={src.id}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-3 p-3 rounded-xl border hover:border-[var(--olive)] transition-colors"
                      style={{ background: "var(--bg-panel)", borderColor: "var(--border-dim)" }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-input)] text-[var(--olive)]">
                            {src.id}
                          </span>
                          <span className="text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
                            {src.publisher}
                            {src.year ? ` · ${src.year}` : ""}
                          </span>
                        </div>
                        <div className="text-xs sm:text-sm font-semibold" style={{ color: "var(--text)" }}>
                          {src.title}
                        </div>
                      </div>
                      <ExternalLink size={14} className="shrink-0 mt-1" style={{ color: "var(--text-mute)" }} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* The Fey Growth Loop CTA */}
      <div
        className="rounded-2xl border-[1.5px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 surface"
        style={{ borderColor: "var(--terra)" }}
      >
        <div>
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--terra)] mb-1">
            The Feynman Test
          </div>
          <h3 className="font-serif font-bold text-lg mb-1" style={{ color: "var(--text)" }}>
            Can you explain this in {speakingDurationSec} seconds?
          </h3>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
            True understanding starts when you close the brief and say it out loud in your own words.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => handlePracticeSolo("speaking")}
            className="btn-terra px-4 py-2.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Mic size={13} />
            <span>Try a {speakingDurationSec}s Take</span>
          </button>

          <Link
            href="/classroom"
            className="px-3.5 py-2.5 rounded-xl border text-xs font-mono font-semibold flex items-center gap-1.5 hover:border-[var(--olive)] transition-colors"
            style={{ borderColor: "var(--border)", color: "var(--text)" }}
          >
            <Users size={13} />
            <span>Start a Classroom</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
