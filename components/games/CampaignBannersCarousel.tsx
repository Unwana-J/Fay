"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Landmark, Megaphone } from "lucide-react";
import {
  CAMPAIGNS_REGISTRY,
  type CampaignDefinition,
} from "@/lib/campaigns-registry";
import type { FeatureFlags } from "@/lib/feature-flags";
import { useAppStore } from "@/store/useAppStore";
import {
  POLITICIAN_LAST_RESULT_KEY,
  POLITICIAN_MAP,
  POLITICIAN_STORAGE_EVENT,
  parseSavedPoliticianRecord,
  type PoliticianId,
} from "@/lib/politician-quiz";

interface CampaignBannersCarouselProps {
  features?: Partial<FeatureFlags>;
}

function subscribePoliticianResult(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(POLITICIAN_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(POLITICIAN_STORAGE_EVENT, callback);
  };
}

function getPoliticianResultRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(POLITICIAN_LAST_RESULT_KEY);
  } catch {
    return null;
  }
}

export default function CampaignBannersCarousel({
  features,
}: CampaignBannersCarouselProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const authUserId = useAppStore((s) => s.authUserId);
  const syncedUserRef = useRef<string | null>(null);

  const savedPoliticianRaw = useSyncExternalStore(
    subscribePoliticianResult,
    getPoliticianResultRaw,
    () => null
  );
  const savedPolitician = useMemo(
    () => parseSavedPoliticianRecord(savedPoliticianRaw),
    [savedPoliticianRaw]
  );

  // Cross-device sync: if the user is signed in and played on another device,
  // hydrate their saved match & tree node ID automatically from Supabase.
  useEffect(() => {
    if (!authUserId || savedPolitician || syncedUserRef.current === authUserId) {
      return;
    }
    syncedUserRef.current = authUserId;
    fetch(
      `/api/campaigns/tree?campaign=politician_2027&userId=${encodeURIComponent(authUserId)}`,
      { cache: "no-store" }
    )
      .then(async (res) => {
        const json = await res.json();
        const node = json?.tree?.userNode;
        if (!res.ok || !node?.id) return;

        window.localStorage.setItem("fey_politician_node_id", node.id);
        window.localStorage.setItem("fey_politician_unlocked", "1");

        if (node.result_payload && typeof node.result_payload === "object") {
          window.localStorage.setItem(
            POLITICIAN_LAST_RESULT_KEY,
            JSON.stringify(node.result_payload)
          );
          window.dispatchEvent(new Event(POLITICIAN_STORAGE_EVENT));
        } else if (
          typeof node.matched_result === "string" &&
          node.matched_result in POLITICIAN_MAP
        ) {
          const primary = POLITICIAN_MAP[node.matched_result as PoliticianId];
          const fallbackRecord = {
            playerName: node.display_name || "Scholar",
            result: {
              primary,
              matchPct: node.match_pct || 88,
              runningMate: primary,
              runningMatePct: Math.max(65, (node.match_pct || 88) - 8),
              traits: primary.traits,
              topTraits: ["strategy", "diplomacy", "frugality"],
            },
            fastCount: 0,
            timedMode: true,
          };
          window.localStorage.setItem(
            POLITICIAN_LAST_RESULT_KEY,
            JSON.stringify(fallbackRecord)
          );
          window.dispatchEvent(new Event(POLITICIAN_STORAGE_EVENT));
        }
      })
      .catch(() => {});
  }, [authUserId, savedPolitician]);

  const activeCampaigns = useMemo<CampaignDefinition[]>(() => {
    return CAMPAIGNS_REGISTRY.filter((camp) => {
      if (camp.status !== "active") return false;
      if (camp.featureFlagKey) {
        return features?.[camp.featureFlagKey] ?? true;
      }
      return true;
    });
  }, [features]);

  if (activeCampaigns.length === 0) return null;

  const hasMultiple = activeCampaigns.length > 1;

  function scrollToSlide(index: number) {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(activeCampaigns.length - 1, index));
    el.scrollTo({
      left: clamped * el.clientWidth,
      behavior: "smooth",
    });
    setActiveIndex(clamped);
  }

  function handleScroll() {
    const el = scrollRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIndex) {
      setActiveIndex(Math.max(0, Math.min(activeCampaigns.length - 1, idx)));
    }
  }

  function renderSlide(camp: CampaignDefinition) {
    const isPolitician = camp.slug === "politician_2027";

    if (isPolitician && savedPolitician) {
      return (
        <div
          className="rounded-3xl p-5 sm:p-6 surface border shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 h-full"
          style={{
            borderColor: "rgba(122, 28, 46, 0.28)",
            backgroundColor: "rgba(122, 28, 46, 0.04)",
          }}
        >
          <div className="min-w-0 flex-1 flex items-center gap-3.5 sm:gap-4">
            <div
              className="w-12 h-12 rounded-full shrink-0 flex items-center justify-center font-serif font-bold text-base border-2"
              style={{
                backgroundColor: savedPolitician.result.primary.accentColor,
                borderColor: "rgba(250, 248, 242, 0.7)",
                color: "#FAF8F2",
              }}
            >
              {savedPolitician.result.primary.initials}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Landmark
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: "var(--terra)" }}
                />
                <span
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: "var(--terra)" }}
                >
                  Your Last Match · {savedPolitician.result.matchPct}%
                </span>
              </div>
              <h2
                className="font-serif text-lg sm:text-xl font-normal leading-snug"
                style={{ color: "var(--text)" }}
              >
                {savedPolitician.result.primary.name}
              </h2>
              <p
                className="text-xs leading-relaxed"
                style={{ color: "var(--text-dim)" }}
              >
                {savedPolitician.result.primary.archetype} · Running Mate:{" "}
                {savedPolitician.result.runningMate.shortName}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
            <Link
              href={`${camp.route}?retake=1`}
              className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border text-center transition-opacity hover:opacity-85"
              style={{
                borderColor: "var(--border-dim)",
                color: "var(--text)",
                backgroundColor: "var(--bg)",
              }}
            >
              Retake
            </Link>
            <Link
              href={camp.route}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-center transition-opacity hover:opacity-90"
              style={{
                backgroundColor: "var(--terra)",
                color: "#ffffff",
              }}
            >
              View Details
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div
        className="rounded-3xl p-5 sm:p-6 surface border shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 h-full"
        style={{
          borderColor: "rgba(122, 28, 46, 0.28)",
          backgroundColor: "rgba(122, 28, 46, 0.04)",
        }}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {isPolitician ? (
              <Landmark
                className="w-4 h-4 shrink-0"
                style={{ color: "var(--terra)" }}
              />
            ) : (
              <Megaphone
                className="w-4 h-4 shrink-0"
                style={{ color: "var(--terra)" }}
              />
            )}
            <span
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--terra)" }}
            >
              {isPolitician
                ? "Limited-Time Special · 12 Scenarios · 90s"
                : `Limited-Time Special · ${camp.windowLabel}`}
            </span>
          </div>
          <h2
            className="font-serif text-lg sm:text-xl font-normal"
            style={{ color: "var(--text)" }}
          >
            {camp.name}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-dim)" }}>
            {isPolitician
              ? "From ₦18,500 Bolt surges to VI group dinner bills — discover your Electoral Match, Running Mate, and Coalition score with friends."
              : camp.subtitle}
          </p>
        </div>

        <Link
          href={camp.route}
          className="w-full sm:w-auto text-center px-4 py-2.5 rounded-xl text-xs font-semibold shrink-0 transition-opacity hover:opacity-90"
          style={{
            backgroundColor: "var(--terra)",
            color: "#ffffff",
          }}
        >
          {isPolitician ? "Take the Test" : "Play Now"}
        </Link>
      </div>
    );
  }

  return (
    <div className="mb-8 space-y-2.5">
      <div
        ref={scrollRef}
        onScroll={hasMultiple ? handleScroll : undefined}
        className={
          hasMultiple
            ? "flex overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden touch-pan-x"
            : ""
        }
      >
        {activeCampaigns.map((camp) => (
          <div
            key={camp.slug}
            className={hasMultiple ? "w-full shrink-0 snap-center" : "w-full"}
          >
            {renderSlide(camp)}
          </div>
        ))}
      </div>

      {hasMultiple && (
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            {activeCampaigns.map((camp, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={camp.slug}
                  type="button"
                  aria-label={`View campaign ${idx + 1}: ${camp.name}`}
                  onClick={() => scrollToSlide(idx)}
                  className="h-1.5 rounded-full transition-all cursor-pointer"
                  style={{
                    width: isCurrent ? "20px" : "6px",
                    backgroundColor: isCurrent
                      ? "var(--terra)"
                      : "rgba(68, 78, 44, 0.25)",
                  }}
                />
              );
            })}
            <span
              className="ml-1.5 text-[11px] font-mono tabular-nums"
              style={{ color: "var(--text-dim)" }}
            >
              {activeIndex + 1}/{activeCampaigns.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous campaign"
              disabled={activeIndex === 0}
              onClick={() => scrollToSlide(activeIndex - 1)}
              className="p-1.5 rounded-lg border transition-opacity disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: "var(--border-dim)",
                color: "var(--text)",
                backgroundColor: "var(--bg)",
              }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next campaign"
              disabled={activeIndex === activeCampaigns.length - 1}
              onClick={() => scrollToSlide(activeIndex + 1)}
              className="p-1.5 rounded-lg border transition-opacity disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: "var(--border-dim)",
                color: "var(--text)",
                backgroundColor: "var(--bg)",
              }}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
