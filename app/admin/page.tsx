"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  Search,
  CheckCircle2,
  Ban,
  RefreshCw,
  Mail,
  ArrowLeft,
  Copy,
  Check,
  Sliders,
  Globe,
  RotateCcw,
  Eye,
  EyeOff,
  Menu,
  MessageSquare,
} from "lucide-react";
import AnswerContestsAdminPanel from "@/components/trivia/AnswerContestsAdminPanel";
import AdminOverviewTab, { type OverviewApiPayload } from "@/components/admin/AdminOverviewTab";
import AdminCampaignsTab from "@/components/admin/AdminCampaignsTab";
import AdminScholarsTab from "@/components/admin/AdminScholarsTab";
import AdminNotificationsTab from "@/components/admin/AdminNotificationsTab";
import AdminSidebar, { ADMIN_TAB_META, type AdminTab } from "@/components/admin/AdminSidebar";
import BanScholarDialog from "@/components/admin/BanScholarDialog";
import FeatureControlsPanel from "@/components/admin/FeatureControlsPanel";
import FeyLogo from "@/components/ui/FeyLogo";
import { useAppStore } from "@/store/useAppStore";
import { useFeatureStore } from "@/store/useFeatureStore";
import { DEFAULT_FEATURE_FLAGS, FEATURE_DEFINITIONS, type FeatureFlags } from "@/lib/feature-flags";
import type { FeedbackItem, IncidentReportItem, AdminUserItem } from "@/lib/admin-data";
import type { AdminRange } from "@/lib/admin-engagement";

