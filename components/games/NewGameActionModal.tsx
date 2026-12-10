"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  Swords,
  X,
  ArrowRight,
  Gamepad2,
} from "lucide-react";
import { SPRING_MODAL } from "@/lib/motion";

interface NewGameActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: "trivia" | "hub";
  onCreateLeague: () => void;
  onCreateChallenge: () => void;
  onCreateSolo: () => void;
  onCreateQuantLeague?: () => void;
  onOpenQuant?: () => void;
  onOpenArticulate?: () => void;
  onOpenPodium?: () => void;
}

function PersonLaptopIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="5" r="2.5" />
      <path d="M6 17a6 6 0 0 1 12 0" />
      <rect x="7.5" y="12.5" width="9" height="5.5" rx="1" />
      <path d="M5 19.5h14" />
    </svg>
  );
}

export default function NewGameActionModal({
  isOpen,
  onClose,
  mode = "trivia",
  onCreateLeague,
  onCreateChallenge,
  onCreateSolo,
  onCreateQuantLeague,
  onOpenQuant,
  onOpenArticulate,
  onOpenPodium,
}: NewGameActionModalProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="new-game-action-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-xs overflow-y-auto overscroll-contain"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={SPRING_MODAL}
            onClick={(e) => e.stopPropagation()}
            className="surface rounded-t-3xl sm:rounded-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-7 max-w-lg w-full border border-b-0 sm:border-b shadow-2xl relative max-h-[92dvh] sm:max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain sm:my-auto"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="w-10 h-1 rounded-full bg-[var(--border)] mx-auto mb-3 sm:hidden" aria-hidden="true" />
            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-5 right-5 w-8 h-8 rounded-lg border border-[var(--border-dim)] flex items-center justify-center text-[var(--text-mute)] hover:text-[var(--text)] hover:border-[var(--border)] transition-colors active:scale-95 cursor-pointer bg-[var(--bg-base)]"
              aria-label="Close modal"
            >
              <X size={16} />
            </button>

            {/* Header */}
            <div className="mb-5 pr-8">
              <div className="flex items-center gap-2 mb-1">
                <Gamepad2 size={15} className="text-[var(--terra)]" />
                <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--terra)] font-semibold">
                  {mode === "hub" ? "The Parlor" : "Naija Trivia"}
                </span>
              </div>
              <h3
                className="font-serif text-2xl font-medium tracking-tight"
                style={{ color: "var(--text)" }}
              >
                {mode === "hub" ? "Start a Live Game" : "Start New Trivia Game"}
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-dim)] mt-1">
                {mode === "hub"
                  ? "Pick any Parlor game to launch a league, challenge, or multiplayer room."
                  : "Select how you want to compete, test your knowledge, or challenge friends."}
              </p>
            </div>

            {mode === "hub" ? (
              /* ── Multi-Game Parlor Hub Chooser ── */
              <div className="space-y-3">
                {/* 1. Naija Trivia */}
                <div
                  className="p-4 rounded-xl border bg-[var(--bg-card)]"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-lg border shrink-0"
                      style={{ background: "rgba(68, 78, 44, 0.10)", borderColor: "rgba(68, 78, 44, 0.28)" }}
                    >
                      🇳🇬
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-serif font-semibold text-base text-[var(--text)] leading-tight">
                        Naija Trivia
                      </h4>
                      <p className="text-xs text-[var(--text-dim)]">
                        Multi-day leagues or 1v1 head-to-head quizzes.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onCreateLeague();
                      }}
                      className="btn-terra !rounded-lg !px-3.5 !py-2 !text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trophy size={13} />
                      <span>Create League</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onCreateChallenge();
                      }}
                      className="px-3.5 py-2 rounded-lg border text-xs font-semibold hover:bg-[var(--bg-panel)] active:scale-[0.98] transition-[background-color,transform] duration-150 flex items-center gap-1.5 cursor-pointer"
                      style={{ borderColor: "var(--border)", color: "var(--text)" }}
                    >
                      <Swords size={13} className="text-[var(--olive)]" />
                      <span>1v1 Challenge</span>
                    </button>
                  </div>
                </div>

                {/* 2. Quant */}
                <div
                  className="p-4 rounded-xl border bg-[var(--bg-card)]"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-lg border shrink-0"
                      style={{ background: "rgba(45, 106, 79, 0.10)", borderColor: "rgba(45, 106, 79, 0.28)" }}
                    >
                      📐
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-serif font-semibold text-base text-[var(--text)] leading-tight">
                        Quant
                      </h4>
                      <p className="text-xs text-[var(--text-dim)]">
                        25-second mental math leagues and sprint duels.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onCreateQuantLeague?.();
                      }}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold text-white active:scale-[0.98] transition-[opacity,transform] duration-150 hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
                      style={{ background: "rgb(45, 106, 79)" }}
                    >
                      <Trophy size={13} />
                      <span>Quant League</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenQuant?.();
                      }}
                      className="px-3.5 py-2 rounded-lg border text-xs font-semibold hover:bg-[var(--bg-panel)] active:scale-[0.98] transition-[background-color,transform] duration-150 flex items-center gap-1.5 cursor-pointer"
                      style={{ borderColor: "var(--border)", color: "var(--text)" }}
                    >
                      <span>Speed Arena</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>

                {/* 3. Online Articulate & 4. The Podium */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenArticulate?.();
                    }}
                    className="p-4 rounded-xl border bg-[var(--bg-card)] hover:border-[var(--terra)]/50 active:scale-[0.99] transition-[border-color,transform] duration-150 text-left cursor-pointer group"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xl">🎭</span>
                      <ArrowRight size={14} className="text-[var(--text-mute)] group-hover:text-[var(--terra)] group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h4 className="font-serif font-semibold text-sm text-[var(--text)]">
                      Online Articulate
                    </h4>
                    <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                      Host or join a live team word room.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPodium?.();
                    }}
                    className="p-4 rounded-xl border bg-[var(--bg-card)] hover:border-[var(--gold)]/50 active:scale-[0.99] transition-[border-color,transform] duration-150 text-left cursor-pointer group"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xl">🎤</span>
                      <ArrowRight size={14} className="text-[var(--text-mute)] group-hover:text-[var(--gold)] group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <h4 className="font-serif font-semibold text-sm text-[var(--text)]">
                      The Podium
                    </h4>
                    <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                      Spin a hot take &amp; present a 5-slide deck.
                    </p>
                  </button>
                </div>
              </div>
            ) : (
              /* ── Trivia-Only Choices (inside /games/trivia) ── */
              <div className="space-y-3">
                {/* Option 1: Create League */}
                <div
                  onClick={() => {
                    onClose();
                    onCreateLeague();
                  }}
                  className="p-4 sm:p-5 rounded-xl border surface cursor-pointer hover:border-[var(--terra)]/50 active:scale-[0.99] transition-[border-color,transform] duration-150 group relative overflow-hidden"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-[var(--terra)]/12 border border-[var(--terra)]/25 flex items-center justify-center text-[var(--terra)] shrink-0 mt-0.5">
                        <Trophy size={19} />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif font-semibold text-base text-[var(--text)] group-hover:text-[var(--terra)] transition-colors">
                            Create League
                          </h4>
                          <span className="text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--terra)]/12 text-[var(--terra)]">
                            Multi-Day Cup
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                          Multi-day tournament with 1 daily drop, speed points, and cumulative standings.
                        </p>
                      </div>
                    </div>
                    <div className="bg-[var(--terra)] text-white px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-center hidden sm:flex items-center gap-1">
                      <span>Create</span>
                      <ArrowRight size={12} />
                    </div>
                  </div>
                </div>

                {/* Option 2: Create Challenge */}
                <div
                  onClick={() => {
                    onClose();
                    onCreateChallenge();
                  }}
                  className="p-4 sm:p-5 rounded-xl border surface cursor-pointer hover:border-[var(--olive)]/50 active:scale-[0.99] transition-[border-color,transform] duration-150 group relative overflow-hidden"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-[var(--olive)]/12 border border-[var(--olive)]/25 flex items-center justify-center text-[var(--olive)] shrink-0 mt-0.5">
                        <Swords size={19} />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif font-semibold text-base text-[var(--text)] group-hover:text-[var(--olive)] transition-colors">
                            Create Challenge
                          </h4>
                          <span className="text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--olive)]/12 text-[var(--olive)]">
                            1v1 Challenge
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                          Pick questions and time window. Share link on WhatsApp so friends answer the exact same quiz.
                        </p>
                      </div>
                    </div>
                    <div className="bg-[var(--olive)] text-white px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-center hidden sm:flex items-center gap-1">
                      <span>Create</span>
                      <ArrowRight size={12} />
                    </div>
                  </div>
                </div>

                {/* Option 3: Play Solo */}
                <div
                  onClick={() => {
                    onClose();
                    onCreateSolo();
                  }}
                  className="p-4 sm:p-5 rounded-xl border surface cursor-pointer hover:border-[var(--gold)]/50 active:scale-[0.99] transition-[border-color,transform] duration-150 group relative overflow-hidden"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-[var(--gold)]/12 border border-[var(--gold)]/25 flex items-center justify-center text-[var(--gold)] shrink-0 mt-0.5">
                        <PersonLaptopIcon size={19} />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-serif font-semibold text-base text-[var(--text)] group-hover:text-[var(--gold)] transition-colors">
                            Solo Quiz
                          </h4>
                          <span className="text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-md bg-[var(--gold)]/12 text-[var(--gold)]">
                            Practice
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-dim)] leading-relaxed">
                          Custom timed solo run with fresh deduplicated questions and instant explanations.
                        </p>
                      </div>
                    </div>
                    <div className="border border-[var(--border)] bg-[var(--bg-base)] text-[var(--text)] px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 self-center hidden sm:flex items-center gap-1">
                      <span>Play</span>
                      <ArrowRight size={12} />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
