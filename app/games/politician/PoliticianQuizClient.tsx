"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Download,
  Landmark,
  Lock,
  Mic,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sprout,
  Users,
} from "lucide-react";
import {
  POLITICIAN_LAST_RESULT_KEY,
  POLITICIAN_MAP,
  POLITICIAN_QUESTIONS,
  POLITICIAN_STORAGE_EVENT,
  TRAIT_META,
  calculatePoliticianResult,
  decodePoliticianChallenge,
  encodePoliticianChallenge,
  getCoalitionCompatibility,
  parseSavedPoliticianRecord,
  type PoliticianChallengePayload,
  type PoliticianTrait,
  type QuizResult,
  type SavedPoliticianRecord,
} from "@/lib/politician-quiz";
import {
  shareOrDownloadPoliticianCardPng,
  type CardFormat,
} from "@/lib/politician-card-canvas";
import { useAppStore } from "@/store/useAppStore";
import { setOnboardedCookie } from "@/lib/onboarding-cookie";
import { analytics } from "@/lib/analytics";
import {
  getOrCreateCampaignSessionId,
  trackCampaignEvent,
} from "@/lib/campaign-tracker";
import CampaignCanopyTree from "@/components/games/CampaignCanopyTree";
import type { CampaignTreeResponse } from "@/app/api/campaigns/tree/route";

const CAMPAIGN_SLUG = "politician_2027";
const NODE_ID_KEY = "fey_politician_node_id";

type Phase = "intro" | "playing" | "collating" | "capture" | "result";

const XP_CLAIMED_KEY = "fey_politician_xp_claimed";
const OWN_CODE_KEY = "fey_politician_own_code";
const UNLOCKED_KEY = "fey_politician_unlocked";

function subscribeStorage(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(POLITICIAN_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(POLITICIAN_STORAGE_EVENT, callback);
  };
}

function getSavedRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(POLITICIAN_LAST_RESULT_KEY);
  } catch {
    return null;
  }
}

function getXpClaimedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(XP_CLAIMED_KEY) === "1";
  } catch {
    return false;
  }
}

function getOwnCodeSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(OWN_CODE_KEY);
  } catch {
    return null;
  }
}

function getUnlockedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(UNLOCKED_KEY) === "1";
  } catch {
    return false;
  }
}

function getMyNodeIdSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(NODE_ID_KEY);
  } catch {
    return null;
  }
}

