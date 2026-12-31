"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { POLITICIAN_MAP, type PoliticianId } from "@/lib/politician-quiz";
import type { CampaignTreeNode } from "@/app/api/campaigns/tree/route";

interface CampaignCanopyTreeProps {
  nodes: CampaignTreeNode[];
  focusNodeId?: string | null;
  heightClass?: string;
  compact?: boolean;
}

interface PositionedNode {
  node: CampaignTreeNode;
  x: number;
  y: number;
  angleDeg: number;
  parentX: number | null;
  parentY: number | null;
  parentName: string | null;
  visualDepth: number;
}

const CANVAS_W = 920;
const CANVAS_H = 600;
const VIRTUAL_ROOT_ID = "__fey_grove_root__";

function hashJitter(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) % 997;
  }
  return (h / 997 - 0.5) * 2; // -1..1
}

function getPoliticianMeta(id: string) {
  if (id in POLITICIAN_MAP) {
    const p = POLITICIAN_MAP[id as PoliticianId];
    return {
      name: p.name,
      shortName: p.shortName,
      initials: p.initials,
      accentColor: p.accentColor,
      archetype: p.archetype,
    };
  }
  return {
    name: id.replace(/[-_]+/g, " "),
    shortName: id.slice(0, 10),
    initials: id.slice(0, 2).toUpperCase(),
    accentColor: "#444E2C",
    archetype: "Voter",
  };
}

