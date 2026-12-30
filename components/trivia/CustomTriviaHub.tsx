"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  PenLine,
  Play,
  Search,
  Sparkles,
  Trophy,
} from "lucide-react";
import CustomTriviaStudio from "@/components/trivia/CustomTriviaStudio";
import { useAppStore } from "@/store/useAppStore";
import { useFeatureStore } from "@/store/useFeatureStore";
import {
  getAllLocalLeagues,
  getDeletedLocalLeagues,
  getLeagueShareUrl,
  saveLocalLeague,
  type FriendshipLeague,
} from "@/lib/trivia-league";
import { isCustomSeedMap } from "@/lib/custom-trivia";
import { copyTextToClipboard } from "@/lib/clipboard";

export default function CustomTriviaHub() {
  const router = useRouter();
  const profile = useAppStore((s) => s.profile);
  const authUserId = useAppStore((s) => s.authUserId);
  const enableCustomTrivia = useFeatureStore((s) => s.features.enableCustomTrivia);
  const fetchFeatures = useFeatureStore((s) => s.fetchFeatures);

  const [tab, setTab] = useState<"create" | "my_games">("create");
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [leagues, setLeagues] = useState<FriendshipLeague[]>(() => getAllLocalLeagues());

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  useEffect(() => {
    const uid = authUserId || profile.id;
    if (!uid && !profile.username) return;

    let cancelled = false;
    const q = new URLSearchParams();
    if (uid) q.set("userId", uid);
    if (profile.username) q.set("username", profile.username);

    fetch(`/api/trivia/league?${q.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.leagues || !Array.isArray(data.leagues)) return;
        const deletedList = getDeletedLocalLeagues();
        data.leagues.forEach((l: FriendshipLeague) => {
          if (!deletedList.includes(l.code.toUpperCase())) {
            saveLocalLeague(l);
          }
        });
        setLeagues(getAllLocalLeagues());
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [authUserId, profile.id, profile.username]);

  const myCustomGames = useMemo(
    () =>
      leagues.filter(
        (l) => l.isCustom || isCustomSeedMap(l.dailySeedMap as Record<string, unknown> | undefined)
      ),
    [leagues]
  );

  function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (clean.length < 4) {
      setJoinError("Enter a valid game code.");
      return;
    }
    setJoinError("");
    router.push(`/games/trivia/league/${clean}`);
  }

  async function handleCopyLink(game: FriendshipLeague) {
    const shareUrl = getLeagueShareUrl(game);
    await copyTextToClipboard(shareUrl);
    setCopiedCode(game.code);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  if (!enableCustomTrivia) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <Link
          href="/games"
          className="inline-flex items-center gap-1.5 text-xs font-mono mb-6 transition-colors hover:opacity-80"
          style={{ color: "var(--text-mute)" }}
        >
          <ArrowLeft size={14} />
          <span>Back to The Parlor</span>
        </Link>

        <div
          className="surface border rounded-3xl p-7 sm:p-8 space-y-4 text-center"
          style={{ borderColor: "var(--border)" }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--olive)" }}
          >
            <Sparkles size={20} />
          </div>
          <h1 className="font-serif text-2xl font-bold" style={{ color: "var(--text)" }}>
            Custom Trivia Is Launching Soon
          </h1>
          <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: "var(--text-dim)" }}>
            We&apos;re putting the final touches on Custom Trivia and Host Passes. Check back shortly
            or jump into another Parlor game in the meantime.
          </p>
          <div className="pt-2">
            <Link
              href="/games"
              className="inline-block px-6 py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-95"
              style={{ background: "var(--terra)" }}
            >
              Return to The Parlor
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-20 space-y-5">
      {/* Top Switcher & Join Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href="/games"
            className="p-2 rounded-xl border hover:bg-[var(--bg-input)] transition-colors"
            style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
            aria-label="Back to The Parlor"
          >
            <ArrowLeft size={16} />
          </Link>

          <div
            className="inline-flex p-1 rounded-xl border"
            style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
          >
            <button
              type="button"
              onClick={() => setTab("create")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer"
              style={
                tab === "create"
                  ? { background: "var(--bg-card)", color: "var(--olive)" }
                  : { color: "var(--text-dim)" }
              }
            >
              <PenLine size={13} />
              <span>Create Game</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("my_games")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer"
              style={
                tab === "my_games"
                  ? { background: "var(--bg-card)", color: "var(--olive)" }
                  : { color: "var(--text-dim)" }
              }
            >
              <Trophy size={13} />
              <span>My Games ({myCustomGames.length})</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleJoin} className="flex items-center gap-2">
          <div className="relative">
            <Search
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: "var(--text-mute)" }}
            />
            <input
              type="text"
              value={joinCode}
              onChange={(e) => {
                setJoinCode(e.target.value.toUpperCase());
                setJoinError("");
              }}
              placeholder="Join code"
              maxLength={8}
              className="w-32 sm:w-36 pl-8 pr-3 py-1.5 rounded-xl border text-xs font-mono uppercase focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
              style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
            style={{ borderColor: "var(--olive)", color: "var(--olive)" }}
          >
            Join
          </button>
        </form>
      </div>

      {joinError && (
        <p className="text-xs font-mono" style={{ color: "var(--red)" }}>
          {joinError}
        </p>
      )}

      {tab === "create" ? (
        <CustomTriviaStudio embedded />
      ) : (
        <div className="space-y-4">
          {myCustomGames.length === 0 ? (
            <div
              className="surface border rounded-2xl p-8 text-center space-y-3"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <p className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>
                No custom trivia games yet
              </p>
              <p className="text-xs max-w-sm mx-auto" style={{ color: "var(--text-dim)" }}>
                Create your first custom trivia pack from scratch or with AI, then share one link
                with friends or teammates.
              </p>
              <button
                type="button"
                onClick={() => setTab("create")}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ background: "var(--terra)" }}
              >
                Create Custom Trivia
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {myCustomGames.map((game) => (
                <div
                  key={game.code}
                  className="surface border rounded-2xl p-5 flex flex-col justify-between gap-4"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full border"
                        style={{ borderColor: "var(--olive)", color: "var(--olive)" }}
                      >
                        {game.category || "Custom"}
                      </span>
                      <span className="text-[11px] font-mono" style={{ color: "var(--text-mute)" }}>
                        Code: {game.code}
                      </span>
                    </div>
                    <h3 className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>
                      {game.title}
                    </h3>
                    <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                      {game.questionsPerDay} questions · Host: {game.creatorName}
                      {game.isClosed ? " · Closed" : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/games/trivia/league/${game.code}`)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold text-white cursor-pointer"
                      style={{ background: "var(--terra)" }}
                    >
                      <Play size={12} />
                      <span>Open Game</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(game)}
                      className="inline-flex items-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-mono font-semibold hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                      style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                    >
                      {copiedCode === game.code ? <Check size={12} /> : <Copy size={12} />}
                      <span>{copiedCode === game.code ? "Copied" : "Share"}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
