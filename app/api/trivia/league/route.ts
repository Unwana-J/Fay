import { NextRequest, NextResponse, after } from "next/server";
import { sendSocialPushToUsers } from "@/lib/push-sender";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { checkRateLimit, getClientIp, isBannedIdentifier, isBotPattern } from "@/lib/security-guard";
import {
  generateDailyLeagueQuestions,
  getLeagueStatus,
  aggregateLeagueLeaderboard,
  hydrateLeagueFromScoreRows,
  mergeLeagueState,
  type FriendshipLeague,
  type LeagueDailyScore,
} from "@/lib/trivia-league";
import { todayStr, addDaysToDate, formatDateToIso } from "@/lib/utils";
import { loadAnswerOverrides } from "@/lib/trivia-contests";
import {
  buildCustomDailySeedMap,
  CUSTOM_TRIVIA_CAPS,
  isCustomSeedMap,
  sanitizeCustomQuestions,
  type CustomTriviaTier,
} from "@/lib/custom-trivia";
import { getFeatureFlags } from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

// Generate clean unique 6-character code
function generateLeagueCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkRateLimit(`league-create:${clientIp}`, 10, 60);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Too many leagues created recently. Please wait a moment." }, { status: 429 });
    }

    const body = await req.json();
    const {
      title,
      creatorName,
      creatorId,
      durationDays = 5,
      questionsPerDay = 5,
      difficulty = "mixed",
      category = "all",
      attemptPolicy = "flexible",
      timerMode = "per_question",
      questionTimerSeconds = 25,
      totalDropSeconds,
      customQuestions,
    } = body;

    if (!title || !creatorName || typeof title !== "string" || typeof creatorName !== "string") {
      return NextResponse.json({ error: "Title and Creator Name are required." }, { status: 400 });
    }

    if (isBotPattern(creatorName) || isBannedIdentifier(creatorName) || (creatorId && isBannedIdentifier(String(creatorId)))) {
      return NextResponse.json({ error: "Action not permitted." }, { status: 403 });
    }

    const isCustomPayload = Array.isArray(customQuestions);
    let customTier: CustomTriviaTier | undefined;
    let customMaxPlayers: number | undefined;
    let sanitizedCustomList: ReturnType<typeof sanitizeCustomQuestions>["questions"] = [];

    if (isCustomPayload) {
      const flags = await getFeatureFlags();
      if (!flags.enableCustomTrivia) {
        return NextResponse.json(
          { error: "Custom Trivia is currently turned off in platform settings." },
          { status: 403 }
        );
      }

      const cleanCreatorId = typeof creatorId === "string" ? creatorId.trim() : "";
      if (!cleanCreatorId || cleanCreatorId === "anonymous" || cleanCreatorId === "local-scholar") {
        return NextResponse.json(
          { error: "Please sign in to create a Custom Trivia game." },
          { status: 401 }
        );
      }

      // Phase A enforces Free tier caps (Phase B will verify host_passes to unlock host_pass tier)
      const cap = CUSTOM_TRIVIA_CAPS.free;
      if (customQuestions.length > cap.maxQuestions) {
        return NextResponse.json(
          {
            error: `Free Custom Trivia supports up to ${cap.maxQuestions} questions. Unlock a Host Pass for up to ${CUSTOM_TRIVIA_CAPS.host_pass.maxQuestions} questions.`,
            requiresHostPass: true,
          },
          { status: 402 }
        );
      }

      const { questions: cleaned, errors } = sanitizeCustomQuestions(customQuestions, cap.maxQuestions);
      if (cleaned.length < 3) {
        return NextResponse.json(
          { error: errors[0] || "Add at least 3 complete questions (with 4 options each) to publish." },
          { status: 400 }
        );
      }

      sanitizedCustomList = cleaned;
      customTier = cap.tier;
      customMaxPlayers = cap.maxPlayers;
    }

    const numDuration = Number(durationDays);
    const maxFreeDrops = Math.max(1, Math.min(3, Math.floor(sanitizedCustomList.length / 1)));
    const validDuration = isCustomPayload
      ? Math.max(1, Math.min(maxFreeDrops, isNaN(numDuration) ? 1 : Math.round(numDuration)))
      : attemptPolicy === "unlimited" || durationDays === "unlimited"
      ? 30
      : !isNaN(numDuration) && numDuration >= 1 && numDuration <= 100
      ? numDuration
      : 5;
    const requestedQPerDay = Number(questionsPerDay);
    const validQPerDay = isCustomPayload
      ? Number.isFinite(requestedQPerDay) && requestedQPerDay >= 1
        ? Math.min(sanitizedCustomList.length, Math.round(requestedQPerDay))
        : Math.max(1, Math.ceil(sanitizedCustomList.length / validDuration))
      : [5, 10].includes(requestedQPerDay)
      ? requestedQPerDay
      : 5;
    const validPolicy = isCustomPayload
      ? attemptPolicy === "host_controlled" || attemptPolicy === "strict"
        ? attemptPolicy
        : "flexible"
      : ["flexible", "strict", "unlimited", "host_controlled"].includes(attemptPolicy)
      ? attemptPolicy
      : "host_controlled";
    const validTimerMode: "per_question" | "total_bank" = timerMode === "total_bank" ? "total_bank" : "per_question";
    const validQTimer = [10, 15, 25, 40].includes(Number(questionTimerSeconds)) ? Number(questionTimerSeconds) : 25;
    const defaultDropSeconds = validQPerDay * 30; // 150s (2m30) for 5 Qs, 300s (5m) for 10 Qs
    const validTotalDropSeconds = Number(totalDropSeconds) > 0 ? Number(totalDropSeconds) : defaultDropSeconds;

    const today = todayStr();
    const startDate = today;
    const endDate = formatDateToIso(addDaysToDate(new Date(), validDuration - 1));
    const code = generateLeagueCode();

    const dailySeedMap: Record<string, unknown> = isCustomPayload
      ? buildCustomDailySeedMap(
          sanitizedCustomList.map((q) => q.id),
          validDuration
        )
      : generateDailyLeagueQuestions(
          validDuration,
          validQPerDay,
          difficulty,
          category
        );

    // Embed policy & timer configuration into seed map metadata for schema-safe persistence
    dailySeedMap._policy = validPolicy;
    dailySeedMap._timerMode = validTimerMode;
    dailySeedMap._questionTimer = validQTimer;
    dailySeedMap._totalDropSeconds = validTotalDropSeconds;
    dailySeedMap._unlockedUpToDay = isCustomPayload ? validDuration : 1;

    if (isCustomPayload) {
      dailySeedMap._isCustom = true;
      dailySeedMap._customTier = customTier;
      dailySeedMap._maxPlayers = customMaxPlayers;
      dailySeedMap._customQuestions = sanitizedCustomList;
    }

    const leagueData: FriendshipLeague = {
      code,
      title: title.trim(),
      creatorName: creatorName.trim(),
      creatorId: creatorId || "anonymous",
      durationDays: validDuration,
      startDate,
      endDate,
      questionsPerDay: validQPerDay,
      difficulty,
      category: isCustomPayload ? (typeof category === "string" && category.trim() ? category.trim().slice(0, 40) : "Custom") : category,
      attemptPolicy: validPolicy,
      unlockedUpToDay: isCustomPayload ? validDuration : 1,
      timerMode: validTimerMode,
      questionTimerSeconds: validQTimer,
      totalDropSeconds: validTotalDropSeconds,
      isCustom: isCustomPayload,
      customTier,
      maxPlayers: customMaxPlayers,
      dailySeedMap: dailySeedMap as FriendshipLeague["dailySeedMap"],
      createdAt: new Date().toISOString(),
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.from("friendship_leagues").insert([
        {
          code: leagueData.code,
          title: leagueData.title,
          creator_name: leagueData.creatorName,
          creator_id: leagueData.creatorId,
          duration_days: leagueData.durationDays,
          start_date: leagueData.startDate,
          end_date: leagueData.endDate,
          questions_per_day: leagueData.questionsPerDay,
          difficulty: leagueData.difficulty,
          category: leagueData.category,
          daily_seed_map: leagueData.dailySeedMap,
        },
      ]).select().single();

      if (error) {
        console.error("Supabase insert league error:", error);
        // If Supabase fails, still return leagueData with stored: false
        return NextResponse.json({
          success: true,
          stored: false,
          league: leagueData,
        });
      }

      return NextResponse.json({
        success: true,
        stored: true,
        league: {
          ...leagueData,
          id: data?.id,
        },
      });
    }

    return NextResponse.json({
      success: true,
      stored: false,
      league: leagueData,
    });
  } catch (err: any) {
    console.error("Error creating league:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.toUpperCase().trim();
    const userId = searchParams.get("userId")?.trim();
    const username = searchParams.get("username")?.trim();

    if (!code && !userId && !username) {
      return NextResponse.json({ error: "League code or user identifier is required." }, { status: 400 });
    }

    // Register accepted answer-contest overrides so stored scores are regraded on hydration
    await loadAnswerOverrides().catch(() => {});

    if (!isSupabaseConfigured || !supabase) {
      return NextResponse.json({
        error: "Supabase is not configured.",
        leagues: [],
      }, { status: code ? 404 : 200 });
    }

    // ── Mode A: Query user's participating & created leagues ──
    if (!code && (userId || username)) {
      const leaguesMap = new Map<string, FriendshipLeague>();

      // 1. Fetch leagues created by user
      let queryCreated = supabase.from("friendship_leagues").select("*");
      if (userId && username) {
        queryCreated = queryCreated.or(`creator_id.eq.${userId},creator_name.ilike.${username}`);
      } else if (userId) {
        queryCreated = queryCreated.eq("creator_id", userId);
      } else if (username) {
        queryCreated = queryCreated.ilike("creator_name", username);
      }

      const { data: createdRows } = await queryCreated;
      if (createdRows && Array.isArray(createdRows)) {
        for (const row of createdRows) {
          leaguesMap.set(row.code, {
            id: row.id,
            code: row.code,
            title: row.title,
            creatorName: row.creator_name,
            creatorId: row.creator_id,
            durationDays: row.duration_days,
            startDate: row.start_date,
            endDate: row.end_date,
            questionsPerDay: row.questions_per_day,
            difficulty: row.difficulty,
            category: row.category,
            attemptPolicy: row.daily_seed_map?._policy || "flexible",
            unlockedUpToDay: row.daily_seed_map?._unlockedUpToDay || 1,
            timerMode: row.daily_seed_map?._timerMode || "per_question",
            questionTimerSeconds: row.daily_seed_map?._questionTimer || 25,
            totalDropSeconds: row.daily_seed_map?._totalDropSeconds || (row.questions_per_day * 30),
            isClosed: Boolean(row.daily_seed_map?._closed),
            closedAt: row.daily_seed_map?._closedAt || null,
            closedUpdatedAt: row.daily_seed_map?._closedUpdatedAt || null,
            isCustom: isCustomSeedMap(row.daily_seed_map),
            customTier: row.daily_seed_map?._customTier || undefined,
            maxPlayers: typeof row.daily_seed_map?._maxPlayers === "number" ? row.daily_seed_map._maxPlayers : undefined,
            dailySeedMap: row.daily_seed_map,
            createdAt: row.created_at,
          });
        }
      }

      // 2. Fetch leagues where user submitted scores (as a team member / player)
      let queryScores = supabase.from("league_scores").select("*").order("created_at", { ascending: true });
      if (userId && username) {
        queryScores = queryScores.or(`user_id.eq.${userId},username.ilike.${username}`);
      } else if (userId) {
        queryScores = queryScores.eq("user_id", userId);
      } else if (username) {
        queryScores = queryScores.ilike("username", username);
      }

      const { data: scoreLeagueRows } = await queryScores;
      const userScores: LeagueDailyScore[] = [];

      if (scoreLeagueRows && Array.isArray(scoreLeagueRows)) {
        for (const row of scoreLeagueRows) {
          if (row.day_number <= 0 || row.username === "__LEAGUE_SYNC__" || String(row.user_id || "").startsWith("__league_sync_")) {
            continue;
          }
          userScores.push({
            id: row.id,
            leagueCode: row.league_code,
            userId: row.user_id,
            username: row.username,
            avatar: row.avatar,
            dayNumber: row.day_number,
            date: row.date,
            score: row.score,
            totalQuestions: row.total_questions,
            points: row.points,
            durationSeconds: row.duration_seconds,
            questionResults: row.question_results,
            createdAt: row.created_at,
          });
        }

        const participantCodes = Array.from(
          new Set(scoreLeagueRows.map((r: any) => r.league_code).filter(Boolean))
        ).filter((c) => !leaguesMap.has(c));

        if (participantCodes.length > 0) {
          const { data: partRows } = await supabase
            .from("friendship_leagues")
            .select("*")
            .in("code", participantCodes);

          if (partRows && Array.isArray(partRows)) {
            for (const row of partRows) {
              leaguesMap.set(row.code, {
                id: row.id,
                code: row.code,
                title: row.title,
                creatorName: row.creator_name,
                creatorId: row.creator_id,
                durationDays: row.duration_days,
                startDate: row.start_date,
                endDate: row.end_date,
                questionsPerDay: row.questions_per_day,
                difficulty: row.difficulty,
                category: row.category,
                attemptPolicy: row.daily_seed_map?._policy || "flexible",
                unlockedUpToDay: row.daily_seed_map?._unlockedUpToDay || 1,
                timerMode: row.daily_seed_map?._timerMode || "per_question",
                questionTimerSeconds: row.daily_seed_map?._questionTimer || 25,
                totalDropSeconds: row.daily_seed_map?._totalDropSeconds || (row.questions_per_day * 30),
                isClosed: Boolean(row.daily_seed_map?._closed),
                closedAt: row.daily_seed_map?._closedAt || null,
                closedUpdatedAt: row.daily_seed_map?._closedUpdatedAt || null,
                dailySeedMap: row.daily_seed_map,
                createdAt: row.created_at,
              });
            }
          }
        }
      }

      // Hydrate all discovered leagues with any sync metadata rows from league_scores
      const allLeagueCodes = Array.from(leaguesMap.keys());
      const scoresByCode: Record<string, LeagueDailyScore[]> = {};
      if (allLeagueCodes.length > 0) {
        const { data: allLeagueScoreRows } = await supabase
          .from("league_scores")
          .select("*")
          .in("league_code", allLeagueCodes)
          .order("created_at", { ascending: true });

        if (allLeagueScoreRows && Array.isArray(allLeagueScoreRows)) {
          const rowsByCode = new Map<string, any[]>();
          for (const r of allLeagueScoreRows) {
            const c = r.league_code;
            if (!rowsByCode.has(c)) rowsByCode.set(c, []);
            rowsByCode.get(c)!.push(r);
          }
          for (const [c, baseL] of leaguesMap.entries()) {
            const hydrated = hydrateLeagueFromScoreRows(baseL, rowsByCode.get(c) || []);
            leaguesMap.set(c, hydrated.league);
            scoresByCode[c.toUpperCase()] = hydrated.scores;
          }
        }
      }

      return NextResponse.json({
        success: true,
        leagues: Array.from(leaguesMap.values()),
        userScores,
        scoresByCode,
      });
    }

    // ── Mode B: Fetch single league by code ──
    const { data: leagueRow, error: leagueError } = await supabase
      .from("friendship_leagues")
      .select("*")
      .eq("code", code!)
      .maybeSingle();

    if (leagueError || !leagueRow) {
      return NextResponse.json({ error: "League not found." }, { status: 404 });
    }

    const baseLeague: FriendshipLeague = {
      id: leagueRow.id,
      code: leagueRow.code,
      title: leagueRow.title,
      creatorName: leagueRow.creator_name,
      creatorId: leagueRow.creator_id,
      durationDays: leagueRow.duration_days,
      startDate: leagueRow.start_date,
      endDate: leagueRow.end_date,
      questionsPerDay: leagueRow.questions_per_day,
      difficulty: leagueRow.difficulty,
      category: leagueRow.category,
      attemptPolicy: leagueRow.daily_seed_map?._policy || "flexible",
      unlockedUpToDay: leagueRow.daily_seed_map?._unlockedUpToDay || 1,
      timerMode: leagueRow.daily_seed_map?._timerMode || "per_question",
      questionTimerSeconds: leagueRow.daily_seed_map?._questionTimer || 25,
      totalDropSeconds: leagueRow.daily_seed_map?._totalDropSeconds || (leagueRow.questions_per_day * 30),
      isClosed: Boolean(leagueRow.daily_seed_map?._closed),
      closedAt: leagueRow.daily_seed_map?._closedAt || null,
      closedUpdatedAt: leagueRow.daily_seed_map?._closedUpdatedAt || null,
      dailySeedMap: leagueRow.daily_seed_map,
      createdAt: leagueRow.created_at,
    };

    // 2. Fetch all scores & sync metadata rows
    const { data: scoreRows } = await supabase
      .from("league_scores")
      .select("*")
      .eq("league_code", code)
      .order("created_at", { ascending: true });

    const { league, scores } = hydrateLeagueFromScoreRows(baseLeague, scoreRows || []);

    const status = getLeagueStatus(league.startDate, league.durationDays);
    const leaderboard = aggregateLeagueLeaderboard(scores, status.dayNumber);

    return NextResponse.json(
      {
        success: true,
        league,
        scores,
        leaderboard,
        status,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15",
        },
      }
    );
  } catch (err: any) {
    console.error("Error fetching league:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { code, extraDrops, newDuration, attemptPolicy, dailySeedMap, unlockedUpToDay, isClosed } = body;

    if (!code) {
      return NextResponse.json({ error: "League code is required." }, { status: 400 });
    }

    const cleanCode = String(code).toUpperCase().trim();

    if (isSupabaseConfigured && supabase) {
      const { data: leagueRow } = await supabase
        .from("friendship_leagues")
        .select("*")
        .eq("code", cleanCode)
        .maybeSingle();

      if (leagueRow) {
        const { data: existingScoreRows } = await supabase
          .from("league_scores")
          .select("*")
          .eq("league_code", cleanCode)
          .order("created_at", { ascending: true });

        const baseLeague: FriendshipLeague = {
          id: leagueRow.id,
          code: leagueRow.code,
          title: leagueRow.title,
          creatorName: leagueRow.creator_name,
          creatorId: leagueRow.creator_id,
          durationDays: leagueRow.duration_days,
          startDate: leagueRow.start_date,
          endDate: leagueRow.end_date,
          questionsPerDay: leagueRow.questions_per_day,
          difficulty: leagueRow.difficulty,
          category: leagueRow.category,
          attemptPolicy: leagueRow.daily_seed_map?._policy || "flexible",
          unlockedUpToDay: leagueRow.daily_seed_map?._unlockedUpToDay || 1,
          timerMode: leagueRow.daily_seed_map?._timerMode || "per_question",
          questionTimerSeconds: leagueRow.daily_seed_map?._questionTimer || 25,
          totalDropSeconds: leagueRow.daily_seed_map?._totalDropSeconds || (leagueRow.questions_per_day * 30),
          isClosed: Boolean(leagueRow.daily_seed_map?._closed),
          closedAt: leagueRow.daily_seed_map?._closedAt || null,
          closedUpdatedAt: leagueRow.daily_seed_map?._closedUpdatedAt || null,
          dailySeedMap: leagueRow.daily_seed_map || {},
          createdAt: leagueRow.created_at,
        };

        const { league: currentHydrated } = hydrateLeagueFromScoreRows(baseLeague, existingScoreRows || []);

        const targetDuration = Number(
          newDuration ||
          (extraDrops ? currentHydrated.durationDays + Number(extraDrops) : currentHydrated.durationDays)
        );
        const targetPolicy = attemptPolicy || currentHydrated.attemptPolicy || "flexible";
        const targetUnlocked = Number(
          unlockedUpToDay ||
          dailySeedMap?._unlockedUpToDay ||
          currentHydrated.unlockedUpToDay ||
          1
        );

        const nowIso = new Date().toISOString();
        const closePatch =
          typeof isClosed === "boolean"
            ? {
                isClosed,
                closedAt: isClosed ? nowIso : null,
                closedUpdatedAt: nowIso,
              }
            : {};

        const updatedLeague = mergeLeagueState(currentHydrated, {
          durationDays: targetDuration,
          attemptPolicy: targetPolicy,
          unlockedUpToDay: targetUnlocked,
          dailySeedMap: dailySeedMap || currentHydrated.dailySeedMap,
          ...closePatch,
        });

        const mergedSeedMap: Record<string, any> = { ...(updatedLeague.dailySeedMap || {}) };
        mergedSeedMap._policy = updatedLeague.attemptPolicy;
        mergedSeedMap._unlockedUpToDay = updatedLeague.unlockedUpToDay;
        mergedSeedMap._closed = Boolean(updatedLeague.isClosed);
        mergedSeedMap._closedAt = updatedLeague.closedAt ?? null;
        if (updatedLeague.closedUpdatedAt) {
          mergedSeedMap._closedUpdatedAt = updatedLeague.closedUpdatedAt;
        }

        for (let d = 1; d <= updatedLeague.durationDays; d++) {
          if (!mergedSeedMap[`day_${d}`]) {
            const extraMap = generateDailyLeagueQuestions(
              1,
              updatedLeague.questionsPerDay || 5,
              updatedLeague.difficulty || "mixed",
              updatedLeague.category || "all",
              `${cleanCode}_DAY_${d}`
            );
            mergedSeedMap[`day_${d}`] = extraMap["day_1"] || [];
          }
        }

        updatedLeague.dailySeedMap = mergedSeedMap;
        const newEndDate = formatDateToIso(
          addDaysToDate(new Date(updatedLeague.startDate), updatedLeague.durationDays - 1)
        );
        updatedLeague.endDate = newEndDate;

        // 1. Attempt direct update on friendship_leagues
        const { data: updatedRows, error: updateErr } = await supabase
          .from("friendship_leagues")
          .update({
            duration_days: updatedLeague.durationDays,
            end_date: newEndDate,
            daily_seed_map: mergedSeedMap,
          })
          .eq("code", cleanCode)
          .select();

        // 2. If direct UPDATE updated 0 rows (e.g. RLS FOR UPDATE policy not enabled in Supabase),
        // persist a sync metadata event row into league_scores (which allows public INSERT & SELECT).
        if (updateErr || !updatedRows || updatedRows.length === 0) {
          await supabase.from("league_scores").insert([
            {
              league_code: cleanCode,
              user_id: `__league_sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              username: "__LEAGUE_SYNC__",
              avatar: "/avatars/avatar-scholar.svg",
              day_number: 0,
              date: todayStr(),
              score: updatedLeague.unlockedUpToDay || 1,
              total_questions: updatedLeague.durationDays || 5,
              points: 0,
              duration_seconds: 0,
              question_results: [
                {
                  _syncMeta: true,
                  unlockedUpToDay: updatedLeague.unlockedUpToDay,
                  durationDays: updatedLeague.durationDays,
                  attemptPolicy: updatedLeague.attemptPolicy,
                  isClosed: Boolean(updatedLeague.isClosed),
                  closedAt: updatedLeague.closedAt ?? null,
                  closedUpdatedAt: updatedLeague.closedUpdatedAt ?? nowIso,
                  dailySeedMap: mergedSeedMap,
                },
              ],
            },
          ]);
        }

        const prevUnlocked = currentHydrated.unlockedUpToDay || 1;
        const nextUnlocked = updatedLeague.unlockedUpToDay || 1;
        const addedDrops = (updatedLeague.durationDays || 5) - (currentHydrated.durationDays || 5);
        if (!updatedLeague.isClosed && (nextUnlocked > prevUnlocked || addedDrops > 0)) {
          const recipientIds = (existingScoreRows || [])
            .filter((r: any) => Number(r.day_number) > 0)
            .map((r: any) => String(r.user_id || "").split("__ext_")[0]);
          const hostId = leagueRow.creator_id ? String(leagueRow.creator_id) : null;
          const leagueTitle = updatedLeague.title || "your Trivia league";
          const title =
            nextUnlocked > prevUnlocked
              ? `Drop ${nextUnlocked} is live`
              : `${addedDrops} new drop${addedDrops === 1 ? "" : "s"} added`;
          const bodyText =
            nextUnlocked > prevUnlocked
              ? `${leagueTitle} just unlocked Drop ${nextUnlocked}. Play now.`
              : `The host extended ${leagueTitle}. Jump back in.`;
          after(() =>
            sendSocialPushToUsers(
              recipientIds,
              {
                title,
                body: bodyText,
                url: `/games/trivia/league/${cleanCode}`,
                tag: `fey-trivia-league-${cleanCode}-unlock-${nextUnlocked}`,
                template: "social_trivia_league_unlock",
                renotify: true,
              },
              { excludeUserId: hostId }
            )
          );
        }

        return NextResponse.json({
          success: true,
          league: updatedLeague,
          unlockedUpToDay: updatedLeague.unlockedUpToDay,
          durationDays: updatedLeague.durationDays,
          dailySeedMap: mergedSeedMap,
          attemptPolicy: updatedLeague.attemptPolicy,
          isClosed: Boolean(updatedLeague.isClosed),
          closedAt: updatedLeague.closedAt ?? null,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "League updated.",
    });
  } catch (err: any) {
    console.error("Error updating league:", err);
    return NextResponse.json({ error: err.message || "Failed to update league" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code")?.toUpperCase().trim();
    const userId = searchParams.get("userId")?.trim();
    const username = searchParams.get("username")?.trim();

    if (!code) {
      return NextResponse.json({ error: "League code is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured || !supabase) {
      return NextResponse.json({ success: true, message: "Deleted locally (cloud not configured)." });
    }

    // 1. Fetch league record to verify host vs participant
    const { data: leagueRow, error: fetchError } = await supabase
      .from("friendship_leagues")
      .select("*")
      .eq("code", code)
      .maybeSingle();

    if (fetchError) {
      console.warn("Could not check league before delete:", fetchError);
    }

    const cleanUsername = (username || "").trim().toLowerCase();
    const creatorUser = (leagueRow?.creator_name || "").trim().toLowerCase();

    const isHost =
      !leagueRow || // if already deleted or doesn't exist, allow cleanup
      (userId && leagueRow.creator_id === userId) ||
      (cleanUsername && creatorUser === cleanUsername) ||
      leagueRow.creator_id === "anonymous" ||
      leagueRow.creator_id === "creator";

    if (isHost) {
      // Host deleting: delete all scores and the tournament row
      const { error: scoresErr } = await supabase
        .from("league_scores")
        .delete()
        .eq("league_code", code);

      if (scoresErr) {
        console.warn("Could not delete scores for league:", scoresErr);
      }

      const { error: leagueErr } = await supabase
        .from("friendship_leagues")
        .delete()
        .eq("code", code);

      if (leagueErr) {
        console.error("Supabase error deleting friendship_leagues:", leagueErr);
        return NextResponse.json({ error: leagueErr.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, mode: "deleted" });
    } else {
      // Participant leaving: remove participant scores so league won't appear on their dashboard
      let q = supabase.from("league_scores").delete().eq("league_code", code);
      if (userId && cleanUsername) {
        q = q.or(`user_id.eq.${userId},username.ilike.${cleanUsername}`);
      } else if (userId) {
        q = q.eq("user_id", userId);
      } else if (cleanUsername) {
        q = q.ilike("username", cleanUsername);
      }

      const { error: leaveErr } = await q;
      if (leaveErr) {
        console.warn("Could not remove participant scores for league:", leaveErr);
      }

      return NextResponse.json({ success: true, mode: "left" });
    }
  } catch (err: any) {
    console.error("Error in DELETE /api/trivia/league:", err);
    return NextResponse.json({ error: err.message || "Failed to delete league" }, { status: 500 });
  }
}

