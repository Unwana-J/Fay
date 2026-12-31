"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  ExternalLink,
  Flag,
  LogOut,
  Megaphone,
  ShieldAlert,
  Sliders,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import FeyLogo from "@/components/ui/FeyLogo";
import { cn } from "@/lib/utils";

export type AdminTab =
  | "overview"
  | "campaigns"
  | "feedback"
  | "safety"
  | "users"
  | "notifications"
  | "features"
  | "contests";

export const ADMIN_TAB_META: Record<
  AdminTab,
  { title: string; subtitle: string; group: "insights" | "community" | "operations" }
> = {
  overview: {
    title: "Overview",
    subtitle: "Platform metrics, game engagement, and system health",
    group: "insights",
  },
  campaigns: {
    title: "Campaigns",
    subtitle: "Viral campaign funnels, match distribution, and signup conversions",
    group: "insights",
  },
  users: {
    title: "Scholars",
    subtitle: "Member directory, activity metrics, and account moderation",
    group: "community",
  },
  feedback: {
    title: "Feedback",
    subtitle: "Ratings and written reflections submitted across Fey",
    group: "community",
  },
  safety: {
    title: "Safety Reports",
    subtitle: "Review incident reports and enforce community conduct",
    group: "community",
  },
  contests: {
    title: "Answer Contests",
    subtitle: "Review disputed trivia answers and trigger automatic regrades",
    group: "community",
  },
  notifications: {
    title: "Notifications",
    subtitle: "Daily reminder diagnostics, scheduler controls, and broadcasts",
    group: "operations",
  },
  features: {
    title: "Feature Controls",
    subtitle: "Toggle games and platform modules live without redeploying",
    group: "operations",
  },
};

interface AdminSidebarProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onCloseMobile?: () => void;
  counts: {
    scholars: number;
    feedback: number;
    pendingIncidents: number;
    pendingContests: number;
    hiddenFeatures: number;
  };
  supabaseConnected?: boolean;
  posthogUrl: string;
  onLogout: () => void;
}

interface NavItemConfig {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  badge?: {
    text: string;
    tone: "neutral" | "danger" | "gold";
  };
}

export default function AdminSidebar({
  activeTab,
  onSelectTab,
  onCloseMobile,
  counts,
  supabaseConnected,
  posthogUrl,
  onLogout,
}: AdminSidebarProps) {
  const sections: { label: string; items: NavItemConfig[] }[] = [
    {
      label: "Insights",
      items: [
        {
          id: "overview",
          label: "Overview",
          icon: BarChart3,
        },
        {
          id: "campaigns",
          label: "Campaigns",
          icon: Megaphone,
        },
      ],
    },
    {
      label: "Community",
      items: [
        {
          id: "users",
          label: "Scholars",
          icon: Users,
          badge:
            counts.scholars > 0
              ? { text: counts.scholars.toLocaleString(), tone: "neutral" }
              : undefined,
        },
        {
          id: "feedback",
          label: "Feedback",
          icon: Sparkles,
          badge:
            counts.feedback > 0
              ? { text: counts.feedback.toLocaleString(), tone: "neutral" }
              : undefined,
        },
        {
          id: "safety",
          label: "Safety Reports",
          icon: ShieldAlert,
          badge:
            counts.pendingIncidents > 0
              ? { text: String(counts.pendingIncidents), tone: "danger" }
              : undefined,
        },
        {
          id: "contests",
          label: "Answer Contests",
          icon: Flag,
          badge:
            counts.pendingContests > 0
              ? { text: String(counts.pendingContests), tone: "gold" }
              : undefined,
        },
      ],
    },
    {
      label: "Operations",
      items: [
        {
          id: "notifications",
          label: "Notifications",
          icon: Bell,
        },
        {
          id: "features",
          label: "Feature Controls",
          icon: Sliders,
          badge:
            counts.hiddenFeatures > 0
              ? { text: `${counts.hiddenFeatures} off`, tone: "gold" }
              : { text: "Live", tone: "neutral" },
        },
      ],
    },
  ];

  const handleSelect = (tab: AdminTab) => {
    onSelectTab(tab);
    onCloseMobile?.();
  };

  return (
    <aside className="h-dvh w-60 surface-panel flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* ── Brand Header ── */}
      <div
        className="px-5 pt-5 pb-4 flex items-center justify-between"
        style={{ borderBottom: "1px solid var(--border-dim)" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <FeyLogo size={28} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="font-serif font-bold text-base tracking-tight leading-none"
                style={{ color: "var(--text)" }}
              >
                Fey Admin
              </span>
            </div>
            <div
              className="text-[10px] font-mono tracking-[0.12em] uppercase mt-1"
              style={{ color: "var(--olive)" }}
            >
              Lokin Labs
            </div>
          </div>
        </div>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden min-w-9 min-h-9 -mr-1.5 flex items-center justify-center rounded-lg hover:bg-[var(--bg-input)] active:scale-95 transition-colors cursor-pointer"
            aria-label="Close navigation"
          >
            <X size={18} style={{ color: "var(--text-dim)" }} />
          </button>
        )}
      </div>

      {/* ── Grouped Vertical Navigation ── */}
      <nav
        aria-label="Admin sections"
        className="flex-1 px-3 py-4 space-y-5 overflow-y-auto overscroll-contain"
      >
        {sections.map((section) => (
          <div key={section.label} className="space-y-1">
            <div
              className="px-3 pb-1 text-[10px] font-mono font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--text-mute)" }}
            >
              {section.label}
            </div>

            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "nav-item w-full text-left text-[13px]",
                      active && "active"
                    )}
                  >
                    <Icon size={15} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span
                        className="ml-auto px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold tabular-nums shrink-0"
                        style={
                          item.badge.tone === "danger"
                            ? { background: "var(--red)", color: "#FFFFFF" }
                            : item.badge.tone === "gold"
                            ? { background: "rgba(166, 124, 30, 0.16)", color: "var(--gold)" }
                            : {
                                background: active ? "rgba(122, 28, 46, 0.1)" : "var(--bg-input)",
                                color: active ? "var(--terra)" : "var(--text-dim)",
                              }
                        }
                      >
                        {item.badge.text}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* ── Footer Utility Dock ── */}
      <div
        className="px-3 py-3.5 space-y-1.5"
        style={{ borderTop: "1px solid var(--border-dim)" }}
      >
        {typeof supabaseConnected === "boolean" && (
          <div
            className="px-3 py-2 mb-1 rounded-lg flex items-center gap-2 text-[11px] font-mono"
            style={{
              background: supabaseConnected
                ? "rgba(68, 78, 44, 0.08)"
                : "rgba(181, 58, 58, 0.08)",
              color: supabaseConnected ? "var(--olive)" : "var(--red)",
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ background: supabaseConnected ? "var(--olive)" : "var(--red)" }}
            />
            <span className="truncate font-medium">
              {supabaseConnected ? "Supabase Live" : "Memory Fallback"}
            </span>
          </div>
        )}

        <a
          href={posthogUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-input)]/70 transition-colors"
        >
          <BarChart3 size={14} className="shrink-0" style={{ color: "var(--olive)" }} />
          <span>PostHog Analytics</span>
          <ExternalLink size={11} className="ml-auto opacity-60" />
        </a>

        <Link
          href="/"
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--bg-input)]/70 transition-colors"
        >
          <ArrowLeft size={14} className="shrink-0" />
          <span>Return to Fey</span>
        </Link>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold hover:bg-[var(--terra-bg)] transition-colors cursor-pointer text-left"
          style={{ color: "var(--terra)" }}
        >
          <LogOut size={14} className="shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
