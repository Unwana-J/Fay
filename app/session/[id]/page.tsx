"use client";

import { useEffect, useRef, useState, useMemo, use } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Clock, BookOpen, Mic, CheckCircle2, AlertCircle, X,
  Bold, Italic, List, ListOrdered, CheckSquare,
  ChevronRight, Star, ArrowLeft, Volume2, RefreshCcw,
  Share2, Check, Sparkles,
  Calendar, ShieldCheck, Flame, Target, MessageSquareQuote, Bell,
} from "lucide-react";
import { useAppStore, type ActiveSession } from "@/store/useAppStore";
import { CATEGORY_ICONS, CATEGORY_COLORS, TOPIC_BANK, DIFFICULTY_LABELS, type Topic, type Difficulty } from "@/lib/topics";
import { formatTime, cn } from "@/lib/utils";
import ShareNoteModal from "@/components/notes/ShareNoteModal";
import { FeyLogo } from "@/components/ui/FeyLogo";
import { analytics } from "@/lib/analytics";
import ResearchReader from "@/components/research/ResearchReader";
import ResearchQuizCard from "@/components/research/ResearchQuizCard";
import type { Cue } from "@/lib/research-types";
import { createVoiceMediaRecorder } from "@/lib/audio-recorder";
import { playSfx } from "@/lib/sound";
import { useClassroomStore } from "@/store/useClassroomStore";
import { normalizeClassroomCode, isSameClassroomScholar } from "@/lib/classroom-types";
import UserAvatar from "@/components/ui/UserAvatar";
import ReminderOptInCard from "@/components/notifications/ReminderOptInCard";
import CalendarReminderCard from "@/components/notifications/CalendarReminderCard";
import { syncPracticeActivity, shouldShowReminderPrompt } from "@/lib/push-notifications";

// ─── Utility: Blob to Base64 ────────────────────────────────────────────────
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ─── Timer Ring ───────────────────────────────────────────────────────────────
function TimerRing({
  secondsLeft,
  totalSeconds,
  size = 180,
  strokeWidth = 10,
}: {
  secondsLeft: number;
  totalSeconds: number;
  size?: number;
  strokeWidth?: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (secondsLeft / totalSeconds) * circumference;
  const isDanger = secondsLeft <= 10;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        {/* Background ring */}
        <circle
          className="transition-colors"
          stroke="var(--olive-dim)"
          fill="transparent"
          strokeWidth={strokeWidth}
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        {/* Progress ring */}
        <circle
          className="transition-all duration-300"
          stroke={isDanger ? "var(--red)" : "var(--terra)"}
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      {/* Time text centered */}
      <div className="absolute flex flex-col items-center justify-center">
        <span className="font-mono text-4xl font-bold tracking-tight" style={{ color: isDanger ? "var(--red)" : "var(--text)" }}>
          {formatTime(secondsLeft)}
        </span>
        <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mt-1">
          {secondsLeft === 0 ? "Time's up" : "Speaking"}
        </span>
      </div>
    </div>
  );
}

// ─── Live Waveform Visualizer ──────────────────────────────────────────────
function Waveform({ active, analyser }: { active: boolean; analyser: AnalyserNode | null }) {
  const [dataArray, setDataArray] = useState<Uint8Array>(new Uint8Array(16));
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!active || !analyser) {
      setDataArray(new Uint8Array(16));
      return;
    }

    const bufferLength = analyser.frequencyBinCount;
    const data = new Uint8Array(bufferLength);

    const update = () => {
      analyser.getByteFrequencyData(data);
      // Downsample to 16 bars
      const nextData = new Uint8Array(16);
      const step = Math.floor(bufferLength / 16);
      for (let i = 0; i < 16; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) {
          sum += data[i * step + j];
        }
        nextData[i] = sum / step;
      }
      setDataArray(nextData);
      animationRef.current = requestAnimationFrame(update);
    };

    update();
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [active, analyser]);

  return (
    <div className="flex items-end justify-center gap-1.5 h-16 w-full px-8">
      {Array.from({ length: 16 }).map((_, i) => {
        const val = dataArray[i] ?? 0;
        const height = active ? Math.max(4, Math.round((val / 255) * 56)) : 4;
        return (
          <div
            key={i}
            className="flex-1 rounded-full transition-all duration-75"
            style={{
              height,
              background: active ? "var(--terra)" : "var(--olive-dim)",
              opacity: active ? 0.3 + (height / 56) * 0.7 : 0.4,
            }}
          />
        );
      })}
    </div>
  );
}

// ─── TipTap editor toolbar ───────────────────────────────────────────────────
function EditorToolbar({ editor }: { editor: ReturnType<typeof useEditor> }) {
  if (!editor) return null;
  return (
    <div className="flex items-center gap-1 px-3 py-2 border-b rounded-t-xl bg-[var(--bg-input)]" style={{ borderColor: "var(--border-dim)" }}>
      {[
        { icon: <Bold size={13} />, action: () => editor.chain().focus().toggleBold().run(), active: editor.isActive("bold"), title: "Bold" },
        { icon: <Italic size={13} />, action: () => editor.chain().focus().toggleItalic().run(), active: editor.isActive("italic"), title: "Italic" },
      ].map((btn, i) => (
        <button key={i} onClick={btn.action} title={btn.title}
          className={cn("p-1.5 rounded-lg text-[var(--text-mute)] hover:text-[var(--text)] hover:bg-black/5 transition-colors", btn.active && "bg-[var(--bg-card)] text-[var(--text)] border border-[var(--border-dim)]")}
        >{btn.icon}</button>
      ))}
      <div className="w-px h-4 mx-0.5" style={{ backgroundColor: "var(--border-dim)" }} />
      {[
        { label: "H1", action: () => editor.chain().focus().toggleHeading({ level: 1 }).run(), active: editor.isActive("heading", { level: 1 }) },
        { label: "H2", action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), active: editor.isActive("heading", { level: 2 }) },
      ].map((btn, i) => (
        <button key={i} onClick={btn.action}
          className={cn("px-1.5 py-0.5 rounded-lg text-xs font-bold text-[var(--text-mute)] hover:text-[var(--text)] hover:bg-black/5 transition-colors", btn.active && "bg-[var(--bg-card)] text-[var(--text)] border border-[var(--border-dim)]")}
        >{btn.label}</button>
      ))}
      <div className="w-px h-4 mx-0.5" style={{ backgroundColor: "var(--border-dim)" }} />
      {[
        { icon: <List size={13} />, action: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive("bulletList"), title: "Bullet list" },
        { icon: <ListOrdered size={13} />, action: () => editor.chain().focus().toggleOrderedList().run(), active: editor.isActive("orderedList"), title: "Numbered list" },
        { icon: <CheckSquare size={13} />, action: () => editor.chain().focus().toggleTaskList().run(), active: editor.isActive("taskList"), title: "Checklist" },
      ].map((btn, i) => (
        <button key={i} onClick={btn.action} title={btn.title}
          className={cn("p-1.5 rounded-lg text-[var(--text-mute)] hover:text-[var(--text)] hover:bg-black/5 transition-colors", btn.active && "bg-[var(--bg-card)] text-[var(--text)] border border-[var(--border-dim)]")}
        >{btn.icon}</button>
      ))}
    </div>
  );
}

// ─── Confetti ─────────────────────────────────────────────────────────────────
async function fireConfetti() {
  const confetti = (await import("canvas-confetti")).default;
  confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 }, colors: ["#D4622A", "#C9993A", "#8A9E42", "#E2E0D0"] });
}

// ─── STAGE COMPONENTS ─────────────────────────────────────────────────────────