function writeStorageItem(key: string, value: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
    window.dispatchEvent(new Event(POLITICIAN_STORAGE_EVENT));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

const COLLATION_STATES = [
  "Lagos",
  "Abuja FCT",
  "Rivers",
  "Anambra",
  "Kano",
  "Ogun",
  "Oyo",
  "Enugu",
  "Kaduna",
  "Delta",
  "36 States + FCT",
];

const QUICK_CATEGORIES = [
  "Politics",
  "Economics",
  "Personal Finance",
  "Business",
  "History",
  "Culture",
  "Public Speaking",
  "Philosophy",
  "Internet Culture",
  "Product Management",
];

interface PoliticianQuizClientProps {
  initialChallenge?: PoliticianChallengePayload | null;
  initialRefId?: string | null;
}

export default function PoliticianQuizClient({
  initialChallenge = null,
  initialRefId = null,
}: PoliticianQuizClientProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const challengeCode = searchParams.get("c");
  const refNodeId = searchParams.get("ref") || initialRefId;
  const wantsRetake = searchParams.get("retake") === "1";
  const utmSource = searchParams.get("utm_source");
  const viewTrackedRef = useRef<boolean>(false);

  const challenge = useMemo(
    () => decodePoliticianChallenge(challengeCode) ?? initialChallenge,
    [challengeCode, initialChallenge]
  );

  const profile = useAppStore((s) => s.profile);
  const authEmail = useAppStore((s) => s.authEmail);
  const authUserId = useAppStore((s) => s.authUserId);
  const isCloudSynced = useAppStore((s) => s.isCloudSynced);
  const registerWithCloud = useAppStore((s) => s.registerWithCloud);
  const loginWithCloud = useAppStore((s) => s.loginWithCloud);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const addXP = useAppStore((s) => s.addXP);
  const recordDailyActivity = useAppStore((s) => s.recordDailyActivity);
  const startSession = useAppStore((s) => s.startSession);

  const isAlreadySignedIn = Boolean(authEmail && isCloudSynced);

  const defaultProfileName = useMemo(() => {
    const existing = profile?.username?.trim();
    if (
      existing &&
      existing !== "Scholar" &&
      existing !== "Learner" &&
      existing !== "Player"
    ) {
      return existing;
    }
    return "";
  }, [profile?.username]);

  const [phase, setPhase] = useState<Phase>("intro");
  const [hasRetaken, setHasRetaken] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string | null>(null);
  const [timedMode, setTimedMode] = useState<boolean>(true);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [selectedNow, setSelectedNow] = useState<string | null>(null);
  const [reactionText, setReactionText] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(12);
  const [fastFlags, setFastFlags] = useState<boolean[]>([]);

  // Persisted snapshots (hydration-safe via useSyncExternalStore)
  const savedRaw = useSyncExternalStore(subscribeStorage, getSavedRaw, () => null);
  const xpAlreadyClaimed = useSyncExternalStore(
    subscribeStorage,
    getXpClaimedSnapshot,
    () => false
  );
  const ownSavedCode = useSyncExternalStore(
    subscribeStorage,
    getOwnCodeSnapshot,
    () => null
  );
  const isResultUnlocked = useSyncExternalStore(
    subscribeStorage,
    getUnlockedSnapshot,
    () => false
  );
  const myNodeId = useSyncExternalStore(
    subscribeStorage,
    getMyNodeIdSnapshot,
    () => null
  );

  const savedRecord = useMemo<SavedPoliticianRecord | null>(
    () => parseSavedPoliticianRecord(savedRaw),
    [savedRaw]
  );

  const playerName = customName ?? savedRecord?.playerName ?? defaultProfileName;
  const setPlayerName = (val: string) => setCustomName(val);

  // Collation animation
  const [collationStep, setCollationStep] = useState<number>(0);
  const [result, setResult] = useState<QuizResult | null>(null);

  // Stage 2 soft capture / micro-onboarding
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Share & export states
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [downloadingFormat, setDownloadingFormat] = useState<CardFormat | null>(
    null
  );
  const [unlockingViaShare, setUnlockingViaShare] = useState<boolean>(false);
  const [inlineTree, setInlineTree] = useState<CampaignTreeResponse | null>(null);
  const [inlineTreeScope, setInlineTreeScope] = useState<"mine" | "general">("mine");
  const [expandedLineage, setExpandedLineage] = useState<boolean>(false);

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unlockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const treeBackfillRef = useRef<boolean>(false);
  const cloudSyncFetchedRef = useRef<string | null>(null);
  const syncedChallengeLeafRef = useRef<string | null>(null);
  const [treeReloadTick, setTreeReloadTick] = useState<number>(0);

  // If the user opened their own shared challenge link, detect it cleanly
  const isSelfChallenge = useMemo(() => {
    if (!challenge) return false;
    if (refNodeId && myNodeId && refNodeId === myNodeId) {
      return true;
    }
    if (challengeCode && ownSavedCode && challengeCode === ownSavedCode) {
      return true;
    }
    if (
      savedRecord &&
      savedRecord.result.primary.id === challenge.p &&
      savedRecord.result.matchPct === challenge.m &&
      savedRecord.playerName.trim().toLowerCase() ===
        challenge.n.trim().toLowerCase()
    ) {
      return true;
    }
    return false;
  }, [challenge, refNodeId, myNodeId, challengeCode, ownSavedCode, savedRecord]);

  // Restore saved result seamlessly (including when opening a friend's challenge link
  // after you've already played, so you see your Coalition Comparison immediately)
  const effectivePhase: Phase =
    phase === "intro" &&
    !hasRetaken &&
    !wantsRetake &&
    savedRecord &&
    (isAlreadySignedIn || isResultUnlocked)
      ? "result"
      : phase;
  const activeResult = result ?? (effectivePhase === "result" ? savedRecord?.result ?? null : null);
  const fastStreak =
    fastFlags.length > 0
      ? fastFlags.filter(Boolean).length
      : savedRecord?.fastCount ?? 0;
  const effectiveTimedMode =
    fastFlags.length > 0 ? timedMode : savedRecord?.timedMode ?? timedMode;

  // Track campaign landing view once per mount
  useEffect(() => {
    if (viewTrackedRef.current) return;
    viewTrackedRef.current = true;
    const source = utmSource
      ? utmSource.toLowerCase()
      : challengeCode
      ? "challenge_link"
      : "direct";
    trackCampaignEvent({
      campaignSlug: CAMPAIGN_SLUG,
      eventType: "view",
      source,
    });
  }, [utmSource, challengeCode]);

  // Cross-device cloud sync: if a signed-in user played on another device,
  // hydrate their saved Electoral Card & tree node ID automatically.
  useEffect(() => {
    if (
      !authUserId ||
      savedRecord ||
      wantsRetake ||
      cloudSyncFetchedRef.current === authUserId
    ) {
      return;
    }
    cloudSyncFetchedRef.current = authUserId;
    fetch(
      `/api/campaigns/tree?campaign=${CAMPAIGN_SLUG}&userId=${encodeURIComponent(authUserId)}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const json = await res.json();
        const node = json?.tree?.userNode;
        if (!res.ok || !node?.id) return;
        writeStorageItem(NODE_ID_KEY, node.id);
        writeStorageItem(UNLOCKED_KEY, "1");
        if (node.result_payload && typeof node.result_payload === "object") {
          writeStorageItem(
            POLITICIAN_LAST_RESULT_KEY,
            JSON.stringify(node.result_payload)
          );
        }
      })
      .catch(() => {});
  }, [authUserId, savedRecord, wantsRetake]);

  // Auto-mint or link a tree leaf for returning players (or newly signed-in devices)
  useEffect(() => {
    if (
      effectivePhase !== "result" ||
      !activeResult ||
      (myNodeId && !authUserId) ||
      treeBackfillRef.current
    ) {
      return;
    }
    treeBackfillRef.current = true;
    const savedRec: SavedPoliticianRecord = {
      playerName: playerName.trim() || "Voter",
      result: activeResult,
      fastCount: fastStreak,
      timedMode: effectiveTimedMode,
    };
    fetch("/api/campaigns/tree", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignSlug: CAMPAIGN_SLUG,
        sessionId: getOrCreateCampaignSessionId(),
        userId: authUserId || undefined,
        displayName: savedRec.playerName,
        matchedResult: activeResult.primary.id,
        matchPct: activeResult.matchPct,
        resultPayload: savedRec,
        parentId: refNodeId || undefined,
        challengerName: challenge && !isSelfChallenge ? challenge.n : undefined,
        challengerResult: challenge && !isSelfChallenge ? challenge.p : undefined,
      }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (res.ok && json?.node?.id) {
          writeStorageItem(NODE_ID_KEY, json.node.id);
        }
      })
      .catch(() => {});
  }, [
    effectivePhase,
    activeResult,
    myNodeId,
    authUserId,
    playerName,
    fastStreak,
    effectiveTimedMode,
    refNodeId,
    challenge,
    isSelfChallenge,
  ]);

  // When you (already played) open a friend's shared /p/<id> or ?c=... link,
  // sprout or graft their leaf onto your branch automatically if needed.
  useEffect(() => {
    const linkKey = refNodeId || challengeCode;
    if (
      effectivePhase !== "result" ||
      !myNodeId ||
      !challenge ||
      isSelfChallenge ||
      !linkKey ||
      syncedChallengeLeafRef.current === linkKey
    ) {
      return;
    }
    syncedChallengeLeafRef.current = linkKey;

    fetch("/api/campaigns/tree", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignSlug: CAMPAIGN_SLUG,
        sessionId: `link_${linkKey.slice(0, 48)}`,
        displayName: challenge.n,
        matchedResult: challenge.p,
        matchPct: challenge.m,
        parentId: myNodeId,
        existingRefId: refNodeId || undefined,
        skipIfAlreadyInTree: true,
      }),
    })
      .then((res) => {
        if (res.ok) {
          setTreeReloadTick((t) => t + 1);
        }
      })
      .catch(() => {});
  }, [effectivePhase, myNodeId, challenge, isSelfChallenge, challengeCode, refNodeId]);

  // Load either the player's focused tree ("mine") or the general canopy ("general")
  useEffect(() => {
    if (effectivePhase !== "result") return;
    if (inlineTreeScope === "mine" && !myNodeId) return;
    let cancelled = false;
    const url =
      inlineTreeScope === "mine" && myNodeId
        ? `/api/campaigns/tree?campaign=${CAMPAIGN_SLUG}&node=${encodeURIComponent(myNodeId)}`
        : `/api/campaigns/tree?campaign=${CAMPAIGN_SLUG}`;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!cancelled && res.ok && json?.success) {
          setInlineTree(json.tree as CampaignTreeResponse);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [effectivePhase, myNodeId, inlineTreeScope, treeReloadTick]);

  // In "Your Tree" mode, scope strictly to the player's own leaf + descendants
  // so every player gets a clean, focused view of their own branch.
  const displayedInlineNodes = useMemo(() => {
    if (!inlineTree) return [];
    if (inlineTreeScope === "general" || !myNodeId) return inlineTree.nodes;
    const byId = new Map(inlineTree.nodes.map((n) => [n.id, n]));
    if (!byId.has(myNodeId)) return inlineTree.nodes;
    const childrenMap = new Map<string, typeof inlineTree.nodes>();
    for (const n of inlineTree.nodes) {
      if (n.parent_id) {
        const list = childrenMap.get(n.parent_id) ?? [];
        list.push(n);
        childrenMap.set(n.parent_id, list);
      }
    }
    const out: typeof inlineTree.nodes = [];
    const seen = new Set<string>([myNodeId]);
    const queue = [byId.get(myNodeId)!];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      out.push(cur);
      for (const kid of childrenMap.get(cur.id) ?? []) {
        if (!seen.has(kid.id)) {
          seen.add(kid.id);
          queue.push(kid);
        }
      }
    }
    return out;
  }, [inlineTree, inlineTreeScope, myNodeId]);

  // Countdown timer during playing phase
  useEffect(() => {
    if (phase !== "playing" || !timedMode || selectedNow) return;
    if (secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [phase, timedMode, secondsLeft, selectedNow]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    };
  }, []);

  // Collation sequence
  useEffect(() => {
    if (phase !== "collating") return;
    const interval = setInterval(() => {
      setCollationStep((prev) => {
        if (prev >= COLLATION_STATES.length - 1) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 150);

    const doneTimer = setTimeout(() => {
      if (isAlreadySignedIn || isResultUnlocked) {
        setPhase("result");
        fireCelebration();
      } else {
        setPhase("capture");
      }
    }, 1750);

    return () => {
      clearInterval(interval);
      clearTimeout(doneTimer);
    };
  }, [phase, isAlreadySignedIn, isResultUnlocked]);

  function fireCelebration() {
    confetti({
      particleCount: 70,
      spread: 68,
      origin: { y: 0.6 },
      colors: ["#7A1C2E", "#444E2C", "#A67C1E", "#FAF8F2"],
    });
  }

  function handleStart() {
    const cleanName = playerName.trim() || "Guest Voter";
    setPlayerName(cleanName);
    if (!isAlreadySignedIn && cleanName !== "Guest Voter") {
      updateProfile({ username: cleanName });
    }
    setCurrentIndex(0);
    setAnswers([]);
    setSelectedNow(null);
    setReactionText(null);
    setSecondsLeft(12);
    setFastFlags([]);
    setHasRetaken(true);
    setPhase("playing");
    analytics.track("politician_quiz_started", {
      hasChallenge: Boolean(challenge),
      timedMode,
    });
    trackCampaignEvent({
      campaignSlug: CAMPAIGN_SLUG,
      eventType: "start",
      source: utmSource ? utmSource.toLowerCase() : challenge ? "challenge_link" : "direct",
    });
  }

  function handleSelectOption(optionId: string, reaction: string) {
    if (selectedNow) return;
    setSelectedNow(optionId);
    setReactionText(reaction);

    const updatedFast = [...fastFlags];
    updatedFast[currentIndex] = Boolean(timedMode && secondsLeft > 0);
    setFastFlags(updatedFast);

    const updated = [...answers];
    updated[currentIndex] = optionId;
    setAnswers(updated);

    advanceTimerRef.current = setTimeout(() => {
      if (currentIndex + 1 < POLITICIAN_QUESTIONS.length) {
        setCurrentIndex((i) => i + 1);
        setSelectedNow(null);
        setReactionText(null);
        setSecondsLeft(12);
      } else {
        const computed = calculatePoliticianResult(updated);
        const finalName = playerName.trim() || "Guest Voter";
        setResult(computed);
        setSelectedCategories(computed.primary.suggestedCategories);
        setCollationStep(0);
        const savedPayload: SavedPoliticianRecord = {
          playerName: finalName,
          result: computed,
          fastCount: updatedFast.filter(Boolean).length,
          timedMode,
        };
        writeStorageItem(
          POLITICIAN_LAST_RESULT_KEY,
          JSON.stringify(savedPayload)
        );
        const ownCode = encodePoliticianChallenge({
          n: finalName,
          p: computed.primary.id,
          m: computed.matchPct,
          r: computed.runningMate.id,
        });
        if (ownCode) writeStorageItem(OWN_CODE_KEY, ownCode);
        setPhase("collating");
        analytics.track("politician_quiz_completed", {
          matchedPolitician: computed.primary.id,
          matchPct: computed.matchPct,
          runningMate: computed.runningMate.id,
        });
        trackCampaignEvent({
          campaignSlug: CAMPAIGN_SLUG,
          eventType: "complete",
          matchedResult: computed.primary.id,
          metadata: {
            matchPct: computed.matchPct,
            runningMate: computed.runningMate.id,
          },
        });
        // Register or update this player's leaf in the Constituency Canopy tree
        fetch("/api/campaigns/tree", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            campaignSlug: CAMPAIGN_SLUG,
            sessionId: getOrCreateCampaignSessionId(),
            userId: authUserId || undefined,
            displayName: finalName,
            matchedResult: computed.primary.id,
            matchPct: computed.matchPct,
            resultPayload: savedPayload,
            parentId:
              refNodeId && refNodeId !== myNodeId ? refNodeId : undefined,
            challengerName: challenge && !isSelfChallenge ? challenge.n : undefined,
            challengerResult: challenge && !isSelfChallenge ? challenge.p : undefined,
          }),
          keepalive: true,
        })
          .then(async (res) => {
            const json = await res.json();
            if (res.ok && json?.node?.id) {
              writeStorageItem(NODE_ID_KEY, json.node.id);
            }
          })
          .catch(() => {});
      }
    }, 520);
  }

  function handleBackQuestion() {
    if (currentIndex === 0 || selectedNow) return;
    setCurrentIndex((i) => i - 1);
    setSecondsLeft(12);
    setReactionText(null);
  }

  function toggleCategory(cat: string) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleClaimAccount(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setAuthError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }

    setAuthLoading(true);
    try {
      const chosenName = playerName.trim() || "Scholar";
      const cats =
        selectedCategories.length > 0
          ? selectedCategories
          : activeResult?.primary.suggestedCategories || ["Politics", "Economics", "Culture"];

      updateProfile({ username: chosenName });
      updateSettings({
        enabledCategories: cats,
        favoriteCategories: cats,
      });

      const res =
        authMode === "signup"
          ? await registerWithCloud(trimmedEmail, password, chosenName)
          : await loginWithCloud(trimmedEmail, password);

      if (!res.success) {
        if ("emailExists" in res && res.emailExists) {
          setAuthMode("login");
          setAuthError("That email already has a Fey account. Enter your password to sign in.");
        } else {
          setAuthError(res.error || "Could not save your account. Please try again.");
        }
        return;
      }

      setOnboardedCookie(true);
      writeStorageItem(UNLOCKED_KEY, "1");
      if (!xpAlreadyClaimed) {
        addXP(100);
        recordDailyActivity();
        writeStorageItem(XP_CLAIMED_KEY, "1");
      }
      analytics.track("politician_quiz_converted", {
        mode: authMode,
        matchedPolitician: activeResult?.primary.id,
      });
      trackCampaignEvent({
        campaignSlug: CAMPAIGN_SLUG,
        eventType: "signup_convert",
        matchedResult: activeResult?.primary.id,
        channel: authMode,
      });
      setPhase("result");
      fireCelebration();
    } finally {
      setAuthLoading(false);
    }
  }

  function completeShareUnlock(channel: "whatsapp" | "x" | "copy_link") {
    if (unlockingViaShare) return;
    setUnlockingViaShare(true);
    writeStorageItem(UNLOCKED_KEY, "1");
    analytics.track("politician_quiz_unlocked_via_share", {
      channel,
      matchedPolitician: activeResult?.primary.id,
    });
    trackCampaignEvent({
      campaignSlug: CAMPAIGN_SLUG,
      eventType: "share",
      channel,
      matchedResult: activeResult?.primary.id,
      metadata: { unlockedGate: true },
    });

    const revealNow = () => {
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
      setUnlockingViaShare(false);
      setPhase("result");
      fireCelebration();
    };

    const onReturn = () => {
      if (document.visibilityState === "visible") {
        document.removeEventListener("visibilitychange", onReturn);
        revealNow();
      }
    };

    if (typeof document !== "undefined" && channel !== "copy_link") {
      document.addEventListener("visibilitychange", onReturn);
    }

    unlockTimerRef.current = setTimeout(() => {
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onReturn);
      }
      revealNow();
    }, channel === "copy_link" ? 900 : 1800);
  }

  async function handleUnlockWithShare(channel: "whatsapp" | "x" | "copy_link") {
    const url = getChallengeUrl();
    if (!url) return;

    if (channel === "whatsapp") {
      const text = `I'm about to unlock my Nigerian Politician match on Fey — take the 12-question test so we can check our Coalition score:\n${url}`;
      window.open(
        `https://wa.me/?text=${encodeURIComponent(text)}`,
        "_blank",
        "noopener,noreferrer"
      );
    } else if (channel === "x") {
      const text = `Just finished the 12-question "Which Nigerian Politician Are You?" test on Fey. Take it and let's check our Coalition score:`;
      window.open(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(
          text
        )}&url=${encodeURIComponent(url)}`,
        "_blank",
        "noopener,noreferrer"
      );
    } else {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2200);
      } catch {
        // Ignore clipboard errors
      }
    }

    completeShareUnlock(channel);
  }

  function getChallengeUrl(): string {
    if (!activeResult) return "";
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://fey.lokinlabs.com.ng";
    if (myNodeId) {
      return `${origin}/p/${encodeURIComponent(myNodeId)}`;
    }
    const code = encodePoliticianChallenge({
      n: playerName.trim() || "A friend",
      p: activeResult.primary.id,
      m: activeResult.matchPct,
      r: activeResult.runningMate.id,
    });
    if (code) writeStorageItem(OWN_CODE_KEY, code);
    return `${origin}/games/politician?c=${code}`;
  }

  async function handleCopyChallengeLink() {
    const url = getChallengeUrl();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
      analytics.track("politician_quiz_shared", { channel: "copy_link" });
      trackCampaignEvent({
        campaignSlug: CAMPAIGN_SLUG,
        eventType: "share",
        channel: "copy_link",
        matchedResult: activeResult?.primary.id,
      });
    } catch {
      // Fallback
    }
  }

  function handleShareWhatsApp() {
    if (!activeResult) return;
    const url = getChallengeUrl();
    const text = `I got ${activeResult.matchPct}% ${activeResult.primary.name} (${activeResult.primary.archetype}) with ${activeResult.runningMate.name} as my Running Mate.\n\nTake the 12-question test and check our Coalition Compatibility:\n${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
    analytics.track("politician_quiz_shared", { channel: "whatsapp" });
    trackCampaignEvent({
      campaignSlug: CAMPAIGN_SLUG,
      eventType: "share",
      channel: "whatsapp",
      matchedResult: activeResult.primary.id,
    });
  }

  function handleShareX() {
    if (!activeResult) return;
    const url = getChallengeUrl();
    const text = `I got ${activeResult.matchPct}% ${activeResult.primary.name} (${activeResult.primary.archetype}) — Running Mate: ${activeResult.runningMate.name}.\n\nWhich Nigerian politician are you? Check our coalition compatibility:`;
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        text
      )}&url=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    );
    analytics.track("politician_quiz_shared", { channel: "x" });
    trackCampaignEvent({
      campaignSlug: CAMPAIGN_SLUG,
      eventType: "share",
      channel: "x",
      matchedResult: activeResult.primary.id,
    });
  }

  async function handleDownloadCard(format: CardFormat) {
    if (!activeResult || downloadingFormat) return;
    setDownloadingFormat(format);
    try {
      const coalitionData =
        challenge && !isSelfChallenge && activeResult
          ? {
              challengerName: challenge.n,
              challengerPoliticianName: POLITICIAN_MAP[challenge.p].name,
              compatibility: getCoalitionCompatibility(
                challenge.p,
                activeResult.primary.id
              ),
            }
          : undefined;

      const shareUrl = getChallengeUrl();
      const shareText = `I got ${activeResult.matchPct}% ${activeResult.primary.name} (${activeResult.primary.archetype}). Check your match: ${shareUrl}`;

      const method = await shareOrDownloadPoliticianCardPng(
        {
          playerName: playerName.trim() || "Guest Voter",
          result: activeResult,
          coalition: coalitionData,
        },
        format,
        shareText
      );
      analytics.track("politician_quiz_card_downloaded", {
        format,
        method,
        matchedPolitician: activeResult.primary.id,
      });
      trackCampaignEvent({
        campaignSlug: CAMPAIGN_SLUG,
        eventType: "card_export",
        channel: format,
        matchedResult: activeResult.primary.id,
      });
    } finally {
      setDownloadingFormat(null);
    }
  }

  function handleDefendManifesto() {
    if (!activeResult) return;
    const sessionId = startSession(
      {
        id: `politician-manifesto-${activeResult.primary.id}`,
        text: activeResult.primary.manifestoPrompt,
        category: activeResult.primary.suggestedCategories[0] || "Politics",
        difficulty: "Novice",
        tags: ["Politics", "Articulation", activeResult.primary.shortName],
      },
      0,
      "speaking",
      60
    );
    analytics.track("politician_quiz_manifesto_sprint", {
      matchedPolitician: activeResult.primary.id,
    });
    trackCampaignEvent({
      campaignSlug: CAMPAIGN_SLUG,
      eventType: "manifesto_sprint",
      matchedResult: activeResult.primary.id,
    });
    router.push(`/session/${sessionId}`);
  }

  function handleRetake() {
    writeStorageItem(POLITICIAN_LAST_RESULT_KEY, null);
    setHasRetaken(true);
    setPhase("intro");
    setCurrentIndex(0);
    setAnswers([]);
    setFastFlags([]);
    setSelectedNow(null);
    setReactionText(null);
    setResult(null);
  }

  const currentQuestion = POLITICIAN_QUESTIONS[currentIndex];
  const coalition =
    challenge && !isSelfChallenge && activeResult
      ? getCoalitionCompatibility(challenge.p, activeResult.primary.id)
      : null;

  return (
    <div className="min-h-dvh px-4 py-6 sm:px-6 sm:py-10 max-w-2xl mx-auto">
      {/* Top Navigation */}
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/games"
          className="inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-75"
          style={{ color: "var(--text-dim)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          The Parlor
        </Link>
        <span
          className="text-[11px] font-semibold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full border"
          style={{
            color: "var(--olive-text)",
            borderColor: "rgba(68, 78, 44, 0.28)",
            backgroundColor: "rgba(68, 78, 44, 0.08)",
          }}
        >
          Limited-Time Special
        </span>
      </div>

      <AnimatePresence mode="wait">
        {/* ─────────────────────── STAGE 1: INTRO ─────────────────────── */}
        {effectivePhase === "intro" && (
          <motion.div
            key="intro"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="space-y-6"
          >
            {challenge && !isSelfChallenge && (
              <div
                className="rounded-2xl p-4 sm:p-5 border flex items-start gap-3.5"
                style={{
                  backgroundColor: "rgba(122, 28, 46, 0.06)",
                  borderColor: "rgba(122, 28, 46, 0.24)",
                }}
              >
                <div
                  className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-serif font-bold text-sm"
                  style={{
                    backgroundColor: POLITICIAN_MAP[challenge.p].accentColor,
                    color: "#FAF8F2",
                  }}
                >
                  {POLITICIAN_MAP[challenge.p].initials}
                </div>
                <div className="min-w-0">
                  <p
                    className="text-xs font-semibold uppercase tracking-wider mb-0.5"
                    style={{ color: "var(--terra)" }}
                  >
                    Coalition Challenge from {challenge.n}
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                    {challenge.n} matched{" "}
                    <strong>
                      {challenge.m}% {POLITICIAN_MAP[challenge.p].name}
                    </strong>
                    . Finish the 12 questions to see your match and whether you
                    two could run on the same ticket.
                  </p>
                </div>
              </div>
            )}

            <div
              className="rounded-3xl p-6 sm:p-8 surface border shadow-xs space-y-6"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="space-y-3">
                <p
                  className="text-xs font-semibold uppercase tracking-[0.14em]"
                  style={{ color: "var(--olive-text)" }}
                >
                  Fey Cultural Match · 12 Scenarios · 90 Seconds
                </p>
                <h1
                  className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em] leading-[1.15]"
                  style={{ color: "var(--text)" }}
                >
                  Which Nigerian Politician Are You?
                </h1>
                <p
                  className="text-sm sm:text-base leading-relaxed"
                  style={{ color: "var(--text-dim)" }}
                >
                  No boring policy questions. Answer 12 everyday Nigerian
                  dilemmas — from ₦18,500 Bolt surges to VI group dinner bills —
                  and unlock your Electoral Match Card, Running Mate, and
                  Political DNA.
                </p>
              </div>

              {/* Name Input */}
              <div className="space-y-2">
                <label
                  htmlFor="voter-name"
                  className="block text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Name on your Electoral Card
                </label>
                <input
                  id="voter-name"
                  type="text"
                  maxLength={28}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleStart();
                  }}
                  placeholder="e.g. Tunde, Ada, Chidi"
                  className="w-full rounded-xl px-4 py-3 text-base border outline-none transition-colors"
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                  }}
                />
              </div>

              {/* Pacing Toggle */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2 text-sm" style={{ color: "var(--text-dim)" }}>
                  <Clock className="w-4 h-4 shrink-0" style={{ color: "var(--olive)" }} />
                  <span>12s Gut-Instinct Timer</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={timedMode}
                  onClick={() => setTimedMode((v) => !v)}
                  className="w-11 h-6 rounded-full transition-colors relative cursor-pointer"
                  style={{
                    backgroundColor: timedMode
                      ? "var(--olive)"
                      : "rgba(68, 78, 44, 0.22)",
                  }}
                >
                  <span
                    className="block w-5 h-5 rounded-full bg-white shadow-xs transition-transform"
                    style={{
                      transform: timedMode
                        ? "translateX(22px)"
                        : "translateX(2px)",
                    }}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={handleStart}
                className="w-full rounded-xl py-3.5 px-5 text-base font-semibold transition-transform active:scale-[0.99] cursor-pointer"
                style={{
                  backgroundColor: "var(--terra)",
                  color: "#FAF8F2",
                }}
              >
                Start 12-Question Test
              </button>

              <p className="text-xs text-center" style={{ color: "var(--text-dim)" }}>
                Satirical &amp; lighthearted cultural quiz built for banter.
              </p>
            </div>
          </motion.div>
        )}

        {/* ─────────────────────── PLAYING ─────────────────────── */}
        {effectivePhase === "playing" && currentQuestion && (
          <motion.div
            key={`q-${currentQuestion.id}`}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.22 }}
            className="space-y-5"
          >
            {/* Progress Header */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <div className="flex items-center gap-2">
                  <span style={{ color: "var(--olive-text)" }}>
                    QUESTION {currentIndex + 1} OF {POLITICIAN_QUESTIONS.length}
                  </span>
                  <span
                    className="px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: "rgba(68, 78, 44, 0.1)",
                      color: "var(--olive-text)",
                    }}
                  >
                    {currentQuestion.scenarioTag}
                  </span>
                </div>

                {timedMode && (
                  <span
                    className="inline-flex items-center gap-1 tabular-nums px-2 py-0.5 rounded-full"
                    style={{
                      color:
                        secondsLeft <= 3 ? "var(--red)" : "var(--text-dim)",
                      backgroundColor:
                        secondsLeft <= 3
                          ? "rgba(181, 58, 58, 0.1)"
                          : "rgba(68, 78, 44, 0.08)",
                    }}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    {secondsLeft}s
                  </span>
                )}
              </div>

              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: "rgba(68, 78, 44, 0.14)" }}
              >
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: "var(--olive)" }}
                  initial={false}
                  animate={{
                    width: `${
                      ((currentIndex + (selectedNow ? 1 : 0)) /
                        POLITICIAN_QUESTIONS.length) *
                      100
                    }%`,
                  }}
                  transition={{ duration: 0.28 }}
                />
              </div>
            </div>

            {/* Question Card */}
            <div
              className="rounded-3xl p-5 sm:p-7 surface border shadow-xs space-y-5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <h2
                className="font-serif text-xl sm:text-2xl font-normal leading-snug"
                style={{ color: "var(--text)" }}
              >
                {currentQuestion.prompt}
              </h2>

              <div className="space-y-3">
                {currentQuestion.options.map((opt, idx) => {
                  const isPicked = selectedNow === opt.id;
                  const wasPrevPicked = !selectedNow && answers[currentIndex] === opt.id;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(selectedNow)}
                      onClick={() => handleSelectOption(opt.id, opt.reaction)}
                      className="w-full text-left rounded-2xl p-4 border transition-all cursor-pointer active:scale-[0.99] disabled:cursor-default"
                      style={{
                        backgroundColor: isPicked
                          ? "rgba(68, 78, 44, 0.12)"
                          : wasPrevPicked
                          ? "rgba(68, 78, 44, 0.06)"
                          : "var(--bg)",
                        borderColor:
                          isPicked || wasPrevPicked
                            ? "var(--olive)"
                            : "var(--border-dim)",
                      }}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className="w-6 h-6 rounded-full shrink-0 text-xs font-semibold flex items-center justify-center mt-0.5"
                          style={{
                            backgroundColor: isPicked
                              ? "var(--olive)"
                              : "rgba(68, 78, 44, 0.12)",
                            color: isPicked ? "#FAF8F2" : "var(--olive-text)",
                          }}
                        >
                          {isPicked ? <Check className="w-3.5 h-3.5" /> : letter}
                        </span>
                        <div className="space-y-0.5">
                          <p
                            className="text-sm sm:text-base font-medium leading-snug"
                            style={{ color: "var(--text)" }}
                          >
                            {opt.label}
                          </p>
                          {opt.sublabel && (
                            <p
                              className="text-xs sm:text-sm"
                              style={{ color: "var(--text-dim)" }}
                            >
                              {opt.sublabel}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Constituency Pulse Micro-Reaction or Back Button */}
              <div className="min-h-[28px] flex items-center justify-between pt-1">
                {reactionText ? (
                  <motion.p
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-xs sm:text-sm font-medium"
                    style={{ color: "var(--olive-text)" }}
                  >
                    {reactionText}
                  </motion.p>
                ) : (
                  <button
                    type="button"
                    onClick={handleBackQuestion}
                    disabled={currentIndex === 0}
                    className="text-xs font-medium transition-opacity disabled:opacity-30 cursor-pointer"
                    style={{ color: "var(--text-dim)" }}
                  >
                    Previous question
                  </button>
                )}

                {timedMode && secondsLeft === 0 && !selectedNow && (
                  <span
                    className="text-xs font-medium"
                    style={{ color: "var(--terra)" }}
                  >
                    Trust your gut — pick one
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* ─────────────────────── COLLATING ─────────────────────── */}
        {effectivePhase === "collating" && (
          <motion.div
            key="collating"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-3xl p-8 sm:p-12 surface border text-center space-y-5"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <div
              className="w-14 h-14 rounded-full mx-auto flex items-center justify-center animate-pulse"
              style={{
                backgroundColor: "rgba(68, 78, 44, 0.12)",
                color: "var(--olive)",
              }}
            >
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <p
                className="text-xs font-semibold uppercase tracking-[0.14em]"
                style={{ color: "var(--olive-text)" }}
              >
                Collation Center
              </p>
              <h2
                className="font-serif text-2xl sm:text-3xl font-normal"
                style={{ color: "var(--text)" }}
              >
                Collating results from {COLLATION_STATES[collationStep]}…
              </h2>
              <p className="text-sm" style={{ color: "var(--text-dim)" }}>
                Matching your Political DNA across 5 cultural dimensions
              </p>
            </div>
          </motion.div>
        )}

        {/* ─────────────────────── STAGE 2: SHARE OR SIGN UP TO UNLOCK ─────────────────────── */}
        {effectivePhase === "capture" && activeResult && (
          <motion.div
            key="capture"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            {/* Teaser Card */}
            <div
              className="rounded-3xl p-6 sm:p-7 border text-center space-y-3"
              style={{
                backgroundColor: "rgba(68, 78, 44, 0.06)",
                borderColor: "rgba(68, 78, 44, 0.25)",
              }}
            >
              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: "rgba(166, 124, 30, 0.16)",
                  color: "var(--gold)",
                }}
              >
                <Landmark className="w-3.5 h-3.5" />
                {activeResult.matchPct}% Match Ready
              </div>
              <h2
                className="font-serif text-2xl sm:text-3xl font-normal"
                style={{ color: "var(--text)" }}
              >
                {playerName || "Your"} Electoral Card Is Collated
              </h2>
              <p className="text-sm max-w-md mx-auto" style={{ color: "var(--text-dim)" }}>
                Unlock your match, Running Mate, and shareable card by inviting{" "}
                <strong>1 friend</strong> — or by saving a free Fey profile.
              </p>
            </div>

            {/* Option 1: Share with 1 Friend to Unlock */}
            <div
              className="rounded-3xl p-6 sm:p-7 surface border shadow-xs space-y-4"
              style={{ borderColor: "rgba(122, 28, 46, 0.3)" }}
            >
              <div className="space-y-1">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--terra)" }}
                >
                  Fastest Way · 1 Tap
                </p>
                <h3
                  className="font-serif text-xl font-normal"
                  style={{ color: "var(--text)" }}
                >
                  Share with 1 Friend to Unlock Results
                </h3>
                <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
                  Send your challenge link to one friend or group chat — your result unlocks right away.
                </p>
              </div>

              <button
                type="button"
                disabled={unlockingViaShare}
                onClick={() => handleUnlockWithShare("whatsapp")}
                className="w-full rounded-xl py-3.5 px-5 text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundColor: "var(--terra)",
                  color: "#FAF8F2",
                }}
              >
                <Share2 className="w-4 h-4" />
                {unlockingViaShare ? "Unlocking Your Card…" : "Share on WhatsApp to Unlock"}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={unlockingViaShare}
                  onClick={() => handleUnlockWithShare("x")}
                  className="rounded-xl py-2.5 px-3 text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                    backgroundColor: "var(--bg)",
                  }}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Post on X
                </button>
                <button
                  type="button"
                  disabled={unlockingViaShare}
                  onClick={() => handleUnlockWithShare("copy_link")}
                  className="rounded-xl py-2.5 px-3 text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                    backgroundColor: "var(--bg)",
                  }}
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5" style={{ color: "var(--olive)" }} />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedLink ? "Link Copied!" : "Copy Invite Link"}
                </button>
              </div>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3 px-2">
              <div className="h-px flex-1" style={{ backgroundColor: "var(--border-dim)" }} />
              <span
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: "var(--text-dim)" }}
              >
                Or Unlock Without Sharing
              </span>
              <div className="h-px flex-1" style={{ backgroundColor: "var(--border-dim)" }} />
            </div>

            {/* Option 2: Micro-Onboarding Account Form */}
            <form
              onSubmit={handleClaimAccount}
              className="rounded-3xl p-6 sm:p-7 surface border shadow-xs space-y-5"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="flex items-center justify-between">
                <h3
                  className="text-sm font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  {authMode === "signup"
                    ? "Create Free Fey Profile (+100 XP)"
                    : "Sign In to Fey"}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((m) => (m === "signup" ? "login" : "signup"));
                    setAuthError(null);
                  }}
                  className="text-xs font-medium underline cursor-pointer"
                  style={{ color: "var(--text-dim)" }}
                >
                  {authMode === "signup"
                    ? "Already have an account?"
                    : "New to Fey?"}
                </button>
              </div>

              <div className="space-y-3">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl px-4 py-3 text-sm border outline-none"
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                  }}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    authMode === "signup"
                      ? "Create a password (6+ chars)"
                      : "Your password"
                  }
                  className="w-full rounded-xl px-4 py-3 text-sm border outline-none"
                  style={{
                    backgroundColor: "var(--bg)",
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                  }}
                />
              </div>

              {authMode === "signup" && (
                <div className="space-y-2.5">
                  <p
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: "var(--text-dim)" }}
                  >
                    Topic Categories (Pre-matched to your result)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_CATEGORIES.map((cat) => {
                      const active = selectedCategories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className="px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active
                              ? "var(--olive)"
                              : "transparent",
                            color: active ? "#FAF8F2" : "var(--text-dim)",
                            borderColor: active
                              ? "var(--olive)"
                              : "var(--border-dim)",
                          }}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {authError && (
                <p
                  className="text-xs font-medium px-3 py-2 rounded-lg"
                  style={{
                    color: "var(--red)",
                    backgroundColor: "rgba(181, 58, 58, 0.08)",
                  }}
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl py-3.5 px-5 text-sm sm:text-base font-semibold transition-opacity disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundColor: "var(--olive)",
                  color: "#FAF8F2",
                }}
              >
                {authLoading
                  ? "Saving Profile…"
                  : authMode === "signup"
                  ? "Claim Card & +100 XP"
                  : "Sign In & Reveal Card"}
              </button>
            </form>
          </motion.div>
        )}

        {/* ─────────────────────── STAGE 3: RESULT ─────────────────────── */}
        {effectivePhase === "result" && activeResult && (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {isSelfChallenge && (
              <div
                className="rounded-2xl p-4 border text-xs sm:text-sm"
                style={{
                  backgroundColor: "rgba(166, 124, 30, 0.08)",
                  borderColor: "rgba(166, 124, 30, 0.3)",
                  color: "var(--text)",
                }}
              >
                You opened your own challenge link — forward it to a friend or group chat to see your Coalition Compatibility score together.
              </div>
            )}

            {/* 2-Player Coalition Compatibility (placed first when opening a friend's challenge link) */}
            {challenge && !isSelfChallenge && coalition && (
              <div
                className="rounded-3xl p-5 sm:p-6 border space-y-4 shadow-xs"
                style={{
                  backgroundColor: "rgba(122, 28, 46, 0.06)",
                  borderColor: "rgba(122, 28, 46, 0.3)",
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Users
                      className="w-4 h-4"
                      style={{ color: "var(--terra)" }}
                    />
                    <span
                      className="text-xs font-semibold uppercase tracking-wider"
                      style={{ color: "var(--terra)" }}
                    >
                      Coalition Check · {challenge.n} × {playerName || "You"}
                    </span>
                  </div>
                  <span
                    className="px-2.5 py-0.5 rounded-full text-sm font-bold tabular-nums"
                    style={{
                      backgroundColor: "var(--terra)",
                      color: "#FAF8F2",
                    }}
                  >
                    {coalition.score}%
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center -space-x-2 shrink-0">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-serif font-bold text-sm border-2"
                      style={{
                        backgroundColor: POLITICIAN_MAP[challenge.p].accentColor,
                        borderColor: "#FAF8F2",
                        color: "#FAF8F2",
                      }}
                    >
                      {POLITICIAN_MAP[challenge.p].initials}
                    </div>
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center font-serif font-bold text-sm border-2"
                      style={{
                        backgroundColor: activeResult.primary.accentColor,
                        borderColor: "#FAF8F2",
                        color: "#FAF8F2",
                      }}
                    >
                      {activeResult.primary.initials}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p
                      className="font-serif text-lg sm:text-xl leading-snug"
                      style={{ color: "var(--text)" }}
                    >
                      {POLITICIAN_MAP[challenge.p].shortName} +{" "}
                      {activeResult.primary.shortName}: {coalition.ticketTitle}
                    </p>
                    <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                      {challenge.n} got {challenge.m}% {POLITICIAN_MAP[challenge.p].name} · You got {activeResult.matchPct}% {activeResult.primary.name}
                    </p>
                  </div>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                  {coalition.verdict}
                </p>
              </div>
            )}

            {/* Official Electoral Match Card */}
            <div
              className="rounded-3xl p-6 sm:p-8 surface border shadow-sm space-y-6 relative overflow-hidden"
              style={{ borderColor: "rgba(68, 78, 44, 0.35)" }}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em]">
                <span style={{ color: "var(--olive-text)" }}>
                  Official Match · {playerName || "Guest Voter"}
                </span>
                <span style={{ color: "var(--gold)" }}>
                  {activeResult.primary.sealLabel}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
                <div
                  className="w-24 h-24 rounded-full shrink-0 flex items-center justify-center font-serif text-3xl font-bold shadow-xs border-4"
                  style={{
                    backgroundColor: activeResult.primary.accentColor,
                    borderColor: "rgba(250, 248, 242, 0.65)",
                    color: "#FAF8F2",
                  }}
                >
                  {activeResult.primary.initials}
                </div>

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 flex-wrap justify-center sm:justify-start">
                    <span
                      className="px-3 py-0.5 rounded-full text-xs font-bold tracking-wider"
                      style={{
                        backgroundColor: "var(--terra)",
                        color: "#FAF8F2",
                      }}
                    >
                      {activeResult.matchPct}% MATCH
                    </span>
                    {effectiveTimedMode && fastStreak >= 8 && (
                      <span
                        className="px-2.5 py-0.5 rounded-full text-xs font-semibold"
                        style={{
                          backgroundColor: "rgba(166, 124, 30, 0.14)",
                          color: "var(--gold)",
                        }}
                      >
                        Sharp Instinct ({fastStreak}/{POLITICIAN_QUESTIONS.length})
                      </span>
                    )}
                  </div>

                  <h1
                    className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em]"
                    style={{ color: "var(--text)" }}
                  >
                    {activeResult.primary.name}
                  </h1>
                  <p
                    className="font-serif italic text-base"
                    style={{ color: "var(--olive-text)" }}
                  >
                    {activeResult.primary.archetype}
                  </p>
                </div>
              </div>

              {/* Roast Quote */}
              <div
                className="rounded-2xl p-4 sm:p-5 border"
                style={{
                  backgroundColor: "rgba(68, 78, 44, 0.05)",
                  borderColor: "rgba(68, 78, 44, 0.18)",
                }}
              >
                <p
                  className="font-serif text-base sm:text-lg leading-relaxed"
                  style={{ color: "var(--text)" }}
                >
                  “{activeResult.primary.roast}”
                </p>
                <p
                  className="text-xs mt-3 font-medium"
                  style={{ color: "var(--text-dim)" }}
                >
                  Signature tell: {activeResult.primary.signatureHabit}
                </p>
              </div>

              {/* Running Mate */}
              <div
                className="rounded-2xl p-4 border flex items-center justify-between gap-4"
                style={{
                  borderColor: "rgba(166, 124, 30, 0.35)",
                  backgroundColor: "rgba(166, 124, 30, 0.06)",
                }}
              >
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: "var(--gold)" }}
                  >
                    Your Running Mate (2nd Match)
                  </p>
                  <p
                    className="font-serif text-lg font-medium truncate"
                    style={{ color: "var(--text)" }}
                  >
                    {activeResult.runningMate.name}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-dim)" }}>
                    {activeResult.runningMate.archetype}
                  </p>
                </div>
                <span
                  className="text-sm font-bold tabular-nums shrink-0"
                  style={{ color: "var(--gold)" }}
                >
                  {activeResult.runningMatePct}%
                </span>
              </div>

              {/* 5-Trait Political DNA */}
              <div className="space-y-3">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Political DNA Breakdown
                </p>
                <div className="space-y-2.5">
                  {(
                    [
                      "frugality",
                      "strategy",
                      "bluntness",
                      "diplomacy",
                      "showmanship",
                    ] as PoliticianTrait[]
                  ).map((trait) => {
                    const val = activeResult.traits[trait];
                    return (
                      <div key={trait} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className="font-medium"
                            style={{ color: "var(--text)" }}
                          >
                            {TRAIT_META[trait].label}
                          </span>
                          <span
                            className="font-mono font-semibold tabular-nums"
                            style={{ color: "var(--olive-text)" }}
                          >
                            {val}%
                          </span>
                        </div>
                        <div
                          className="h-2 rounded-full overflow-hidden"
                          style={{
                            backgroundColor: "rgba(68, 78, 44, 0.12)",
                          }}
                        >
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${val}%` }}
                            transition={{ duration: 0.6, ease: "easeOut" }}
                            className="h-full rounded-full"
                            style={{
                              backgroundColor:
                                val >= 75 ? "var(--terra)" : "var(--olive)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Unified Constituency Tree + Share & Challenge Card */}
            <div
              className="rounded-3xl p-5 sm:p-6 surface border space-y-4"
              style={{ borderColor: "rgba(68, 78, 44, 0.3)" }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div
                    className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider"
                    style={{ color: "var(--olive-text)" }}
                  >
                    <Sprout className="w-3.5 h-3.5" />
                    {inlineTree && inlineTree.branchStats.ancestorTrail.length > 1
                      ? `Generation ${inlineTree.branchStats.ancestorTrail.length} · Your Leaf Just Bloomed`
                      : "Your Branch Has Started"}
                  </div>
                  <h3
                    className="font-serif text-xl font-normal"
                    style={{ color: "var(--text)" }}
                  >
                    {inlineTree && inlineTree.branchStats.ancestorTrail.length > 1
                      ? `You sprouted on ${inlineTree.branchStats.ancestorTrail[0].display_name}'s tree`
                      : "Grow Your Constituency Tree"}
                  </h3>
                  {inlineTree && inlineTree.branchStats.ancestorTrail.length > 1 ? (
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-dim)" }}>
                      Lineage:{" "}
                      {inlineTree.branchStats.ancestorTrail.length > 4 &&
                      !expandedLineage ? (
                        <>
                          <strong style={{ color: "var(--text)" }}>
                            {inlineTree.branchStats.ancestorTrail[0].display_name}
                          </strong>
                          {" → "}
                          <button
                            type="button"
                            onClick={() => setExpandedLineage(true)}
                            className="underline font-medium cursor-pointer"
                            style={{ color: "var(--olive-text)" }}
                          >
                            +{inlineTree.branchStats.ancestorTrail.length - 3} more
                          </button>
                          {" → "}
                          <strong style={{ color: "var(--text)" }}>
                            {
                              inlineTree.branchStats.ancestorTrail[
                                inlineTree.branchStats.ancestorTrail.length - 2
                              ].display_name
                            }
                          </strong>
                          {" → "}
                          <strong style={{ color: "var(--text)" }}>
                            {
                              inlineTree.branchStats.ancestorTrail[
                                inlineTree.branchStats.ancestorTrail.length - 1
                              ].display_name
                            }{" "}
                            (You)
                          </strong>
                        </>
                      ) : (
                        inlineTree.branchStats.ancestorTrail.map((step, i) => (
                          <span key={step.id}>
                            <strong style={{ color: "var(--text)" }}>
                              {step.id === myNodeId
                                ? `${step.display_name} (You)`
                                : step.display_name}
                            </strong>
                            {i < inlineTree.branchStats.ancestorTrail.length - 1
                              ? " → "
                              : ""}
                          </span>
                        ))
                      )}
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
                      Friends who open your link see your Coalition score and bloom as a new leaf on your branch.
                    </p>
                  )}
                </div>

                <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div
                    className="inline-flex rounded-xl p-0.5 border"
                    style={{
                      borderColor: "var(--border-dim)",
                      backgroundColor: "var(--bg)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setInlineTreeScope("mine")}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          inlineTreeScope === "mine" ? "var(--olive)" : "transparent",
                        color:
                          inlineTreeScope === "mine" ? "#FAF8F2" : "var(--text-dim)",
                      }}
                    >
                      Your Tree
                    </button>
                    <button
                      type="button"
                      onClick={() => setInlineTreeScope("general")}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          inlineTreeScope === "general" ? "var(--olive)" : "transparent",
                        color:
                          inlineTreeScope === "general" ? "#FAF8F2" : "var(--text-dim)",
                      }}
                    >
                      General Tree
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {displayedInlineNodes.length > 0 && (
                      <span
                        className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold"
                        style={{
                          backgroundColor: "rgba(68, 78, 44, 0.1)",
                          color: "var(--olive-text)",
                        }}
                      >
                        {displayedInlineNodes.length}{" "}
                        {displayedInlineNodes.length === 1 ? "Leaf" : "Leaves"}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setTreeReloadTick((t) => t + 1)}
                      className="p-1.5 rounded-xl border transition-opacity hover:opacity-85 cursor-pointer"
                      style={{
                        borderColor: "var(--border-dim)",
                        color: "var(--text-dim)",
                        backgroundColor: "var(--bg)",
                      }}
                      title="Refresh tree for new leaves"
                      aria-label="Refresh tree"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <Link
                      href={
                        myNodeId
                          ? `/games/politician/tree?node=${encodeURIComponent(myNodeId)}`
                          : "/games/politician/tree"
                      }
                      className="rounded-xl py-1.5 px-3 text-xs font-semibold border transition-opacity hover:opacity-85"
                      style={{
                        borderColor: "var(--border-dim)",
                        color: "var(--text)",
                        backgroundColor: "var(--bg)",
                      }}
                    >
                      Expand
                    </Link>
                  </div>
                </div>
              </div>

              {displayedInlineNodes.length > 0 && (
                <CampaignCanopyTree
                  nodes={displayedInlineNodes}
                  focusNodeId={myNodeId}
                  heightClass="h-[240px] sm:h-[280px]"
                  compact={true}
                />
              )}

              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={handleShareWhatsApp}
                    className="rounded-xl py-3 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    style={{ backgroundColor: "var(--terra)", color: "#FAF8F2" }}
                  >
                    <Share2 className="w-4 h-4" />
                    Share to Grow
                  </button>

                  <button
                    type="button"
                    onClick={handleShareX}
                    className="rounded-xl py-3 px-4 text-sm font-semibold border inline-flex items-center justify-center gap-2 cursor-pointer"
                    style={{
                      borderColor: "var(--border-dim)",
                      color: "var(--text)",
                      backgroundColor: "var(--bg)",
                    }}
                  >
                    <Share2 className="w-4 h-4" />
                    Post on X
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyChallengeLink}
                    className="rounded-xl py-3 px-4 text-sm font-semibold border inline-flex items-center justify-center gap-2 cursor-pointer"
                    style={{
                      borderColor: "var(--border-dim)",
                      color: "var(--text)",
                      backgroundColor: "var(--bg)",
                    }}
                  >
                    {copiedLink ? (
                      <Check className="w-4 h-4" style={{ color: "var(--olive)" }} />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {copiedLink ? "Link Copied" : "Copy Link"}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(downloadingFormat)}
                    onClick={() => handleDownloadCard("story")}
                    className="rounded-xl py-2.5 px-4 text-xs font-semibold border inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{
                      borderColor: "rgba(68, 78, 44, 0.3)",
                      color: "var(--olive-text)",
                      backgroundColor: "rgba(68, 78, 44, 0.06)",
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingFormat === "story"
                      ? "Preparing…"
                      : "Share / Save Status Card (9:16)"}
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(downloadingFormat)}
                    onClick={() => handleDownloadCard("landscape")}
                    className="rounded-xl py-2.5 px-4 text-xs font-semibold border inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{
                      borderColor: "rgba(68, 78, 44, 0.3)",
                      color: "var(--olive-text)",
                      backgroundColor: "rgba(68, 78, 44, 0.06)",
                    }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingFormat === "landscape"
                      ? "Preparing…"
                      : "Share / Save Wide Card (X / LinkedIn)"}
                  </button>
                </div>
              </div>
            </div>

            {/* Second-Chance Account Capture (if they skipped Stage 2) */}
            {!isAlreadySignedIn && !xpAlreadyClaimed && (
              <div
                className="rounded-3xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                  borderColor: "rgba(166, 124, 30, 0.35)",
                  backgroundColor: "rgba(166, 124, 30, 0.06)",
                }}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--gold)" }}>
                    <Lock className="w-3.5 h-3.5" />
                    Unclaimed Reward
                  </div>
                  <p className="text-sm font-medium" style={{ color: "var(--text)" }}>
                    Save your match to Fey and claim +100 starter XP
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhase("capture")}
                  className="rounded-xl py-2.5 px-4 text-sm font-semibold shrink-0 cursor-pointer"
                  style={{ backgroundColor: "var(--olive)", color: "#FAF8F2" }}
                >
                  Save Profile
                </button>
              </div>
            )}

            {/* Fey Core Loop Conversion Bridge */}
            <div
              className="rounded-3xl p-5 sm:p-6 surface border space-y-4"
              style={{ borderColor: "var(--border-dim)" }}
            >
              <div className="space-y-1">
                <p
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "var(--olive-text)" }}
                >
                  Next on Fey · 60-Second Articulation Sprint
                </p>
                <h3
                  className="font-serif text-xl"
                  style={{ color: "var(--text)" }}
                >
                  Defend Your Manifesto Out Loud
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                  {activeResult.primary.manifestoPrompt}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDefendManifesto}
                  className="rounded-xl py-3 px-5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  style={{ backgroundColor: "var(--terra)", color: "#FAF8F2" }}
                >
                  <Mic className="w-4 h-4" />
                  Speak for 60s
                </button>

                <Link
                  href="/games"
                  className="rounded-xl py-3 px-5 text-sm font-semibold border"
                  style={{
                    borderColor: "var(--border-dim)",
                    color: "var(--text)",
                  }}
                >
                  Explore The Parlor
                </Link>

                <button
                  type="button"
                  onClick={handleRetake}
                  className="ml-auto text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  style={{ color: "var(--text-dim)" }}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retake
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
