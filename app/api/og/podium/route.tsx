import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { decodePodiumDeck } from "@/lib/podium-share";
import { buildOgFontOptions, FeyButterflyMark, getOgFonts } from "@/lib/og-shared";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const code = searchParams.get("code") || "";
    const deck = code ? decodePodiumDeck(code) : null;

    const topic = deck?.topic || searchParams.get("topic") || "Party Presentation";
    const subtitle = deck?.subtitle || searchParams.get("subtitle") || "A Bold Party Presentation on Fey";
    const author = deck?.author || searchParams.get("author") || "Scholar";
    const slideCount = deck?.slides?.length || 5;

    const slideParam = searchParams.get("slide");
    const highlight = searchParams.get("highlight") || searchParams.get("q") || "";
    const slideIdx = slideParam ? Math.max(0, Math.min(parseInt(slideParam, 10) - 1, slideCount - 1)) : 0;
    const featuredSlide = (deck?.slides && deck.slides[slideIdx]) ? deck.slides[slideIdx] : deck?.slides?.[0];

    const bgColor = featuredSlide?.bgColor || deck?.slides?.[0]?.bgColor || "#101D17";
    const accentColor = featuredSlide?.accentColor || deck?.slides?.[0]?.accentColor || "#DDAA55";

    const isHighlightMode = Boolean(slideIdx > 0 || highlight);

    let displayHeading = topic;
    let displaySub = subtitle;
    let countBadge = `${slideCount} Slides Deck`;

    if (isHighlightMode) {
      countBadge = `Slide ${slideIdx + 1} of ${slideCount}`;
      if (highlight) {
        displayHeading = highlight.startsWith("“") || highlight.startsWith('"') ? highlight : `“${highlight}”`;
        displaySub = `From "${topic}"`;
      } else if (featuredSlide) {
        if (featuredSlide.quote) {
          displayHeading = `“${featuredSlide.quote}”`;
          displaySub = featuredSlide.attribution ? `${featuredSlide.attribution} · From "${topic}"` : `From "${topic}"`;
        } else if (featuredSlide.body) {
          displayHeading = featuredSlide.title;
          displaySub = featuredSlide.body;
        } else if (featuredSlide.bullets && featuredSlide.bullets.length > 0) {
          displayHeading = featuredSlide.title;
          displaySub = featuredSlide.bullets.slice(0, 2).join(" • ");
        } else {
          displayHeading = featuredSlide.title;
          displaySub = `From "${topic}"`;
        }
      }
    }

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
            padding: "52px 68px 86px 68px",
            backgroundColor: bgColor,
            color: "#FFFFFF",
            fontFamily: sansFont,
            position: "relative",
          }}
        >
          {/* Subtle decorative border */}
          <div
            style={{
              position: "absolute",
              top: "22px",
              left: "22px",
              right: "22px",
              bottom: "22px",
              border: "1.5px solid rgba(255, 255, 255, 0.14)",
              borderRadius: "24px",
              pointerEvents: "none",
              display: "flex",
            }}
          />

          {/* Header pill */}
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
                <FeyButterflyMark size={42} />
                <div
                  style={{
                    display: "flex",
                    fontSize: "34px",
                    fontFamily: serifFont,
                    fontWeight: 700,
                    color: "#FFFFFF",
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
                  height: "24px",
                  background: "rgba(255, 255, 255, 0.25)",
                }}
              />
              <div
                style={{
                  display: "flex",
                  padding: "7px 16px",
                  borderRadius: "999px",
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  fontSize: "15px",
                  fontFamily: sansFont,
                  fontWeight: 600,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: accentColor,
                }}
              >
                The Podium
              </div>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: "14px",
                fontFamily: sansFont,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: "rgba(255, 255, 255, 0.78)",
                fontWeight: 600,
                background: "rgba(255, 255, 255, 0.08)",
                padding: "8px 16px",
                borderRadius: "999px",
                border: "1px solid rgba(255, 255, 255, 0.14)",
              }}
            >
              {countBadge}
            </div>
          </div>

          {/* Main content body */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              zIndex: 2,
              maxWidth: "1050px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize:
                  displayHeading.length > 70
                    ? "42px"
                    : displayHeading.length > 40
                    ? "52px"
                    : "62px",
                fontFamily: serifFont,
                fontWeight: 700,
                lineHeight: 1.15,
                color: "#FFFFFF",
                letterSpacing: "-0.02em",
              }}
            >
              {displayHeading.startsWith("“") ? displayHeading : `“${displayHeading}”`}
            </div>

            {displaySub && (
              <div
                style={{
                  fontSize: "23px",
                  color: "rgba(255, 255, 255, 0.8)",
                  lineHeight: 1.4,
                  fontWeight: 400,
                  maxWidth: "960px",
                }}
              >
                {displaySub}
              </div>
            )}
          </div>

          {/* Footer info */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              zIndex: 2,
              paddingTop: "22px",
              borderTop: "1px solid rgba(255, 255, 255, 0.1)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background: accentColor,
                  color: "#000",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: "17px",
                }}
              >
                {author.charAt(0).toUpperCase()}
              </div>
              <div style={{ display: "flex", fontSize: "17px", color: "#FFFFFF", fontWeight: 600 }}>
                {`Presented by ${author}`}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "16px",
                color: accentColor,
                fontWeight: 700,
              }}
            >
              <span>fey.lokinlabs.com.ng</span>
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