function buildBotanicalLayout(
  rawNodes: CampaignTreeNode[],
  options?: { compact?: boolean; focusNodeId?: string | null }
): {
  positioned: PositionedNode[];
  hasVirtualRoot: boolean;
  trunkX: number;
  trunkY: number;
  hiddenAncestors: number;
} {
  const trunkX = CANVAS_W / 2;
  const trunkY = CANVAS_H - 54;

  if (rawNodes.length === 0) {
    return {
      positioned: [],
      hasVirtualRoot: false,
      trunkX,
      trunkY,
      hiddenAncestors: 0,
    };
  }

  let workingNodes = rawNodes;
  let hiddenAncestors = 0;

  // In compact mode (inline Result card), window deep/large trees to the player's
  // immediate 4-generation neighborhood (grandparent -> inviter -> you -> children)
  // so the inline preview always stays spacious and artistic.
  if (options?.compact && options?.focusNodeId) {
    const fullById = new Map(rawNodes.map((n) => [n.id, n]));
    const focus = fullById.get(options.focusNodeId);
    if (focus && (focus.depth >= 3 || rawNodes.length > 26)) {
      let localRoot: CampaignTreeNode = focus;
      let stepsUp = 0;
      while (localRoot.parent_id && stepsUp < 2) {
        const p = fullById.get(localRoot.parent_id);
        if (!p) break;
        localRoot = p;
        stepsUp++;
      }
      hiddenAncestors = localRoot.depth;

      // Collect localRoot + up to 3 levels below it (capped at 24 leaves)
      const fullChildren = new Map<string, CampaignTreeNode[]>();
      for (const n of rawNodes) {
        if (n.parent_id) {
          const list = fullChildren.get(n.parent_id) ?? [];
          list.push(n);
          fullChildren.set(n.parent_id, list);
        }
      }
      const picked: CampaignTreeNode[] = [];
      const seen = new Set<string>([localRoot.id]);
      const queue: Array<{ node: CampaignTreeNode; relDepth: number }> = [
        { node: localRoot, relDepth: 0 },
      ];
      while (queue.length > 0 && picked.length < 24) {
        const { node, relDepth } = queue.shift()!;
        picked.push(node);
        if (relDepth >= 3) continue;
        const kids = fullChildren.get(node.id) ?? [];
        for (const k of kids) {
          if (seen.has(k.id)) continue;
          seen.add(k.id);
          queue.push({ node: k, relDepth: relDepth + 1 });
        }
      }
      workingNodes = picked;
    }
  }

  // Cap at 140 nodes for crisp visual clarity on full canopy
  const nodes = workingNodes.slice(0, 140);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, CampaignTreeNode[]>();

  const roots: CampaignTreeNode[] = [];
  for (const n of nodes) {
    if (n.parent_id && byId.has(n.parent_id) && n.parent_id !== n.id) {
      const list = childrenMap.get(n.parent_id) ?? [];
      list.push(n);
      childrenMap.set(n.parent_id, list);
    } else {
      roots.push(n);
    }
  }

  const hasVirtualRoot = roots.length > 1;
  if (hasVirtualRoot) {
    childrenMap.set(VIRTUAL_ROOT_ID, roots);
  }

  // Compute subtree weight (leaf count) for balanced angular spreading
  const weightMap = new Map<string, number>();
  const visiting = new Set<string>();

  function getWeight(id: string): number {
    if (weightMap.has(id)) return weightMap.get(id)!;
    if (visiting.has(id)) return 1;
    visiting.add(id);
    const kids = childrenMap.get(id) ?? [];
    const w =
      kids.length === 0
        ? 1
        : kids.reduce((sum, kid) => sum + getWeight(kid.id), 0);
    weightMap.set(id, Math.max(1, w));
    return Math.max(1, w);
  }

  const topId = hasVirtualRoot ? VIRTUAL_ROOT_ID : roots[0].id;
  getWeight(topId);

  // Measure max depth and keep a generous minimum spacing (>= 84px) so deep
  // 10+ generation chains grow vertically instead of squishing leaves together.
  let maxVisualDepth = 0;
  function measureDepth(id: string, d: number, seen: Set<string>) {
    if (seen.has(id)) return;
    seen.add(id);
    maxVisualDepth = Math.max(maxVisualDepth, d);
    const kids = childrenMap.get(id) ?? [];
    for (const k of kids) measureDepth(k.id, d + 1, seen);
  }
  measureDepth(topId, 0, new Set());

  const stepRadius =
    maxVisualDepth <= 1
      ? 145
      : Math.max(84, Math.min(135, 440 / Math.max(1, maxVisualDepth)));

  const positioned: PositionedNode[] = [];
  const placed = new Set<string>();

  function placeNode(
    id: string,
    x: number,
    y: number,
    angleRad: number,
    arcStart: number,
    arcEnd: number,
    parentX: number | null,
    parentY: number | null,
    parentName: string | null,
    visualDepth: number
  ) {
    if (placed.has(id)) return;
    placed.add(id);

    const node = byId.get(id);
    if (node) {
      positioned.push({
        node,
        x,
        y,
        angleDeg: (angleRad * 180) / Math.PI + 90,
        parentX,
        parentY,
        parentName,
        visualDepth,
      });
    }

    const kids = childrenMap.get(id) ?? [];
    if (kids.length === 0) return;

    const totalWeight = kids.reduce((sum, k) => sum + getWeight(k.id), 0);
    let cursor = arcStart;

    for (const kid of kids) {
      const share = getWeight(kid.id) / totalWeight;
      const kidSpan = (arcEnd - arcStart) * share;
      const midAngle = cursor + kidSpan / 2;
      const jitter = hashJitter(kid.id);
      const r =
        stepRadius *
        (0.88 + (visualDepth === 0 ? 0.14 : 0) + jitter * 0.1);

      // Allow coordinates to expand naturally beyond CANVAS_H for deep chains
      // (auto-fitted cleanly by our dynamic SVG viewBox)
      const kx = x + Math.cos(midAngle) * r * 1.18;
      const ky = Math.min(trunkY - 24, y + Math.sin(midAngle) * r * 0.96);

      // Keep outer sibling leaves generously spaced so labels stay crisp
      const childSpread = Math.max(0.55, Math.min(kidSpan * 1.25, 1.55));
      placeNode(
        kid.id,
        kx,
        ky,
        midAngle,
        midAngle - childSpread / 2,
        midAngle + childSpread / 2,
        x,
        y,
        node?.display_name ?? null,
        visualDepth + 1
      );

      cursor += kidSpan;
    }
  }

  // Fan upward from -162deg to -18deg (centered straight up at -90deg = -PI/2)
  const fanStart = (-162 * Math.PI) / 180;
  const fanEnd = (-18 * Math.PI) / 180;

  if (hasVirtualRoot) {
    placeNode(
      VIRTUAL_ROOT_ID,
      trunkX,
      trunkY,
      -Math.PI / 2,
      fanStart,
      fanEnd,
      null,
      null,
      null,
      0
    );
  } else {
    placeNode(
      roots[0].id,
      trunkX,
      trunkY - 46,
      -Math.PI / 2,
      fanStart,
      fanEnd,
      trunkX,
      trunkY + 18,
      null,
      1
    );
  }

  return { positioned, hasVirtualRoot, trunkX, trunkY, hiddenAncestors };
}

