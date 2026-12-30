"use client";

import { useMemo, useState } from "react";
import { Check, Crown, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import {
  createEmptyCustomQuestion,
  CUSTOM_TRIVIA_CAPS,
  type CustomTriviaDraftQuestion,
} from "@/lib/custom-trivia";

interface AddCustomDropModalProps {
  isOpen: boolean;
  nextDropNumber: number;
  defaultQuestionsCount: number;
  existingQuestionCount: number;
  maxQuestions: number;
  categoryLabel: string;
  userId: string;
  existingQuestionTexts: string[];
  onClose: () => void;
  onSaveDrop: (newQuestions: CustomTriviaDraftQuestion[]) => Promise<void>;
}

function isComplete(q: CustomTriviaDraftQuestion): boolean {
  return (
    q.question.trim().length >= 4 &&
    q.options.every((opt) => opt.trim().length > 0) &&
    q.answer >= 0 &&
    q.answer <= 3
  );
}

export default function AddCustomDropModal({
  isOpen,
  nextDropNumber,
  defaultQuestionsCount,
  existingQuestionCount,
  maxQuestions,
  categoryLabel,
  userId,
  existingQuestionTexts,
  onClose,
  onSaveDrop,
}: AddCustomDropModalProps) {
  const remainingSlots = Math.max(0, maxQuestions - existingQuestionCount);
  const initialCardCount = Math.max(1, Math.min(defaultQuestionsCount || 3, Math.max(1, remainingSlots)));

  const [questions, setQuestions] = useState<CustomTriviaDraftQuestion[]>(() =>
    Array.from({ length: initialCardCount }, (_, i) => createEmptyCustomQuestion(i + 1))
  );
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const readyQuestions = useMemo(() => questions.filter(isComplete), [questions]);

  if (!isOpen) return null;

  function updateQuestion(id: string, patch: Partial<CustomTriviaDraftQuestion>) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  function updateOption(id: string, optIdx: number, value: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        const next = [...q.options] as [string, string, string, string];
        next[optIdx] = value;
        return { ...q, options: next };
      })
    );
  }

  function handleAddCard() {
    if (questions.length >= remainingSlots) return;
    setQuestions((prev) => [...prev, createEmptyCustomQuestion(prev.length + 1)]);
  }

  function handleRemoveCard(id: string) {
    setQuestions((prev) => {
      const next = prev.filter((q) => q.id !== id);
      return next.length > 0 ? next : [createEmptyCustomQuestion(1)];
    });
  }

  async function handleDraftWithAi() {
    setAiError(null);
    const clean = aiPrompt.trim();
    if (clean.length < 4) {
      setAiError("Enter a short topic or paste notes first.");
      return;
    }

    const nonEmpty = questions.filter(
      (q) => q.question.trim().length > 0 || q.options.some((o) => o.trim().length > 0)
    );
    const available = remainingSlots - nonEmpty.length;
    if (available <= 0) {
      setAiError(`You have reached the ${maxQuestions}-question cap for this game.`);
      return;
    }

    const count = Math.max(1, Math.min(available, CUSTOM_TRIVIA_CAPS.free.maxAiQuestionsPerGen));
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/generate-trivia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          prompt: clean,
          count: Math.max(3, count),
          difficulty: "mixed",
          categoryLabel: categoryLabel || "Custom",
          existingQuestions: [...existingQuestionTexts, ...nonEmpty.map((q) => q.question)],
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !Array.isArray(json.questions)) {
        setAiError(json.error || "Could not generate draft questions.");
        return;
      }
      setQuestions([...nonEmpty, ...(json.questions as CustomTriviaDraftQuestion[])].slice(0, remainingSlots));
    } catch {
      setAiError("Network error while drafting questions.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmit() {
    setSaveError(null);
    if (readyQuestions.length === 0) {
      setSaveError("Complete at least 1 question (with 4 options) for this drop.");
      return;
    }
    setSaving(true);
    try {
      await onSaveDrop(readyQuestions.slice(0, remainingSlots));
      onClose();
    } catch (err) {
      setSaveError((err as Error)?.message || "Could not save this drop.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-custom-drop-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
        style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div>
            <h3 id="add-custom-drop-title" className="font-serif text-lg font-bold" style={{ color: "var(--text)" }}>
              Add Questions for Drop {nextDropNumber}
            </h3>
            <p className="text-xs font-mono" style={{ color: "var(--text-mute)" }}>
              {existingQuestionCount} / {maxQuestions} questions used · {remainingSlots} slot{remainingSlots === 1 ? "" : "s"} remaining
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg hover:bg-[var(--bg-input)] cursor-pointer"
            style={{ color: "var(--text-mute)" }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {remainingSlots <= 0 ? (
            <div
              className="rounded-2xl border p-5 text-center space-y-3"
              style={{ borderColor: "var(--gold)", background: "var(--bg-input)" }}
            >
              <div
                className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center border"
                style={{ borderColor: "var(--gold)", color: "var(--gold)" }}
              >
                <Crown size={18} />
              </div>
              <h4 className="font-serif text-base font-bold" style={{ color: "var(--text)" }}>
                Question Cap Reached ({existingQuestionCount} / {maxQuestions})
              </h4>
              <p className="text-xs leading-relaxed max-w-md mx-auto" style={{ color: "var(--text-dim)" }}>
                Free Custom Trivia supports up to {CUSTOM_TRIVIA_CAPS.free.maxQuestions} questions.
                A one-time Host Pass unlocks up to {CUSTOM_TRIVIA_CAPS.host_pass.maxQuestions} questions across{" "}
                {CUSTOM_TRIVIA_CAPS.host_pass.maxDrops} Drops and {CUSTOM_TRIVIA_CAPS.host_pass.maxPlayers} players.
              </p>
            </div>
          ) : (
            <>
              {/* Quick AI Draft Row */}
              <div
                className="rounded-xl border p-3.5 space-y-2.5"
                style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase font-bold" style={{ color: "var(--olive)" }}>
                  <Sparkles size={13} />
                  <span>Optional: Draft Drop {nextDropNumber} with AI</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Topic or notes for this drop..."
                    className="flex-1 px-3 py-2 rounded-lg border text-xs focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-card)", color: "var(--text)" }}
                  />
                  <button
                    type="button"
                    onClick={handleDraftWithAi}
                    disabled={aiLoading}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-mono font-bold text-white cursor-pointer disabled:opacity-60 shrink-0"
                    style={{ background: "var(--olive)" }}
                  >
                    {aiLoading ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    <span>{aiLoading ? "Drafting..." : "Draft Questions"}</span>
                  </button>
                </div>
                {aiError && (
                  <p className="text-[11px] font-mono" style={{ color: "var(--red)" }}>
                    {aiError}
                  </p>
                )}
              </div>

              {/* Manual Question Cards */}
              <div className="space-y-3">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border p-4 space-y-3"
                    style={{ borderColor: "var(--border-dim)", background: "var(--bg-base)" }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md"
                        style={{ background: "var(--bg-input)", color: "var(--olive)" }}
                      >
                        Drop {nextDropNumber} · Q{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCard(q.id)}
                        className="p-1 rounded-md hover:bg-[var(--bg-input)] cursor-pointer"
                        style={{ color: "var(--text-mute)" }}
                        aria-label={`Remove question ${idx + 1}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <input
                      type="text"
                      maxLength={260}
                      value={q.question}
                      onChange={(e) => updateQuestion(q.id, { question: e.target.value })}
                      placeholder="Type your question..."
                      className="w-full px-3 py-2 rounded-lg border text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[var(--olive)]"
                      style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)", color: "var(--text)" }}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = q.answer === optIdx;
                        return (
                          <div
                            key={optIdx}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border"
                            style={{
                              borderColor: isCorrect ? "var(--olive)" : "var(--border-dim)",
                              background: isCorrect ? "rgba(68, 78, 44, 0.08)" : "var(--bg-input)",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => updateQuestion(q.id, { answer: optIdx })}
                              aria-label={`Mark option ${optIdx + 1} as correct`}
                              className="w-4 h-4 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                borderColor: isCorrect ? "var(--olive)" : "var(--text-mute)",
                                background: isCorrect ? "var(--olive)" : "transparent",
                                color: "#fff",
                              }}
                            >
                              {isCorrect && <Check size={10} />}
                            </button>
                            <input
                              type="text"
                              maxLength={120}
                              value={opt}
                              onChange={(e) => updateOption(q.id, optIdx, e.target.value)}
                              placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                              className="w-full bg-transparent text-xs focus:outline-none"
                              style={{ color: "var(--text)" }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {questions.length < remainingSlots && (
                <button
                  type="button"
                  onClick={handleAddCard}
                  className="w-full py-2.5 rounded-xl border border-dashed text-xs font-mono font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                  style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                >
                  <Plus size={14} />
                  <span>Add Another Question ({questions.length} / {remainingSlots} available)</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex flex-wrap items-center justify-between gap-3"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <span className="text-xs font-mono" style={{ color: saveError ? "var(--red)" : "var(--text-dim)" }}>
            {saveError || `${readyQuestions.length} question${readyQuestions.length === 1 ? "" : "s"} ready`}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border text-xs font-semibold hover:bg-[var(--bg-input)] cursor-pointer"
              style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
            >
              Cancel
            </button>
            {remainingSlots > 0 && (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={saving || readyQuestions.length === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                style={{ background: "var(--terra)" }}
              >
                {saving ? "Saving..." : `Add Drop ${nextDropNumber}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