function StageResearch({ session, onAdvance, onAbandon }: {
  session: ActiveSession;
  onAdvance: (notes: string) => void;
  onAbandon: () => void;
}) {
  const { topic } = session;
  const updateNotes = useAppStore((s) => s.updateNotes);
  const updateCues = useAppStore((s) => s.updateCues);
  const cues = session.cues ?? [];
  const insertedCueIds = useRef<Set<string>>(new Set());
  const advanceRef = useRef<() => void>(() => {});

  const [pasteWarning, setPasteWarning] = useState<string | null>(null);
  const triggerWarningRef = useRef<(msg?: string) => void>(() => {});

  function triggerPasteWarning(msg = "Clipboard transfer is disabled. Write your notes in your own words!") {
    setPasteWarning(msg);
    // Auto clear warning
    const t = setTimeout(() => setPasteWarning(null), 3500);
    return () => clearTimeout(t);
  }
  triggerWarningRef.current = triggerPasteWarning;

  const editor = useEditor({
    extensions: [
      StarterKit,
      TaskList,
      TaskItem.configure({ nested: true }),
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: "Type your findings here. Summarize key arguments, definitions, and examples..." }),
    ],
    editorProps: {
      handlePaste(view, event, slice) {
        triggerWarningRef.current("Pasting is disabled. Write your notes in your own words!");
        return true;
      },
      handleDrop(view, event, slice, moved) {
        triggerWarningRef.current("Drag and drop is disabled. Write your notes in your own words!");
        return true;
      },
      handleDOMEvents: {
        copy(view, event) {
          triggerWarningRef.current("Copying text is disabled to protect learning notes!");
          event.preventDefault();
          return true;
        },
        cut(view, event) {
          triggerWarningRef.current("Cutting text is disabled!");
          event.preventDefault();
          return true;
        }
      }
    },
    content: session.notes || "",
    onUpdate({ editor }) {
      updateNotes(editor.getHTML());
    },
  });

  function handleCuesChange(next: Cue[]) {
    // Cues ticked "Save to notes" land in the editor immediately, once
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    next.forEach((c) => {
      if (c.addToNotes && !insertedCueIds.current.has(c.id) && editor) {
        insertedCueIds.current.add(c.id);
        editor.commands.insertContentAt(editor.state.doc.content.size, `<ul><li><p>${esc(c.text)}</p></li></ul>`);
      }
    });
    updateCues(next);
  }

  function advance() {
    onAdvance(editor?.getHTML() ?? "");
  }
  advanceRef.current = advance;

  const cueWords = cues
    .filter((c) => insertedCueIds.current.has(c.id))
    .reduce((n, c) => n + c.text.split(/\s+/).filter(Boolean).length, 0);
  const wordCount = editor
    ? Math.max(0, editor.state.doc.textContent.split(/\s+/).filter(Boolean).length - cueWords)
    : 0;
  const canAdvance = wordCount >= 30;

  // Timer states — persisted per session so refreshing keeps exact remaining time and pauses
  const timerStorageKey = `fey-research-timer:${session.id}`;
  const MIN_STUDY_SECONDS = 120; // 2 minutes of active study unlocks speaking
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(timerStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { secondsLeft?: number };
          if (typeof parsed.secondsLeft === "number" && parsed.secondsLeft >= 0) {
            return parsed.secondsLeft;
          }
        }
      } catch {
        /* ignore */
      }
    }
    return session.researchDurationMin * 60;
  });
  const [studiedSeconds, setStudiedSeconds] = useState<number>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(timerStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { studiedSeconds?: number; secondsLeft?: number };
          if (typeof parsed.studiedSeconds === "number" && parsed.studiedSeconds >= 0) {
            return parsed.studiedSeconds;
          }
          if (typeof parsed.secondsLeft === "number") {
            return Math.max(0, session.researchDurationMin * 60 - parsed.secondsLeft);
          }
        }
      } catch {
        /* ignore */
      }
    }
    return 0;
  });
  const [isPaused, setIsPaused] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        return Boolean(window.localStorage.getItem(timerStorageKey));
      } catch {
        return false;
      }
    }
    return false;
  });
  const [timeUpUnlocked, setTimeUpUnlocked] = useState(false);

  const studyTimeUnlocked = studiedSeconds >= MIN_STUDY_SECONDS;
  const studySecondsRemaining = Math.max(0, MIN_STUDY_SECONDS - studiedSeconds);
  const effectiveCanAdvance = canAdvance || studyTimeUnlocked || timeUpUnlocked;

  useEffect(() => {
    try {
      window.localStorage.setItem(
        timerStorageKey,
        JSON.stringify({ secondsLeft, studiedSeconds, isPaused })
      );
    } catch {
      /* ignore */
    }
  }, [timerStorageKey, secondsLeft, studiedSeconds, isPaused]);

  useEffect(() => {
    if (isPaused) return;
    if (secondsLeft <= 0) {
      if (!timeUpUnlocked) {
        if (canAdvance || studyTimeUnlocked) {
          advanceRef.current();
        } else {
          setTimeUpUnlocked(true);
          triggerWarningRef.current("Time's up — you can still add notes before advancing.");
        }
      }
      return;
    }
    const interval = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      setStudiedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isPaused, secondsLeft, canAdvance, studyTimeUnlocked, timeUpUnlocked, editor, onAdvance]);

  function handleExtend() {
    setSecondsLeft((s) => s + 300); // Add 5 minutes (300 seconds)
  }

  function handleStop() {
    if (effectiveCanAdvance) {
      advance();
    } else {
      triggerPasteWarning(
        `Study for ${formatTime(studySecondsRemaining)} more or write at least 30 words in your own words before advancing.`
      );
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
      {/* Left — Topic context */}
      <div className="lg:col-span-1 space-y-4">
        <div className="rounded-2xl p-6 surface">
          <div className="text-label mb-2">Research timer</div>
          
          {/* Print Stopwatch Widget */}
          <div className="flex flex-col items-center gap-3 py-4 bg-[var(--bg-input)] rounded-xl border border-[var(--border-dim)] mb-4">
            <div className={cn("font-mono text-3xl font-bold tracking-tight transition-all", secondsLeft <= 10 ? "text-[var(--red)] animate-pulse" : "text-[var(--text)]")}>
              {secondsLeft === 0 ? "00:00" : formatTime(secondsLeft)}
            </div>
            {secondsLeft === 0 && (
              <span className="text-[10px] text-[var(--red)] font-bold uppercase tracking-wide px-2 text-center">Time's Up! Wrap up & speak</span>
            )}
            
            <div className="flex gap-2">
              <button
                onClick={() => setIsPaused(!isPaused)}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-dim)] hover:bg-black/5 text-xs font-semibold flex items-center justify-center gap-1 min-w-[70px] transition-colors"
              >
                {isPaused ? "Resume" : "Pause"}
              </button>
              <button
                onClick={handleExtend}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-dim)] hover:bg-black/5 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                +5 Min
              </button>
              <button
                onClick={handleStop}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--terra)] text-white border-b-2 border-[var(--terra-dk)] hover:opacity-90 text-xs font-bold transition-transform active:translate-y-0.5"
              >
                Stop
              </button>
            </div>
          </div>

          <div className="divider mb-4" />

          <div className="text-label mb-2">Topic Question</div>
          <p
            className="font-space font-bold leading-tight animate-fade-in"
            style={{ fontSize: "1.2rem", color: "var(--text)" }}
          >
            {topic.text}
          </p>
          <div className="flex items-center gap-2 mt-3">
            <span className="tag tag-olive">
              {CATEGORY_ICONS[topic.category]} {topic.category}
            </span>
          </div>
        </div>

        {/* Rules */}
        <div className="rounded-2xl p-4 text-xs space-y-2.5 surface">
          <div className="text-label mb-1">Challenge rules</div>
          {["Read the sourced reading pack", "Highlight short cues to prompt you", "Take notes in your words"].map((r, i) => (
            <div key={i} className="flex items-start gap-2" style={{ color: "var(--olive-text)" }}>
              <CheckCircle2 size={12} className="mt-0.5 flex-shrink-0" />{r}
            </div>
          ))}
          {["Copy-pasting content", "Reading your notes aloud"].map((r, i) => (
            <div key={i} className="flex items-start gap-2" style={{ color: "var(--text-mute)" }}>
              <X size={12} className="mt-0.5 flex-shrink-0" />{r}
            </div>
          ))}
        </div>
      </div>

      {/* Right — editor */}
      <div className="flex-1 flex flex-col gap-3 min-h-0 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h2 className="font-space text-xl font-bold" style={{ color: "var(--text)" }}>Read, then write in your own words</h2>
          <div className="flex items-center gap-2 text-xs text-[var(--text-mute)]">
            <span className={cn("transition-colors font-mono", canAdvance ? "text-[var(--olive-text)] font-semibold" : "text-[var(--text-mute)]")}>
              {wordCount} words
            </span>
            {canAdvance && <CheckCircle2 size={11} style={{ color: "var(--olive)" }} />}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <ResearchReader
          topicId={topic.id}
          topicText={topic.text}
          category={topic.category}
          tags={topic.tags}
          cues={cues}
          onCuesChange={handleCuesChange}
        />

        {/* Editor Container with clipboard interception */}
        <div className="rounded-xl overflow-hidden flex flex-col surface relative xl:sticky xl:top-4">
          <EditorToolbar editor={editor} />
          
          <div
            onCopy={(e) => { e.preventDefault(); triggerPasteWarning("Copying text is disabled to protect learning notes!"); }}
            onCut={(e) => { e.preventDefault(); triggerPasteWarning("Cutting text is disabled!"); }}
            onPaste={(e) => { e.preventDefault(); triggerPasteWarning("Pasting is disabled. Write your notes in your own words!"); }}
            className="flex-1 overflow-y-auto p-4"
            style={{ backgroundColor: "var(--bg-input)" }}
          >
            <EditorContent editor={editor} className="tiptap min-h-[300px]" />
          </div>

          {/* Paste Warning Overlay Banner */}
          <AnimatePresence>
            {pasteWarning && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 15 }}
                className="absolute bottom-4 left-4 right-4 bg-[var(--red)] text-white text-xs font-semibold px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 z-30"
              >
                <AlertCircle size={14} className="flex-shrink-0" />
                <span>{pasteWarning}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        </div>

        {!effectiveCanAdvance && (
          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-mute)" }}>
            <AlertCircle size={12} />
            <span>
              Study the reading pack for <span className="font-mono font-semibold">{formatTime(studySecondsRemaining)}</span> more (or write 30 words in your own words) to unlock speaking.
            </span>
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={onAbandon} className="btn-ghost">
            Abandon
          </button>
          <button
            disabled={!effectiveCanAdvance}
            onClick={advance}
            className="flex-1 btn-terra"
          >
            <Mic size={14} /> I'm Ready to Speak <ChevronRight size={14} className="ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Speaking Starter & Timed Scaffolding Helpers ────────────────────────────
function getFirstSentenceStarter(topicText: string): string {
  const clean = topicText
    .replace(/^(How|Why|What|When|Where)\s+(does|do|is|are|can|did|will|should)\s+/i, "")
    .replace(/\?$/, "")
    .trim();
  if (clean.length > 0 && clean.length < 55) {
    return `"At its core, ${clean.charAt(0).toLowerCase() + clean.slice(1)} comes down to one simple idea..."`;
  }
  return `"Imagine explaining this to a curious friend: the main mechanism works by..."`;
}

function getSpeakingScaffoldStep(liveElapsed: number, totalSeconds: number) {
  const pct = totalSeconds > 0 ? liveElapsed / totalSeconds : 0;
  if (pct < 0.4) {
    return {
      step: 1,
      label: "Step 1 of 3 · Plain Definition",
      prompt: "State the core idea in plain, everyday words. Avoid technical jargon.",
    };
  }
  if (pct < 0.75) {
    return {
      step: 2,
      label: "Step 2 of 3 · Real-World Analogy",
      prompt: "Give one concrete example or 'imagine if...' comparison.",
    };
  }
  return {
    step: 3,
    label: "Step 3 of 3 · Why It Matters",
    prompt: "Wrap up your synthesis: why does this concept matter in practice?",
  };
}

// ─── Stage Speaking ───────────────────────────────────────────────────────────
function StageSpeaking({ session, onComplete, onAbandon }: {
  session: ActiveSession;
  onComplete: (speakingSeconds: number, blob: Blob | null) => void;
  onAbandon: () => void;
}) {
  const TOTAL = session.speakingDurationSec || 60;
  const [phase, setPhase] = useState<"countdown" | "recording" | "done">("countdown");
  const [countdown, setCountdown] = useState(3);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL);
  const [actualElapsed, setActualElapsed] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTsRef = useRef(0);
  const { topic } = session;
  const starterSentence = useMemo(() => getFirstSentenceStarter(topic.text), [topic.text]);

  useEffect(() => {
    setSecondsLeft(TOTAL);
  }, [TOTAL]);

  // Countdown
  useEffect(() => {
    if (phase !== "countdown") return;
    if (countdown === 0) {
      playSfx("micStart");
      startRecording();
      return;
    }
    playSfx("tick");
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyserNode = audioCtx.createAnalyser();
      analyserNode.fftSize = 64;
      source.connect(analyserNode);
      setAnalyser(analyserNode);

      const { recorder: mr, mimeType } = createVoiceMediaRecorder(stream);
      mediaRecorderRef.current = mr;
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setRecordedBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start(200);
      setPhase("recording");
      startTsRef.current = Date.now();

      intervalRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTsRef.current) / 1000);
        const left = Math.max(0, TOTAL - elapsed);
        setSecondsLeft(left);
        if (left === 0) {
          clearInterval(intervalRef.current!);
          stopRecording();
        }
      }, 250);
    } catch (err) {
      setPhase("done");
    }
  }

  function stopRecording() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (mediaRecorderRef.current?.state !== "inactive") {
      mediaRecorderRef.current?.stop();
    }
    playSfx("micStop");
    const finalElapsed = Math.round((Date.now() - startTsRef.current) / 1000);
    setActualElapsed(Math.max(1, Math.min(TOTAL, finalElapsed)));
    setPhase("done");
  }

  const liveElapsed = TOTAL - secondsLeft;
  const sessionCues: Cue[] = session.cues ?? [];
  const [cuesOpen, setCuesOpen] = useState(true);
  useEffect(() => {
    // Cues fade after 20s so they work as a kickstart, not a script
    if (phase === "recording" && liveElapsed === 20) setCuesOpen(false);
  }, [phase, liveElapsed]);
  const scaffold = getSpeakingScaffoldStep(liveElapsed, TOTAL);

  return (
    <div className="flex flex-col items-center justify-center min-h-[500px] gap-8">
      <AnimatePresence mode="wait">
        {phase === "countdown" && (
          <motion.div
            key="countdown"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.2, opacity: 0 }}
            className="flex flex-col items-center gap-4"
          >
            <div className="text-label">Get ready to speak</div>
            <div className="text-9xl font-bold font-space leading-none" style={{ color: "var(--terra)" }}>
              {countdown === 0 ? "Go!" : countdown}
            </div>
            <div className="text-sm max-w-md text-center font-semibold" style={{ color: "var(--text)" }}>{topic.text}</div>
            <div
              className="mt-2 rounded-xl px-4 py-3 border max-w-md text-center surface"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="text-[10px] font-mono uppercase tracking-wider font-bold text-[var(--olive)] mb-1 flex items-center justify-center gap-1.5">
                <MessageSquareQuote size={12} />
                <span>Opening Sentence Starter</span>
              </div>
              <p className="text-xs font-serif italic" style={{ color: "var(--text-dim)" }}>
                {starterSentence}
              </p>
            </div>
          </motion.div>
        )}

        {phase === "recording" && (
          <motion.div
            key="recording"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-5 w-full max-w-md"
          >
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full border" style={{ backgroundColor: "var(--red-bg)", borderColor: "var(--red)" }}>
              <div className="w-2 h-2 rounded-full bg-[#D94F4F] animate-pulse" />
              <span className="text-red-400 text-xs font-semibold uppercase tracking-wider">Active mic</span>
            </div>

            <div className="relative flex items-center justify-center my-2">
              <motion.div
                className="absolute rounded-full border-2 border-[var(--terra)]/20"
                style={{ width: 220, height: 220 }}
                animate={{ scale: [1, 1.08, 1], opacity: [0.2, 0.6, 0.2] }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              />
              <motion.div
                className="absolute rounded-full border border-[var(--terra)]/10"
                style={{ width: 240, height: 240 }}
                animate={{ scale: [1, 1.15, 1], opacity: [0.1, 0.3, 0.1] }}
                transition={{ repeat: Infinity, duration: 2, delay: 0.5, ease: "easeInOut" }}
              />
              <TimerRing secondsLeft={secondsLeft} totalSeconds={TOTAL} size={200} strokeWidth={12} />
            </div>

            <Waveform active={true} analyser={analyser} />

            {/* Timed Speaking Scaffolding Cue */}
            <div
              className="w-full rounded-xl p-3.5 border transition-all"
              style={{
                background: "var(--bg-panel)",
                borderColor: "var(--border)",
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[var(--olive)]">
                  {scaffold.label}
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3].map((s) => (
                    <span
                      key={s}
                      className="h-1.5 rounded-full transition-all duration-300"
                      style={{
                        width: s === scaffold.step ? 18 : 6,
                        backgroundColor: s <= scaffold.step ? "var(--olive)" : "var(--border)",
                      }}
                    />
                  ))}
                </div>
              </div>
              <p className="text-xs font-medium leading-relaxed" style={{ color: "var(--text)" }}>
                {scaffold.prompt}
              </p>
              {liveElapsed < 15 && (
                <p className="text-[11px] font-serif italic mt-1.5 pt-1.5 border-t" style={{ color: "var(--text-dim)", borderColor: "var(--border-dim)" }}>
                  Try starting with: {starterSentence}
                </p>
              )}
            </div>

            {sessionCues.length > 0 && (
              <div className="w-full">
                <button
                  onClick={() => setCuesOpen((o) => !o)}
                  className="text-[10px] font-mono uppercase tracking-wider font-bold text-[var(--olive)] mb-1.5"
                >
                  {cuesOpen ? "Hide cues" : "Show cues"}
                </button>
                <AnimatePresence>
                  {cuesOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex flex-wrap gap-2 overflow-hidden"
                    >
                      {sessionCues.map((c) => (
                        <span
                          key={c.id}
                          className="px-3 py-1.5 rounded-full text-xs font-semibold border"
                          style={{ background: "var(--bg-panel)", borderColor: "var(--olive)", color: "var(--olive-text)" }}
                        >
                          {c.text}
                        </span>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="rounded-2xl p-5 text-center w-full surface">
              <div className="text-label mb-2">Your topic</div>
              <p className="font-space font-bold text-lg leading-snug" style={{ color: "var(--text)" }}>{topic.text}</p>
            </div>

            <div className="w-full flex flex-col gap-2">
              <div className="flex gap-3 w-full">
                <button onClick={onAbandon} className="btn-ghost flex-1">
                  Abandon
                </button>
                <button
                  disabled={liveElapsed < 5}
                  onClick={stopRecording}
                  className="btn-terra flex-1 disabled:opacity-50"
                >
                  <CheckCircle2 size={14} /> Done Speaking
                </button>
              </div>
              {liveElapsed < 5 && (
                <div className="text-[10px] text-[var(--red)] text-center font-semibold">
                  Speak for at least 5 seconds to continue.
                </div>
              )}
            </div>
          </motion.div>
        )}

        {phase === "done" && (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-6 w-full max-w-md"
          >
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", damping: 15 }}
              className="w-16 h-16 rounded-2xl border border-[var(--gold)]/40 bg-[var(--bg-card)] shadow-md flex items-center justify-center relative"
            >
              <FeyLogo size={36} />
            </motion.div>
            <h3 className="font-space text-2xl font-bold" style={{ color: "var(--text)" }}>Great job!</h3>
            <p style={{ color: "var(--text-dim)" }} className="text-sm">You spoke for {actualElapsed} seconds.</p>

            {audioUrl && (
              <div className="rounded-xl p-4 w-full surface" style={{ background: "var(--bg-input)" }}>
                <div className="text-label mb-2 flex items-center gap-1.5">
                  <Volume2 size={11} /> Playback
                </div>
                <audio controls src={audioUrl} className="w-full h-8" />
              </div>
            )}

            <div className="flex gap-3 w-full">
              <button
                onClick={() => {
                  setRetryCount((c) => c + 1);
                  setPhase("countdown");
                  setCountdown(3);
                  setSecondsLeft(TOTAL);
                  setActualElapsed(0);
                  setRecordedBlob(null);
                  setAudioUrl(null);
                }}
                className="btn-ghost flex-1"
              >
                <RefreshCcw size={13} className="mr-1" /> Retry
              </button>
              <button
                onClick={() => {
                  analytics.trackAudioRecorded({
                    topicId: topic.id,
                    durationSeconds: actualElapsed,
                    retryCount,
                  });
                  onComplete(actualElapsed, recordedBlob);
                }}
                className="btn-terra flex-1"
              >
                Continue <ChevronRight size={14} />
              </button>
            </div>

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Stage Reflection ─────────────────────────────────────────────────────────
function StageReflection({ session, speakingSeconds, onComplete, onAlwaysSkip, onAbandon }: {
  session: ActiveSession;
  speakingSeconds: number;
  onComplete: (data: {
    reflection: { interesting: string; hardest: string; different: string };
    ratings: { confidence: number; understanding: number; communication: number };
  }) => void;
  onAlwaysSkip: (data: {
    reflection: { interesting: string; hardest: string; different: string };
    ratings: { confidence: number; understanding: number; communication: number };
  }) => void;
  onAbandon: () => void;
}) {
  const [reflection, setReflection] = useState({ interesting: "", hardest: "", different: "" });
  const [ratings, setRatings] = useState({ confidence: 0, understanding: 0, communication: 0 });

  const canSubmit = ratings.confidence > 0 && ratings.understanding > 0 && ratings.communication > 0;

  function buildSkipPayload() {
    return {
      reflection: {
        interesting: reflection.interesting.trim(),
        hardest: reflection.hardest.trim(),
        different: reflection.different.trim(),
      },
      ratings: {
        confidence: ratings.confidence || 4,
        understanding: ratings.understanding || 4,
        communication: ratings.communication || 4,
      },
    };
  }

  function handleSkipOnce() {
    onComplete(buildSkipPayload());
  }

  function handleAlwaysSkip() {
    onAlwaysSkip(buildSkipPayload());
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="w-16" />
        <div className="text-center">
          <h2 className="font-serif text-3xl font-bold mb-1" style={{ color: "var(--text)" }}>Reflection</h2>
          <p className="font-serif italic text-sm" style={{ color: "var(--text-dim)" }}>The final step. What did you actually learn?</p>
        </div>
        <button
          type="button"
          onClick={handleSkipOnce}
          className="text-xs font-mono text-[var(--text-dim)] hover:text-[var(--terra)] flex items-center gap-1 transition-colors px-3 py-1.5 rounded-lg border border-[var(--border-dim)] hover:border-[var(--terra)] cursor-pointer"
        >
          <span>Skip</span>
          <ChevronRight size={13} />
        </button>
      </div>

      <div className="space-y-4 mb-8">
        {[
          { key: "interesting", label: "What was the most interesting thing you learned?", placeholder: "Something that surprised you or changed how you think…" },
          { key: "hardest", label: "What was hardest to explain?", placeholder: "Where did your understanding break down?…" },
          { key: "different", label: "What would you explain differently next time?", placeholder: "With more time, how would you do it better?…" },
        ].map((q) => (
          <div key={q.key} className="rounded-2xl p-5 surface">
            <label className="block text-sm font-semibold mb-3" style={{ color: "var(--text)" }}>{q.label}</label>
            <textarea
              placeholder={q.placeholder}
              value={reflection[q.key as keyof typeof reflection]}
              onChange={(e) => setReflection((r) => ({ ...r, [q.key]: e.target.value }))}
              rows={2}
              className="w-full rounded-xl p-3 text-sm placeholder:text-[var(--text-mute)]/60 focus:outline-none surface-input resize-none"
              style={{ color: "var(--text)" }}
            />
          </div>
        ))}
      </div>

      <div className="rounded-2xl p-5 mb-6 surface">
        <div className="text-label mb-5">How did you do?</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          <StarRating label="Confidence" value={ratings.confidence} onChange={(v) => setRatings((r) => ({ ...r, confidence: v }))} />
          <StarRating label="Understanding" value={ratings.understanding} onChange={(v) => setRatings((r) => ({ ...r, understanding: v }))} />
          <StarRating label="Communication" value={ratings.communication} onChange={(v) => setRatings((r) => ({ ...r, communication: v }))} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button onClick={onAbandon} className="btn-ghost text-xs">
          Abandon
        </button>
        <button
          type="button"
          onClick={handleAlwaysSkip}
          className="btn-ghost text-xs font-mono border border-[var(--border-dim)] hover:border-[var(--text)] hover:text-[var(--text)] transition-all px-4 py-3.5 rounded-xl flex items-center gap-1.5 cursor-pointer"
          title="Skip reflection now and automatically skip it after future sessions (can be re-enabled in Profile)"
        >
          <span>Always skip reflection</span>
        </button>
        <button
          disabled={!canSubmit}
          onClick={() => onComplete({ reflection, ratings })}
          className="flex-1 btn-terra h-14 font-mono font-medium"
        >
          Complete &amp; Earn XP
        </button>
      </div>
    </div>
  );
}

// ─── Gamified Count-Up score count animation ─────────────────────────────────
function CountUp({ end, duration = 1200 }: { end: number; duration?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTimestamp: number | null = null;
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // Ease out quad
      const easeProgress = progress * (2 - progress);
      setCount(Math.floor(easeProgress * end));
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    };
    window.requestAnimationFrame(step);
  }, [end, duration]);

  return <>{count}</>;
}

// Helper Star rating with spring scale & custom sparkles
function StarRating({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  interface Sparkle {
    id: number;
    angle: number;
    distance: number;
  }
  const [sparkles, setSparkles] = useState<Record<number, Sparkle[]>>({});

  const handleStarClick = (idx: number) => {
    onChange(idx);
    
    // Generate 6 particles radiating outwards
    const newSparkles = Array.from({ length: 6 }).map((_, i) => ({
      id: Math.random(),
      angle: (i * 60) + (Math.random() * 20 - 10), // even distribution with noise
      distance: 25 + Math.random() * 20,
    }));

    setSparkles((prev) => ({ ...prev, [idx]: newSparkles }));

    // Clean up particles
    setTimeout(() => {
      setSparkles((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
    }, 600);
  };

  return (
    <div className="text-center">
      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-mute)] mb-3">{label}</div>
      <div className="flex justify-center gap-1.5">
        {[1, 2, 3, 4, 5].map((i) => {
          const isActive = i <= value;
          return (
            <div key={i} className="relative">
              <motion.button 
                whileTap={{ scale: 1.4 }}
                onClick={() => handleStarClick(i)} 
                className="focus:outline-none block transition-all"
              >
                <motion.div
                  animate={isActive ? { scale: [1, 1.25, 1] } : {}}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                >
                  <Star
                    size={20}
                    className={cn("transition-colors duration-200", isActive ? "text-[var(--gold)] fill-[var(--gold)]" : "text-[var(--text-mute)]/35")}
                  />
                </motion.div>
              </motion.button>

              {/* Sparkle burst particles */}
              <AnimatePresence>
                {sparkles[i]?.map((sp) => {
                  const rad = (sp.angle * Math.PI) / 180;
                  const targetX = Math.cos(rad) * sp.distance;
                  const targetY = Math.sin(rad) * sp.distance;

                  return (
                    <motion.div
                      key={sp.id}
                      initial={{ opacity: 1, scale: 0, x: 0, y: 0 }}
                      animate={{ 
                        opacity: 0, 
                        scale: [0, 1.2, 0.4, 0],
                        x: targetX, 
                        y: targetY 
                      }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none w-1.5 h-1.5 rounded-full bg-[var(--gold)]"
                    />
                  );
                })}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Completion screen (2-step streamlined flow) ──────────────────────────────
function StageComplete({
  sessionId,
  xpEarned,
  newAchievements,
  streak,
  onNext,
  topicId,
  topicText,
  topicCategory,
  topicDifficulty,
  notes,
  tags,
  speakingSeconds,
  classroomCode,
  classroomSlot,
  classroomSubmitStatus,
  classroomSubmitError,
  retryingClassroomSubmit,
  onRetryClassroomSubmit,
}: {
  sessionId: string;
  xpEarned: number;
  newAchievements: string[];
  streak: number;
  onNext: () => void;
  topicId: string;
  topicText: string;
  topicCategory: string;
  topicDifficulty?: string;
  notes?: string;
  tags?: string[];
  speakingSeconds: number;
  classroomCode?: string | null;
  classroomSlot?: number | null;
  classroomSubmitStatus?: "idle" | "publishing" | "published" | "error";
  classroomSubmitError?: string | null;
  retryingClassroomSubmit?: boolean;
  onRetryClassroomSubmit?: () => void;
}) {
  const [postStep, setPostStep] = useState<"summary" | "tomorrow">("summary");
  const [bonusQuizXP, setBonusQuizXP] = useState(0);
  const { ACHIEVEMENTS } = require("@/lib/achievements");
  const unlockedAchs = ACHIEVEMENTS.filter((a: any) => newAchievements.includes(a.id));
  const {
    toggleFavoriteTopic,
    settings,
    updateSettings,
    profile,
    sessions,
    queuedTomorrowTopic,
    setQueuedTomorrowTopic,
    scheduledTopics,
    queueTopicNextAvailableDay,
    removeScheduledTopic,
  } = useAppStore();
  const isFav = settings.favoriteTopics?.includes(topicId);
  const [showShareModal, setShowShareModal] = useState(false);

  // Classroom Nudge state (Duolingo-style post-session friend nudge)
  const {
    classrooms,
    submissionsByCode,
    pushEnabledByCode,
    nudgedAtByKey,
    fetchClassroom,
    nudgeMember,
  } = useClassroomStore();
  const [nudgingUserId, setNudgingUserId] = useState<string | null>(null);
  const [nudgeFeedbackByUser, setNudgeFeedbackByUser] = useState<Record<string, string>>({});

  const cleanClassroomCode = classroomCode ? normalizeClassroomCode(classroomCode) : "";
  useEffect(() => {
    if (cleanClassroomCode) {
      fetchClassroom(cleanClassroomCode);
    }
  }, [cleanClassroomCode, fetchClassroom]);

  const activeClassroom = useMemo(
    () =>
      cleanClassroomCode
        ? classrooms.find((c) => normalizeClassroomCode(c.code) === cleanClassroomCode) || null
        : null,
    [classrooms, cleanClassroomCode]
  );

  const nudgeableFriends = useMemo(() => {
    if (!activeClassroom || !cleanClassroomCode) return [];
    const pushIds = new Set(pushEnabledByCode[cleanClassroomCode] || []);
    const subs = submissionsByCode[cleanClassroomCode] || [];
    const targetSlot = classroomSlot || 1;
    const slotSubs = subs.filter((s) => s.slotNumber === targetSlot);

    return activeClassroom.members.filter((m) => {
      if (isSameClassroomScholar(m.userId, m.username, profile.id, profile.username)) {
        return false;
      }
      if (!pushIds.has(m.userId)) return false;
      const alreadySubmitted = slotSubs.some((s) =>
        isSameClassroomScholar(s.userId, s.username, m.userId, m.username)
      );
      return !alreadySubmitted;
    });
  }, [
    activeClassroom,
    cleanClassroomCode,
    pushEnabledByCode,
    submissionsByCode,
    classroomSlot,
    profile.id,
    profile.username,
  ]);

  async function handleNudgeFriend(targetUserId: string) {
    if (!cleanClassroomCode || !activeClassroom) return;
    setNudgingUserId(targetUserId);
    const res = await nudgeMember({
      code: cleanClassroomCode,
      actorId: profile.id || "local-scholar",
      actorName: profile.username || "Your friend",
      targetUserId,
      slotNumber: classroomSlot || undefined,
    });
    setNudgingUserId(null);
    if (res.message) {
      setNudgeFeedbackByUser((prev) => ({ ...prev, [targetUserId]: res.message! }));
    }
  }

  const activeDifficulty: Difficulty =
    (settings.difficultyMode as Difficulty) ||
    (topicDifficulty as Difficulty) ||
    "Novice";

  // Curate 2 uncompleted next-day topics matching user's difficulty level & favorite categories
  const tomorrowCandidates = useMemo(() => {
    const completedIds = new Set([...sessions.map((s) => s.topicId), topicId]);
    const favCats = settings.favoriteCategories?.length
      ? settings.favoriteCategories
      : settings.enabledCategories?.length
      ? settings.enabledCategories
      : [topicCategory];

    const levelAndCatPool = TOPIC_BANK.filter(
      (t) =>
        !completedIds.has(t.id) &&
        t.difficulty === activeDifficulty &&
        (t.category === topicCategory || favCats.includes(t.category))
    );

    const levelOnlyPool = TOPIC_BANK.filter(
      (t) => !completedIds.has(t.id) && t.difficulty === activeDifficulty
    );

    const fallbackPool = TOPIC_BANK.filter(
      (t) => !completedIds.has(t.id) && (t.category === topicCategory || favCats.includes(t.category))
    );

    const pool =
      levelAndCatPool.length >= 2
        ? levelAndCatPool
        : levelOnlyPool.length >= 2
        ? levelOnlyPool
        : fallbackPool.length >= 2
        ? fallbackPool
        : TOPIC_BANK.filter((t) => !completedIds.has(t.id));

    if (pool.length <= 2) return pool;
    const seed = topicId.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const first = pool[seed % pool.length];
    const secondPool = pool.filter((t) => t.id !== first.id && t.category !== first.category);
    const second =
      secondPool.length > 0
        ? secondPool[(seed + 7) % secondPool.length]
        : pool[(seed + 1) % pool.length];
    return [first, second];
  }, [sessions, topicId, topicCategory, settings.favoriteCategories, settings.enabledCategories, activeDifficulty]);

  useEffect(() => { fireConfetti(); }, []);

  const displayNotes = notes && notes.trim().length > 0
    ? notes.trim()
    : "Understanding proven through Feynman vocal articulation.";

  const sharePayload = {
    topicId,
    topicText,
    category: topicCategory,
    difficulty: topicDifficulty || "Scholar",
    notes: displayNotes,
    author: profile.username || "Scholar",
    date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    speakingSeconds,
    xpEarned,
    tags: tags || [],
  };

  function goToStep(next: "summary" | "tomorrow") {
    setPostStep(next);
    if (typeof window !== "undefined") {
      document.getElementById("fey-mobile-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <div className="max-w-xl mx-auto">
      <AnimatePresence mode="wait">
        {postStep === "summary" ? (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col items-center text-center gap-5 py-2"
          >
            {/* Compact Hero */}
            <motion.div
              initial={{ scale: 0.85 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
              className="relative flex items-center justify-center"
            >
              <div className="w-16 h-16 rounded-2xl border border-[var(--gold)]/50 bg-[var(--bg-card)] shadow-md flex items-center justify-center relative">
                <div className="absolute -inset-1.5 rounded-[22px] border border-[var(--gold)]/25 border-dashed animate-[spin_24s_linear_infinite]" />
                <FeyLogo size={38} />
              </div>
            </motion.div>

            <div>
              <h2 className="font-serif text-3xl font-bold mb-1" style={{ color: "var(--text)" }}>
                Session Complete
              </h2>
              <p className="font-serif italic text-sm" style={{ color: "var(--text-dim)" }}>
                Understanding proven. Saved to your archive.
              </p>
            </div>

            {/* Unified Stats + Lightweight Rewards Strip */}
            <div className="w-full space-y-3">
              <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
                <div
                  className="rounded-2xl px-6 py-4 text-center surface border"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="text-3xl font-bold font-mono" style={{ color: "var(--gold)" }}>
                    +<CountUp end={xpEarned + bonusQuizXP} />
                  </div>
                  <div className="text-[11px] font-mono mt-1" style={{ color: "var(--text-dim)" }}>
                    XP Earned{bonusQuizXP > 0 ? ` (+${bonusQuizXP})` : ""}
                  </div>
                </div>
                <div
                  className="rounded-2xl px-6 py-4 text-center surface border"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="text-3xl font-bold font-mono" style={{ color: "var(--terra)" }}>
                    <CountUp end={streak} />
                  </div>
                  <div className="text-[11px] font-mono mt-1" style={{ color: "var(--text-dim)" }}>
                    Day Streak
                  </div>
                </div>
              </div>

              {/* Compact inline chips for Achievements + Constellation */}
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                {unlockedAchs.map((a: any) => (
                  <span
                    key={a.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tag tag-gold"
                  >
                    <span>{a.icon}</span>
                    <span>{a.title}</span>
                  </span>
                ))}
                <a
                  href="/constellation"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono border transition-colors hover:border-[var(--olive)]"
                  style={{
                    borderColor: "var(--border-dim)",
                    background: "var(--bg-card)",
                    color: "var(--text-dim)",
                  }}
                >
                  <Sparkles size={11} className="text-[var(--gold)]" />
                  <span>Added to {topicCategory} Constellation</span>
                  <ChevronRight size={11} className="text-[var(--olive)]" />
                </a>
              </div>
            </div>

            {/* Classroom Publish Status / Retry Banner */}
            {classroomCode && classroomSubmitStatus === "publishing" && (
              <div
                className="w-full rounded-2xl border px-4 py-3 text-left flex items-center gap-2.5 text-xs font-mono"
                style={{ background: "var(--bg-panel)", borderColor: "var(--border)", color: "var(--text-dim)" }}
              >
                <span className="w-2 h-2 rounded-full bg-[var(--olive)] animate-pulse shrink-0" />
                <span>Publishing your take to the Classroom...</span>
              </div>
            )}

            {classroomCode && classroomSubmitError && (
              <div
                className="w-full rounded-2xl border-[1.5px] p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ background: "var(--red-bg)", borderColor: "var(--red)" }}
              >
                <div>
                  <div className="text-xs font-bold mb-0.5" style={{ color: "var(--red)" }}>
                    Saved locally, but couldn&apos;t publish to Classroom yet
                  </div>
                  <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                    {classroomSubmitError}
                  </p>
                </div>
                {onRetryClassroomSubmit && (
                  <button
                    type="button"
                    disabled={retryingClassroomSubmit}
                    onClick={onRetryClassroomSubmit}
                    className="btn-terra px-4 py-2 rounded-xl text-xs font-mono font-bold shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {retryingClassroomSubmit ? "Publishing..." : "Retry Publish"}
                  </button>
                )}
              </div>
            )}

            {/* Single Primary Interactive Card: 3-Question Recall Check */}
            <ResearchQuizCard
              sessionId={sessionId}
              topicId={topicId}
              topicText={topicText}
              category={topicCategory}
              tags={tags}
              onBonusXPClaimed={(xp) => setBonusQuizXP((prev) => prev + xp)}
            />

            {/* Classroom Friend Nudge (only shown when relevant) */}
            {activeClassroom && nudgeableFriends.length > 0 && (
              <div
                className="w-full rounded-2xl border p-4 text-left surface"
                style={{ borderColor: "var(--olive)" }}
              >
                <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--olive)] mb-1">
                  <Bell size={12} />
                  <span>Your Take Is Live · Nudge Your Circle</span>
                </div>
                <p className="text-xs mb-3" style={{ color: "var(--text-dim)" }}>
                  Nudge friends in <span className="font-semibold" style={{ color: "var(--text)" }}>{activeClassroom.title}</span> to record Topic {classroomSlot || 1}.
                </p>

                <div className="space-y-2">
                  {nudgeableFriends.map((friend) => {
                    const nudgeKey = `${cleanClassroomCode}:${friend.userId}`;
                    const lastNudged = nudgedAtByKey[nudgeKey] || 0;
                    const recentlyNudged = Date.now() - lastNudged < 6 * 3600 * 1000;
                    const isSending = nudgingUserId === friend.userId;
                    const feedback = nudgeFeedbackByUser[friend.userId];

                    return (
                      <div
                        key={friend.userId}
                        className="rounded-xl px-3.5 py-2 border flex items-center justify-between gap-3 flex-wrap"
                        style={{
                          background: "var(--bg-panel)",
                          borderColor: recentlyNudged ? "var(--olive)" : "var(--border-dim)",
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar avatar={friend.avatar} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate" style={{ color: "var(--text)" }}>
                              {friend.username}
                            </div>
                            <div className="text-[11px]" style={{ color: "var(--text-mute)" }}>
                              {feedback || `Waiting on Topic ${classroomSlot || 1}`}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isSending || recentlyNudged}
                          onClick={() => handleNudgeFriend(friend.userId)}
                          className={cn(
                            "px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer disabled:cursor-default",
                            recentlyNudged
                              ? "bg-[var(--olive)]/12 text-[var(--olive)] border border-[var(--olive)]/30"
                              : "btn-terra active:scale-[0.98]"
                          )}
                        >
                          {recentlyNudged ? (
                            <>
                              <Check size={12} />
                              <span>Nudged</span>
                            </>
                          ) : (
                            <span>{isSending ? "Sending..." : "Nudge"}</span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compact Share & Save Row */}
            <div className="flex items-center justify-center gap-2.5 flex-wrap w-full">
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="btn-ghost flex items-center gap-1.5 px-4 py-2 text-xs font-mono font-semibold rounded-xl border cursor-pointer"
                style={{ borderColor: "var(--border-dim)" }}
              >
                <Share2 size={13} className="text-[var(--terra)]" />
                <span>Share Note</span>
              </button>

              <button
                type="button"
                onClick={() => toggleFavoriteTopic(topicId)}
                className={cn(
                  "btn-ghost flex items-center gap-1.5 px-4 py-2 text-xs font-mono font-semibold rounded-xl border cursor-pointer",
                  isFav && "border-[var(--gold)]/40 bg-[var(--gold)]/8 text-[var(--gold)]"
                )}
                style={!isFav ? { borderColor: "var(--border-dim)" } : undefined}
              >
                <Star size={13} className={isFav ? "fill-[var(--gold)] text-[var(--gold)]" : "text-[var(--text-mute)]"} />
                <span>{isFav ? "Saved" : "Save Topic"}</span>
              </button>
            </div>

            {/* Clear Primary & Secondary Exit CTAs */}
            <div className="w-full pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              {classroomCode ? (
                <>
                  <button
                    type="button"
                    onClick={onNext}
                    className="btn-terra h-12 px-6 w-full sm:w-auto font-mono text-xs font-semibold cursor-pointer"
                  >
                    Return to Classroom
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep("tomorrow")}
                    className="btn-ghost h-12 px-5 w-full sm:w-auto rounded-xl border text-xs font-mono font-semibold cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                  >
                    Plan Tomorrow
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => goToStep("tomorrow")}
                    className="btn-terra h-12 px-7 w-full sm:w-auto font-mono text-xs font-semibold cursor-pointer"
                  >
                    Plan Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={onNext}
                    className="btn-ghost h-12 px-6 w-full sm:w-auto rounded-xl border text-xs font-mono font-semibold cursor-pointer"
                    style={{ borderColor: "var(--border)" }}
                  >
                    Back to Dashboard
                  </button>
                </>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="tomorrow"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22 }}
            className="flex flex-col gap-5 py-2 text-left"
          >
            {/* Step 2 Header */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => goToStep("summary")}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold hover:text-[var(--text)] transition-colors cursor-pointer"
                style={{ color: "var(--text-dim)" }}
              >
                <ArrowLeft size={13} />
                <span>Back to summary</span>
              </button>
              <span className="text-[11px] font-mono text-[var(--text-mute)]">
                Next up
              </span>
            </div>

            <div className="text-center">
              <h2 className="font-serif text-2xl sm:text-3xl font-bold mb-1" style={{ color: "var(--text)" }}>
                Set Up Tomorrow
              </h2>
              <p className="font-serif italic text-sm" style={{ color: "var(--text-dim)" }}>
                Pick tomorrow&apos;s topic and a daily reminder so it&apos;s effortless to return.
              </p>
            </div>

            {/* Slim 3-Day Habit Momentum Bar */}
            <div
              className="rounded-xl px-4 py-3 border surface flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center gap-2">
                <Flame size={14} className="text-[var(--gold)] shrink-0" />
                <span className="text-xs font-semibold" style={{ color: "var(--text)" }}>
                  {streak === 1
                    ? "Return tomorrow for +50 Bonus XP"
                    : streak === 2
                    ? "1 more day for +1 Streak Shield"
                    : `${streak}-Day Streak Active`}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono">
                {[
                  { day: 1, label: "D1", done: streak >= 1 },
                  { day: 2, label: "D2 +50XP", done: streak >= 2 },
                  { day: 3, label: "D3 Shield", done: streak >= 3 },
                ].map((step) => (
                  <span
                    key={step.day}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border"
                    style={{
                      borderColor: step.done ? "var(--gold)" : "var(--border-dim)",
                      background: step.done ? "rgba(166, 124, 30, 0.1)" : "transparent",
                      color: step.done ? "var(--gold)" : "var(--text-mute)",
                    }}
                  >
                    {step.done ? <CheckCircle2 size={10} /> : <ShieldCheck size={10} className="opacity-50" />}
                    <span>{step.label}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Queue Tomorrow's Topic */}
            {tomorrowCandidates.length > 0 && (
              <div
                className="w-full rounded-2xl p-5 border surface-raised text-left"
                style={{
                  borderColor: queuedTomorrowTopic ? "var(--olive)" : "var(--border)",
                  background: "var(--bg-card)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Calendar size={15} className="text-[var(--olive)]" />
                    <span className="font-serif font-bold text-sm sm:text-base" style={{ color: "var(--text)" }}>
                      Queue Tomorrow&apos;s Topic
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(["Novice", "Scholar", "Expert"] as Difficulty[]).map((lvl) => {
                      const isCurrent = activeDifficulty === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => updateSettings({ difficultyMode: lvl })}
                          className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border transition-colors cursor-pointer"
                          style={{
                            borderColor: isCurrent ? "var(--olive)" : "var(--border-dim)",
                            backgroundColor: isCurrent ? "var(--olive)" : "var(--bg-panel)",
                            color: isCurrent ? "#FFFFFF" : "var(--text-mute)",
                          }}
                          title={`Show ${lvl} level topics for tomorrow`}
                        >
                          {lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="text-xs mb-4 leading-relaxed" style={{ color: "var(--text-dim)" }}>
                  Matched to your <strong>{activeDifficulty}</strong> level and interests. Pick one to have waiting tomorrow:
                </p>

                <div className="grid sm:grid-cols-2 gap-3">
                  {tomorrowCandidates.map((cand: Topic) => {
                    const scheduledEntry = (scheduledTopics ?? []).find(
                      (s) => s.topic.id === cand.id
                    );
                    const isSelected =
                      Boolean(scheduledEntry) ||
                      queuedTomorrowTopic?.topic.id === cand.id;
                    const candColor = CATEGORY_COLORS[cand.category] || "var(--olive)";
                    return (
                      <div
                        key={cand.id}
                        className="rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-all"
                        style={{
                          borderColor: isSelected ? "var(--olive)" : "var(--border-dim)",
                          background: isSelected ? "rgba(68, 78, 44, 0.08)" : "var(--bg-panel)",
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span
                              className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md"
                              style={{
                                backgroundColor: `${candColor}15`,
                                color: candColor,
                                border: `1px solid ${candColor}30`,
                              }}
                            >
                              {cand.category}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-mute)]">
                              {DIFFICULTY_LABELS[cand.difficulty as Difficulty]?.label ?? cand.difficulty}
                            </span>
                          </div>
                          <p className="font-serif font-bold text-xs sm:text-sm leading-snug" style={{ color: "var(--text)" }}>
                            {cand.text}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (scheduledEntry) {
                              removeScheduledTopic(scheduledEntry.date);
                            } else if (isSelected) {
                              setQueuedTomorrowTopic(null);
                            } else {
                              queueTopicNextAvailableDay(cand);
                            }
                          }}
                          className={cn(
                            "w-full py-2 px-3 rounded-lg text-xs font-mono font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                            isSelected
                              ? "bg-[var(--olive)] text-white"
                              : "border border-[var(--border)] bg-[var(--bg-card)] hover:border-[var(--olive)] text-[var(--text)]"
                          )}
                        >
                          {isSelected ? (
                            <>
                              <Check size={13} />
                              <span>Scheduled ({(scheduledTopics ?? []).length}/7)</span>
                            </>
                          ) : (
                            <>
                              <Target size={13} className="text-[var(--terra)]" />
                              <span>Lock in for Tomorrow</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 pt-3 border-t flex items-center justify-between text-xs flex-wrap gap-2" style={{ borderColor: "var(--border-dim)" }}>
                  <span className="text-[11px] font-mono text-[var(--text-mute)]">
                    {(scheduledTopics ?? []).length}/7 days planned
                  </span>
                  <a
                    href="/classroom?tab=schedule"
                    className="text-xs font-mono font-semibold text-[var(--olive)] hover:underline"
                  >
                    Manage 7-Day Schedule →
                  </a>
                </div>
              </div>
            )}

            {/* Single Calm Calendar Reminder Card */}
            <CalendarReminderCard variant="editorial" source="sprint" />

            {/* Final Done CTA */}
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={onNext}
                className="btn-terra h-12 px-8 w-full sm:w-auto font-mono text-xs font-semibold cursor-pointer"
              >
                {classroomCode ? "Return to Classroom" : "Done · Back to Dashboard"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Practice Reminder Soft-Ask Modal (fires only when eligible) */}
      <ReminderOptInCard
        userId={profile.id || "local-scholar"}
        streak={streak}
        categories={settings.favoriteCategories?.length ? settings.favoriteCategories : settings.enabledCategories}
      />

      <ShareNoteModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        note={sharePayload}
      />
    </div>
  );
}

const stageSlideVariants = {
  enter: {
    x: 80,
    opacity: 0,
  },
  center: {
    x: 0,
    opacity: 1,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 24,
    }
  },
  exit: {
    x: -80,
    opacity: 0,
    transition: {
      duration: 0.16,
    }
  },
};

// ─── Main session page ────────────────────────────────────────────────────────
export default function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const unwrappedParams = use(params);
  const router = useRouter();
  const {
    profile,
    settings,
    updateSettings,
    activeSession,
    updateActiveSessionStage,
    updateActiveSessionSpeakingSec,
    updateNotes,
    completeSession,
    abandonSession,
    streak,
    triggerActivityFeedbackIfEligible,
  } = useAppStore();
  const [speakingSeconds, setSpeakingSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [completionData, setCompletionData] = useState<{ xpEarned: number; newAchievements: string[] } | null>(null);
  const [completedSession, setCompletedSession] = useState<ActiveSession | null>(null);
  const [showExitNudge, setShowExitNudge] = useState(false);
  const [classroomRef, setClassroomRef] = useState<{ code: string; slot: number } | null>(null);
  const [classroomSubmitStatus, setClassroomSubmitStatus] = useState<
    "idle" | "publishing" | "published" | "error"
  >("idle");
  const [classroomSubmitError, setClassroomSubmitError] = useState<string | null>(null);
  const [retryingClassroomSubmit, setRetryingClassroomSubmit] = useState(false);
  const isCompletingRef = useRef(false);
  const lastClassroomPayloadRef = useRef<{
    classroomCode: string;
    slotNumber: number;
    userId: string;
    username: string;
    avatar: string;
    topicId: string;
    topicText: string;
    category: string;
    durationSeconds: number;
    audioData?: string;
    notes?: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qs = new URLSearchParams(window.location.search);
      const rawCode = qs.get("classroom");
      const rawSlot = Number(qs.get("slot") || "1");
      if (rawCode) {
        setClassroomRef({
          code: normalizeClassroomCode(rawCode),
          slot: Math.max(1, rawSlot || 1),
        });
      }
    }
  }, []);

  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => setHasHydrated(true));
    if (useAppStore.persist.hasHydrated()) {
      setHasHydrated(true);
    }
    return () => unsub();
  }, []);

  const currentSession = activeSession || completedSession;
  const effectiveClassroomRef =
    classroomRef ||
    (currentSession?.classroomCode
      ? {
          code: normalizeClassroomCode(currentSession.classroomCode),
          slot: Math.max(1, currentSession.classroomSlot || 1),
        }
      : null);

  const skipReflectionFlow = Boolean(settings.alwaysSkipReflection);
  const stageLabels = skipReflectionFlow
    ? ["Research", "Speak", "Done"]
    : ["Research", "Speak", "Reflect", "Done"];
  const stageIndex = completionData
    ? stageLabels.length - 1
    : currentSession?.stage === "research" ? 0
    : currentSession?.stage === "speaking" ? 1
    : 2;

  useEffect(() => {
    if (!hasHydrated || completionData || completedSession || isCompletingRef.current) return;
    if (!activeSession || activeSession.id !== unwrappedParams.id) {
      router.replace("/discover");
    }
  }, [hasHydrated, activeSession, unwrappedParams.id, router, completionData, completedSession]);

  if (!hasHydrated) return null;
  if (!currentSession && !completionData) return null;
  if (!currentSession) return null;

  function handleResearchDone(notes: string) {
    updateNotes(notes);
    updateActiveSessionStage("speaking");
  }

  function handleSpeakDone(secs: number, blob: Blob | null) {
    setSpeakingSeconds(secs);
    setRecordedBlob(blob);
    if (settings.alwaysSkipReflection) {
      void handleReflectionDone(
        {
          reflection: { interesting: "", hardest: "", different: "" },
          ratings: { confidence: 4, understanding: 4, communication: 4 },
        },
        { speakingSeconds: secs, recordedBlob: blob }
      );
      return;
    }
    updateActiveSessionStage("reflection");
  }

  async function handleReflectionDone(
    data: {
      reflection: { interesting: string; hardest: string; different: string };
      ratings: { confidence: number; understanding: number; communication: number };
    },
    overrides?: { speakingSeconds?: number; recordedBlob?: Blob | null }
  ) {
    if (!activeSession || isCompletingRef.current) return;
    isCompletingRef.current = true;

    const finalSpeakingSeconds = overrides?.speakingSeconds ?? speakingSeconds;
    const finalRecordedBlob = overrides && "recordedBlob" in overrides ? overrides.recordedBlob : recordedBlob;

    // Capture session snapshot & Classroom ref BEFORE completeSession clears activeSession
    const sessionSnapshot = { ...activeSession };
    const targetClassroom = effectiveClassroomRef;
    setCompletedSession(sessionSnapshot);

    let audioBase64 = undefined;
    if (finalRecordedBlob) {
      try {
        audioBase64 = await blobToBase64(finalRecordedBlob);
      } catch (err) {
        console.error("Audio conversion to base64 failed", err);
      }
    }

    let result: { xpEarned: number; newAchievements: string[] };
    try {
      result = completeSession({
        notes: sessionSnapshot.notes,
        speakingSeconds: finalSpeakingSeconds,
        reflection: data.reflection,
        ratings: data.ratings,
        audioBase64,
      });
    } catch (err) {
      console.error("Session completion failed:", err);
      isCompletingRef.current = false;
      setCompletedSession(null);
      return;
    }

    // Transition immediately to StageComplete (knowledge check quiz + XP + nudge)
    // before awaiting network upload so the redirect guard never fires mid-publish.
    setCompletionData(result);
    playSfx("complete");
    fireConfetti();

    // Let the reminder scheduler know the user practised today (no-op if not subscribed)
    {
      const { streak: latestStreak, settings: latestSettings } = useAppStore.getState();
      syncPracticeActivity(
        latestStreak.current,
        latestSettings.favoriteCategories?.length ? latestSettings.favoriteCategories : latestSettings.enabledCategories
      );
    }

    // If this session was launched from a Classroom slot, publish to the Classroom circle
    // (with 1 automatic retry + visible retry fallback if offline/transient error)
    if (targetClassroom?.code) {
      const payload = {
        classroomCode: targetClassroom.code,
        slotNumber: targetClassroom.slot,
        userId: profile.id || "local-scholar",
        username: profile.username || "Scholar",
        avatar: profile.avatar || "/avatars/avatar-scholar.svg",
        topicId: sessionSnapshot.topic.id,
        topicText: sessionSnapshot.topic.text,
        category: sessionSnapshot.topic.category,
        durationSeconds: finalSpeakingSeconds,
        audioData: audioBase64,
        notes: sessionSnapshot.notes,
      };
      lastClassroomPayloadRef.current = payload;
      setClassroomSubmitError(null);
      setClassroomSubmitStatus("publishing");

      let submitRes = await useClassroomStore.getState().submitRecording(payload);
      if (submitRes.error) {
        await new Promise((r) => setTimeout(r, 1200));
        submitRes = await useClassroomStore.getState().submitRecording(payload);
      }
      if (submitRes.error) {
        setClassroomSubmitStatus("error");
        setClassroomSubmitError(submitRes.error);
      } else {
        setClassroomSubmitStatus("published");
        useClassroomStore.getState().fetchClassroom(targetClassroom.code);
      }
    }

    // Trigger NPS feedback prompt if eligible — skip if the reminder popup will show on this sprint
    if (!shouldShowReminderPrompt()) {
      setTimeout(() => {
        triggerActivityFeedbackIfEligible("solo_sprint");
      }, 1500);
    }
  }

  async function handleRetryClassroomSubmit() {
    if (!lastClassroomPayloadRef.current) return;
    setRetryingClassroomSubmit(true);
    setClassroomSubmitStatus("publishing");
    const res = await useClassroomStore.getState().submitRecording(lastClassroomPayloadRef.current);
    setRetryingClassroomSubmit(false);
    if (res.error) {
      setClassroomSubmitStatus("error");
      setClassroomSubmitError(res.error);
    } else {
      setClassroomSubmitStatus("published");
      setClassroomSubmitError(null);
      useClassroomStore.getState().fetchClassroom(lastClassroomPayloadRef.current.classroomCode);
    }
  }

  function handleAbandon() {
    if (!completionData && currentSession && (currentSession.stage === "research" || currentSession.stage === "speaking")) {
      setShowExitNudge(true);
      return;
    }
    abandonSession();
    router.push(effectiveClassroomRef?.code ? `/classroom/${effectiveClassroomRef.code}` : "/");
  }

  function handleConfirmAbandon() {
    setShowExitNudge(false);
    abandonSession();
    router.push(effectiveClassroomRef?.code ? `/classroom/${effectiveClassroomRef.code}` : "/");
  }

  function handleQuick45sDownsell() {
    setShowExitNudge(false);
    updateActiveSessionSpeakingSec(45);
    if (currentSession?.stage !== "speaking") {
      if (!currentSession?.notes || currentSession.notes.trim().length === 0) {
        updateNotes("Quick 45-second voice synthesis.");
      }
      updateActiveSessionStage("speaking");
    }
  }

  function handleAlwaysSkipReflection(data: {
    reflection: { interesting: string; hardest: string; different: string };
    ratings: { confidence: number; understanding: number; communication: number };
  }) {
    updateSettings({ alwaysSkipReflection: true });
    void handleReflectionDone(data);
  }

  return (
    <div className="min-h-full md:min-h-dvh p-4 sm:p-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 sm:mb-8">
        <button onClick={handleAbandon} className="flex items-center gap-1.5 text-xs font-semibold hover:text-[var(--text)] transition-colors" style={{ color: "var(--text-dim)" }}>
          <ArrowLeft size={13} /> Leave session
        </button>

        {/* Stage progress — hidden on small screens, shown on sm+ */}
        <div className="hidden sm:flex items-center gap-2">
          {stageLabels.map((label, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border",
                i < stageIndex ? "bg-[var(--bg-input)] border-[var(--olive)] text-[var(--olive-text)]" :
                i === stageIndex ? "border-[var(--terra)] bg-[var(--terra-bg)] text-[var(--terra)] font-bold" :
                "border-transparent text-[var(--text-mute)]"
              )}>
                {i < stageIndex && <CheckCircle2 size={11} style={{ color: "var(--olive-br)" }} />}
                {label}
              </div>
              {i < stageLabels.length - 1 && <ChevronRight size={12} className="text-[var(--text-mute)]/30" />}
            </div>
          ))}
        </div>

        {/* Mobile stage dots indicator */}
        <div className="sm:hidden flex items-center gap-1.5">
          {stageLabels.map((_, i) => (
            <div
              key={i}
              className={cn(
                "rounded-full transition-all",
                i < stageIndex ? "w-2 h-2 bg-[var(--olive)]" :
                i === stageIndex ? "w-3 h-3 bg-[var(--terra)]" :
                "w-2 h-2 bg-[var(--bg-input)]"
              )}
            />
          ))}
        </div>

        <div className="w-20 sm:w-32" />
      </div>

      {/* Stage content */}
      <AnimatePresence mode="wait">
        {completionData ? (
          <motion.div key="complete" variants={stageSlideVariants} initial="enter" animate="center" exit="exit">
            <StageComplete
              sessionId={currentSession.id}
              xpEarned={completionData.xpEarned}
              newAchievements={completionData.newAchievements}
              streak={streak.current}
              onNext={() =>
                router.push(effectiveClassroomRef?.code ? `/classroom/${effectiveClassroomRef.code}` : "/")
              }
              topicId={currentSession.topic.id}
              topicText={currentSession.topic.text}
              topicCategory={currentSession.topic.category}
              topicDifficulty={currentSession.topic.difficulty}
              notes={currentSession.notes}
              tags={currentSession.topic.tags}
              speakingSeconds={speakingSeconds}
              classroomCode={effectiveClassroomRef?.code || null}
              classroomSlot={effectiveClassroomRef?.slot ?? null}
              classroomSubmitStatus={classroomSubmitStatus}
              classroomSubmitError={classroomSubmitError}
              retryingClassroomSubmit={retryingClassroomSubmit}
              onRetryClassroomSubmit={handleRetryClassroomSubmit}
            />
          </motion.div>
        ) : currentSession.stage === "research" ? (
          <motion.div key="research" variants={stageSlideVariants} initial="enter" animate="center" exit="exit">
            <StageResearch session={currentSession} onAdvance={handleResearchDone} onAbandon={handleAbandon} />
          </motion.div>
        ) : currentSession.stage === "speaking" ? (
          <motion.div key="speaking" variants={stageSlideVariants} initial="enter" animate="center" exit="exit">
            <StageSpeaking session={currentSession} onComplete={handleSpeakDone} onAbandon={handleAbandon} />
          </motion.div>
        ) : (
          <motion.div key="reflection" variants={stageSlideVariants} initial="enter" animate="center" exit="exit">
            <StageReflection
              session={currentSession}
              speakingSeconds={speakingSeconds}
              onComplete={handleReflectionDone}
              onAlwaysSkip={handleAlwaysSkipReflection}
              onAbandon={handleAbandon}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Soft Exit-Intent Downsell Nudge Modal */}
      <AnimatePresence>
        {showExitNudge && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 12 }}
              className="w-full max-w-md rounded-2xl p-6 border surface-raised shadow-xl"
              style={{
                background: "var(--bg-card)",
                borderColor: "var(--border)",
              }}
            >
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[var(--olive)] mb-2">
                <Flame size={14} className="text-[var(--terra)]" />
                <span>1 Step Away from Daily Voice</span>
              </div>
              <h3 className="font-serif font-bold text-xl mb-2" style={{ color: "var(--text)" }}>
                Short on time? Do a quick 45-second summary instead.
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed mb-5" style={{ color: "var(--text-dim)" }}>
                You&apos;ve already started this topic. Instead of losing your progress, switch to a fast 45-second voice summary right now to lock in your streak and earn today&apos;s XP.
              </p>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleQuick45sDownsell}
                  className="btn-terra w-full py-3 rounded-xl font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mic size={15} />
                  <span>Switch to 45s Quick Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExitNudge(false)}
                  className="btn-ghost w-full py-2.5 rounded-xl border text-xs font-mono font-semibold cursor-pointer"
                  style={{ borderColor: "var(--border)", color: "var(--text)" }}
                >
                  Keep Going with Current Session
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAbandon}
                  className="w-full py-2 text-xs font-mono text-[var(--text-mute)] hover:text-[var(--red)] transition-colors cursor-pointer"
                >
                  Leave session anyway
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
