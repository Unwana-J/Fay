import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import {
  buildOgFontOptions,
  FeyButterflyMark,
  getOgFonts,
} from "@/lib/og-shared";
import {
  decodePoliticianChallenge,
  POLITICIAN_MAP,
  type PoliticianChallengePayload,
  type PoliticianId,
  type SavedPoliticianRecord,
} from "@/lib/politician-quiz";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getInMemoryTreeNodes } from "@/app/api/campaigns/tree/route";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("c");
  const nodeId = searchParams.get("id")?.trim();
  let challenge: PoliticianChallengePayload | null =
    decodePoliticianChallenge(code);

  if (!challenge && nodeId) {
    let foundNode = null;
    if (isSupabaseConfigured && supabase) {
      const { data } = await supabase
        .from("campaign_tree_nodes")
        .select("display_name, matched_result, match_pct, result_payload")
        .eq("id", nodeId)
        .maybeSingle();
      if (data) foundNode = data;
    }
    if (!foundNode) {
      foundNode = getInMemoryTreeNodes().find((n) => n.id === nodeId) ?? null;
    }
    if (foundNode && foundNode.matched_result in POLITICIAN_MAP) {
      const primaryId = foundNode.matched_result as PoliticianId;
      const saved = foundNode.result_payload as Partial<SavedPoliticianRecord> | null;
      const mateId = saved?.result?.runningMate?.id;
      challenge = {
        n: foundNode.display_name || "A friend",
        p: primaryId,
        m: Math.max(50, Math.min(99, Math.round(foundNode.match_pct || 88))),
        r: mateId && mateId in POLITICIAN_MAP ? mateId : primaryId,
      };
    }
  }

  const ogFonts = await getOgFonts();
  const serifFont = ogFonts ? "Lora" : "serif";
  const sansFont = ogFonts ? "Inter" : "sans-serif";

  const pol = challenge ? POLITICIAN_MAP[challenge.p] : null;
  const mate = challenge ? POLITICIAN_MAP[challenge.r] : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "52px 68px",
          background: "#F4EFE6",
          color: "#14180B",
          fontFamily: serifFont,
          position: "relative",
        }}
      >
        {/* Top accent bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "10px",
            background: "linear-gradient(90deg, #444E2C 0%, #7A1C2E 100%)",
            display: "flex",
          }}
        />

        {/* Editorial inner frame */}
        <div
          style={{
            position: "absolute",
            top: "24px",
            left: "24px",
            right: "24px",
            bottom: "24px",
            border: "2px solid rgba(68, 78, 44, 0.25)",
            borderRadius: "24px",
            display: "flex",
          }}
        />

        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            zIndex: 2,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <FeyButterflyMark size={42} />
            <div
              style={{
                display: "flex",
                fontSize: 34,
                fontWeight: 700,
                color: "#444E2C",
                letterSpacing: "-0.02em",
              }}
            >
              Fey
            </div>
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 16,
              fontFamily: sansFont,
              fontWeight: 700,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: "#A67C1E",
            }}
          >
            THE PARLOR · ELECTORAL MATCH
          </div>
        </div>

        {/* Center Content */}
        {challenge && pol && mate ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "44px",
              zIndex: 2,
            }}
          >
            {/* Monogram Crest */}
            <div
              style={{
                width: "196px",
                height: "196px",
                borderRadius: "999px",
                background: pol.accentColor,
                border: "8px solid rgba(250, 248, 242, 0.8)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FAF8F2",
                fontSize: 82,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {pol.initials}
            </div>

            {/* Text Column */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "12px",
                flex: 1,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    background: "#7A1C2E",
                    color: "#FAF8F2",
                    fontFamily: sansFont,
                    fontSize: 20,
                    fontWeight: 700,
                    padding: "6px 18px",
                    borderRadius: "999px",
                  }}
                >
                  {challenge.m}% MATCH
                </div>
                <div
                  style={{
                    display: "flex",
                    fontFamily: sansFont,
                    fontSize: 20,
                    fontWeight: 600,
                    color: "#5C615C",
                  }}
                >
                  {challenge.n.slice(0, 20)} matched with
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: 64,
                  fontWeight: 700,
                  color: "#14180B",
                  lineHeight: 1.05,
                  letterSpacing: "-0.02em",
                }}
              >
                {pol.name}
              </div>

              <div
                style={{
                  display: "flex",
                  fontSize: 28,
                  fontStyle: "italic",
                  color: "#444E2C",
                }}
              >
                {pol.archetype}
              </div>

              <div
                style={{
                  display: "flex",
                  marginTop: "6px",
                  fontFamily: sansFont,
                  fontSize: 20,
                  color: "#7A1C2E",
                  fontWeight: 600,
                }}
              >
                Running Mate: {mate.name}
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              zIndex: 2,
            }}
          >
            <div
              style={{
                display: "flex",
                fontFamily: sansFont,
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: 3,
                textTransform: "uppercase",
                color: "#7A1C2E",
              }}
            >
              12 EVERYDAY NIGERIAN SCENARIOS · 90 SECONDS
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 70,
                fontWeight: 700,
                color: "#14180B",
                lineHeight: 1.08,
                letterSpacing: "-0.02em",
              }}
            >
              Which Nigerian Politician Are You?
            </div>

            <div
              style={{
                display: "flex",
                fontFamily: sansFont,
                fontSize: 26,
                color: "#444E2C",
                lineHeight: 1.4,
              }}
            >
              From ₦18,500 Bolt surges to VI group dinner bills — discover your
              Electoral Match, Running Mate, and Coalition score.
            </div>
          </div>
        )}

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1.5px solid rgba(68, 78, 44, 0.22)",
            paddingTop: "18px",
            zIndex: 2,
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: sansFont,
              fontSize: 19,
              fontWeight: 600,
              color: "#444E2C",
            }}
          >
            fey.lokinlabs.com.ng/games/politician
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: sansFont,
              fontSize: 19,
              fontWeight: 700,
              color: "#7A1C2E",
            }}
          >
            {challenge
              ? `Check your coalition with ${challenge.n.slice(0, 16)} →`
              : "Take the 12-question test →"}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      ...buildOgFontOptions(ogFonts),
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=604800",
      },
    }
  );
}
