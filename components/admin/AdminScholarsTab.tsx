"use client";

import { useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Search,
  UserCheck,
} from "lucide-react";
import type { AdminUserItem } from "@/lib/admin-data";
import type { ScholarActivityBrief, TopScholarRow } from "@/lib/admin-engagement";

type UserFilter = "all" | "registered" | "guest" | "active" | "banned" | "deactivated";
type UserSort = "xp" | "hours" | "streak" | "recent" | "newest";
const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;

function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

interface Props {
  users: AdminUserItem[];
  topScholars: TopScholarRow[];
  scholarStatsById?: Record<string, ScholarActivityBrief>;
  onModerate: (
    userId: string,
    action: "ban" | "unban" | "deactivate" | "activate",
    reason?: string
  ) => void;
  onRequestBan: (user: AdminUserItem) => void;
}

export default function AdminScholarsTab({
  users,
  topScholars,
  scholarStatsById,
  onModerate,
  onRequestBan,
}: Props) {
  const [userFilter, setUserFilter] = useState<UserFilter>("all");
  const [userSort, setUserSort] = useState<UserSort>("xp");
  const [userSearch, setUserSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const statsByIdOrName = useMemo(() => {
    const map = new Map<string, TopScholarRow>();
    for (const s of topScholars) {
      map.set(s.id, s);
      map.set(s.username.toLowerCase(), s);
    }
    return map;
  }, [topScholars]);

  const enrichedAndSorted = useMemo(() => {
    const list = users
      .map((u) => {
        const fullMatch =
          scholarStatsById?.[u.id] ||
          scholarStatsById?.[`name:${u.username.trim().toLowerCase()}`];
        const topMatch =
          statsByIdOrName.get(u.id) ||
          statsByIdOrName.get(u.username.toLowerCase());
        const match = fullMatch || topMatch;
        const lastActiveIso = match?.lastActiveIso || u.lastActiveIso || u.createdAt;
        return {
          ...u,
          totalHours: match?.totalHours ?? 0,
          totalSessions: match?.totalSessions ?? 0,
          effectiveLastActiveIso: lastActiveIso,
        };
      })
      .filter((u) => {
        if (userFilter === "registered" && !u.isRegistered && !u.email) return false;
        if (userFilter === "guest" && (u.isRegistered || u.email)) return false;
        if (userFilter === "active" && (u.isBanned || u.isDeactivated)) return false;
        if (userFilter === "banned" && !u.isBanned) return false;
        if (userFilter === "deactivated" && !u.isDeactivated) return false;
        if (userSearch.trim()) {
          const q = userSearch.toLowerCase();
          const matchUser = u.username?.toLowerCase().includes(q);
          const matchEmail = u.email?.toLowerCase().includes(q);
          if (!matchUser && !matchEmail) return false;
        }
        return true;
      });

    list.sort((a, b) => {
      if (userSort === "hours") return b.totalHours - a.totalHours || b.xp - a.xp;
      if (userSort === "streak") return b.streakLongest - a.streakLongest || b.streakCurrent - a.streakCurrent;
      if (userSort === "recent") {
        const ta = a.effectiveLastActiveIso ? new Date(a.effectiveLastActiveIso).getTime() : 0;
        const tb = b.effectiveLastActiveIso ? new Date(b.effectiveLastActiveIso).getTime() : 0;
        return tb - ta;
      }
      if (userSort === "newest") {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta || b.xp - a.xp;
      }
      return b.xp - a.xp;
    });

    return list;
  }, [users, scholarStatsById, statsByIdOrName, userFilter, userSort, userSearch]);

  const totalCount = enrichedAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedScholars = enrichedAndSorted.slice(startIndex, startIndex + pageSize);
  const rangeStart = totalCount === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + pageSize, totalCount);
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  const exportCsv = () => {
    const header = [
      "ID",
      "Username",
      "Email",
      "Account Type",
      "Status",
      "XP",
      "Current Streak",
      "Longest Streak",
      "Hours Played",
      "Rounds Played",
      "Joined",
      "Last Active",
    ];
    const rows = enrichedAndSorted.map((u) => [
      u.id,
      u.username,
      u.email || "",
      u.isRegistered || u.email ? "Registered" : "Guest",
      u.isBanned ? "Banned" : u.isDeactivated ? "Deactivated" : "Active",
      String(u.xp),
      String(u.streakCurrent),
      String(u.streakLongest),
      String(u.totalHours),
      String(u.totalSessions),
      u.createdAt || "",
      u.effectiveLastActiveIso || "",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fey-scholars-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Filter, Sort & Export Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl surface border"
        style={{ borderColor: "var(--border-dim)" }}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "registered", "guest", "active", "banned", "deactivated"] as const).map((uf) => (
            <button
              key={uf}
              onClick={() => {
                setUserFilter(uf);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono capitalize transition-colors cursor-pointer ${
                userFilter === uf
                  ? "text-white font-bold"
                  : "text-[var(--text-dim)] hover:bg-[var(--bg-input)]"
              }`}
              style={userFilter === uf ? { background: "var(--olive)" } : {}}
            >
              {uf === "registered"
                ? "Registered"
                : uf === "guest"
                ? "Guest"
                : uf}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={userSort}
            onChange={(e) => {
              setUserSort(e.target.value as UserSort);
              setPage(1);
            }}
            className="text-xs font-mono rounded-xl px-3 py-2 border focus:outline-none"
            style={{
              background: "var(--bg-input)",
              borderColor: "var(--border-dim)",
              color: "var(--text)",
            }}
            aria-label="Sort scholars"
          >
            <option value="xp">Sort: Highest XP</option>
            <option value="hours">Sort: Most Hours Played</option>
            <option value="streak">Sort: Longest Streak</option>
            <option value="recent">Sort: Recently Active</option>
            <option value="newest">Sort: Recently Added</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-mute)]" />
            <input
              type="text"
              placeholder="Search scholars..."
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value);
                setPage(1);
              }}
              className="w-full text-xs rounded-xl pl-8 pr-3 py-2 border focus:outline-none"
              style={{
                background: "var(--bg-input)",
                borderColor: "var(--border-dim)",
                color: "var(--text)",
              }}
            />
          </div>

          <button
            type="button"
            onClick={exportCsv}
            className="px-3 py-2 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
            style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Scholars Table */}
      <div className="surface border rounded-2xl overflow-hidden" style={{ borderColor: "var(--border-dim)" }}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead
              className="border-b font-sans font-semibold uppercase tracking-wide text-[11px]"
              style={{
                borderColor: "var(--border-dim)",
                background: "var(--bg-input)",
                color: "var(--text-mute)",
              }}
            >
              <tr>
                <th className="py-3 px-3">Scholar</th>
                <th className="py-3 px-3">Account Type</th>
                <th className="py-3 px-3 whitespace-nowrap">Hours &amp; Rounds</th>
                <th className="py-3 px-3 whitespace-nowrap">XP &amp; Streak</th>
                <th className="py-3 px-3 whitespace-nowrap">Last Active</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y font-sans tabular-nums text-xs" style={{ borderColor: "var(--border-dim)" }}>
              {paginatedScholars.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center font-mono text-xs" style={{ color: "var(--text-mute)" }}>
                    No scholars match your current filter.
                  </td>
                </tr>
              ) : (
                paginatedScholars.map((u) => (
                <tr key={u.id} className="hover:bg-[var(--bg-input)]/40 transition-colors">
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-7 h-7 rounded-full border flex items-center justify-center font-bold text-xs shrink-0"
                        style={{
                          background: "var(--bg-card)",
                          borderColor: "var(--border-dim)",
                        }}
                      >
                        {u.username.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold font-sans truncate max-w-[130px]" style={{ color: "var(--text)" }}>
                          {u.username}
                        </div>
                        <div className="text-[10px] truncate max-w-[115px]" style={{ color: "var(--text-mute)" }}>
                          ID: {u.id.slice(0, 12)}...
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    {u.isRegistered || u.email ? (
                      <div className="space-y-1">
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold"
                          style={{
                            background: "rgba(68, 78, 44, 0.14)",
                            color: "var(--olive)",
                          }}
                        >
                          <CheckCircle2 size={11} />
                          <span>Registered</span>
                        </span>
                        <div
                          className="text-[11px] font-medium truncate max-w-[165px]"
                          style={{ color: "var(--text)" }}
                          title={u.email || undefined}
                        >
                          {u.email}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-bold"
                          style={{
                            background: "var(--bg-input)",
                            color: "var(--text-dim)",
                          }}
                        >
                          <span>Guest</span>
                        </span>
                        <div className="text-[10px]" style={{ color: "var(--text-mute)" }}>
                          Local identity
                        </div>
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-semibold">{u.totalHours} hrs</div>
                    <div className="text-[10px]" style={{ color: "var(--text-mute)" }}>
                      {u.totalSessions} rounds
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="font-semibold" style={{ color: "var(--gold)" }}>
                      {u.xp.toLocaleString()} XP
                    </div>
                    <div
                      className="flex items-center gap-1 text-[11px]"
                      style={{ color: "var(--text-dim)" }}
                    >
                      <Flame size={11} className="shrink-0" style={{ color: "var(--gold)" }} />
                      <span>
                        {u.streakCurrent}d (Max {u.streakLongest}d)
                      </span>
                    </div>
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    <div style={{ color: "var(--text-dim)" }}>
                      {u.effectiveLastActiveIso
                        ? new Date(u.effectiveLastActiveIso).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })
                        : u.lastActive || "—"}
                    </div>
                    {u.createdAt && (
                      <div className="text-[10px]" style={{ color: "var(--text-mute)" }}>
                        Joined{" "}
                        {new Date(u.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 whitespace-nowrap">
                    {u.isBanned ? (
                      <span
                        className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          background: "rgba(181, 58, 58, 0.16)",
                          color: "var(--red)",
                        }}
                      >
                        Banned
                      </span>
                    ) : u.isDeactivated ? (
                      <span
                        className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          background: "rgba(166, 124, 30, 0.16)",
                          color: "var(--gold)",
                        }}
                      >
                        Deactivated
                      </span>
                    ) : (
                      <span
                        className="inline-block px-2 py-0.5 rounded-md text-[11px] font-bold"
                        style={{
                          background: "rgba(68, 78, 44, 0.15)",
                          color: "var(--olive)",
                        }}
                      >
                        Active
                      </span>
                    )}
                    {u.banReason && (
                      <div
                        className="text-[10px] font-semibold truncate max-w-[140px] mt-1"
                        style={{ color: "var(--red)" }}
                        title={u.banReason}
                      >
                        {u.banReason}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      {u.isBanned || u.isDeactivated ? (
                        <button
                          onClick={() => onModerate(u.id, "activate")}
                          className="px-2.5 py-1 rounded-lg border text-[11px] font-bold hover:bg-[var(--bg-input)] transition-colors flex items-center gap-1 cursor-pointer"
                          style={{ borderColor: "var(--border-dim)", color: "var(--olive)" }}
                        >
                          <UserCheck size={12} />
                          <span>Reinstate</span>
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => onModerate(u.id, "deactivate")}
                            className="px-2.5 py-1 rounded-lg border text-[11px] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                            style={{ borderColor: "var(--border-dim)", color: "var(--text-dim)" }}
                          >
                            Deactivate
                          </button>
                          <button
                            onClick={() => onRequestBan(u)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white hover:brightness-110 transition-colors flex items-center gap-1 cursor-pointer"
                            style={{ background: "var(--terra)" }}
                          >
                            <Ban size={12} />
                            <span>Ban</span>
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div
          className="px-4 py-3 border-t flex flex-wrap items-center justify-between gap-3 text-xs font-mono"
          style={{ borderColor: "var(--border-dim)", background: "var(--bg-input)" }}
        >
          <div className="flex items-center gap-3">
            <span className="tabular-nums" style={{ color: "var(--text-dim)" }}>
              {totalCount === 0
                ? "0 scholars"
                : `Showing ${rangeStart}–${rangeEnd} of ${totalCount} scholar${totalCount === 1 ? "" : "s"}`}
            </span>
            <label className="inline-flex items-center gap-1.5" style={{ color: "var(--text-mute)" }}>
              <span>Rows</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Scholars per page"
                className="rounded-lg px-2 py-1 border text-xs font-mono focus:outline-none"
                style={{
                  background: "var(--bg-card)",
                  borderColor: "var(--border-dim)",
                  color: "var(--text)",
                }}
              >
                {PAGE_SIZE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold hover:bg-[var(--bg-card)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
            >
              <ChevronLeft size={13} />
              <span>Prev</span>
            </button>

            {pageNumbers.map((entry, idx) =>
              entry === "ellipsis" ? (
                <span key={`e-${idx}`} className="px-1.5" style={{ color: "var(--text-mute)" }}>
                  ...
                </span>
              ) : (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setPage(entry)}
                  className="min-w-[30px] px-2 py-1.5 rounded-lg border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer"
                  style={{
                    borderColor: entry === safePage ? "var(--olive)" : "var(--border-dim)",
                    background: entry === safePage ? "var(--olive)" : "var(--bg-card)",
                    color: entry === safePage ? "#FFFFFF" : "var(--text-dim)",
                  }}
                >
                  {entry}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-semibold hover:bg-[var(--bg-card)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              style={{ borderColor: "var(--border-dim)", color: "var(--text)" }}
            >
              <span>Next</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
