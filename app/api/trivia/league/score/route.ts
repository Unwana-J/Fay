import { NextRequest, NextResponse, after } from "next/server";
import { sendSocialPushToUsers } from "@/lib/push-sender";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { sanitizeScholarName } from "@/lib/name-moderation";
import { calculateLeaguePoints, getLeagueStatus, hydrateLeagueFromScoreRows, type FriendshipLeague } from "@/lib/trivia-league";
import { getCustomMaxPlayers } from "@/lib/custom-trivia";
import { todayStr } from "@/lib/utils";
import {
  getClientIp,
  checkRateLimit,
  isBotPattern,
  isBannedIdentifier,
  isPlausibleScore,
} from "@/lib/security-guard";

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const body = await req.json();
    const isInProgress = Boolean(body?.inProgress);
    const rateCheck = isInProgress
      ? checkRateLimit(`league-checkpoint:${clientIp}`, 40, 60)
      : checkRateLimit(`league-score:${clientIp}`, 6, 60);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please pace your rounds.", retryAfter: rateCheck.retryAfter },
        { status: 429 }
      );
    }

    const {
      leagueCode,
      userId,
      username,
      avatar,
      score,
      totalQuestions,
      dayNumber: clientDayNumber,
      durationSeconds = 0,
      questionResults = [],
    } = body;

    if (!leagueCode || !username || typeof score !== "number" || typeof totalQuestions !== "number") {
      return NextResponse.json({ error: "Invalid score payload." }, { status: 400 });
    }

    if (isBotPattern(username) || isBannedIdentifier(username) || (userId && isBannedIdentifier(userId))) {
      return NextResponse.json({ error: "Access prohibited." }, { status: 403 });
    }

    if (!(isInProgress && totalQuestions === 0 && score === 0)) {
      const scoreValidation = isPlausibleScore(score, totalQuestions);
      if (!scoreValidation.valid) {
        return NextResponse.json({ error: scoreValidation.reason || "Invalid score values." }, { status: 400 });
      }
    }

    const cleanUsername = sanitizeScholarName(username);
    if (isBannedIdentifier(cleanUsername)) {
      return NextResponse.json({ error: "Access prohibited." }, { status: 403 });
    }

    const cleanLeagueCode = leagueCode.toUpperCase().trim();
    const today = todayStr();

    const points = calculateLeaguePoints(score, totalQuestions, durationSeconds);

    if (!isSupabaseConfigured || !supabase) {
      // Local calculation fallback
      return NextResponse.json({
        success: true,
        stored: false,
        points,
        message: "Score recorded locally.",
      });
    }

    try {
      // 1. Fetch league to determine the active day
      const { data: leagueRow, error: leagueError } = await supabase
        .from("friendship_leagues")
        .select("*")
        .eq("code", cleanLeagueCode)
        .maybeSingle();

      let dayNumber = 1;

      if (leagueRow) {
        // Check if host has closed this game (including sync metadata fallback rows)
        const { data: syncRows } = await supabase
          .from("league_scores")
          .select("*")
          .eq("league_code", cleanLeagueCode)
          .lte("day_number", 0)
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
          isClosed: Boolean(leagueRow.daily_seed_map?._closed),
          closedAt: leagueRow.daily_seed_map?._closedAt || null,
          closedUpdatedAt: leagueRow.daily_seed_map?._closedUpdatedAt || null,
          dailySeedMap: leagueRow.daily_seed_map || {},
        };

        const { league: hydratedLeague } = hydrateLeagueFromScoreRows(baseLeague, syncRows || []);
        if (hydratedLeague.isClosed) {
          return NextResponse.json(
            { error: "This game is currently closed by the host.", isClosed: true },
            { status: 403 }
          );
        }

        const status = getLeagueStatus(leagueRow.start_date, Math.max(leagueRow.duration_days || 5, clientDayNumber || 5), today);
        if (
          typeof clientDayNumber === "number" &&
          clientDayNumber >= 1 &&
          clientDayNumber <= 100
        ) {
          dayNumber = clientDayNumber;
        } else {
          dayNumber = status.dayNumber || 1;
        }
      } else if (typeof clientDayNumber === "number" && clientDayNumber >= 1) {
        dayNumber = clientDayNumber;
      }

      // 2. Check if user has already submitted an attempt for today
      const playerIdentifier = userId || cleanUsername.toLowerCase();
      const { data: existingAttempts } = await supabase
        .from("league_scores")
        .select("id, user_id, username, points, score, total_questions")
        .eq("league_code", cleanLeagueCode)
        .eq("day_number", dayNumber);

      const matchingAttempts = (existingAttempts || []).filter(
        (row: any) =>
          row.user_id === playerIdentifier ||
          String(row.user_id || "").startsWith(`${playerIdentifier}__ext_`) ||
          (row.username && row.username.trim().toLowerCase() === cleanUsername.toLowerCase())
      );

      const existingRecord = matchingAttempts.sort(
        (a: any, b: any) => (b.total_questions || 0) - (a.total_questions || 0) || (b.points || 0) - (a.points || 0)
      )[0];

      // Enforce custom game player cap for brand-new players
      const customMaxPlayers = leagueRow ? getCustomMaxPlayers(leagueRow.daily_seed_map) : null;
      if (customMaxPlayers && !existingRecord) {
        const { data: allLeaguePlayers } = await supabase
          .from("league_scores")
          .select("user_id, username")
          .eq("league_code", cleanLeagueCode)
          .gt("day_number", 0);

        const distinctPlayers = new Set<string>();
        let alreadyInLeague = false;
        for (const r of (allLeaguePlayers || []) as Array<{ user_id?: string | null; username?: string | null }>) {
          const baseUid = String(r.user_id || "").split("__ext_")[0].trim();
          const uname = String(r.username || "").trim().toLowerCase();
          if (baseUid === playerIdentifier || (uname && uname === cleanUsername.toLowerCase())) {
            alreadyInLeague = true;
            break;
          }
          if (baseUid) distinctPlayers.add(baseUid);
          else if (uname) distinctPlayers.add(uname);
        }

        if (!alreadyInLeague && distinctPlayers.size >= customMaxPlayers) {
          return NextResponse.json(
            {
              error: `This Custom Trivia game has reached its ${customMaxPlayers}-player cap.`,
              playerCapReached: true,
            },
            { status: 403 }
          );
        }
      }

      if (existingRecord) {
        if (
          isInProgress ||
          body.isBonusExtension ||
          totalQuestions > (existingRecord.total_questions || 0)
        ) {
          // Never regress a completed attempt with a smaller checkpoint
          if (isInProgress && totalQuestions < (existingRecord.total_questions || 0)) {
            return NextResponse.json({
              success: true,
              stored: true,
              inProgress: true,
              dayNumber,
              points: existingRecord.points,
              data: existingRecord,
            });
          }

          const { data: updated, error: updateError } = await supabase
            .from("league_scores")
            .update({
              score,
              total_questions: totalQuestions,
              points,
              duration_seconds: durationSeconds,
              question_results: questionResults,
            })
            .eq("id", existingRecord.id)
            .select()
            .maybeSingle();

          // If RLS FOR UPDATE policy is not enabled in Supabase, updated will be null — fall back to INSERT (final/bonus only)
          if (updateError || !updated) {
            if (isInProgress) {
              return NextResponse.json({
                success: true,
                stored: false,
                inProgress: true,
                dayNumber,
                points,
              });
            }
            const { data: extInserted } = await supabase
              .from("league_scores")
              .insert([
                {
                  league_code: cleanLeagueCode,
                  user_id: `${playerIdentifier}__ext_${Date.now()}`,
                  username: cleanUsername,
                  avatar: avatar || "/avatars/avatar-scholar.svg",
                  day_number: dayNumber,
                  date: today,
                  score,
                  total_questions: totalQuestions,
                  points,
                  duration_seconds: durationSeconds,
                  question_results: questionResults,
                },
              ])
              .select()
              .maybeSingle();

            return NextResponse.json({
              success: true,
              stored: Boolean(extInserted),
              isBonusExtension: true,
              dayNumber,
              points,
              data: extInserted,
            });
          }

          return NextResponse.json({
            success: true,
            stored: true,
            inProgress: isInProgress,
            isBonusExtension: Boolean(body.isBonusExtension),
            dayNumber,
            points,
            data: updated,
          });
        }

        return NextResponse.json({
          error: `Drop ${dayNumber} has already been completed. Tournament drops cannot be reattempted to ensure fair and balanced scores.`,
          alreadyAttempted: true,
        }, { status: 409 });
      }

      // 3. Insert score row into database
      const { data: inserted, error: insertError } = await supabase
        .from("league_scores")
        .insert([
          {
            league_code: cleanLeagueCode,
            user_id: playerIdentifier,
            username: cleanUsername,
            avatar: avatar || "/avatars/avatar-scholar.svg",
            day_number: dayNumber,
            date: today,
            score,
            total_questions: totalQuestions,
            points,
            duration_seconds: durationSeconds,
            question_results: questionResults,
          },
        ])
        .select()
        .maybeSingle();

      if (insertError) {
        console.error("Supabase league score insert error:", insertError);
        return NextResponse.json({
          success: true,
          stored: false,
          dayNumber,
          points,
        });
      }

      if (!isInProgress) {
        const leagueTitle = leagueRow?.title || "your Trivia league";
        const creatorId = leagueRow?.creator_id ? String(leagueRow.creator_id) : "";
        after(async () => {
          if (!supabase) return;
          const { data: leaguePlayers } = await supabase
            .from("league_scores")
            .select("user_id")
            .eq("league_code", cleanLeagueCode)
            .gt("day_number", 0)
            .limit(60);
          const recipientIds = [
            creatorId,
            ...(leaguePlayers || []).map((r: { user_id?: string | null }) =>
              String(r.user_id || "").split("__ext_")[0]
            ),
          ];
          await sendSocialPushToUsers(
            recipientIds,
            {
              title: `${cleanUsername} finished Drop ${dayNumber}`,
              body: `Scored ${score}/${totalQuestions} in ${leagueTitle}.`,
              url: `/games/trivia/league/${cleanLeagueCode}`,
              tag: `fey-trivia-league-${cleanLeagueCode}-d${dayNumber}`,
              template: "social_trivia_league_score",
              renotify: true,
            },
            { excludeUserId: playerIdentifier }
          );
        });
      }

      return NextResponse.json({
        success: true,
        stored: true,
        inProgress: isInProgress,
        dayNumber,
        points,
        data: inserted,
      });
    } catch (e: any) {
      return NextResponse.json({
        success: true,
        stored: false,
        points,
        dayNumber: 1,
      });
    }
  } catch (err: any) {
    console.error("Error submitting league score:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
