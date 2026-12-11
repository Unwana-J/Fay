"use client";

import React, { useMemo, useState } from "react";
import { Archive, CheckCircle2, ChevronDown, ChevronUp, Lock, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export type DropFilterState = "active" | "completed" | "locked";

interface DropsBrowserProps {
  totalDrops: number;
  getDropState: (dropNumber: number) => DropFilterState;
  renderDropCard: (dropNumber: number) => React.ReactNode;
  /** Threshold above which Focus Window + Archive + Filter Tabs activate (default: 6). */
  collapseThreshold?: number;
}

type TabKey = "focus" | "active" | "completed" | "locked";

const PAGE_SIZE = 12;

export default function DropsBrowser({
  totalDrops,
  getDropState,
  renderDropCard,
  collapseThreshold = 6,
}: DropsBrowserProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("focus");
  const [archiveExpanded, setArchiveExpanded] = useState(false);
  const [archiveVisibleCount, setArchiveVisibleCount] = useState(PAGE_SIZE);
  const [tabVisibleCount, setTabVisibleCount] = useState(PAGE_SIZE);

  const buckets = useMemo(() => {
    const active: number[] = [];
    const completed: number[] = [];
    const locked: number[] = [];

    for (let d = 1; d <= totalDrops; d++) {
      const state = getDropState(d);
      if (state === "active") active.push(d);
      else if (state === "completed") completed.push(d);
      else locked.push(d);
    }

    return { active, completed, locked };
  }, [totalDrops, getDropState]);

  // For compact leagues (<= threshold), render the full grid directly with zero extra chrome.
  if (totalDrops <= collapseThreshold) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {Array.from({ length: totalDrops }, (_, i) => i + 1).map((dropNum) => (
          <React.Fragment key={dropNum}>{renderDropCard(dropNum)}</React.Fragment>
        ))}
      </div>
    );
  }

  // Compute the smart Focus Window:
  // - All active drops (capped at 6 in focus view)
  // - Up to 2 most recently completed drops (for immediate context)
  // - Up to 2 next upcoming locked drops (so hosts can unlock & players see what's next)
  const recentCompleted = buckets.completed.slice(-2);
  const archivedCompleted = buckets.completed.slice(0, Math.max(0, buckets.completed.length - recentCompleted.length));
  const focusActive = buckets.active.slice(0, 6);
  const focusUpcoming = buckets.locked.slice(0, 2);
  const remainingLockedCount = Math.max(0, buckets.locked.length - focusUpcoming.length);

  const focusDropNumbers = Array.from(
    new Set([...recentCompleted, ...focusActive, ...focusUpcoming])
  ).sort((a, b) => a - b);

  // Format concise range label for the collapsed archive (e.g. "Drops 1–34")
  const archiveRangeLabel =
    archivedCompleted.length === 1
      ? `Drop ${archivedCompleted[0]}`
      : archivedCompleted.length > 1
      ? `Drops ${archivedCompleted[0]}–${archivedCompleted[archivedCompleted.length - 1]}`
      : "";

  const handleTabChange = (next: TabKey) => {
    setActiveTab(next);
    setTabVisibleCount(PAGE_SIZE);
  };

  const tabItems =
    activeTab === "active"
      ? buckets.active
      : activeTab === "completed"
      ? [...buckets.completed].reverse()
      : activeTab === "locked"
      ? buckets.locked
      : [];

  return (
    <div className="space-y-4">
      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => handleTabChange("focus")}
          className={cn(
            "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer",
            activeTab === "focus"
              ? "bg-[var(--olive)] text-white border-[var(--olive)]"
              : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
          )}
        >
          Focus
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("active")}
          className={cn(
            "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
            activeTab === "active"
              ? "bg-[var(--terra)] text-white border-[var(--terra)]"
              : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
          )}
        >
          <Zap size={12} />
          <span>Active ({buckets.active.length})</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("completed")}
          className={cn(
            "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
            activeTab === "completed"
              ? "bg-[var(--olive)] text-white border-[var(--olive)]"
              : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
          )}
        >
          <CheckCircle2 size={12} />
          <span>Completed ({buckets.completed.length})</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("locked")}
          className={cn(
            "px-3 py-1.5 rounded-xl text-xs font-space font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
            activeTab === "locked"
              ? "bg-[var(--olive)] text-white border-[var(--olive)]"
              : "bg-[var(--bg-input)] text-[var(--text-dim)] border-[var(--border-dim)] hover:text-[var(--text)]"
          )}
        >
          <Lock size={12} />
          <span>Locked ({buckets.locked.length})</span>
        </button>
      </div>

      {/* Focus View */}
      {activeTab === "focus" ? (
        <div className="space-y-4">
          {/* Collapsible Completed Archive */}
          {archivedCompleted.length > 0 && (
            <div
              className="rounded-2xl border overflow-hidden"
              style={{
                borderColor: "var(--border-dim)",
                backgroundColor: "var(--bg-input)",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setArchiveExpanded((prev) => !prev);
                  setArchiveVisibleCount(PAGE_SIZE);
                }}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--bg-card)]/60 transition-colors"
                aria-expanded={archiveExpanded}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Archive size={14} className="text-[var(--olive)] shrink-0" />
                  <span className="text-xs font-space font-bold text-[var(--text)] truncate">
                    Completed Archive ({archiveRangeLabel})
                  </span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--olive)]/12 text-[var(--olive)] border border-[var(--olive)]/20 shrink-0">
                    {archivedCompleted.length}
                  </span>
                </div>
                <span className="text-[11px] font-mono font-bold text-[var(--text-dim)] inline-flex items-center gap-1 shrink-0">
                  <span>{archiveExpanded ? "Hide" : "Show"}</span>
                  {archiveExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </span>
              </button>

              {archiveExpanded && (
                <div
                  className="p-3.5 border-t space-y-3 bg-[var(--bg-card)]/40"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {archivedCompleted
                      .slice()
                      .reverse()
                      .slice(0, archiveVisibleCount)
                      .map((dropNum) => (
                        <React.Fragment key={dropNum}>{renderDropCard(dropNum)}</React.Fragment>
                      ))}
                  </div>
                  {archivedCompleted.length > archiveVisibleCount && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setArchiveVisibleCount((c) => c + PAGE_SIZE)}
                        className="px-4 py-1.5 rounded-xl text-xs font-space font-bold border border-[var(--border-dim)] bg-[var(--bg-card)] hover:border-[var(--olive)] text-[var(--text)] transition-colors cursor-pointer"
                      >
                        Show More ({archivedCompleted.length - archiveVisibleCount} remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Active Focus Window Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {focusDropNumbers.map((dropNum) => (
              <React.Fragment key={dropNum}>{renderDropCard(dropNum)}</React.Fragment>
            ))}
          </div>

          {/* Remaining Locked Summary */}
          {remainingLockedCount > 0 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => handleTabChange("locked")}
                className="px-4 py-2 rounded-xl text-xs font-space font-bold border border-[var(--border-dim)] bg-[var(--bg-input)] hover:border-[var(--olive)] text-[var(--text-dim)] hover:text-[var(--text)] transition-colors cursor-pointer inline-flex items-center gap-1.5"
              >
                <Lock size={12} />
                <span>View {remainingLockedCount} More Locked {remainingLockedCount === 1 ? "Drop" : "Drops"}</span>
              </button>
            </div>
          )}
        </div>
      ) : tabItems.length === 0 ? (
        <div
          className="py-8 px-4 text-center rounded-2xl border text-xs text-[var(--text-dim)]"
          style={{ borderColor: "var(--border-dim)", backgroundColor: "var(--bg-input)" }}
        >
          {activeTab === "active"
            ? "No active drops right now."
            : activeTab === "completed"
            ? "No completed drops yet."
            : "No locked drops remaining."}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {tabItems.slice(0, tabVisibleCount).map((dropNum) => (
              <React.Fragment key={dropNum}>{renderDropCard(dropNum)}</React.Fragment>
            ))}
          </div>
          {tabItems.length > tabVisibleCount && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setTabVisibleCount((c) => c + PAGE_SIZE)}
                className="px-4 py-2 rounded-xl text-xs font-space font-bold border border-[var(--border-dim)] bg-[var(--bg-input)] hover:border-[var(--olive)] text-[var(--text)] transition-colors cursor-pointer"
              >
                Show More ({tabItems.length - tabVisibleCount} remaining)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