export default function CampaignCanopyTree({
  nodes,
  focusNodeId,
  heightClass = "h-[430px] sm:h-[540px]",
  compact = false,
}: CampaignCanopyTreeProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    compact ? null : focusNodeId ?? null
  );
  const [filterPolitician, setFilterPolitician] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);

  const { positioned, trunkX, trunkY, hiddenAncestors } = useMemo(
    () => buildBotanicalLayout(nodes, { compact, focusNodeId }),
    [nodes, compact, focusNodeId]
  );

  // Auto-fit SVG viewBox to the actual tree bounding box with generous top clearance
  // so leaves and halos never collide with the header bar or borders.
  const viewBox = useMemo(() => {
    if (positioned.length === 0) return `0 0 ${CANVAS_W} ${CANVAS_H}`;
    let minX = trunkX - 130;
    let maxX = trunkX + 130;
    let minY = trunkY - 120;
    let maxY = trunkY + 52;
    for (const p of positioned) {
      minX = Math.min(minX, p.x - 84);
      maxX = Math.max(maxX, p.x + 84);
      minY = Math.min(minY, p.y - 82);
      maxY = Math.max(maxY, p.y + 52);
    }
    const w = Math.max(380, maxX - minX);
    const h = Math.max(260, maxY - minY);
    return `${Math.round(minX)} ${Math.round(minY)} ${Math.round(w)} ${Math.round(h)}`;
  }, [positioned, trunkX, trunkY]);

  // Build legend of politicians present in this tree
  const legendItems = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of positioned) {
      counts.set(
        p.node.matched_result,
        (counts.get(p.node.matched_result) || 0) + 1
      );
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({
        id,
        count,
        ...getPoliticianMeta(id),
      }))
      .sort((a, b) => b.count - a.count);
  }, [positioned]);

  const activeSelection = useMemo(() => {
    if (!selectedId) return null;
    return positioned.find((p) => p.node.id === selectedId) ?? null;
  }, [positioned, selectedId]);

  if (nodes.length === 0) {
    return (
      <div
        className="rounded-3xl border p-8 sm:p-12 text-center space-y-2"
        style={{
          backgroundColor: "#F7F3E9",
          borderColor: "rgba(68, 78, 44, 0.25)",
        }}
      >
        <p className="font-serif text-xl" style={{ color: "var(--text)" }}>
          The first seed hasn&apos;t sprouted yet
        </p>
        <p className="text-sm" style={{ color: "var(--text-dim)" }}>
          Complete the 12-question test and share your link with a friend to start
          growing the Constituency Canopy.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Artistic Parchment SVG Frame */}
      <div
        className={`relative w-full ${heightClass} rounded-3xl border overflow-hidden select-none flex flex-col`}
        style={{
          background:
            "radial-gradient(circle at 50% 48%, #FBF8F1 0%, #F4EFE2 62%, #ECE5D4 100%)",
          borderColor: "rgba(68, 78, 44, 0.28)",
        }}
      >
        {/* Subtle inner editorial border */}
        <div
          className="pointer-events-none absolute inset-3 rounded-2xl border"
          style={{ borderColor: "rgba(166, 124, 30, 0.22)" }}
        />

        {/* Dedicated Non-Overlapping Top Bar (full view only — compact card already has its own header) */}
        {!compact && (
          <div className="relative z-10 flex items-center justify-between px-6 pt-5 pb-1 shrink-0">
            <p
              className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--olive-text)" }}
            >
              Constituency Canopy · {nodes.length}{" "}
              {nodes.length === 1 ? "Leaf" : "Leaves"}
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.2).toFixed(2))))}
                className="p-1.5 rounded-lg border bg-[#FAF8F2]/90 backdrop-blur-xs cursor-pointer"
                style={{ borderColor: "rgba(68, 78, 44, 0.22)", color: "var(--text)" }}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Reset zoom"
                onClick={() => setZoom(1)}
                className="p-1.5 rounded-lg border bg-[#FAF8F2]/90 backdrop-blur-xs cursor-pointer"
                style={{ borderColor: "rgba(68, 78, 44, 0.22)", color: "var(--text)" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.2).toFixed(2))))}
                className="p-1.5 rounded-lg border bg-[#FAF8F2]/90 backdrop-blur-xs cursor-pointer"
                style={{ borderColor: "rgba(68, 78, 44, 0.22)", color: "var(--text)" }}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable / Zoomable Botanical SVG */}
        <div className={`w-full flex-1 min-h-0 overflow-auto flex items-center justify-center ${compact ? "p-3" : "px-3 pb-3"}`}>
          <svg
            viewBox={viewBox}
            className="w-full h-full transition-transform duration-200 origin-center"
            style={{ transform: `scale(${zoom})` }}
            onClick={() => setSelectedId(null)}
          >
            {/* Soft ground arc */}
            <path
              d={`M ${trunkX - 150} ${trunkY + 26} Q ${trunkX} ${trunkY + 2} ${trunkX + 150} ${trunkY + 26}`}
              fill="none"
              stroke="rgba(68, 78, 44, 0.28)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            {/* Trunk base */}
            <path
              d={`M ${trunkX} ${trunkY + 18} Q ${trunkX - 3} ${trunkY - 6} ${trunkX} ${trunkY - 28}`}
              fill="none"
              stroke="#4E553B"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={hiddenAncestors > 0 ? "5 4" : undefined}
            />
            {hiddenAncestors > 0 && (
              <text
                x={trunkX}
                y={trunkY + 38}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#5C615C"
                stroke="#F6F1E6"
                strokeWidth="4"
                style={{ paintOrder: "stroke fill", pointerEvents: "none" }}
              >
                ↑ +{hiddenAncestors} earlier {hiddenAncestors === 1 ? "generation" : "generations"}
              </text>
            )}

            {/* Organic Tapered Branches */}
            {positioned.map((item) => {
              if (item.parentX === null || item.parentY === null) return null;
              const mx = (item.parentX + item.x) / 2;
              const my = (item.parentY + item.y) / 2;
              const curveOffset = hashJitter(item.node.id) * 26;
              const cx1 = item.parentX + (mx - item.parentX) * 0.4 + curveOffset * 0.4;
              const cy1 = item.parentY - 24;
              const cx2 = mx + curveOffset;
              const cy2 = my + 12;
              const strokeW = Math.max(1.3, 4.4 - item.visualDepth * 0.65);
              const isDimmed =
                filterPolitician !== null &&
                item.node.matched_result !== filterPolitician;

              return (
                <path
                  key={`branch-${item.node.id}`}
                  d={`M ${item.parentX} ${item.parentY} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${item.x} ${item.y}`}
                  fill="none"
                  stroke="#535A3E"
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  opacity={isDimmed ? 0.18 : 0.68}
                />
              );
            })}

            {/* Botanical Leaves (Politician-colored) */}
            {positioned.map((item, idx) => {
              const meta = getPoliticianMeta(item.node.matched_result);
              const isFocus = item.node.id === focusNodeId;
              const isSelected = item.node.id === selectedId;
              const isDimmed =
                filterPolitician !== null &&
                item.node.matched_result !== filterPolitician;
              const scale = isFocus ? 1.25 : isSelected ? 1.2 : 1;

              return (
                <motion.g
                  key={item.node.id}
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{
                    opacity: isDimmed ? 0.2 : 1,
                    scale,
                  }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(idx * 0.015, 0.5),
                    ease: "easeOut",
                  }}
                  style={{
                    transformOrigin: `${item.x}px ${item.y}px`,
                    cursor: "pointer",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(item.node.id);
                  }}
                >
                  {/* Gold Halo for Current Player's Leaf */}
                  {(isFocus || isSelected) && (
                    <circle
                      cx={item.x}
                      cy={item.y}
                      r={20}
                      fill="none"
                      stroke="#A67C1E"
                      strokeWidth={isFocus ? 2.4 : 1.8}
                      strokeDasharray={isFocus ? undefined : "3 3"}
                      opacity={0.9}
                    />
                  )}

                  {/* Pointed Botanical Leaf Shape */}
                  <g
                    transform={`translate(${item.x}, ${item.y}) rotate(${item.angleDeg})`}
                  >
                    <path
                      d="M 0 -17 C 11 -10, 12 6, 0 15 C -12 6, -11 -10, 0 -17 Z"
                      fill={meta.accentColor}
                      stroke="#FAF8F2"
                      strokeWidth="1.4"
                    />
                    {/* Delicate center vein */}
                    <path
                      d="M 0 -12 L 0 11"
                      stroke="rgba(250, 248, 242, 0.5)"
                      strokeWidth="1"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* Crisp Name Label with Parchment Halo so branches/trunk never obscure text */}
                  {(isFocus ||
                    isSelected ||
                    positioned.length <= 24 ||
                    item.visualDepth <= 1) && (
                    <text
                      x={item.x}
                      y={item.visualDepth <= 1 ? item.y + 34 : item.y + 29}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight={isFocus ? "700" : "600"}
                      fill="#1F2418"
                      stroke="#F6F1E6"
                      strokeWidth="5"
                      strokeLinejoin="round"
                      style={{
                        pointerEvents: "none",
                        paintOrder: "stroke fill",
                      }}
                    >
                      {item.node.display_name.slice(0, 14)}
                    </text>
                  )}
                </motion.g>
              );
            })}
          </svg>
        </div>

        {/* Selected Leaf Detail Pill */}
        {activeSelection && (
          <div
            className="absolute bottom-4 left-4 right-4 sm:left-6 sm:right-auto sm:max-w-sm z-20 rounded-2xl p-3.5 border shadow-md bg-[#FAF8F2]/95 backdrop-blur-xs flex items-center gap-3"
            style={{ borderColor: "rgba(68, 78, 44, 0.28)" }}
          >
            {(() => {
              const meta = getPoliticianMeta(activeSelection.node.matched_result);
              return (
                <>
                  <div
                    className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-serif text-sm font-bold"
                    style={{ backgroundColor: meta.accentColor, color: "#FAF8F2" }}
                  >
                    {meta.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-sm font-semibold truncate"
                      style={{ color: "var(--text)" }}
                    >
                      {activeSelection.node.display_name}
                      {activeSelection.node.id === focusNodeId ? " (You)" : ""}
                    </p>
                    <p
                      className="text-xs truncate"
                      style={{ color: "var(--olive-text)" }}
                    >
                      {activeSelection.node.match_pct}% {meta.name}
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--text-dim)" }}>
                      Generation {activeSelection.node.depth + 1}
                      {activeSelection.parentName
                        ? ` · Invited by ${activeSelection.parentName}`
                        : " · Original Seed"}
                    </p>
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </div>

      {/* Politician Color Legend / Filter Bar */}
      {!compact && legendItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterPolitician(null)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer"
            style={{
              backgroundColor:
                filterPolitician === null ? "var(--olive)" : "transparent",
              color:
                filterPolitician === null ? "#FAF8F2" : "var(--text-dim)",
              borderColor:
                filterPolitician === null
                  ? "var(--olive)"
                  : "var(--border-dim)",
            }}
          >
            All Leaves ({positioned.length})
          </button>

          {legendItems.map((item) => {
            const active = filterPolitician === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setFilterPolitician((prev) =>
                    prev === item.id ? null : item.id
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer"
                style={{
                  backgroundColor: active
                    ? item.accentColor
                    : "var(--bg)",
                  color: active ? "#FAF8F2" : "var(--text)",
                  borderColor: active
                    ? item.accentColor
                    : "var(--border-dim)",
                }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: active ? "#FAF8F2" : item.accentColor,
                  }}
                />
                <span>{item.shortName}</span>
                <span className="font-mono text-[10px] opacity-75">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
