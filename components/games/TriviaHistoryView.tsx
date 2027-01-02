"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  History,
  Trophy,
  Zap,
  Clock,
  Share2,
  RefreshCcw,
  Trash2,
  Swords,
  ChevronRight,
  CheckCircle2,
  X,
} from "lucide-react";
import { useAppStore, type TriviaHistoryItem } from "@/store/useAppStore";
import { TRIVIA_QUESTIONS } from "@/lib/trivia-questions";
import ShareTriviaModal from "@/components/games/ShareTriviaModal";
import ConcludedLeagueCard from "@/components/trivia/ConcludedLeagueCard";
import {
  computeUserLeagueSummary,
  getAllLocalLeagues,
  getDeletedLocalLeagues,
  removeLocalLeague,
  saveLocalLeague,
  saveLocalLeagueScores,
  type FriendshipLeague,
  type LeagueDailyScore,
} from "@/lib/trivia-league";
import { cn } from "@/lib/utils";

interface TriviaHistoryViewProps {
  onPlayDeck: (questionIds: string[], minutes: number) => void;
  onNewGame: () => void;
}

type HistorySectionFilter = "all" | "leagues" | "solo";

export default function TriviaHistoryView({ onPlayDeck, onNewGame }: TriviaHistoryViewProps) {
  const router = useRouter();
  const {
    profile,
    triviaHistory = [],
    seenTriviaQuestionIds = [],
    clearTriviaHistory,
  } = useAppStore();

  const [selectedForShare, setSelectedForShare] = useState<TriviaHistoryItem | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [leagues, setLeagues] = useState<FriendshipLeague[]>(() => getAllLocalLeagues());
  const [scoresByCode, setScoresByCode] = useState<Record<string, LeagueDailyScore[]>>({});
  const [sectionFilter, setSectionFilter] = useState<HistorySectionFilter>("all");
  const [extendedNotice, setExtendedNotice] = useState<{
    code: string;
    title: string;
    newDuration: number;
    addedCount: number;
  } | null>(null);

  function refreshLocalLeagues() {
    setLeagues(getAllLocalLeagues());
  }

  useEffect(() => {
    if (profile.id || profile.username) {
      const q = new URLSearchParams();
      if (profile.id) q.set("userId", profile.id);
      if (profile.username) q.set("username", profile.username);

      fetch(`/api/trivia/league?${q.toString()}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.scoresByCode && typeof data.scoresByCode === "object") {
            const incoming = data.scoresByCode as Record<string, LeagueDailyScore[]>;
            Object.entries(incoming).forEach(([code, rows]) => {
              saveLocalLeagueScores(code, rows);
            });
            setScoresByCode(incoming);
          }
          if (data?.leagues && Array.isArray(data.leagues)) {
            const deletedList = getDeletedLocalLeagues();
            data.leagues.forEach((l: FriendshipLeague) => {
              if (!deletedList.includes(l.code.toUpperCase())) {
                saveLocalLeague(l);
              }
            });
            refreshLocalLeagues();
          }
        })
        .catch(() => {});
    }
  }, [profile.id, profile.username]);

  const concludedLeagues = useMemo(() => {
    return leagues
      .map((league) => {
        const code = league.code.toUpperCase();
        const summary = computeUserLeagueSummary(
          league,
          profile.id,
          profile.username || "Scholar",
          scoresByCode[code]
        );
        return { league, summary };
      })
      .filter(({ summary }) => summary.status.isCompleted)
      .sort((a, b) => {
        const aTime = Date.parse(a.league.endDate || a.league.createdAt || "") || 0;
        const bTime = Date.parse(b.league.endDate || b.league.createdAt || "") || 0;
        return bTime - aTime;
      });
  }, [leagues, scoresByCode, profile.id, profile.username]);

  async function handleReopenLeague(league: FriendshipLeague) {
    const nowIso = new Date().toISOString();
    const updatedSeedMap: Record<string, unknown> = {
      ...(league.dailySeedMap || {}),
      _closed: false,
      _closedAt: null,
      _closedUpdatedAt: nowIso,
    };
    const updatedLeague: FriendshipLeague = {
      ...league,
      isClosed: false,
      closedAt: null,
      closedUpdatedAt: nowIso,
      dailySeedMap: updatedSeedMap as FriendshipLeague["dailySeedMap"],
    };
    saveLocalLeague(updatedLeague, true);
    refreshLocalLeagues();
    try {
      await fetch("/api/trivia/league", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: league.code, isClosed: false }),
      });
    } catch {}
  }

  async function handleRemoveLeague(league: FriendshipLeague) {
    if (!confirm(`Remove "${league.title}" from your leagues?`)) return;
    removeLocalLeague(league.code);
    setLeagues((prev) => prev.filter((l) => l.code !== league.code));
    try {
      const q = new URLSearchParams({ code: league.code });
      if (profile.id) q.set("userId", profile.id);
      if (profile.username) q.set("username", profile.username);
      await fetch(`/api/trivia/league?${q.toString()}`, { method: "DELETE" });
    } catch {}
  }

  // Summary stats
  const totalSoloGames = triviaHistory.length;
  const totalConcludedLeagues = concludedLeagues.length;
  const totalArchivedEntries = totalSoloGames + totalConcludedLeagues;
  const bestPct = totalSoloGames > 0 ? Math.max(...triviaHistory.map((h) => h.pct)) : 0;
  const totalXP = triviaHistory.reduce((acc, h) => acc + (h.xpEarned || 0), 0);
  const totalAnswered = triviaHistory.reduce((acc, h) => acc + (h.total || 0), 0);
  const seenSet = new Set(seenTriviaQuestionIds);
  const questionsExplored = TRIVIA_QUESTIONS.filter((q) => seenSet.has(q.id)).length;

  function formatDate(timestamp: number) {
    try {
      const d = new Date(timestamp);
      return d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "Recent";
    }
  }

  const showLeaguesSection =
    totalConcludedLeagues > 0 && (sectionFilter === "all" || sectionFilter === "leagues");
  const showSoloSection =
    totalSoloGames > 0 && (sectionFilter === "all" || sectionFilter === "solo");

  return (
    <div className="space-y-6">
      {/* Top Banner Stats */}
      <div className="surface rounded-2xl p-5 border grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block mb-1">
            Completed Games
          </span>
          <div className="font-space font-extrabold tabular-nums text-2xl" style={{ color: "var(--text)" }}>
            {totalArchivedEntries}
          </div>
          {totalConcludedLeagues > 0 && (
            <span className="text-[11px] font-medium text-[var(--text-mute)] block mt-0.5 tabular-nums">
              {totalConcludedLeagues} {totalConcludedLeagues === 1 ? "league" : "leagues"} · {totalSoloGames} solo
            </span>
          )}
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block mb-1">
            Best Accuracy
          </span>
          <div className="font-space font-extrabold tabular-nums text-2xl text-[var(--gold)]">
            {totalSoloGames > 0 ? `${bestPct}%` : "—"}
          </div>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block mb-1">
            Questions Explored
          </span>
          <div className="font-space font-extrabold tabular-nums text-2xl" style={{ color: "var(--olive)" }}>
            {questionsExplored}
          </div>
          {totalAnswered > questionsExplored && (
            <span className="text-[11px] font-medium text-[var(--text-mute)] block mt-0.5 tabular-nums">
              {totalAnswered} total answered
            </span>
          )}
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block mb-1">
            Trivia XP Won
          </span>
          <div className="font-space font-extrabold tabular-nums text-2xl text-[#008751] flex items-center gap-1">
            <Zap size={18} /> {totalXP}
          </div>
        </div>
      </div>

      {/* Extension confirmation banner */}
      {extendedNotice && (
        <div
          className="rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            borderColor: "var(--olive)",
            backgroundColor: "rgba(68, 78, 44, 0.08)",
          }}
        >
          <div className="flex items-start gap-2.5 text-xs">
            <CheckCircle2 size={16} className="text-[var(--olive)] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-[var(--text)]">
                Extended &ldquo;{extendedNotice.title}&rdquo; by +{extendedNotice.addedCount}{" "}
                {extendedNotice.addedCount === 1 ? "drop" : "drops"}
              </div>
              <p className="text-[var(--text-dim)] mt-0.5">
                Now {extendedNotice.newDuration} total drops and live again in your active leagues.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => router.push(`/games/trivia/league/${extendedNotice.code}`)}
              className="btn-terra px-3.5 py-1.5 rounded-xl text-xs font-space font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <span>Open Arena</span>
              <ChevronRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => setExtendedNotice(null)}
              className="p-1.5 rounded-lg text-[var(--text-mute)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Filter Pills when both Leagues and Solo rounds exist */}
      {totalConcludedLeagues > 0 && totalSoloGames > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setSectionFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer",
              sectionFilter === "all"
                ? "bg-[var(--olive)] text-white border-[var(--olive)]"
                : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
            )}
          >
            All ({totalArchivedEntries})
          </button>
          <button
            type="button"
            onClick={() => setSectionFilter("leagues")}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
              sectionFilter === "leagues"
                ? "bg-[var(--olive)] text-white border-[var(--olive)]"
                : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
            )}
          >
            <Trophy size={12} />
            <span>Completed Drops ({totalConcludedLeagues})</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionFilter("solo")}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
              sectionFilter === "solo"
                ? "bg-[var(--olive)] text-white border-[var(--olive)]"
                : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
            )}
          >
            <History size={12} />
            <span>Solo Rounds ({totalSoloGames})</span>
          </button>
        </div>
      )}

      {/* Empty State */}
      {totalArchivedEntries === 0 ? (
        <div className="surface rounded-2xl p-8 sm:p-12 border text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[var(--olive)]/10 text-[var(--olive)] mx-auto flex items-center justify-center">
            <History size={28} />
          </div>
          <div>
            <h3 className="font-space font-bold text-lg mb-1" style={{ color: "var(--text)" }}>
              No Trivia History Yet
            </h3>
            <p className="text-xs max-w-md mx-auto" style={{ color: "var(--text-dim)" }}>
              Complete a solo round or finish a multi-day league drop to archive your results here.
              Completed leagues preserve final standings and can be extended anytime.
            </p>
          </div>
          <button
            onClick={onNewGame}
            className="px-6 py-3 rounded-xl btn-terra font-space font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-md"
          >
            Start First Trivia Game <ChevronRight size={14} />
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Completed Leagues & Multi-Day Drops */}
          {showLeaguesSection && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[var(--text-mute)] flex items-center gap-1.5">
                  <Trophy size={12} className="text-[var(--gold)]" /> Completed Leagues &amp; Drops ({totalConcludedLeagues})
                </span>
              </div>

              <div className="space-y-3.5">
                {concludedLeagues.map(({ league, summary }) => (
                  <ConcludedLeagueCard
                    key={league.code}
                    league={league}
                    summary={summary}
                    userId={profile.id}
                    username={profile.username}
                    onExtended={(updatedLeague, addedCount) => {
                      refreshLocalLeagues();
                      setExtendedNotice({
                        code: updatedLeague.code,
                        title: updatedLeague.title,
                        newDuration: updatedLeague.durationDays,
                        addedCount,
                      });
                    }}
                    onReopen={handleReopenLeague}
                    onRemove={handleRemoveLeague}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Solo / Challenge Rounds */}
          {showSoloSection && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[var(--text-mute)] flex items-center gap-1.5">
                  <History size={12} /> Past Solo Rounds ({totalSoloGames})
                </span>
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <span className="text-red-500 text-[11px] font-semibold">Are you sure?</span>
                    <button
                      onClick={() => {
                        clearTriviaHistory();
                        setConfirmClear(false);
                      }}
                      className="px-2 py-1 bg-red-600 text-white rounded text-[11px] font-bold cursor-pointer"
                    >
                      Yes, Clear
                    </button>
                    <button
                      onClick={() => setConfirmClear(false)}
                      className="px-2 py-1 border rounded text-[11px] font-semibold cursor-pointer"
                      style={{ borderColor: "var(--border-dim)" }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmClear(true)}
                    className="text-[11px] text-[var(--text-mute)] hover:text-red-500 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 size={12} /> Clear Solo History
                  </button>
                )}
              </div>

              {/* Cards List */}
              <div className="space-y-3">
                {triviaHistory.map((item, idx) => {
                  const isChallengerRun = Boolean(item.challengerName);
                  const wonVsChallenger =
                    isChallengerRun && item.score > (item.challengerScore || 0);
                  const tiedVsChallenger =
                    isChallengerRun && item.score === (item.challengerScore || 0);

                  return (
                    <motion.div
                      key={item.id || idx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="surface rounded-2xl p-5 border hover:border-[var(--border)] transition-all shadow-sm"
                      style={{ borderColor: "var(--border-dim)" }}
                    >
                      {/* Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-space font-extrabold text-lg" style={{ color: "var(--text)" }}>
                            {item.score}
                            <span className="text-sm font-semibold text-[var(--text-mute)]">
                              /{item.total}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-xs font-bold font-mono",
                              item.pct >= 80
                                ? "bg-[var(--gold)]/15 text-[var(--gold)]"
                                : item.pct >= 60
                                ? "bg-[var(--olive)]/15 text-[var(--olive)]"
                                : "bg-[var(--terra)]/15 text-[var(--terra)]"
                            )}
                          >
                            {item.pct}%
                          </span>
                          <span className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>
                            {item.gradeLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs flex-wrap" style={{ color: "var(--text-mute)" }}>
                          {item.difficultyMode && (
                            <>
                              <span className="capitalize text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-dim)] text-[var(--text-dim)]">
                                {item.difficultyMode === "random" ? "Random" : `${item.difficultyMode} Mode`}
                              </span>
                              <span>•</span>
                            </>
                          )}
                          <span className="flex items-center gap-1">
                            <Clock size={11} /> {item.durationMinutes || 10}m
                          </span>
                          <span>•</span>
                          <span>{formatDate(item.timestamp)}</span>
                        </div>
                      </div>

                      {/* Versus Banner if played from a challenge */}
                      {isChallengerRun && (
                        <div
                          className="p-2.5 rounded-xl border text-xs mb-3 flex items-center justify-between"
                          style={{
                            background: wonVsChallenger
                              ? "rgba(0, 135, 81, 0.08)"
                              : tiedVsChallenger
                              ? "rgba(166, 124, 30, 0.08)"
                              : "var(--bg-input)",
                            borderColor: wonVsChallenger
                              ? "rgba(0, 135, 81, 0.3)"
                              : "var(--border-dim)",
                          }}
                        >
                          <div className="flex items-center gap-1.5 font-semibold">
                            <Swords size={13} className="text-[#008751]" />
                            <span>
                              {wonVsChallenger
                                ? `Beat Scholar ${item.challengerName}!`
                                : tiedVsChallenger
                                ? `Tied with Scholar ${item.challengerName}`
                                : `Challenged by Scholar ${item.challengerName}`}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[var(--text-dim)]">
                            {item.score} vs {item.challengerScore}/{item.challengerTotal || item.total}
                          </span>
                        </div>
                      )}

                      {/* Category Breakdown Badges */}
                      {item.categoryBreakdown && item.categoryBreakdown.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-4">
                          {item.categoryBreakdown.map((cat) => (
                            <span
                              key={cat.category}
                              className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5"
                              style={{
                                background: "var(--bg-input)",
                                borderColor: "var(--border-dim)",
                                color: "var(--text)",
                              }}
                            >
                              <span className="text-[var(--text-mute)]">{cat.category}:</span>
                              <span className="font-mono font-bold">
                                {cat.correct}/{cat.total}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Actions Bar */}
                      <div
                        className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
                        style={{ borderColor: "var(--border-dim)" }}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#008751]">
                          <Zap size={14} /> +{item.xpEarned || 0} XP
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Replay Deck */}
                          <button
                            onClick={() => onPlayDeck(item.questionIds, item.durationMinutes || 10)}
                            title="Retry this exact set of questions"
                            className="px-3 py-1.5 rounded-lg border text-xs font-bold hover:bg-[var(--bg-input)] transition-colors flex items-center gap-1.5 cursor-pointer"
                            style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                          >
                            <RefreshCcw size={12} /> Replay Deck
                          </button>

                          {/* Resend / Share Challenge */}
                          <button
                            onClick={() => setSelectedForShare(item)}
                            className="px-3.5 py-1.5 rounded-lg font-space font-extrabold text-xs flex items-center gap-1.5 cursor-pointer text-white shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                            style={{
                              background: "linear-gradient(135deg, #008751 0%, #10663f 100%)",
                            }}
                          >
                            <Share2 size={12} /> Resend Challenge
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Share Modal when "Resend Challenge" is clicked */}
      {selectedForShare && (
        <ShareTriviaModal
          isOpen={Boolean(selectedForShare)}
          onClose={() => setSelectedForShare(null)}
          score={selectedForShare.score}
          total={selectedForShare.total}
          pct={selectedForShare.pct}
          gradeLabel={selectedForShare.gradeLabel}
          xpEarned={selectedForShare.xpEarned}
          byCategory={selectedForShare.categoryBreakdown}
          questionIds={selectedForShare.questionIds}
        />
      )}
    </div>
  );
}
