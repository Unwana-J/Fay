"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Crown,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import {
  buildExtendedLeagueState,
  getLeagueShareUrl,
  isLeagueHost,
  saveLocalLeague,
  type FriendshipLeague,
  type LeagueLeaderboardEntry,
} from "@/lib/trivia-league";
import { copyTextToClipboard } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

export interface ConcludedLeagueSummary {
  isClosed: boolean;
  elapsedDays: number;
  totalDrops: number;
  leaderboard: LeagueLeaderboardEntry[];
  userRank: number;
  userTotalPoints: number;
  userTotalCorrect: number;
  userDaysCompleted: number;
  userDropsCompleted: number;
}

interface ConcludedLeagueCardProps {
  league: FriendshipLeague;
  summary: ConcludedLeagueSummary;
  userId?: string;
  username?: string;
  onExtended?: (updatedLeague: FriendshipLeague, addedCount: number) => void;
  onReopen?: (league: FriendshipLeague) => Promise<void> | void;
  onRemove?: (league: FriendshipLeague) => Promise<void> | void;
}

export default function ConcludedLeagueCard({
  league,
  summary,
  userId,
  username,
  onExtended,
  onReopen,
  onRemove,
}: ConcludedLeagueCardProps) {
  const router = useRouter();
  const [showAllStandings, setShowAllStandings] = useState(false);
  const [copied, setCopied] = useState(false);
  const [extendingCount, setExtendingCount] = useState<number | null>(null);
  const [extendError, setExtendError] = useState<string | null>(null);

  const isHost = isLeagueHost(league, userId, username);
  const isCustomLeague = Boolean(league.isCustom || (league.dailySeedMap as Record<string, unknown> | undefined)?._isCustom);
  const cleanUsername = (username || "").trim().toLowerCase();

  const winner = summary.leaderboard[0] || null;
  const userEntry = summary.leaderboard.find(
    (e) =>
      (cleanUsername && (e.username || "").trim().toLowerCase() === cleanUsername) ||
      (userId && e.userId === userId)
  );
  const userTotalQuestions = userEntry?.totalQuestions || 0;
  const userAccuracyPct =
    userTotalQuestions > 0 ? Math.round((summary.userTotalCorrect / userTotalQuestions) * 100) : null;

  const visibleStandings = showAllStandings
    ? summary.leaderboard
    : summary.leaderboard.slice(0, 3);

  async function handleCopyShare() {
    const ok = await copyTextToClipboard(getLeagueShareUrl(league));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  }

  async function handleExtend(extraDrops: number) {
    if (extendingCount !== null) return;
    setExtendingCount(extraDrops);
    setExtendError(null);
    try {
      const { updatedLeague, newDuration, nextUnlocked } = buildExtendedLeagueState(
        league,
        extraDrops
      );

      saveLocalLeague(updatedLeague, true);

      const res = await fetch("/api/trivia/league", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: league.code,
          extraDrops,
          newDuration,
          unlockedUpToDay: nextUnlocked,
          attemptPolicy: updatedLeague.attemptPolicy,
          isClosed: false,
        }),
      });

      let finalLeague = updatedLeague;
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.league) {
          finalLeague = data.league;
          saveLocalLeague(finalLeague, true);
        }
      }

      onExtended?.(finalLeague, extraDrops);
    } catch (err) {
      console.error("Failed to extend league:", err);
      setExtendError("Could not sync extension. Your local copy was updated.");
    } finally {
      setExtendingCount(null);
    }
  }

  function formatDateSpan() {
    if (!league.startDate) return `${summary.totalDrops} Drops`;
    const formatShort = (iso: string) => {
      const d = new Date(`${iso}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
    };
    if (league.endDate && league.endDate !== league.startDate) {
      return `${formatShort(league.startDate)} – ${formatShort(league.endDate)}`;
    }
    return formatShort(league.startDate);
  }

  return (
    <div
      className="surface rounded-2xl p-5 border shadow-xs space-y-4 transition-all hover:border-[var(--border)]"
      style={{ borderColor: "var(--border-dim)" }}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--olive)]/12 text-[var(--olive)] border border-[var(--olive)]/25">
              <Trophy size={10} />
              <span>{summary.isClosed ? "Closed by Host" : "Completed"}</span>
            </span>
            <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold bg-[var(--bg-input)] border border-[var(--border-dim)] text-[var(--text-dim)]">
              {summary.totalDrops} {summary.totalDrops === 1 ? "Drop" : "Drops"}
            </span>
            <span className="text-[10px] font-mono font-bold text-[var(--text-mute)]">
              Code: {league.code}
            </span>
            {isHost && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg bg-[var(--gold)]/15 text-[var(--gold)] border border-[var(--gold)]/30">
                <Crown size={10} /> Host
              </span>
            )}
          </div>

          <h4
            onClick={() => router.push(`/games/trivia/league/${league.code}`)}
            className="font-space font-extrabold text-base sm:text-lg text-[var(--text)] hover:text-[var(--terra)] transition-colors cursor-pointer leading-snug"
          >
            {league.title}
          </h4>

          <div className="text-xs text-[var(--text-dim)] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Calendar size={11} className="text-[var(--text-mute)]" />
              {formatDateSpan()}
            </span>
            <span>•</span>
            <span>Host: <strong>{league.creatorName}</strong></span>
            <span>•</span>
            <span>{league.questionsPerDay || 5} Qs/drop</span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <Users size={11} className="text-[var(--text-mute)]" />
              {summary.leaderboard.length} {summary.leaderboard.length === 1 ? "Player" : "Players"}
            </span>
          </div>
        </div>

        {/* Top-right Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyShare}
            className="px-2.5 py-1.5 rounded-xl border border-[var(--border-dim)] text-xs font-mono font-semibold text-[var(--text-dim)] hover:text-[var(--text)] hover:border-[var(--border)] flex items-center gap-1.5 cursor-pointer bg-[var(--bg-input)] transition-colors"
            title="Copy league link"
          >
            {copied ? (
              <>
                <Check size={12} className="text-emerald-600" />
                <span className="text-emerald-600">Copied</span>
              </>
            ) : (
              <>
                <Share2 size={12} />
                <span>Share</span>
              </>
            )}
          </button>

          {!isHost && onRemove && (
            <button
              type="button"
              onClick={() => onRemove(league)}
              className="p-2 rounded-xl border border-[var(--border-dim)] text-[var(--text-mute)] hover:text-[var(--red)] hover:border-[var(--red)]/40 cursor-pointer bg-[var(--bg-input)] transition-colors"
              title="Remove League"
              aria-label="Remove League"
            >
              <Trash2 size={13} />
            </button>
          )}

          <button
            type="button"
            onClick={() => router.push(`/games/trivia/league/${league.code}`)}
            className="px-3.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--olive)] text-xs font-space font-bold text-[var(--text)] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Open Arena</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      {/* Game Summary Strip */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl border"
        style={{
          backgroundColor: "var(--bg-input)",
          borderColor: "var(--border-dim)",
        }}
      >
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block">
            Winner
          </span>
          {winner ? (
            <div className="flex items-center gap-1 mt-0.5 min-w-0">
              <Crown size={12} className="text-[var(--gold)] shrink-0" />
              <span className="text-xs font-bold text-[var(--text)] truncate">
                {winner.username}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[var(--text-mute)] mt-0.5 block">No scores yet</span>
          )}
          {winner && (
            <span className="text-[10px] font-mono text-[var(--text-dim)] tabular-nums">
              {winner.totalPoints.toLocaleString()} pts
            </span>
          )}
        </div>

        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block">
            Your Finish
          </span>
          {summary.userDropsCompleted > 0 ? (
            <>
              <div className="text-xs font-space font-extrabold text-[var(--text)] mt-0.5 tabular-nums flex items-center gap-1">
                <Award size={12} className="text-[var(--gold)] shrink-0" />
                <span>
                  #{summary.userRank} of {Math.max(summary.leaderboard.length, summary.userRank)}
                </span>
              </div>
              <span className="text-[10px] font-mono text-[var(--text-dim)] tabular-nums">
                {summary.userTotalPoints.toLocaleString()} pts
              </span>
            </>
          ) : (
            <span className="text-xs text-[var(--text-mute)] mt-0.5 block">Did not play</span>
          )}
        </div>

        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block">
            Your Accuracy
          </span>
          {userAccuracyPct !== null ? (
            <>
              <div className="text-xs font-space font-extrabold text-[var(--olive)] mt-0.5 tabular-nums">
                {userAccuracyPct}%
              </div>
              <span className="text-[10px] font-mono text-[var(--text-dim)] tabular-nums">
                {summary.userTotalCorrect}/{userTotalQuestions} correct
              </span>
            </>
          ) : (
            <span className="text-xs text-[var(--text-mute)] mt-0.5 block">—</span>
          )}
        </div>

        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] block">
            Drops Completed
          </span>
          <div className="text-xs font-space font-extrabold text-[var(--text)] mt-0.5 tabular-nums">
            {summary.userDropsCompleted}/{summary.totalDrops}
          </div>
          <span className="text-[10px] font-mono text-[var(--text-dim)] tabular-nums">
            {Math.max(1, summary.elapsedDays)} {summary.elapsedDays === 1 ? "day" : "days"} elapsed
          </span>
        </div>
      </div>

      {/* Final Standings */}
      {summary.leaderboard.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-mute)]">
              Final Standings
            </span>
            {summary.leaderboard.length > 3 && (
              <button
                type="button"
                onClick={() => setShowAllStandings((prev) => !prev)}
                className="text-[11px] font-bold text-[var(--olive)] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>
                  {showAllStandings
                    ? "Show top 3"
                    : `Show all ${summary.leaderboard.length} players`}
                </span>
                {showAllStandings ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            )}
          </div>

          <div
            className="rounded-xl border divide-y overflow-hidden"
            style={{
              borderColor: "var(--border-dim)",
              backgroundColor: "var(--bg-card)",
            }}
          >
            {visibleStandings.map((entry) => {
              const isMe =
                (cleanUsername && (entry.username || "").trim().toLowerCase() === cleanUsername) ||
                Boolean(userId && entry.userId === userId);
              const accPct =
                entry.totalQuestions > 0
                  ? Math.round((entry.totalCorrect / entry.totalQuestions) * 100)
                  : 0;

              return (
                <div
                  key={`${entry.userId}_${entry.username}`}
                  className={cn(
                    "px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs",
                    isMe && "bg-[var(--olive)]/8"
                  )}
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "w-6 h-6 rounded-lg font-mono font-extrabold text-[11px] flex items-center justify-center shrink-0",
                        entry.rank === 1
                          ? "bg-[var(--gold)]/20 text-[var(--gold)] border border-[var(--gold)]/35"
                          : entry.rank === 2
                          ? "bg-[var(--bg-input)] text-[var(--text)] border border-[var(--border)]"
                          : entry.rank === 3
                          ? "bg-[var(--terra)]/12 text-[var(--terra)] border border-[var(--terra)]/25"
                          : "bg-[var(--bg-input)] text-[var(--text-mute)]"
                      )}
                    >
                      #{entry.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text)] truncate flex items-center gap-1.5">
                        <span className="truncate">{entry.username}</span>
                        {isMe && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-[var(--olive)]/15 text-[var(--olive)]">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-mute)] tabular-nums">
                        {entry.daysCompleted}/{summary.totalDrops} drops · {entry.totalCorrect}/{entry.totalQuestions} ({accPct}%)
                      </div>
                    </div>
                  </div>

                  <div className="font-mono font-extrabold text-xs text-[var(--text)] tabular-nums shrink-0">
                    {entry.totalPoints.toLocaleString()} pts
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Host Extension Controls */}
      {isHost && (
        <div
          className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="text-xs text-[var(--text-dim)]">
            <span className="font-bold text-[var(--text)]">Keep it going?</span>{" "}
            <span>Extend this league with more drops — standings carry over.</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {summary.isClosed && onReopen && (
              <button
                type="button"
                onClick={() => onReopen(league)}
                disabled={extendingCount !== null}
                className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-input)] hover:border-[var(--olive)] text-xs font-bold text-[var(--text)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw size={12} />
                <span>Reopen</span>
              </button>
            )}

            {isCustomLeague ? (
              <button
                type="button"
                onClick={() => router.push(`/games/trivia/league/${league.code}?addDrop=1`)}
                className="btn-terra px-3.5 py-1.5 rounded-xl text-xs font-space font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={12} />
                <span>Add Custom Drop</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleExtend(1)}
                  disabled={extendingCount !== null}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-input)] hover:border-[var(--olive)] hover:text-[var(--olive)] text-xs font-bold text-[var(--text)] cursor-pointer transition-colors disabled:opacity-50"
                >
                  {extendingCount === 1 ? "Extending..." : "+1 Drop"}
                </button>
                <button
                  type="button"
                  onClick={() => handleExtend(3)}
                  disabled={extendingCount !== null}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-dim)] bg-[var(--bg-input)] hover:border-[var(--olive)] hover:text-[var(--olive)] text-xs font-bold text-[var(--text)] cursor-pointer transition-colors disabled:opacity-50"
                >
                  {extendingCount === 3 ? "Extending..." : "+3 Drops"}
                </button>
                <button
                  type="button"
                  onClick={() => handleExtend(7)}
                  disabled={extendingCount !== null}
                  className="btn-terra px-3.5 py-1.5 rounded-xl text-xs font-space font-bold cursor-pointer transition-all disabled:opacity-50"
                >
                  {extendingCount === 7 ? "Extending..." : "+7 Drops"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {extendError && (
        <p className="text-[11px] font-medium text-[var(--red)]">{extendError}</p>
      )}
    </div>
  );
}
