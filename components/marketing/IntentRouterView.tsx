"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Calculator,
  ChevronRight,
  Gamepad2,
  KeyRound,
  Mic,
  Presentation,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import FeyLogo from "@/components/ui/FeyLogo";
import { analytics } from "@/lib/analytics";
import { useFeatureStore } from "@/store/useFeatureStore";
import { useAppStore } from "@/store/useAppStore";

interface IntentRouterViewProps {
  /** When true, renders as a full-screen overlay modal over the landing page */
  isModal?: boolean;
  onClose?: () => void;
  /** Triggered when a new visitor picks "Practice Thinking & Speaking" or "Sign In" */
  onOpenOnboarding?: (mode: "create" | "signin") => void;
}

type ExpandedCard = null | "host" | "solo" | "code";
type CodeTarget = "trivia_league" | "articulate" | "classroom";

export default function IntentRouterView({
  isModal = false,
  onClose,
  onOpenOnboarding,
}: IntentRouterViewProps) {
  const router = useRouter();
  const isOnboarded = useAppStore((s) => s.isOnboarded);
  const { features, fetchFeatures } = useFeatureStore();

  const [expanded, setExpanded] = useState<ExpandedCard>(null);
  const [joinCode, setJoinCode] = useState("");
  const [codeTarget, setCodeTarget] = useState<CodeTarget>("trivia_league");
  const [codeError, setCodeError] = useState("");

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  const enableArticulate =
    (features?.enableOnlineArticulate ?? true) || (features?.enablePassThePhone ?? true);
  const enableTrivia = features?.enableTrivia ?? true;
  const enablePodium = features?.enablePodium ?? true;
  const enableMathletics = features?.enableMathletics ?? true;
  const enableCustomTrivia = features?.enableCustomTrivia ?? false;

  function go(intent: string, href: string) {
    analytics.track("intent_selected", { intent, destination: href });
    if (onClose) onClose();
    router.push(href);
  }

  function handleStudyIntent() {
    analytics.track("intent_selected", { intent: "study_speak", destination: "/" });
    if (!isOnboarded && onOpenOnboarding) {
      if (onClose) onClose();
      onOpenOnboarding("create");
      return;
    }
    if (onClose) onClose();
    router.push("/");
  }

  function handleCodeInput(val: string) {
    const clean = val.toUpperCase().replace(/[^A-Z0-9-]/g, "");
    setJoinCode(clean);
    setCodeError("");
    // Smart auto-detect by standard Fey code lengths
    if (clean.length === 4) {
      setCodeTarget("articulate");
    } else if (clean.length === 6) {
      setCodeTarget("trivia_league");
    }
  }

  function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setCodeError("Enter at least 4 characters from your friend's code.");
      return;
    }
    const href =
      codeTarget === "articulate"
        ? `/play/room/${clean}`
        : codeTarget === "classroom"
        ? `/classroom/${clean}`
        : `/games/trivia/league/${clean}`;
    go(`join_code_${codeTarget}`, href);
  }

  const cardBody = (
    <div
      className={`w-full max-w-2xl mx-auto ${
        isModal
          ? "rounded-3xl border p-6 sm:p-8 shadow-2xl max-h-[92dvh] overflow-y-auto"
          : "py-8 sm:py-12 px-4 sm:px-6"
      }`}
      style={
        isModal
          ? { background: "var(--bg-card)", borderColor: "var(--border)" }
          : undefined
      }
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <FeyLogo size={24} />
            <span
              className="text-[11px] font-mono uppercase tracking-[0.14em] font-semibold"
              style={{ color: "var(--olive)" }}
            >
              Quick Start
            </span>
          </div>
          <h1
            className="font-serif text-2xl sm:text-3xl font-bold tracking-tight"
            style={{ color: "var(--text)" }}
          >
            What brings you to Fey today?
          </h1>
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
            Pick one option and we&apos;ll take you straight there—no menus to figure out.
          </p>
        </div>

        {isModal && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close intent screen"
            className="p-2 rounded-xl border hover:bg-[var(--bg-input)] transition-colors cursor-pointer shrink-0"
            style={{ borderColor: "var(--border-dim)", color: "var(--text-mute)" }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* 4 Intent Cards */}
      <div className="space-y-3">
        {/* 1. Host a Game with Friends */}
        <div
          className="surface border rounded-2xl overflow-hidden transition-colors"
          style={{
            borderColor: expanded === "host" ? "var(--terra)" : "var(--border-dim)",
          }}
        >
          <button
            type="button"
            onClick={() => setExpanded(expanded === "host" ? null : "host")}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-input)]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  background: "rgba(122, 28, 46, 0.1)",
                  borderColor: "rgba(122, 28, 46, 0.25)",
                  color: "var(--terra)",
                }}
              >
                <Users size={18} />
              </div>
              <div>
                <div className="font-serif text-base sm:text-lg font-bold" style={{ color: "var(--text)" }}>
                  Host a Game with Friends
                </div>
                <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-dim)" }}>
                  Play live in a room, on a group call, or send a quiz link to your circle.
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className={`shrink-0 transition-transform ${expanded === "host" ? "rotate-90" : ""}`}
              style={{ color: "var(--text-mute)" }}
            />
          </button>

          {expanded === "host" && (
            <div
              className="px-4 sm:px-5 pb-4 pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
            >
              {enableArticulate && (
                <button
                  type="button"
                  onClick={() => go("host_articulate", "/play")}
                  className="p-3.5 rounded-xl border text-left hover:border-[var(--terra)] transition-colors cursor-pointer"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                      <Gamepad2 size={14} style={{ color: "var(--terra)" }} />
                      Articulate (Live Room)
                    </span>
                    <ArrowRight size={13} style={{ color: "var(--text-mute)" }} />
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                    Fast-paced team word describing—live room or pass-the-phone.
                  </p>
                </button>
              )}

              {enableTrivia && (
                <button
                  type="button"
                  onClick={() => go("host_trivia_league", "/games/trivia")}
                  className="p-3.5 rounded-xl border text-left hover:border-[var(--olive)] transition-colors cursor-pointer"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                      <Trophy size={14} style={{ color: "var(--olive)" }} />
                      Group Trivia League
                    </span>
                    <ArrowRight size={13} style={{ color: "var(--text-mute)" }} />
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                    Share one link—friends compete on the same questions & leaderboard.
                  </p>
                </button>
              )}

              {enablePodium && (
                <button
                  type="button"
                  onClick={() => go("host_podium", "/podium")}
                  className="p-3.5 rounded-xl border text-left hover:border-[var(--gold)] transition-colors cursor-pointer"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                      <Presentation size={14} style={{ color: "var(--gold)" }} />
                      The Podium (Slide Night)
                    </span>
                    <ArrowRight size={13} style={{ color: "var(--text-mute)" }} />
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                    Impromptu 5-slide hot takes for hangouts and party nights.
                  </p>
                </button>
              )}

              {enableCustomTrivia && (
                <button
                  type="button"
                  onClick={() => go("host_custom_trivia", "/games/custom-trivia")}
                  className="p-3.5 rounded-xl border text-left hover:border-[var(--terra)] transition-colors cursor-pointer"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                      <Sparkles size={14} style={{ color: "var(--terra)" }} />
                      Custom Trivia
                    </span>
                    <ArrowRight size={13} style={{ color: "var(--text-mute)" }} />
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                    Write your own inside-joke or event questions (or draft with AI).
                  </p>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 2. Play a Quick Solo Brain Game */}
        <div
          className="surface border rounded-2xl overflow-hidden transition-colors"
          style={{
            borderColor: expanded === "solo" ? "var(--olive)" : "var(--border-dim)",
          }}
        >
          <button
            type="button"
            onClick={() => setExpanded(expanded === "solo" ? null : "solo")}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-input)]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  background: "rgba(68, 78, 44, 0.1)",
                  borderColor: "rgba(68, 78, 44, 0.25)",
                  color: "var(--olive)",
                }}
              >
                <Brain size={18} />
              </div>
              <div>
                <div className="font-serif text-base sm:text-lg font-bold" style={{ color: "var(--text)" }}>
                  Play a Quick Solo Brain Game
                </div>
                <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-dim)" }}>
                  Jump straight into a 3-minute quiz or 25-second mental math—no setup needed.
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className={`shrink-0 transition-transform ${expanded === "solo" ? "rotate-90" : ""}`}
              style={{ color: "var(--text-mute)" }}
            />
          </button>

          {expanded === "solo" && (
            <div
              className="px-4 sm:px-5 pb-4 pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
            >
              {enableTrivia && (
                <button
                  type="button"
                  onClick={() => go("solo_trivia", "/games/trivia")}
                  className="p-3.5 rounded-xl border text-left hover:border-[var(--olive)] transition-colors cursor-pointer"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                      <Trophy size={14} style={{ color: "var(--olive)" }} />
                      Naija &amp; World Trivia
                    </span>
                    <ArrowRight size={13} style={{ color: "var(--text-mute)" }} />
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                    5-question quick quiz with instant explanations.
                  </p>
                </button>
              )}

              {enableMathletics && (
                <button
                  type="button"
                  onClick={() => go("solo_quant", "/games/mathletics")}
                  className="p-3.5 rounded-xl border text-left hover:border-[var(--olive)] transition-colors cursor-pointer"
                  style={{ background: "var(--bg-card)", borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                      <Calculator size={14} style={{ color: "var(--olive)" }} />
                      Daily Quant (Adaptive Math &amp; Speed Sprints)
                    </span>
                    <ArrowRight size={13} style={{ color: "var(--text-mute)" }} />
                  </div>
                  <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                    Rapid arithmetic, logic, and probability drills.
                  </p>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 3. Sharpen How I Think & Speak */}
        <button
          type="button"
          onClick={handleStudyIntent}
          className="w-full surface border rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:border-[var(--olive)] hover:bg-[var(--bg-input)]/60 transition-colors cursor-pointer"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-start gap-3.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                background: "rgba(166, 124, 30, 0.1)",
                borderColor: "rgba(166, 124, 30, 0.28)",
                color: "var(--gold)",
              }}
            >
              <Mic size={18} />
            </div>
            <div>
              <div className="font-serif text-base sm:text-lg font-bold" style={{ color: "var(--text)" }}>
                Practice Thinking &amp; Speaking
              </div>
              <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-dim)" }}>
                Pick one topic and explain it simply in 90 seconds in your own voice.
              </p>
            </div>
          </div>
          <ArrowRight size={18} className="shrink-0" style={{ color: "var(--text-mute)" }} />
        </button>

        {/* 4. I Have a Join Code */}
        <div
          className="surface border rounded-2xl overflow-hidden transition-colors"
          style={{
            borderColor: expanded === "code" ? "var(--olive)" : "var(--border-dim)",
          }}
        >
          <button
            type="button"
            onClick={() => setExpanded(expanded === "code" ? null : "code")}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-input)]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-start gap-3.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                style={{
                  background: "var(--bg-input)",
                  borderColor: "var(--border-dim)",
                  color: "var(--text-dim)",
                }}
              >
                <KeyRound size={18} />
              </div>
              <div>
                <div className="font-serif text-base sm:text-lg font-bold" style={{ color: "var(--text)" }}>
                  I Have a Friend&apos;s Code
                </div>
                <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-dim)" }}>
                  Jump straight into a live Articulate room, Trivia League, or Classroom.
                </p>
              </div>
            </div>
            <ChevronRight
              size={18}
              className={`shrink-0 transition-transform ${expanded === "code" ? "rotate-90" : ""}`}
              style={{ color: "var(--text-mute)" }}
            />
          </button>

          {expanded === "code" && (
            <form
              onSubmit={handleJoinByCode}
              className="px-4 sm:px-5 pb-4 pt-3 border-t space-y-3"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
            >
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "trivia_league", label: "Trivia League" },
                    { id: "articulate", label: "Articulate Room" },
                    { id: "classroom", label: "Classroom" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCodeTarget(item.id)}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold cursor-pointer"
                    style={{
                      borderColor: codeTarget === item.id ? "var(--olive)" : "var(--border-dim)",
                      background: codeTarget === item.id ? "var(--bg-card)" : "transparent",
                      color: codeTarget === item.id ? "var(--olive)" : "var(--text-dim)",
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => handleCodeInput(e.target.value)}
                  placeholder="Enter code (e.g. WEZ4UV)"
                  maxLength={12}
                  autoFocus
                  className="flex-1 px-3.5 py-2.5 rounded-xl border text-sm font-mono uppercase focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                  style={{ borderColor: "var(--border-dim)", background: "var(--bg-card)", color: "var(--text)" }}
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0"
                  style={{ background: "var(--terra)" }}
                >
                  Join Now
                </button>
              </div>

              {codeError && (
                <p className="text-xs font-mono" style={{ color: "var(--red)" }}>
                  {codeError}
                </p>
              )}
            </form>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 pt-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs" style={{ borderColor: "var(--border-dim)" }}>
        {!isModal ? (
          <button
            type="button"
            onClick={() => router.push("/games")}
            className="inline-flex items-center gap-1.5 font-mono hover:opacity-80 cursor-pointer"
            style={{ color: "var(--text-mute)" }}
          >
            <ArrowLeft size={13} />
            <span>Browse all games</span>
          </button>
        ) : (
          <span style={{ color: "var(--text-mute)" }}>
            Already have a Fey account?
          </span>
        )}

        {onOpenOnboarding ? (
          <button
            type="button"
            onClick={() => {
              if (onClose) onClose();
              onOpenOnboarding("signin");
            }}
            className="font-mono font-semibold hover:underline cursor-pointer"
            style={{ color: "var(--olive)" }}
          >
            Sign in to your account
          </button>
        ) : (
          <button
            type="button"
            onClick={() => router.push("/")}
            className="font-mono font-semibold hover:underline cursor-pointer"
            style={{ color: "var(--olive)" }}
          >
            Go to Dashboard
          </button>
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Choose what brings you to Fey"
      >
        {cardBody}
      </div>
    );
  }

  return <div className="min-h-dvh">{cardBody}</div>;
}
