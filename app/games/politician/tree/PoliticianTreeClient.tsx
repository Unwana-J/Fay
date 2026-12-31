"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  GitBranch,
  RefreshCw,
  Share2,
  Sprout,
  Users,
} from "lucide-react";
import CampaignCanopyTree from "@/components/games/CampaignCanopyTree";
import {
  POLITICIAN_MAP,
  POLITICIAN_STORAGE_EVENT,
  type PoliticianId,
} from "@/lib/politician-quiz";
import type { CampaignTreeResponse } from "@/app/api/campaigns/tree/route";

const NODE_ID_KEY = "fey_politician_node_id";

const DEMO_CANOPY_TREE: CampaignTreeResponse = {
  campaignSlug: "politician_2027",
  storageMode: "memory_fallback",
  tableMissing: false,
  focusNodeId: "demo_a",
  nodes: [
    { id: "demo_a", campaign_slug: "politician_2027", parent_id: null, root_id: "demo_a", depth: 0, session_id: "s1", display_name: "Wany", matched_result: "peter-obi", match_pct: 92, created_at: "2026-12-31T10:00:00Z", updated_at: "2026-12-31T10:00:00Z" },
    { id: "demo_b", campaign_slug: "politician_2027", parent_id: "demo_a", root_id: "demo_a", depth: 1, session_id: "s2", display_name: "Tunde", matched_result: "godswill-akpabio", match_pct: 89, created_at: "2026-12-31T10:05:00Z", updated_at: "2026-12-31T10:05:00Z" },
    { id: "demo_c", campaign_slug: "politician_2027", parent_id: "demo_a", root_id: "demo_a", depth: 1, session_id: "s3", display_name: "Ada", matched_result: "ngozi-okonjo-iweala", match_pct: 94, created_at: "2026-12-31T10:08:00Z", updated_at: "2026-12-31T10:08:00Z" },
    { id: "demo_d", campaign_slug: "politician_2027", parent_id: "demo_a", root_id: "demo_a", depth: 1, session_id: "s4", display_name: "Chidi", matched_result: "nyesom-wike", match_pct: 88, created_at: "2026-12-31T10:12:00Z", updated_at: "2026-12-31T10:12:00Z" },
    { id: "demo_e", campaign_slug: "politician_2027", parent_id: "demo_b", root_id: "demo_a", depth: 2, session_id: "s5", display_name: "Zara", matched_result: "dino-melaye", match_pct: 91, created_at: "2026-12-31T10:15:00Z", updated_at: "2026-12-31T10:15:00Z" },
    { id: "demo_f", campaign_slug: "politician_2027", parent_id: "demo_b", root_id: "demo_a", depth: 2, session_id: "s6", display_name: "Kunle", matched_result: "bola-tinubu", match_pct: 87, created_at: "2026-12-31T10:18:00Z", updated_at: "2026-12-31T10:18:00Z" },
    { id: "demo_g", campaign_slug: "politician_2027", parent_id: "demo_b", root_id: "demo_a", depth: 2, session_id: "s7", display_name: "Kemi", matched_result: "goodluck-jonathan", match_pct: 90, created_at: "2026-12-31T10:22:00Z", updated_at: "2026-12-31T10:22:00Z" },
    { id: "demo_h", campaign_slug: "politician_2027", parent_id: "demo_c", root_id: "demo_a", depth: 2, session_id: "s8", display_name: "Emeka", matched_result: "peter-obi", match_pct: 95, created_at: "2026-12-31T10:25:00Z", updated_at: "2026-12-31T10:25:00Z" },
    { id: "demo_i", campaign_slug: "politician_2027", parent_id: "demo_c", root_id: "demo_a", depth: 2, session_id: "s9", display_name: "Sadiq", matched_result: "nasir-el-rufai", match_pct: 89, created_at: "2026-12-31T10:28:00Z", updated_at: "2026-12-31T10:28:00Z" },
    { id: "demo_j", campaign_slug: "politician_2027", parent_id: "demo_d", root_id: "demo_a", depth: 2, session_id: "s10", display_name: "Bola", matched_result: "olusegun-obasanjo", match_pct: 86, created_at: "2026-12-31T10:31:00Z", updated_at: "2026-12-31T10:31:00Z" },
    { id: "demo_k", campaign_slug: "politician_2027", parent_id: "demo_e", root_id: "demo_a", depth: 3, session_id: "s11", display_name: "Femi", matched_result: "atiku-abubakar", match_pct: 88, created_at: "2026-12-31T10:35:00Z", updated_at: "2026-12-31T10:35:00Z" },
    { id: "demo_l", campaign_slug: "politician_2027", parent_id: "demo_e", root_id: "demo_a", depth: 3, session_id: "s12", display_name: "Ngozi", matched_result: "peter-obi", match_pct: 91, created_at: "2026-12-31T10:40:00Z", updated_at: "2026-12-31T10:40:00Z" },
    { id: "demo_m", campaign_slug: "politician_2027", parent_id: "demo_e", root_id: "demo_a", depth: 3, session_id: "s13", display_name: "Tobi", matched_result: "dino-melaye", match_pct: 93, created_at: "2026-12-31T10:42:00Z", updated_at: "2026-12-31T10:42:00Z" },
    { id: "demo_n", campaign_slug: "politician_2027", parent_id: "demo_h", root_id: "demo_a", depth: 3, session_id: "s14", display_name: "Amaka", matched_result: "godswill-akpabio", match_pct: 90, created_at: "2026-12-31T10:45:00Z", updated_at: "2026-12-31T10:45:00Z" },
    { id: "demo_o", campaign_slug: "politician_2027", parent_id: "demo_h", root_id: "demo_a", depth: 3, session_id: "s15", display_name: "Dami", matched_result: "goodluck-jonathan", match_pct: 87, created_at: "2026-12-31T10:48:00Z", updated_at: "2026-12-31T10:48:00Z" },
    { id: "demo_p", campaign_slug: "politician_2027", parent_id: "demo_j", root_id: "demo_a", depth: 3, session_id: "s16", display_name: "Uche", matched_result: "nyesom-wike", match_pct: 92, created_at: "2026-12-31T10:50:00Z", updated_at: "2026-12-31T10:50:00Z" },
  ],
  branchStats: {
    totalInTree: 16,
    descendantCount: 15,
    maxDepth: 3,
    dominantResult: "peter-obi",
    dominantPct: 19,
    ancestorTrail: [{ id: "demo_a", display_name: "Wany", matched_result: "peter-obi" }],
  },
  topSeeders: [
    { id: "demo_a", display_name: "Wany", matched_result: "peter-obi", descendantCount: 15, maxDepth: 3 },
    { id: "demo_b", display_name: "Tunde", matched_result: "godswill-akpabio", descendantCount: 6, maxDepth: 2 },
    { id: "demo_c", display_name: "Ada", matched_result: "ngozi-okonjo-iweala", descendantCount: 4, maxDepth: 2 },
    { id: "demo_e", display_name: "Zara", matched_result: "dino-melaye", descendantCount: 3, maxDepth: 1 },
  ],
};

