import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { buildOgFontOptions, FeyButterflyMark, getOgFonts } from "@/lib/og-shared";

export const runtime = "edge";

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") || "primer"; // "primer" | "classroom" | "topic"
    const title = truncate(
      searchParams.get("title") || "How does Optical Character Recognition (OCR) work?",
      128
    );
    const category = truncate(searchParams.get("category") || "Technology", 28);
    const classroomTitle = truncate(searchParams.get("classroom") || "Fey Classroom", 48);
    const studiedBy = truncate(searchParams.get("by") || "Fey Scholars", 42);
    const slotLabel = truncate(searchParams.get("slot") || "", 24);
    const speakingSec = searchParams.get("sec") || "90";
    const totalTopics = searchParams.get("topics") || "3";
    const isPublic = searchParams.get("public") === "1";
    const hasAudio = searchParams.get("audio") === "1";

    const isPrimer = mode === "primer";
    const isClassroomOverview = mode === "classroom";

    const badgeText = isPrimer
      ? ""
      : isClassroomOverview
      ? isPublic
        ? "PUBLIC CLASSROOM"
        : "FEY CLASSROOM"
      : slotLabel
      ? slotLabel.toUpperCase()
      : "CLASSROOM TOPIC";

    const headlineFontSize = isClassroomOverview
      ? title.length > 34
        ? 56
        : 66
      : title.length > 96
      ? 46
      : title.length > 68
      ? 52
      : 58;

    const ogFonts = await getOgFonts();
    const serifFont = ogFonts ? "Lora" : "serif";
    const sansFont = ogFonts ? "Inter" : "sans-serif";

    const subtitle = isPrimer
      ? hasAudio
        ? `Get the basics, curated reading, and a ${speakingSec}s voice breakdown.`
        : `Get the basics, curated reading, and test your understanding in ${speakingSec}s.`
      : isClassroomOverview
      ? `${totalTopics}-Topic Classroom · ${speakingSec}s speaking takes · Hosted by ${studiedBy}`
      : `From "${classroomTitle}" · Record your ${speakingSec}s take to unlock the circle.`;

    const pills = isPrimer
      ? [
          "2-min Read",
          "Trusted Sources",
          hasAudio ? `${speakingSec}s Voice Breakdown` : `Try a ${speakingSec}s Take`,
        ]
      : isClassroomOverview
      ? [
          `${totalTopics} Topics`,
          `${speakingSec}s Takes`,
          isPublic ? "Open Classroom" : "Speak to Unlock",
        ]
      : [category, `${speakingSec}s Take`, "Speak to Unlock"];

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "54px 72px 88px 72px",
            background: "#F4EFE6",
            color: "#1E2211",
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
              height: "8px",
              background: "linear-gradient(90deg, #444E2C 0%, #7A1C2E 100%)",
              display: "flex",
            }}
          />

          {/* Subtle editorial inner frame */}
          <div
            style={{
              position: "absolute",
              top: "24px",
              left: "24px",
              right: "24px",
              bottom: "24px",
              border: "1.5px solid rgba(68, 78, 44, 0.22)",
              borderRadius: "24px",
              display: "flex",
            }}
          />

          {/* Header Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              zIndex: 2,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <FeyButterflyMark size={46} />
                <div
                  style={{
                    display: "flex",
                    fontSize: "40px",
                    fontFamily: serifFont,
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
                  width: "1.5px",
                  height: "28px",
                  background: "rgba(68, 78, 44, 0.28)",
                }}
              />
              {badgeText && (
                <div
                  style={{
                    display: "flex",
                    padding: "7px 16px",
                    borderRadius: "999px",
                    background: "rgba(68, 78, 44, 0.11)",
                    border: "1px solid rgba(68, 78, 44, 0.28)",
                    color: "#444E2C",
                    fontSize: "15px",
                    fontFamily: sansFont,
                    fontWeight: 600,
                    letterSpacing: "0.14em",
                  }}
                >
                  {badgeText}
                </div>
              )}
              {!isClassroomOverview && category && (
                <div
                  style={{
                    display: "flex",
                    padding: "7px 16px",
                    borderRadius: "999px",
                    background: "rgba(122, 28, 46, 0.08)",
                    border: "1px solid rgba(122, 28, 46, 0.24)",
                    color: "#7A1C2E",
                    fontSize: "15px",
                    fontFamily: sansFont,
                    fontWeight: 600,
                    letterSpacing: "0.06em",
                    textTransform: "uppercase",
                  }}
                >
                  {category}
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "15px",
                fontFamily: sansFont,
                fontWeight: 600,
                color: "#5C6A36",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
              }}
            >
              {isPrimer ? `Studied by ${studiedBy}` : classroomTitle}
            </div>
          </div>

          {/* Center Editorial Headline */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              zIndex: 2,
              maxWidth: "1040px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: `${headlineFontSize}px`,
                fontFamily: serifFont,
                fontWeight: 700,
                lineHeight: 1.15,
                color: "#14180B",
                letterSpacing: "-0.02em",
              }}
            >
              {title}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "25px",
                fontFamily: sansFont,
                fontWeight: 600,
                color: "#7A1C2E",
                lineHeight: 1.35,
              }}
            >
              {subtitle}
            </div>
          </div>

          {/* Bottom Strip (positioned safely above X's bottom card overlay) */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              paddingTop: "20px",
              borderTop: "1.5px solid rgba(68, 78, 44, 0.16)",
              zIndex: 2,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {pills.map((pill) => (
                <div
                  key={pill}
                  style={{
                    display: "flex",
                    padding: "8px 18px",
                    borderRadius: "999px",
                    border: "1.5px solid rgba(68, 78, 44, 0.3)",
                    background: "rgba(255, 255, 255, 0.55)",
                    color: "#444E2C",
                    fontSize: "18px",
                    fontFamily: sansFont,
                    fontWeight: 600,
                  }}
                >
                  {pill}
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "17px",
                fontFamily: sansFont,
                fontWeight: 600,
                color: "rgba(30, 34, 17, 0.55)",
                letterSpacing: "0.04em",
              }}
            >
              Think Deeper. Articulate Clearly.
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: buildOgFontOptions(ogFonts),
        headers: {
          "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return new Response("Failed to render OG card", { status: 500 });
  }
}
