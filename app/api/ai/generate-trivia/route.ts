import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp, isBannedIdentifier } from "@/lib/security-guard";
import { CUSTOM_TRIVIA_CAPS, sanitizeCustomQuestions, type CustomTriviaDraftQuestion } from "@/lib/custom-trivia";
import { getFeatureFlags } from "@/lib/feature-flags";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${GEMINI_API_KEY}`;

/**
 * Generates a structured batch of custom multiple-choice Trivia questions using Gemini Flash.
 * Enforces signed-in host userId, per-IP + per-user rate limits, and Free vs Host Pass caps.
 */
export async function POST(req: NextRequest) {
  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(`ai-custom-trivia-ip:${clientIp}`, 12, 60);
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: "Too many generation requests. Please wait a minute before generating again." },
      { status: 429 }
    );
  }

  if (!GEMINI_API_KEY) {
    return NextResponse.json({ error: "AI question generator is not configured yet." }, { status: 503 });
  }

  const flags = await getFeatureFlags();
  if (!flags.enableCustomTrivia) {
    return NextResponse.json(
      { error: "Custom Trivia is currently turned off in platform settings." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId.trim() : "";
  const topicPrompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 1200) : "";
  const difficulty = ["easy", "medium", "hard", "mixed"].includes(body?.difficulty)
    ? (body.difficulty as "easy" | "medium" | "hard" | "mixed")
    : "mixed";
  const categoryLabel =
    typeof body?.categoryLabel === "string" && body.categoryLabel.trim().length > 0
      ? body.categoryLabel.trim().slice(0, 40)
      : "Custom";
  const existingQuestions = Array.isArray(body?.existingQuestions)
    ? body.existingQuestions
        .filter((q: unknown): q is string => typeof q === "string" && q.trim().length > 0)
        .slice(0, 30)
        .map((q: string) => q.slice(0, 140))
    : [];

  if (!userId || userId === "anonymous" || userId === "local-scholar") {
    return NextResponse.json(
      { error: "Sign in to your Fey account to generate custom trivia questions." },
      { status: 401 }
    );
  }

  if (isBannedIdentifier(userId)) {
    return NextResponse.json({ error: "Action not permitted." }, { status: 403 });
  }

  if (topicPrompt.length < 4) {
    return NextResponse.json(
      { error: "Describe your topic, theme, or paste a few notes (at least 4 characters)." },
      { status: 400 }
    );
  }

  // Phase A enforces the Free tier cap (up to 5 questions per AI starter batch).
  // Phase B will verify an active host_pass_id to unlock up to 15 questions/batch & 5 batches/pass.
  const requestedCount = Number(body?.count) || CUSTOM_TRIVIA_CAPS.free.maxAiQuestionsPerGen;
  const clampedCount = Math.max(3, Math.min(CUSTOM_TRIVIA_CAPS.free.maxAiQuestionsPerGen, Math.round(requestedCount)));

  // Per-user hourly guardrail so costs stay predictable on the Free starter tier
  const userRate = checkRateLimit(`ai-custom-trivia-user:${userId}`, 6, 3600);
  if (!userRate.allowed) {
    return NextResponse.json(
      { error: "You've reached the hourly AI generation limit for Free Custom Trivia. Upgrade to a Host Pass for more batches." },
      { status: 429 }
    );
  }

  const avoidBlock =
    existingQuestions.length > 0
      ? `\nAvoid duplicating or closely repeating these existing questions:\n- ${existingQuestions.join("\n- ")}\n`
      : "";

  const difficultyInstruction =
    difficulty === "mixed"
      ? "Mix difficulties across easy, medium, and hard."
      : `Set every question's difficulty to "${difficulty}".`;

  const prompt = `You are a sharp, accurate trivia editor for Fey. Generate exactly ${clampedCount} original multiple-choice trivia questions based on the host's brief or notes below.

Host's brief / notes:
"""
${topicPrompt}
"""

Rules:
- Every question must be factually accurate, unambiguous, and genuinely fun to answer under a timer.
- If the host provided personal notes, inside jokes, or study facts, ground the questions directly in those notes.
- Provide exactly 4 plausible, distinct answer choices per question (no "All of the above" or "None of the above").
- ${difficultyInstruction}
- Keep each question under 180 characters, each option under 80 characters, and each explanation concise (1 sentence, under 200 characters).
- Never include harmful, hateful, or explicit content.${avoidBlock}

Respond ONLY with valid JSON matching this exact shape:
{
  "questions": [
    {
      "question": "Clear question text ending with ?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": 0,
      "explanation": "Concise 1-sentence explanation of why the answer is right.",
      "difficulty": "easy"
    }
  ]
}`;

  try {
    const res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.75,
          maxOutputTokens: 2200,
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini API returned ${res.status}`);
    }

    const data = await res.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const parsed = JSON.parse(rawText);
    const rawList = Array.isArray(parsed?.questions) ? parsed.questions : [];

    const stamped = rawList.map((q: Record<string, unknown>, idx: number) => ({
      ...q,
      id: `cq_ai_${Date.now().toString(36)}_${idx}`,
      category: categoryLabel,
      source: "ai",
    }));

    const { questions } = sanitizeCustomQuestions(stamped, clampedCount);

    if (questions.length === 0) {
      return NextResponse.json(
        { error: "Could not generate valid questions from that prompt. Try adding a little more detail." },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      questions: questions as CustomTriviaDraftQuestion[],
    });
  } catch (err) {
    console.error("[ai/generate-trivia] error:", err);
    return NextResponse.json(
      { error: "AI generator is temporarily unavailable. You can still add questions manually." },
      { status: 500 }
    );
  }
}
