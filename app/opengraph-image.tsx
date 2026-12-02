import { ImageResponse } from "next/og";
import { buildOgFontOptions, FeyButterflyMark, getOgFonts } from "@/lib/og-shared";

export const alt = "Fey: A Daily Learning and Speaking Habit for Curious Minds";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 604800; // Cache for 7 days

/** Default share card for every page that doesn't define its own OG image. */
export default async function OpengraphImage() {
  const ogFonts = await getOgFonts();
  const serifFont = ogFonts ? "Lora" : "serif";
  const sansFont = ogFonts ? "Inter" : "sans-serif";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px 92px 72px",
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

        {/* Brand header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", zIndex: 2 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <FeyButterflyMark size={54} />
            <div style={{ display: "flex", fontSize: 48, fontWeight: 700, color: "#444E2C", letterSpacing: "-0.02em" }}>
              Fey
            </div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 18,
              fontFamily: sansFont,
              fontWeight: 600,
              letterSpacing: 4,
              textTransform: "uppercase",
              color: "#5C6A36",
            }}
          >
            Think Deeper. Articulate Clearly.
          </div>
        </div>

        {/* Hero copy */}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px", zIndex: 2 }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.02em" }}>
            Learn something new every day.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 64,
              fontWeight: 700,
              lineHeight: 1.08,
              color: "#7A1C2E",
              letterSpacing: "-0.02em",
            }}
          >
            Then say it out loud.
          </div>
        </div>

        {/* Bottom pills (safely above X's bottom overlay) */}
        <div
          style={{
            display: "flex",
            gap: 14,
            fontSize: 20,
            fontFamily: sansFont,
            fontWeight: 600,
            color: "#444E2C",
            paddingTop: "20px",
            borderTop: "1.5px solid rgba(68, 78, 44, 0.16)",
            zIndex: 2,
          }}
        >
          {["1 topic a day", "90-second explanation", "1,000+ topics", "Free"].map((t) => (
            <div
              key={t}
              style={{
                display: "flex",
                padding: "9px 20px",
                border: "1.5px solid rgba(68,78,44,0.3)",
                background: "rgba(255,255,255,0.55)",
                borderRadius: 999,
              }}
            >
              {t}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: buildOgFontOptions(ogFonts),
      headers: {
        "Cache-Control": "public, immutable, no-transform, max-age=604800, s-maxage=604800",
      },
    }
  );
}