export default function AdminPage() {
  const currentProfile = useAppStore((s) => s.profile);
  const updateProfile = useAppStore((s) => s.updateProfile);

  const {
    features,
    storageStatus: featureStorageStatus,
    setFeature,
    resetAllFeatures,
    fetchAdminFeatures: fetchFeatureFlags,
  } = useFeatureStore();
  const [featureUpdatingKey, setFeatureUpdatingKey] = useState<string | null>(null);
  const [featureToast, setFeatureToast] = useState<{ message: string; type: "success" | "info" | "error" } | null>(null);

  // Server-backed session auth
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState("");

  // Navigation, mobile drawer & range
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [range, setRange] = useState<AdminRange>("all");
  const [pendingContests, setPendingContests] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  // Data states
  const [loading, setLoading] = useState(false);
  const [overviewData, setOverviewData] = useState<OverviewApiPayload | null>(null);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [incidentList, setIncidentList] = useState<IncidentReportItem[]>([]);
  const [userList, setUserList] = useState<AdminUserItem[]>([]);

  // Filtering & search
  const [feedbackFilter, setFeedbackFilter] = useState<"all" | "promoters" | "detractors">("all");
  const [feedbackSearch, setFeedbackSearch] = useState("");
  const [incidentFilter, setIncidentFilter] = useState<"all" | "pending" | "investigating" | "resolved">("all");

  // Ban Modal state
  const [selectedUserToBan, setSelectedUserToBan] = useState<AdminUserItem | null>(null);
  const [banReasonInput, setBanReasonInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  // Verify existing server session cookie on mount
  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/session", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!cancelled) {
          setIsAuthenticated(Boolean(data?.authenticated));
        }
      })
      .catch(() => {
        if (!cancelled) setIsAuthenticated(false);
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [refreshTick, setRefreshTick] = useState(0);

  const fetchData = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    Promise.all([
      fetch(`/api/admin/overview?range=${range}`, { cache: "no-store" }),
      fetchFeatureFlags(),
    ])
      .then(async ([overviewRes]) => {
        if (cancelled) return;
        if (overviewRes.status === 401) {
          setIsAuthenticated(false);
          return;
        }
        if (overviewRes.ok) {
          const o = await overviewRes.json();
          if (!cancelled && o.success && o.data) {
            setOverviewData(o.data);
            setLastSyncedAt(new Date());
            const hasFeedback = Array.isArray(o.data.feedbackList);
            const hasIncidents = Array.isArray(o.data.incidentList);
            const hasUsers = Array.isArray(o.data.userList);

            if (hasFeedback) setFeedbackList(o.data.feedbackList);
            if (hasIncidents) setIncidentList(o.data.incidentList);
            if (hasUsers) setUserList(o.data.userList);
            if (typeof o.data.contests?.pending === "number") {
              setPendingContests(o.data.contests.pending);
            }

            // Fallback to dedicated endpoints if a cached/skewed overview response omitted full lists
            const fallbacks: Promise<void>[] = [];
            if (!hasFeedback) {
              fallbacks.push(
                fetch("/api/feedback", { cache: "no-store" })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((f) => {
                    if (!cancelled && f?.success && Array.isArray(f.items)) {
                      setFeedbackList(f.items);
                    }
                  })
                  .catch(() => {})
              );
            }
            if (!hasIncidents) {
              fallbacks.push(
                fetch("/api/safety/report", { cache: "no-store" })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((s) => {
                    if (!cancelled && s?.success && Array.isArray(s.incidents)) {
                      setIncidentList(s.incidents);
                    }
                  })
                  .catch(() => {})
              );
            }
            if (!hasUsers) {
              fallbacks.push(
                fetch("/api/admin/users", { cache: "no-store" })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((u) => {
                    if (!cancelled && u?.success && Array.isArray(u.users)) {
                      setUserList(u.users);
                    }
                  })
                  .catch(() => {})
              );
            }
            if (fallbacks.length > 0) {
              await Promise.all(fallbacks);
            }
          }
        }
      })
      .catch((err) => {
        console.error("Admin fetch error:", err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, range, refreshTick, fetchFeatureFlags]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || authSubmitting) return;
    setAuthSubmitting(true);
    setAuthError("");
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.authenticated) {
        setIsAuthenticated(true);
        setPasscode("");
        setShowPasscode(false);
      } else {
        setAuthError(data.error || "Invalid administrative passcode.");
      }
    } catch {
      setAuthError("Unable to reach authentication service.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
    setIsAuthenticated(false);
  };

  const handleToggleFeature = async (key: keyof FeatureFlags, currentValue: boolean) => {
    setFeatureUpdatingKey(key);
    const nextVal = !currentValue;
    const ok = await setFeature(key, nextVal);
    setFeatureUpdatingKey(null);

    if (ok) {
      const def = FEATURE_DEFINITIONS.find((f) => f.key === key);
      const label = def?.name || key;
      setFeatureToast({
        message: `${label} is now ${nextVal ? "active on the platform" : "hidden from users"}.`,
        type: "success",
      });
      setTimeout(() => setFeatureToast(null), 4000);
    } else {
      const errMsg = useFeatureStore.getState().error;
      setFeatureToast({
        message: errMsg || "Could not save feature flag to Supabase. Change was reverted.",
        type: "error",
      });
    }
  };

  const handleResetFeatures = async () => {
    if (!confirm("Reset all platform feature flags to system defaults?")) return;
    setFeatureUpdatingKey("reset");
    const ok = await resetAllFeatures();
    setFeatureUpdatingKey(null);
    if (ok) {
      setFeatureToast({
        message: "All feature flags reset to system defaults.",
        type: "info",
      });
      setTimeout(() => setFeatureToast(null), 4000);
    } else {
      const errMsg = useFeatureStore.getState().error;
      setFeatureToast({
        message: errMsg || "Could not reset feature flags in Supabase.",
        type: "error",
      });
    }
  };

  const handleUpdateIncidentStatus = async (id: string, status: IncidentReportItem["status"]) => {
    try {
      const res = await fetch("/api/safety/report", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        setIncidentList((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status } : item))
        );
      }
    } catch (err) {
      console.error("Failed to update incident:", err);
    }
  };

  const handleModerateUser = async (
    userId: string,
    action: "ban" | "unban" | "deactivate" | "activate",
    reason?: string
  ) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action, reason }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          setUserList((prev) =>
            prev.map((u) => (u.id === userId ? { ...u, ...data.user } : u))
          );

          if (currentProfile.id === userId || currentProfile.username === userId) {
            updateProfile({
              isBanned: data.user.isBanned,
              isDeactivated: data.user.isDeactivated,
              banReason: data.user.banReason,
            });
          }
        }
      }
      setSelectedUserToBan(null);
      setBanReasonInput("");
    } catch (err) {
      console.error("Failed to moderate user:", err);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const filteredFeedback = useMemo(() => {
    return feedbackList.filter((f) => {
      if (feedbackFilter === "promoters" && f.rating < 4) return false;
      if (feedbackFilter === "detractors" && f.rating > 3) return false;
      if (feedbackSearch.trim()) {
        const q = feedbackSearch.toLowerCase();
        const matchMsg = f.message?.toLowerCase().includes(q);
        const matchUser = f.username?.toLowerCase().includes(q);
        const matchPath = f.path?.toLowerCase().includes(q);
        if (!matchMsg && !matchUser && !matchPath) return false;
      }
      return true;
    });
  }, [feedbackList, feedbackFilter, feedbackSearch]);

  const filteredIncidents = useMemo(() => {
    return incidentList.filter((i) => {
      if (incidentFilter !== "all" && i.status !== incidentFilter) return false;
      return true;
    });
  }, [incidentList, incidentFilter]);

  if (authChecking) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-3 p-4 bg-[var(--bg-base)]">
        <FeyLogo size={32} />
        <div className="text-xs font-mono text-[var(--text-mute)]">Checking session...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-4 bg-[var(--bg-base)]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="surface-hero rounded-2xl p-8 max-w-sm w-full text-center space-y-6"
        >
          <div className="flex flex-col items-center gap-2.5">
            <FeyLogo size={36} />
            <div>
              <span
                className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold"
                style={{ color: "var(--olive)" }}
              >
                Lokin Labs
              </span>
              <h1 className="font-serif text-2xl font-bold mt-0.5" style={{ color: "var(--text)" }}>
                Fey Admin
              </h1>
              <p className="text-xs mt-1.5 leading-relaxed" style={{ color: "var(--text-dim)" }}>
                Enter your administrative passcode to open the operations desk.
              </p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <div className="relative">
                <input
                  type={showPasscode ? "text" : "password"}
                  placeholder="Admin passcode"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="w-full text-center text-sm font-mono tracking-widest rounded-xl py-3 px-10 border focus:outline-none focus:border-[var(--olive)] transition-colors"
                  style={{
                    background: "var(--bg-base)",
                    borderColor: authError ? "var(--red)" : "var(--border)",
                    color: "var(--text)",
                  }}
                  autoComplete="current-password"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                  aria-pressed={showPasscode}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--text-mute)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                >
                  {showPasscode ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {authError && (
                <p className="text-[11px] font-mono mt-2" style={{ color: "var(--red)" }}>
                  {authError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="btn-terra w-full !py-2.5 !text-xs font-mono"
            >
              {authSubmitting ? "Verifying..." : "Unlock Console"}
            </button>
          </form>

          <div className="pt-2 border-t" style={{ borderColor: "var(--border-dim)" }}>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-mute)] hover:text-[var(--text)] transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Return to Fey</span>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const pendingIncidentsCount = incidentList.filter((i) => i.status === "pending").length;
  const activeFeatureCount = FEATURE_DEFINITIONS.filter(
    (def) => features?.[def.key] ?? DEFAULT_FEATURE_FLAGS[def.key]
  ).length;
  const hiddenFeatureCount = FEATURE_DEFINITIONS.length - activeFeatureCount;
  const activeMeta = ADMIN_TAB_META[activeTab];
  const posthogUrl = overviewData?.posthog?.dashboardUrl || "https://us.posthog.com";

  const sidebarCounts = {
    scholars: overviewData?.users?.total ?? userList.length,
    feedback: feedbackList.length || overviewData?.csat?.total || 0,
    pendingIncidents: pendingIncidentsCount,
    pendingContests,
    hiddenFeatures: hiddenFeatureCount,
  };

  return (
    <div className="min-h-dvh flex bg-[var(--bg-base)] text-[var(--text)]">
      {/* ── Desktop Persistent Left Sidebar ── */}
      <div className="hidden md:block md:w-60 md:shrink-0">
        <div className="sticky top-0 h-dvh">
          <AdminSidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            counts={sidebarCounts}
            supabaseConnected={overviewData?.supabaseConnected}
            posthogUrl={posthogUrl}
            onLogout={handleLogout}
          />
        </div>
      </div>

      {/* ── Mobile Slide-Over Sidebar Drawer ── */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/35 backdrop-blur-[2px]"
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
              className="relative z-10 h-dvh shadow-2xl"
            >
              <AdminSidebar
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                onCloseMobile={() => setMobileNavOpen(false)}
                counts={sidebarCounts}
                supabaseConnected={overviewData?.supabaseConnected}
                posthogUrl={posthogUrl}
                onLogout={handleLogout}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Right Main Workspace ── */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Context Header */}
        <header
          className="sticky top-0 z-20 border-b backdrop-blur-md bg-[var(--bg-base)]/92 px-4 sm:px-8 py-4 flex items-center justify-between gap-4"
          style={{ borderColor: "var(--border-dim)" }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden p-2 -ml-1 rounded-xl border hover:bg-[var(--bg-input)] transition-colors text-[var(--text)] cursor-pointer shrink-0"
              style={{ borderColor: "var(--border-dim)" }}
              aria-label="Open admin navigation"
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <h1 className="font-serif text-xl sm:text-2xl font-bold tracking-tight truncate">
                {activeMeta.title}
              </h1>
              <p className="text-xs truncate mt-0.5" style={{ color: "var(--text-dim)" }}>
                {activeMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {lastSyncedAt && (
              <span
                className="hidden sm:inline-block text-[11px] font-mono tabular-nums"
                style={{ color: "var(--text-mute)" }}
              >
                Synced{" "}
                {lastSyncedAt.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}

            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border bg-[var(--bg-card)] hover:border-[var(--olive)] transition-colors text-xs font-mono font-semibold text-[var(--text)] cursor-pointer disabled:opacity-50"
              style={{ borderColor: "var(--border-dim)" }}
              title="Refresh records"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </header>

        {/* Scrollable Page Content */}
        <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 pb-16">
          {/* Toast Banner for Feature Updates */}
          <AnimatePresence>
            {featureToast && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mb-5 p-3.5 rounded-2xl border text-xs font-mono flex items-center justify-between shadow-sm bg-[var(--bg-card)]"
                style={{
                  borderColor: featureToast.type === "error" ? "var(--red)" : "var(--olive)",
                  color: "var(--text)",
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: featureToast.type === "error" ? "var(--red)" : "var(--olive)",
                    }}
                  />
                  <span>{featureToast.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFeatureToast(null)}
                  className="text-[10px] uppercase font-bold text-[var(--text-mute)] hover:text-[var(--text)] ml-4 cursor-pointer"
                >
                  Dismiss
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
          >
            {/* ── TAB: OVERVIEW ── */}
            {activeTab === "overview" && (
              <AdminOverviewTab
                overviewData={overviewData}
                feedbackList={feedbackList}
                incidentList={incidentList}
                userList={userList}
                range={range}
                onRangeChange={setRange}
                onOpenTab={(t) => setActiveTab(t)}
              />
            )}

            {/* ── TAB: CAMPAIGNS ── */}
            {activeTab === "campaigns" && (
              <AdminCampaignsTab
                range={range}
                onRangeChange={setRange}
                features={features}
                updatingFeatureKey={featureUpdatingKey}
                onToggleFeature={async (key, nextEnabled, campaignName) => {
                  setFeatureUpdatingKey(key);
                  const ok = await setFeature(key, nextEnabled);
                  setFeatureUpdatingKey(null);
                  setFeatureToast({
                    message: ok
                      ? nextEnabled
                        ? `${campaignName} is now live in The Parlor.`
                        : `${campaignName} hidden from The Parlor.`
                      : "Could not update campaign visibility.",
                    type: ok ? "success" : "info",
                  });
                }}
                refreshSignal={refreshTick}
              />
            )}

            {/* ── TAB: SCHOLARS & MODERATION ── */}
            {activeTab === "users" && (
              <AdminScholarsTab
                users={userList}
                topScholars={overviewData?.engagement?.topScholars || []}
                scholarStatsById={overviewData?.engagement?.scholarStatsById}
                onModerate={handleModerateUser}
                onRequestBan={(u) => {
                  setSelectedUserToBan(u);
                  setBanReasonInput("Violated scholarly conduct");
                }}
              />
            )}

            {/* ── TAB: FEEDBACK ── */}
            {activeTab === "feedback" && (
              <div className="space-y-5">
                <div
                  className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl surface border"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFeedbackFilter("all")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-colors cursor-pointer ${
                        feedbackFilter === "all"
                          ? "text-white font-bold"
                          : "text-[var(--text-dim)] hover:bg-[var(--bg-input)]"
                      }`}
                      style={feedbackFilter === "all" ? { background: "var(--olive)" } : {}}
                    >
                      All ({feedbackList.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedbackFilter("promoters")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-colors cursor-pointer ${
                        feedbackFilter === "promoters"
                          ? "text-white font-bold"
                          : "text-[var(--text-dim)] hover:bg-[var(--bg-input)]"
                      }`}
                      style={feedbackFilter === "promoters" ? { background: "var(--olive)" } : {}}
                    >
                      4–5★ Happy ({feedbackList.filter((f) => f.rating >= 4).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedbackFilter("detractors")}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-colors cursor-pointer ${
                        feedbackFilter === "detractors"
                          ? "text-white font-bold"
                          : "text-[var(--text-dim)] hover:bg-[var(--bg-input)]"
                      }`}
                      style={feedbackFilter === "detractors" ? { background: "var(--terra)" } : {}}
                    >
                      1–3★ Unhappy ({feedbackList.filter((f) => f.rating <= 3).length})
                    </button>
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-mute)]" />
                    <input
                      type="text"
                      placeholder="Filter feedback or users..."
                      value={feedbackSearch}
                      onChange={(e) => setFeedbackSearch(e.target.value)}
                      className="w-full text-xs rounded-xl pl-8 pr-3 py-2 border focus:outline-none focus:border-[var(--olive)] transition-colors"
                      style={{ background: "var(--bg-input)", borderColor: "var(--border-dim)", color: "var(--text)" }}
                    />
                  </div>
                </div>

                {filteredFeedback.length === 0 ? (
                  <div
                    className="surface border rounded-2xl p-12 text-center space-y-2"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <MessageSquare size={26} className="mx-auto text-[var(--text-mute)] opacity-60" />
                    <p className="text-sm font-serif text-[var(--text-dim)]">
                      No feedback found matching these filters.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredFeedback.map((fb) => {
                      const isDetractor = fb.rating <= 3;
                      return (
                        <div
                          key={fb.id}
                          className="surface border rounded-2xl p-5 space-y-4 flex flex-col justify-between transition-colors hover:border-[var(--border)]"
                          style={{ borderColor: "var(--border-dim)" }}
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <Star
                                    key={s}
                                    size={14}
                                    style={{
                                      color: s <= fb.rating ? "var(--gold)" : "var(--border-dim)",
                                    }}
                                    fill={s <= fb.rating ? "currentColor" : "none"}
                                  />
                                ))}
                                <span
                                  className="font-mono text-xs font-bold tabular-nums ml-1.5"
                                  style={{ color: isDetractor ? "var(--terra)" : "var(--olive)" }}
                                >
                                  {fb.rating}.0
                                </span>
                              </div>

                              <span
                                className="text-[10px] font-mono px-2 py-0.5 rounded-md uppercase font-bold tracking-wide"
                                style={{
                                  background: isDetractor
                                    ? "rgba(122, 28, 46, 0.12)"
                                    : "rgba(68, 78, 44, 0.12)",
                                  color: isDetractor ? "var(--terra)" : "var(--olive)",
                                }}
                              >
                                {isDetractor ? "What could be better?" : "Extra star if..."}
                              </span>
                            </div>

                            <p className="text-[13px] leading-relaxed" style={{ color: "var(--text)" }}>
                              &ldquo;{fb.message}&rdquo;
                            </p>
                          </div>

                          <div
                            className="pt-3 border-t flex items-center justify-between gap-2 text-[11px] font-mono"
                            style={{ borderColor: "var(--border-dim)", color: "var(--text-mute)" }}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-semibold truncate" style={{ color: "var(--text)" }}>
                                @{fb.username || "Scholar"}
                              </span>
                              <span>·</span>
                              <span className="truncate">{fb.path || "/"}</span>
                            </div>
                            <div className="shrink-0 tabular-nums">
                              {new Date(fb.createdAt).toLocaleDateString([], {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: SAFETY REPORTS ── */}
            {activeTab === "safety" && (
              <div className="space-y-5">
                <div
                  className="flex items-center gap-1.5 p-3 rounded-2xl surface border overflow-x-auto"
                  style={{ borderColor: "var(--border-dim)" }}
                >
                  {(["all", "pending", "investigating", "resolved"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setIncidentFilter(st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-mono capitalize transition-colors cursor-pointer shrink-0 ${
                        incidentFilter === st
                          ? "text-white font-bold"
                          : "text-[var(--text-dim)] hover:bg-[var(--bg-input)]"
                      }`}
                      style={incidentFilter === st ? { background: "var(--olive)" } : {}}
                    >
                      {st} ({incidentList.filter((i) => st === "all" || i.status === st).length})
                    </button>
                  ))}
                </div>

                {filteredIncidents.length === 0 ? (
                  <div
                    className="surface border rounded-2xl p-12 text-center space-y-2"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <CheckCircle2 size={30} className="mx-auto text-[var(--olive)]" />
                    <p className="text-sm font-serif" style={{ color: "var(--text)" }}>
                      No safety reports in this view.
                    </p>
                    <p className="text-xs text-[var(--text-mute)]">
                      All community rooms and leaderboards are clear.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {filteredIncidents.map((incident) => (
                      <div
                        key={incident.id}
                        className="surface border rounded-2xl p-5 space-y-4"
                        style={{
                          borderColor:
                            incident.status === "pending" ? "var(--red)" : "var(--border-dim)",
                        }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-xs font-mono uppercase font-bold px-2.5 py-0.5 rounded-md"
                                style={{
                                  background: "rgba(181, 58, 58, 0.14)",
                                  color: "var(--red)",
                                }}
                              >
                                {incident.category.replace("_", " ")}
                              </span>
                              <span
                                className="text-[10px] font-mono px-2 py-0.5 rounded-md capitalize font-bold"
                                style={{
                                  background:
                                    incident.status === "pending"
                                      ? "rgba(181, 58, 58, 0.18)"
                                      : incident.status === "investigating"
                                      ? "rgba(166, 124, 30, 0.18)"
                                      : "rgba(68, 78, 44, 0.16)",
                                  color:
                                    incident.status === "pending"
                                      ? "var(--red)"
                                      : incident.status === "investigating"
                                      ? "var(--gold)"
                                      : "var(--olive)",
                                }}
                              >
                                {incident.status}
                              </span>
                            </div>
                            <div className="text-xs text-[var(--text-mute)] font-mono">
                              Reported on {new Date(incident.createdAt).toLocaleString()}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              value={incident.status}
                              onChange={(e) =>
                                handleUpdateIncidentStatus(
                                  incident.id,
                                  e.target.value as IncidentReportItem["status"]
                                )
                              }
                              className="text-xs font-mono rounded-xl px-3 py-2 border bg-[var(--bg-input)] focus:outline-none focus:border-[var(--olive)]"
                              style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
                            >
                              <option value="pending">Status: Pending</option>
                              <option value="investigating">Status: Investigating</option>
                              <option value="resolved">Status: Resolved</option>
                            </select>

                            {incident.targetUser && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedUserToBan({
                                    id: incident.targetUser!,
                                    username: incident.targetUser!,
                                    isRegistered: false,
                                    avatar: "/avatars/avatar-scholar.svg",
                                    xp: 0,
                                    streakCurrent: 0,
                                    streakLongest: 0,
                                    isBanned: false,
                                    isDeactivated: false,
                                    createdAt: new Date().toISOString(),
                                  });
                                  setBanReasonInput(
                                    `Reported for ${incident.category} in report #${incident.id}`
                                  );
                                }}
                                className="px-3 py-2 rounded-xl text-xs font-mono font-bold bg-[var(--terra)] text-white hover:brightness-110 transition-all flex items-center gap-1.5 cursor-pointer"
                              >
                                <Ban size={13} />
                                <span>Ban Target</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div
                          className="p-3.5 rounded-xl bg-[var(--bg-input)]/45 border text-xs leading-relaxed"
                          style={{ borderColor: "var(--border-dim)" }}
                        >
                          {incident.details}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs font-mono">
                          <div>
                            <div className="text-[10px] text-[var(--text-mute)] uppercase tracking-wide">
                              Reporter
                            </div>
                            <div className="font-semibold mt-0.5">
                              @{incident.reporterUsername || "Anonymous"}
                            </div>
                            {incident.reporterEmail && (
                              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[var(--olive)]">
                                <Mail size={12} />
                                <a
                                  href={`mailto:${incident.reporterEmail}?subject=Regarding your Fey safety report #${incident.id}`}
                                  className="underline truncate"
                                >
                                  {incident.reporterEmail}
                                </a>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard(incident.reporterEmail!, incident.id)
                                  }
                                  className="p-0.5 hover:opacity-80 cursor-pointer shrink-0"
                                  title="Copy email"
                                >
                                  {copiedId === incident.id ? <Check size={11} /> : <Copy size={11} />}
                                </button>
                              </div>
                            )}
                          </div>

                          <div>
                            <div className="text-[10px] text-[var(--text-mute)] uppercase tracking-wide">
                              Reported Scholar
                            </div>
                            <div className="font-semibold mt-0.5 text-[var(--terra)]">
                              {incident.targetUser ? `@${incident.targetUser}` : "Not specified"}
                            </div>
                          </div>

                          <div>
                            <div className="text-[10px] text-[var(--text-mute)] uppercase tracking-wide">
                              Room / Context
                            </div>
                            <div className="font-semibold mt-0.5">
                              {incident.roomId || "Platform"}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: ANSWER CONTESTS ── */}
            {activeTab === "contests" && (
              <AnswerContestsAdminPanel onPendingCount={setPendingContests} />
            )}

            {/* ── TAB: NOTIFICATIONS & BROADCAST ── */}
            {activeTab === "notifications" && <AdminNotificationsTab />}

            {/* ── TAB: FEATURE CONTROLS ── */}
            {activeTab === "features" && (
              <div className="space-y-6">
                {featureStorageStatus?.supabaseConfigured &&
                  (!featureStorageStatus.usingServiceRole || featureStorageStatus.lastError) && (
                    <div
                      className="surface border rounded-2xl p-4 text-xs font-mono leading-relaxed"
                      style={{
                        borderColor: "var(--red)",
                        background: "rgba(181, 58, 58, 0.08)",
                        color: "var(--text)",
                      }}
                    >
                      <div className="font-bold uppercase tracking-wide mb-1" style={{ color: "var(--red)" }}>
                        Persistence Warning — Toggles May Reset on Redeploy
                      </div>
                      <div>
                        {featureStorageStatus.lastError ||
                          "SUPABASE_SERVICE_ROLE_KEY is not set on this server deployment. Feature flag writes require the service role key to bypass row-level security in Supabase."}
                      </div>
                    </div>
                  )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div
                    className="surface border rounded-2xl p-5"
                    style={{
                      borderColor: hiddenFeatureCount > 0 ? "var(--gold)" : "var(--border-dim)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between text-xs font-mono uppercase mb-2"
                      style={{ color: "var(--text-mute)" }}
                    >
                      <span>Platform Status</span>
                      <Globe
                        size={14}
                        style={{ color: hiddenFeatureCount > 0 ? "var(--gold)" : "var(--olive)" }}
                      />
                    </div>
                    <div
                      className="font-mono text-2xl font-bold tabular-nums"
                      style={{
                        color: hiddenFeatureCount > 0 ? "var(--gold)" : "var(--olive)",
                      }}
                    >
                      {hiddenFeatureCount === 0 ? "ALL LIVE" : `${hiddenFeatureCount} HIDDEN`}
                    </div>
                    <div className="text-xs mt-1" style={{ color: "var(--text-dim)" }}>
                      {hiddenFeatureCount === 0
                        ? "Every game and module is visible to scholars"
                        : `${hiddenFeatureCount} switch(es) currently turned off`}
                    </div>
                  </div>

                  <div className="surface border rounded-2xl p-5" style={{ borderColor: "var(--border-dim)" }}>
                    <div
                      className="flex items-center justify-between text-xs font-mono uppercase mb-2"
                      style={{ color: "var(--text-mute)" }}
                    >
                      <span>Active Modules</span>
                      <Sliders size={14} className="text-[var(--olive)]" />
                    </div>
                    <div className="font-mono text-2xl font-bold tabular-nums" style={{ color: "var(--olive)" }}>
                      {activeFeatureCount} / {FEATURE_DEFINITIONS.length}
                    </div>
                    <div className="text-xs mt-1" style={{ color: "var(--text-dim)" }}>
                      {hiddenFeatureCount} module(s) currently hidden
                    </div>
                  </div>

                  <div
                    className="surface border rounded-2xl p-5 flex flex-col justify-between"
                    style={{ borderColor: "var(--border-dim)" }}
                  >
                    <div>
                      <div
                        className="flex items-center justify-between text-xs font-mono uppercase mb-2"
                        style={{ color: "var(--text-mute)" }}
                      >
                        <span>Client Sync</span>
                        <RefreshCw size={14} className="text-[var(--olive)]" />
                      </div>
                      <div className="font-mono text-sm font-bold text-[var(--olive)] flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[var(--olive)]" />
                        Multi-tab Broadcast Live
                      </div>
                      <div className="text-xs mt-1" style={{ color: "var(--text-dim)" }}>
                        Toggles take effect immediately without redeployment.
                      </div>
                    </div>

                    <div className="pt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={handleResetFeatures}
                        disabled={featureUpdatingKey === "reset"}
                        className="px-3 py-1.5 rounded-xl border text-xs font-mono flex items-center gap-1.5 hover:bg-[var(--bg-input)] transition-colors text-[var(--text-dim)] cursor-pointer"
                        style={{ borderColor: "var(--border-dim)" }}
                      >
                        <RotateCcw
                          size={12}
                          className={featureUpdatingKey === "reset" ? "animate-spin" : ""}
                        />
                        <span>Reset Defaults</span>
                      </button>
                    </div>
                  </div>
                </div>

                <FeatureControlsPanel
                  features={features}
                  featureUpdatingKey={featureUpdatingKey}
                  onToggleFeature={handleToggleFeature}
                />
              </div>
            )}
          </motion.div>
        </div>
      </div>

      {/* ── Ban Confirmation Modal (<dialog closedby="any">) ── */}
      <BanScholarDialog
        user={selectedUserToBan}
        reason={banReasonInput}
        onReasonChange={setBanReasonInput}
        onCancel={() => setSelectedUserToBan(null)}
        onConfirm={(uid, reason) => handleModerateUser(uid, "ban", reason)}
      />
    </div>
  );
}
