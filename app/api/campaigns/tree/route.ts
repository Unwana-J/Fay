import { NextRequest, NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export interface CampaignTreeNode {
  id: string;
  campaign_slug: string;
  parent_id: string | null;
  root_id: string;
  depth: number;
  session_id: string;
  user_id?: string | null;
  display_name: string;
  matched_result: string;
  match_pct: number;
  result_payload?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface CampaignTreeResponse {
  campaignSlug: string;
  storageMode: "supabase" | "memory_fallback";
  tableMissing: boolean;
  focusNodeId: string | null;
  userNode?: CampaignTreeNode | null;
  nodes: CampaignTreeNode[];
  branchStats: {
    totalInTree: number;
    descendantCount: number;
    maxDepth: number;
    dominantResult: string | null;
    dominantPct: number;
    ancestorTrail: Array<{ id: string; display_name: string; matched_result: string }>;
  };
  topSeeders: Array<{
    id: string;
    display_name: string;
    matched_result: string;
    descendantCount: number;
    maxDepth: number;
  }>;
}

// In-memory runtime fallback so local dev and pre-migration deploys work seamlessly
const globalForTree = globalThis as unknown as {
  __feyCampaignTreeNodes?: CampaignTreeNode[];
};

export function getInMemoryTreeNodes(): CampaignTreeNode[] {
  if (!globalForTree.__feyCampaignTreeNodes) {
    globalForTree.__feyCampaignTreeNodes = [];
  }
  return globalForTree.__feyCampaignTreeNodes;
}

function getMemNodes(): CampaignTreeNode[] {
  return getInMemoryTreeNodes();
}

function generateShortId(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 7; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function cleanStr(val: unknown, maxLen: number): string | null {
  if (typeof val !== "string") return null;
  const t = val.trim();
  return t ? t.slice(0, maxLen) : null;
}

function computeDescendants(
  nodes: CampaignTreeNode[],
  startId: string
): { count: number; maxDepth: number; resultCounts: Map<string, number> } {
  const childrenMap = new Map<string, CampaignTreeNode[]>();
  const nodeById = new Map<string, CampaignTreeNode>();
  for (const n of nodes) {
    nodeById.set(n.id, n);
    if (n.parent_id) {
      const list = childrenMap.get(n.parent_id) ?? [];
      list.push(n);
      childrenMap.set(n.parent_id, list);
    }
  }

  const startNode = nodeById.get(startId);
  if (!startNode) {
    return { count: 0, maxDepth: 0, resultCounts: new Map() };
  }

  const visited = new Set<string>([startId]);
  const queue: CampaignTreeNode[] = [startNode];
  let count = 0;
  let maxRelDepth = 0;
  const resultCounts = new Map<string, number>();

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const kids = childrenMap.get(cur.id) ?? [];
    for (const kid of kids) {
      if (visited.has(kid.id)) continue;
      visited.add(kid.id);
      count++;
      maxRelDepth = Math.max(maxRelDepth, Math.max(1, kid.depth - startNode.depth));
      resultCounts.set(
        kid.matched_result,
        (resultCounts.get(kid.matched_result) || 0) + 1
      );
      queue.push(kid);
    }
  }

  return { count, maxDepth: maxRelDepth, resultCounts };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const campaignSlug = cleanStr(body?.campaignSlug, 64) || "politician_2027";
    const sessionId = cleanStr(body?.sessionId, 80);
    const userId = cleanStr(body?.userId, 80);
    const displayName = cleanStr(body?.displayName, 24) || "Voter";
    const matchedResult = cleanStr(body?.matchedResult, 64);
    const rawParentId = cleanStr(body?.parentId, 24);
    const challengerName = cleanStr(body?.challengerName, 28);
    const challengerResult = cleanStr(body?.challengerResult, 64);
    const existingRefId = cleanStr(body?.existingRefId, 24);
    const skipIfAlreadyInTree = Boolean(body?.skipIfAlreadyInTree);
    const resultPayload =
      body?.resultPayload && typeof body.resultPayload === "object"
        ? (body.resultPayload as Record<string, unknown>)
        : null;
    const matchPct =
      typeof body?.matchPct === "number"
        ? Math.max(50, Math.min(99, Math.round(body.matchPct)))
        : 85;

    if (!sessionId || !matchedResult) {
      return NextResponse.json(
        { success: false, error: "Missing sessionId or matchedResult." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    // Try Supabase first
    if (isSupabaseConfigured && supabase) {
      // Helper: resolve the intended parent row from rawParentId or legacy ?c= challenger
      const resolveParentRow = async (): Promise<{
        id: string;
        root_id: string;
        depth: number;
      } | null> => {
        if (rawParentId) {
          const { data: parentRow } = await supabase!
            .from("campaign_tree_nodes")
            .select("id, root_id, depth")
            .eq("campaign_slug", campaignSlug)
            .eq("id", rawParentId)
            .maybeSingle();
          if (parentRow) return parentRow;
        }
        if (challengerName && challengerResult) {
          const { data: fallbackParent } = await supabase!
            .from("campaign_tree_nodes")
            .select("id, root_id, depth, session_id")
            .eq("campaign_slug", campaignSlug)
            .ilike("display_name", challengerName)
            .eq("matched_result", challengerResult)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (fallbackParent && fallbackParent.session_id !== sessionId) {
            return {
              id: fallbackParent.id,
              root_id: fallbackParent.root_id,
              depth: fallbackParent.depth,
            };
          }
        }
        return null;
      };

      // Helper: graft an orphan root node (and any of its descendants) under a parent node
      const graftOrphanInSupabase = async (
        orphan: CampaignTreeNode,
        targetParent: { id: string; root_id: string; depth: number }
      ): Promise<CampaignTreeNode> => {
        // Guard against cycles (cannot graft a tree onto itself or its own descendant)
        if (
          orphan.parent_id !== null ||
          orphan.id === targetParent.id ||
          targetParent.root_id === orphan.id
        ) {
          return orphan;
        }
        const depthShift = (targetParent.depth ?? 0) + 1;

        // Shift any existing descendants of this orphan to the new root_id & depth
        const { data: subtree } = await supabase!
          .from("campaign_tree_nodes")
          .select("id, depth")
          .eq("campaign_slug", campaignSlug)
          .eq("root_id", orphan.id);

        if (Array.isArray(subtree)) {
          for (const desc of subtree) {
            if (desc.id === orphan.id) continue;
            await supabase!
              .from("campaign_tree_nodes")
              .update({
                root_id: targetParent.root_id,
                depth: (desc.depth ?? 0) + depthShift,
                updated_at: now,
              })
              .eq("id", desc.id);
          }
        }

        const { data: grafted } = await supabase!
          .from("campaign_tree_nodes")
          .update({
            parent_id: targetParent.id,
            root_id: targetParent.root_id,
            depth: depthShift,
            updated_at: now,
          })
          .eq("id", orphan.id)
          .select("*")
          .single();

        return (grafted as CampaignTreeNode) || orphan;
      };

      // Match by signed-in user_id first (cross-device sync), then by session_id
      let existing: CampaignTreeNode | null = null;
      let fetchErr: { message: string } | null = null;

      if (userId) {
        const res = await supabase
          .from("campaign_tree_nodes")
          .select("*")
          .eq("campaign_slug", campaignSlug)
          .eq("user_id", userId)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (res.error) fetchErr = res.error;
        else if (res.data) existing = res.data as CampaignTreeNode;
      }

      if (!existing && !fetchErr) {
        const res = await supabase
          .from("campaign_tree_nodes")
          .select("*")
          .eq("campaign_slug", campaignSlug)
          .eq("session_id", sessionId)
          .maybeSingle();
        if (res.error) fetchErr = res.error;
        else if (res.data) existing = res.data as CampaignTreeNode;
      }

      if (!fetchErr) {
        const resolvedParent = await resolveParentRow();

        if (skipIfAlreadyInTree) {
          // If the friend's link already carries a node ID:
          // - If it's already in our tree, return it.
          // - If it's a standalone orphan root, GRAFT it onto our branch so they appear!
          if (existingRefId) {
            const { data: refExists } = await supabase
              .from("campaign_tree_nodes")
              .select("*")
              .eq("campaign_slug", campaignSlug)
              .eq("id", existingRefId)
              .maybeSingle();
            if (refExists) {
              let refNode = refExists as CampaignTreeNode;
              if (
                resolvedParent &&
                refNode.parent_id === null &&
                refNode.root_id !== resolvedParent.root_id
              ) {
                refNode = await graftOrphanInSupabase(refNode, resolvedParent);
              }
              return NextResponse.json({
                success: true,
                persisted: true,
                node: refNode,
              });
            }
          }
          // If a leaf with the same name + politician already exists in this tree, don't duplicate
          if (resolvedParent) {
            const { data: dupInTree } = await supabase
              .from("campaign_tree_nodes")
              .select("*")
              .eq("campaign_slug", campaignSlug)
              .eq("root_id", resolvedParent.root_id)
              .ilike("display_name", displayName)
              .eq("matched_result", matchedResult)
              .limit(1)
              .maybeSingle();
            if (dupInTree) {
              return NextResponse.json({
                success: true,
                persisted: true,
                node: dupInTree as CampaignTreeNode,
              });
            }
          }
        }

        if (existing) {
          // If this player was previously an orphan root and now arrived via an inviter, graft them!
          if (resolvedParent && existing.parent_id === null) {
            existing = await graftOrphanInSupabase(existing, resolvedParent);
          }

          // Retake or cross-device link: update leaf color, user_id & result_payload in place
          const { data: updated, error: updErr } = await supabase
            .from("campaign_tree_nodes")
            .update({
              display_name: displayName,
              matched_result: matchedResult,
              match_pct: matchPct,
              user_id: userId ?? existing.user_id ?? null,
              result_payload: resultPayload ?? existing.result_payload ?? null,
              updated_at: now,
            })
            .eq("id", existing.id)
            .select("*")
            .single();

          if (!updErr && updated) {
            return NextResponse.json({
              success: true,
              persisted: true,
              node: updated as CampaignTreeNode,
            });
          }
        } else {
          const newId = generateShortId();
          const parentId = resolvedParent ? resolvedParent.id : null;
          const rootId = resolvedParent ? resolvedParent.root_id : newId;
          const depth = resolvedParent ? (resolvedParent.depth ?? 0) + 1 : 0;

          const { data: inserted, error: insErr } = await supabase
            .from("campaign_tree_nodes")
            .insert({
              id: newId,
              campaign_slug: campaignSlug,
              parent_id: parentId,
              root_id: rootId,
              depth,
              session_id: sessionId,
              user_id: userId,
              display_name: displayName,
              matched_result: matchedResult,
              match_pct: matchPct,
              result_payload: resultPayload,
              created_at: now,
              updated_at: now,
            })
            .select("*")
            .single();

          if (!insErr && inserted) {
            return NextResponse.json({
              success: true,
              persisted: true,
              node: inserted as CampaignTreeNode,
            });
          }
        }
      }
    }

    // In-memory fallback
    const mem = getMemNodes();
    const resolveMemParent = (): CampaignTreeNode | null => {
      if (rawParentId) {
        const p = mem.find(
          (n) => n.campaign_slug === campaignSlug && n.id === rawParentId
        );
        if (p) return p;
      }
      if (challengerName && challengerResult) {
        const fb = [...mem]
          .reverse()
          .find(
            (n) =>
              n.campaign_slug === campaignSlug &&
              n.session_id !== sessionId &&
              n.display_name.toLowerCase() === challengerName.toLowerCase() &&
              n.matched_result === challengerResult
          );
        if (fb) return fb;
      }
      return null;
    };

    const graftOrphanInMem = (
      orphan: CampaignTreeNode,
      targetParent: CampaignTreeNode
    ) => {
      if (
        orphan.parent_id !== null ||
        orphan.id === targetParent.id ||
        targetParent.root_id === orphan.id
      ) {
        return;
      }
      const oldRootId = orphan.id;
      const shift = targetParent.depth + 1;
      for (const n of mem) {
        if (n.campaign_slug === campaignSlug && n.root_id === oldRootId) {
          n.root_id = targetParent.root_id;
          n.depth += shift;
          n.updated_at = now;
        }
      }
      orphan.parent_id = targetParent.id;
    };

    const memParent = resolveMemParent();

    if (skipIfAlreadyInTree) {
      if (existingRefId) {
        const refMem = mem.find(
          (n) => n.campaign_slug === campaignSlug && n.id === existingRefId
        );
        if (refMem) {
          if (memParent && refMem.parent_id === null && refMem.root_id !== memParent.root_id) {
            graftOrphanInMem(refMem, memParent);
          }
          return NextResponse.json({ success: true, persisted: false, node: refMem });
        }
      }
      if (memParent) {
        const dupMem = mem.find(
          (n) =>
            n.campaign_slug === campaignSlug &&
            n.root_id === memParent.root_id &&
            n.display_name.toLowerCase() === displayName.toLowerCase() &&
            n.matched_result === matchedResult
        );
        if (dupMem) {
          return NextResponse.json({ success: true, persisted: false, node: dupMem });
        }
      }
    }

    const existingMem =
      (userId
        ? mem.find(
            (n) => n.campaign_slug === campaignSlug && n.user_id === userId
          )
        : undefined) ??
      mem.find(
        (n) => n.campaign_slug === campaignSlug && n.session_id === sessionId
      );
    if (existingMem) {
      if (memParent && existingMem.parent_id === null) {
        graftOrphanInMem(existingMem, memParent);
      }
      existingMem.display_name = displayName;
      existingMem.matched_result = matchedResult;
      existingMem.match_pct = matchPct;
      if (userId) existingMem.user_id = userId;
      if (resultPayload) existingMem.result_payload = resultPayload;
      existingMem.updated_at = now;
      return NextResponse.json({
        success: true,
        persisted: false,
        node: existingMem,
      });
    }

    const newId = generateShortId();
    const parentId = memParent && memParent.id !== newId ? memParent.id : null;
    const rootId = memParent && memParent.id !== newId ? memParent.root_id : newId;
    const depth = memParent && memParent.id !== newId ? memParent.depth + 1 : 0;

    const created: CampaignTreeNode = {
      id: newId,
      campaign_slug: campaignSlug,
      parent_id: parentId,
      root_id: rootId,
      depth,
      session_id: sessionId,
      user_id: userId,
      display_name: displayName,
      matched_result: matchedResult,
      match_pct: matchPct,
      result_payload: resultPayload,
      created_at: now,
      updated_at: now,
    };
    mem.push(created);
    if (mem.length > 5000) mem.splice(0, mem.length - 5000);

    return NextResponse.json({
      success: true,
      persisted: false,
      node: created,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to record tree node." },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  const campaignSlug =
    req.nextUrl.searchParams.get("campaign")?.trim() || "politician_2027";
  const nodeParam = req.nextUrl.searchParams.get("node")?.trim() || null;
  const userIdParam = req.nextUrl.searchParams.get("userId")?.trim() || null;

  let allNodes: CampaignTreeNode[] = [];
  let storageMode: "supabase" | "memory_fallback" = "memory_fallback";
  let tableMissing = false;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from("campaign_tree_nodes")
      .select("*")
      .eq("campaign_slug", campaignSlug)
      .order("created_at", { ascending: true })
      .limit(2000);

    if (!error && Array.isArray(data)) {
      allNodes = data as CampaignTreeNode[];
      storageMode = "supabase";
    } else {
      tableMissing = Boolean(
        error && /relation .* does not exist|42P01|schema cache/i.test(error.message)
      );
      allNodes = getMemNodes().filter((n) => n.campaign_slug === campaignSlug);
    }
  } else {
    allNodes = getMemNodes().filter((n) => n.campaign_slug === campaignSlug);
  }

  // Compute Top Seeders across the campaign
  const topSeeders = allNodes
    .map((n) => {
      const stats = computeDescendants(allNodes, n.id);
      return {
        id: n.id,
        display_name: n.display_name,
        matched_result: n.matched_result,
        descendantCount: stats.count,
        maxDepth: stats.maxDepth,
      };
    })
    .filter((s) => s.descendantCount > 0)
    .sort((a, b) => b.descendantCount - a.descendantCount)
    .slice(0, 8);

  // Find the signed-in user's node if userId was requested (for cross-device sync)
  const userNode = userIdParam
    ? [...allNodes]
        .reverse()
        .find((n) => n.user_id && n.user_id === userIdParam) ?? null
    : null;

  // If a specific node (or userId) is requested, scope to its tree (root_id)
  const focusNode = nodeParam
    ? allNodes.find((n) => n.id === nodeParam) ?? null
    : userNode;

  const visibleNodes = focusNode
    ? allNodes.filter((n) => n.root_id === focusNode.root_id)
    : allNodes.slice(-180);

  // Build ancestor trail for focusNode
  const nodeById = new Map(visibleNodes.map((n) => [n.id, n]));
  const ancestorTrail: Array<{
    id: string;
    display_name: string;
    matched_result: string;
  }> = [];

  if (focusNode) {
    let cur: CampaignTreeNode | undefined = focusNode;
    const guard = new Set<string>();
    while (cur && !guard.has(cur.id)) {
      guard.add(cur.id);
      ancestorTrail.unshift({
        id: cur.id,
        display_name: cur.display_name,
        matched_result: cur.matched_result,
      });
      cur = cur.parent_id ? nodeById.get(cur.parent_id) : undefined;
    }
  }

  // Compute branch stats for focusNode (or whole canopy if global)
  let descendantCount = 0;
  let maxDepth = 0;
  const resultCounts = new Map<string, number>();

  if (focusNode) {
    const desc = computeDescendants(visibleNodes, focusNode.id);
    descendantCount = desc.count;
    maxDepth = desc.maxDepth;
    desc.resultCounts.forEach((v, k) => resultCounts.set(k, v));
    resultCounts.set(
      focusNode.matched_result,
      (resultCounts.get(focusNode.matched_result) || 0) + 1
    );
  } else {
    descendantCount = Math.max(0, visibleNodes.length - 1);
    maxDepth = visibleNodes.reduce((m, n) => Math.max(m, n.depth), 0);
    for (const n of visibleNodes) {
      resultCounts.set(
        n.matched_result,
        (resultCounts.get(n.matched_result) || 0) + 1
      );
    }
  }

  let dominantResult: string | null = null;
  let dominantCount = 0;
  const totalCounted = Array.from(resultCounts.values()).reduce((a, b) => a + b, 0);
  for (const [k, v] of resultCounts.entries()) {
    if (v > dominantCount) {
      dominantCount = v;
      dominantResult = k;
    }
  }

  const payload: CampaignTreeResponse = {
    campaignSlug,
    storageMode,
    tableMissing,
    focusNodeId: focusNode?.id ?? null,
    userNode,
    nodes: visibleNodes,
    branchStats: {
      totalInTree: visibleNodes.length,
      descendantCount,
      maxDepth,
      dominantResult,
      dominantPct:
        totalCounted > 0 ? Math.round((dominantCount / totalCounted) * 100) : 0,
      ancestorTrail,
    },
    topSeeders,
  };

  return NextResponse.json({ success: true, tree: payload });
}