function subscribeStorage(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(POLITICIAN_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(POLITICIAN_STORAGE_EVENT, callback);
  };
}

function getMyNodeIdSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(NODE_ID_KEY);
  } catch {
    return null;
  }
}

export default function PoliticianTreeClient() {
  const searchParams = useSearchParams();
  const urlNodeId = searchParams.get("node");
  const isDemo = searchParams.get("demo") === "1";
  const myNodeId = useSyncExternalStore(
    subscribeStorage,
    getMyNodeIdSnapshot,
    () => null
  );

  const initialFocus = urlNodeId || myNodeId || null;
  const [viewMode, setViewMode] = useState<"branch" | "global">(
    initialFocus ? "branch" : "global"
  );
  const [activeNodeId, setActiveNodeId] = useState<string | null>(initialFocus);
  const [data, setData] = useState<CampaignTreeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [expandedLineage, setExpandedLineage] = useState<boolean>(false);

  const queryNodeId = viewMode === "branch" ? activeNodeId || myNodeId : null;

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    const params = new URLSearchParams({ campaign: "politician_2027" });
    if (queryNodeId) params.set("node", queryNodeId);

    fetch(`/api/campaigns/tree?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (cancelled) return;
        if (res.ok && json?.success) {
          setData(json.tree as CampaignTreeResponse);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isDemo, queryNodeId, refreshTick]);

  const effectiveData = isDemo ? DEMO_CANOPY_TREE : data;
  const effectiveLoading = isDemo ? false : loading;

  function handleRefresh() {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }

  function getBranchShareUrl(): string {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://fey.lokinlabs.com.ng";
    const id = activeNodeId || myNodeId;
    return id
      ? `${origin}/p/${encodeURIComponent(id)}`
      : `${origin}/games/politician`;
  }

  async function handleCopyBranchLink() {
    try {
      await navigator.clipboard.writeText(getBranchShareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard failures
    }
  }

  function handleShareWhatsApp() {
    const url = getBranchShareUrl();
    const count = data?.branchStats.descendantCount ?? 0;
    const text =
      count > 0
        ? `My Fey Constituency Tree already has ${count + 1} leaves! Take the 12-question "Which Nigerian Politician Are You?" test to sprout your leaf on my branch:\n${url}`
        : `Add your leaf to my Fey Constituency Tree! Take the 12-question "Which Nigerian Politician Are You?" test:\n${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  const dominantPol =
    effectiveData?.branchStats.dominantResult &&
    effectiveData.branchStats.dominantResult in POLITICIAN_MAP
      ? POLITICIAN_MAP[effectiveData.branchStats.dominantResult as PoliticianId]
      : null;

  // In "Your Tree" mode, scope strictly to the focused player's own leaf + descendants
  const displayedNodes = useMemo(() => {
    const raw = effectiveData?.nodes ?? [];
    const targetId = effectiveData?.focusNodeId ?? myNodeId;
    if (viewMode === "global" || !targetId) return raw;
    const byId = new Map(raw.map((n) => [n.id, n]));
    if (!byId.has(targetId)) return raw;
    const childrenMap = new Map<string, typeof raw>();
    for (const n of raw) {
      if (n.parent_id) {
        const list = childrenMap.get(n.parent_id) ?? [];
        list.push(n);
        childrenMap.set(n.parent_id, list);
      }
    }
    const out: typeof raw = [];
    const seen = new Set<string>([targetId]);
    const queue = [byId.get(targetId)!];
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
  }, [effectiveData, viewMode, myNodeId]);

  return (
    <div className="min-h-dvh px-4 py-6 sm:px-8 sm:py-10 max-w-5xl mx-auto space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/games/politician"
          className="inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-75"
          style={{ color: "var(--text-dim)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Your Card
        </Link>

        <div className="flex items-center gap-2">
          {(myNodeId || urlNodeId) && (
            <div
              className="inline-flex rounded-xl p-1 border"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg)",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setViewMode("branch");
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    viewMode === "branch" ? "var(--olive)" : "transparent",
                  color: viewMode === "branch" ? "#FAF8F2" : "var(--text-dim)",
                }}
              >
                Your Tree
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setViewMode("global");
                }}
                className="px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                style={{
                  backgroundColor:
                    viewMode === "global" ? "var(--olive)" : "transparent",
                  color: viewMode === "global" ? "#FAF8F2" : "var(--text-dim)",
                }}
              >
                General Tree
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={effectiveLoading}
            className="p-2 rounded-xl border cursor-pointer disabled:opacity-50"
            style={{
              borderColor: "var(--border-dim)",
              color: "var(--text-dim)",
            }}
            title="Refresh canopy"
          >
            <RefreshCw className={`w-4 h-4 ${effectiveLoading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Sprout className="w-4 h-4" style={{ color: "var(--olive)" }} />
            <span
              className="text-xs font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--olive-text)" }}
            >
              Living Share Tree · Every Leaf Is a Match
            </span>
          </div>
          <h1
            className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.02em]"
            style={{ color: "var(--text)" }}
          >
            The Constituency Canopy
          </h1>
          <p className="text-sm max-w-2xl" style={{ color: "var(--text-dim)" }}>
            When you share your link, every friend who plays blooms as a new
            leaf tinted by their matched politician—and their friends branch off
            from them.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: "var(--terra)", color: "#FAF8F2" }}
          >
            <Share2 className="w-3.5 h-3.5" />
            Grow Your Branch
          </button>
          <button
            type="button"
            onClick={handleCopyBranchLink}
            className="px-3.5 py-2.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              borderColor: "var(--border-dim)",
              color: "var(--text)",
              backgroundColor: "var(--bg)",
            }}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5" style={{ color: "var(--olive)" }} />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? "Copied" : "Copy Link"}
          </button>
        </div>
      </div>

      {/* Ancestor Lineage Pill */}
      {effectiveData && effectiveData.branchStats.ancestorTrail.length > 1 && (
        <div
          className="rounded-2xl px-4 py-3 border flex items-center gap-2 flex-wrap text-xs"
          style={{
            borderColor: "var(--border-dim)",
            backgroundColor: "var(--bg)",
          }}
        >
          <GitBranch
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: "var(--olive)" }}
          />
          <span style={{ color: "var(--text-dim)" }}>Lineage:</span>
          {effectiveData.branchStats.ancestorTrail.length > 4 &&
          !expandedLineage ? (
            <>
              <strong style={{ color: "var(--text)" }}>
                {effectiveData.branchStats.ancestorTrail[0].display_name}
              </strong>
              <span style={{ color: "var(--text-dim)" }}>→</span>
              <button
                type="button"
                onClick={() => setExpandedLineage(true)}
                className="underline font-medium cursor-pointer"
                style={{ color: "var(--olive-text)" }}
              >
                +{effectiveData.branchStats.ancestorTrail.length - 3} more
              </button>
              <span style={{ color: "var(--text-dim)" }}>→</span>
              <strong style={{ color: "var(--text)" }}>
                {
                  effectiveData.branchStats.ancestorTrail[
                    effectiveData.branchStats.ancestorTrail.length - 2
                  ].display_name
                }
              </strong>
              <span style={{ color: "var(--text-dim)" }}>→</span>
              <strong style={{ color: "var(--text)" }}>
                {
                  effectiveData.branchStats.ancestorTrail[
                    effectiveData.branchStats.ancestorTrail.length - 1
                  ].display_name
                }
              </strong>
            </>
          ) : (
            effectiveData.branchStats.ancestorTrail.map((step, i) => (
              <span key={step.id} className="inline-flex items-center gap-1.5">
                <strong style={{ color: "var(--text)" }}>
                  {step.display_name}
                </strong>
                {i < effectiveData.branchStats.ancestorTrail.length - 1 && (
                  <span style={{ color: "var(--text-dim)" }}>→</span>
                )}
              </span>
            ))
          )}
        </div>
      )}

      {/* Branch Stats Strip */}
      {effectiveData && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            className="rounded-2xl p-4 surface border"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
              {viewMode === "branch" ? "Leaves in Your Tree" : "Visible Leaves"}
            </p>
            <p
              className="font-serif text-2xl tabular-nums"
              style={{ color: "var(--text)" }}
            >
              {effectiveData.branchStats.totalInTree}
            </p>
          </div>

          <div
            className="rounded-2xl p-4 surface border"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
              {viewMode === "branch" ? "Sprouted From You" : "Branch Links"}
            </p>
            <p
              className="font-serif text-2xl tabular-nums"
              style={{ color: "var(--terra)" }}
            >
              {effectiveData.branchStats.descendantCount}
            </p>
          </div>

          <div
            className="rounded-2xl p-4 surface border"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
              Generations Deep
            </p>
            <p
              className="font-serif text-2xl tabular-nums"
              style={{ color: "var(--olive-text)" }}
            >
              {effectiveData.branchStats.maxDepth + 1}
            </p>
          </div>

          <div
            className="rounded-2xl p-4 surface border"
            style={{ borderColor: "var(--border-dim)" }}
          >
            <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
              Dominant Color
            </p>
            <p
              className="font-serif text-lg truncate"
              style={{ color: dominantPol?.accentColor ?? "var(--text)" }}
            >
              {dominantPol
                ? `${dominantPol.shortName} (${effectiveData.branchStats.dominantPct}%)`
                : "—"}
            </p>
          </div>
        </div>
      )}

      {/* Botanical SVG Tree */}
      <CampaignCanopyTree
        nodes={displayedNodes}
        focusNodeId={effectiveData?.focusNodeId ?? myNodeId}
      />

      {/* Top Seeders Leaderboard */}
      {effectiveData && effectiveData.topSeeders.length > 0 && (
        <div
          className="rounded-3xl p-5 sm:p-6 surface border space-y-4"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4" style={{ color: "var(--gold)" }} />
            <h2
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--olive-text)" }}
            >
              Biggest Growing Branches
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {effectiveData.topSeeders.map((seeder, idx) => {
              const pol =
                seeder.matched_result in POLITICIAN_MAP
                  ? POLITICIAN_MAP[seeder.matched_result as PoliticianId]
                  : null;
              return (
                <button
                  key={seeder.id}
                  type="button"
                  onClick={() => {
                    setLoading(true);
                    setActiveNodeId(seeder.id);
                    setViewMode("branch");
                  }}
                  className="text-left rounded-2xl p-3.5 border transition-colors hover:border-[var(--olive)] cursor-pointer flex items-center gap-3"
                  style={{
                    borderColor: "var(--border-dim)",
                    backgroundColor: "var(--bg)",
                  }}
                >
                  <div
                    className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-serif text-xs font-bold"
                    style={{
                      backgroundColor: pol?.accentColor ?? "#444E2C",
                      color: "#FAF8F2",
                    }}
                  >
                    {pol?.initials ?? `#${idx + 1}`}
                  </div>
                  <div className="min-w-0">
                    <p
                      className="text-sm font-semibold truncate"
                      style={{ color: "var(--text)" }}
                    >
                      {seeder.display_name}
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                      {seeder.descendantCount} leaves · {seeder.maxDepth + 1} gen
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
