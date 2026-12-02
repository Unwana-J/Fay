import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { decodeSharedNote } from "@/lib/share-note";
import { buildOgFontOptions, FeyButterflyMark, getOgFonts } from "@/lib/og-shared";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code") || "";
    const note = code ? decodeSharedNote(code) : null;

    const topicText = note?.topicText || searchParams.get("topic") || "Study Notes";
    const author = note?.author || searchParams.get("author") || "Scholar";
    const category = note?.category || searchParams.get("category") || "Philosophy";
    const rawNotes = note?.notes || searchParams.get("notes") || "Articulated using the Feynman Technique on Fey.";
    const cleanNotes = rawNotes
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const highlight = (searchParams.get("highlight") || searchParams.get("q") || "").trim();
    const snippet = highlight || (cleanNotes.length > 170 ? cleanNotes.slice(0, 170) + "…" : cleanNotes);
    const isHighlight = Boolean(highlight);

    const ogFonts = await getOgFonts();
    const serifFont = ogFonts ? "Lora" : "serif";
    const sansFont = ogFonts ? "Inter" : "sans-serif";

    return new ImageResponse(
      (
        <div
          style={{
            height: "100%",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "54px 72px 88px 72px",
            backgroundColor: "#F4EFE6",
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
              height: "8px",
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
              border: "1.5px solid rgba(68, 78, 44, 0.22)",
              borderRadius: "24px",
              display: "flex",
            }}
          />

          {/* Header */}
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
                <FeyButterflyMark size={44} />
                <div
                  style={{
                    display: "flex",
                    fontSize: "38px",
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
                  height: "26px",
                  background: "rgba(68, 78, 44, 0.28)",
                }}
              />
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
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                }}
              >
                {category}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "15px",
                fontFamily: sansFont,
                fontWeight: 600,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#5C6A36",
              }}
            >
              {isHighlight ? "Highlighted Note" : "Study Note"}
            </div>
          </div>

          {/* Topic & synthesis */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              zIndex: 2,
              maxWidth: "1040px",
            }}
          >
            {isHighlight ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div
                  style={{
                    display: "flex",
                    fontSize: snippet.length > 100 ? "36px" : snippet.length > 50 ? "44px" : "52px",
                    fontFamily: serifFont,
                    fontWeight: 700,
                    lineHeight: 1.2,
                    color: "#14180B",
                  }}
                >
                  &ldquo;{snippet}&rdquo;
                </div>
                <div
                  style={{
                    display: "flex",
                    fontSize: "22px",
                    fontFamily: sansFont,
                    color: "#7A1C2E",
                    fontWeight: 600,
                  }}
                >
                  From notes on &ldquo;{topicText}&rdquo;
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div
                  style={{
                    display: "flex",
                    fontSize: topicText.length > 65 ? "44px" : "54px",
                    fontFamily: serifFont,
                    fontWeight: 700,
                    lineHeight: 1.15,
                    color: "#14180B",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {topicText}
                </div>

                {snippet && (
                  <div
                    style={{
                      display: "flex",
                      fontSize: "23px",
                      fontFamily: sansFont,
                      color: "#4B5040",
                      lineHeight: 1.4,
                      fontWeight: 600,
                    }}
                  >
                    &ldquo;{snippet}&rdquo;
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer (safely above X's bottom overlay) */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 2,
              paddingTop: "20px",
              borderTop: "1.5px solid rgba(68, 78, 44, 0.16)",
            }}
          >
            <div style={{ display: "flex", fontSize: "18px", fontFamily: sansFont, color: "#444E2C", fontWeight: 600 }}>
              Notes by {author}
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "17px",
                fontFamily: sansFont,
                color: "rgba(30, 34, 17, 0.55)",
                fontWeight: 600,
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
          "Cache-Control": "public, immutable, no-transform, max-age=31536000, s-maxage=31536000",
        },
      }
    );
  } catch (e: any) {
    return new Response(`Failed to generate OG image: ${e.message}`, { status: 500 });
  }
}
