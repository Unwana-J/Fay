/**
 * Shareable Electoral Match Card Generator (HTML5 Canvas)
 *
 * Exports crisp Fey-branded editorial PNG cards in:
 * - story (1080×1920) for WhatsApp Status / Instagram Stories
 * - landscape (1200×630) for X (Twitter) / LinkedIn
 */

import {
  type PoliticianTrait,
  type QuizResult,
  type CoalitionCompatibility,
  TRAIT_META,
} from "@/lib/politician-quiz";

export type CardFormat = "story" | "landscape";

export interface PoliticianCardData {
  playerName: string;
  result: QuizResult;
  coalition?: {
    challengerName: string;
    challengerPoliticianName: string;
    compatibility: CoalitionCompatibility;
  };
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(" ");
  let line = "";
  let lineCount = 0;
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + " ";
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(line.trim() + "…", x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line.trim(), x, currentY);
      line = words[i] + " ";
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(trimmed + "…").width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.trimEnd() + "…";
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function generatePoliticianCardCanvas(
  data: PoliticianCardData,
  format: CardFormat
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const isStory = format === "story";
  canvas.width = isStory ? 1080 : 1200;
  canvas.height = isStory ? 1920 : 630;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not initialize 2D context");

  const W = canvas.width;
  const H = canvas.height;
  const { primary, matchPct, runningMate, traits } = data.result;
  const cleanName = (data.playerName || "Guest Voter").trim();

  // ── Background: Editorial Parchment Cream ──
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#FAF8F2");
  bg.addColorStop(1, "#F0ECE0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // ── Double Editorial Frame ──
  const pad = isStory ? 44 : 28;
  ctx.strokeStyle = "#444E2C"; // Forest Olive
  ctx.lineWidth = isStory ? 4 : 3;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  ctx.strokeStyle = "rgba(166, 124, 30, 0.55)"; // Antique Gold inner rule
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad + 10, pad + 10, W - (pad + 10) * 2, H - (pad + 10) * 2);

  if (isStory) {
    // ── STORY LAYOUT (1080 × 1920) ──
    // Header
    ctx.fillStyle = "#444E2C";
    ctx.font = "700 22px 'Courier New', monospace";
    ctx.fillText("FEY · THE PARLOR", 92, 126);

    ctx.fillStyle = "#A67C1E";
    ctx.font = "700 20px 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText("ELECTORAL MATCH CARD", W - 92, 126);
    ctx.textAlign = "left";

    // Hairline
    ctx.fillStyle = "rgba(68, 78, 44, 0.25)";
    ctx.fillRect(92, 152, W - 184, 2);

    // Voter Name
    ctx.fillStyle = "#6B675E";
    ctx.font = "600 24px sans-serif";
    ctx.fillText(
      truncateText(ctx, `${cleanName.toUpperCase()} MATCHED WITH`, W - 184),
      92,
      224
    );

    // Monogram Crest Circle
    const cx = W / 2;
    const cy = 415;
    ctx.beginPath();
    ctx.arc(cx, cy, 132, 0, Math.PI * 2);
    ctx.fillStyle = primary.accentColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(250, 248, 242, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#FAF8F2";
    ctx.font = "700 104px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(primary.initials, cx, cy + 4);
    ctx.textBaseline = "alphabetic";

    // Official Match Seal Badge
    drawRoundedRect(ctx, cx - 140, 565, 280, 54, 27);
    ctx.fillStyle = "#7A1C2E"; // Wine Red CTA / Seal
    ctx.fill();
    ctx.fillStyle = "#FAF8F2";
    ctx.font = "700 24px 'Courier New', monospace";
    ctx.fillText(`${matchPct}% MATCH`, cx, 600);

    // Politician Name
    ctx.fillStyle = "#1F2418";
    ctx.font = "700 72px Georgia, serif";
    ctx.fillText(primary.name, cx, 704, W - 184);

    // Archetype
    ctx.fillStyle = "#444E2C";
    ctx.font = "italic 34px Georgia, serif";
    ctx.fillText(primary.archetype, cx, 760, W - 184);

    // Roast / Verdict Box
    ctx.textAlign = "left";
    drawRoundedRect(ctx, 92, 815, W - 184, 240, 24);
    ctx.fillStyle = "rgba(68, 78, 44, 0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(68, 78, 44, 0.2)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#2A2E24";
    ctx.font = "400 30px Georgia, serif";
    wrapText(ctx, `“${primary.roast}”`, 132, 882, W - 264, 44, 4);

    // Running Mate Strip
    drawRoundedRect(ctx, 92, 1090, W - 184, 112, 20);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(166, 124, 30, 0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#A67C1E";
    ctx.font = "700 20px 'Courier New', monospace";
    ctx.fillText("RUNNING MATE (2ND MATCH)", 132, 1134);

    ctx.fillStyle = "#1F2418";
    ctx.font = "700 34px Georgia, serif";
    ctx.fillText(
      truncateText(ctx, `${runningMate.name} · ${runningMate.archetype}`, W - 264),
      132,
      1178
    );

    // 5-Trait Political DNA Bars
    ctx.fillStyle = "#444E2C";
    ctx.font = "700 22px 'Courier New', monospace";
    ctx.fillText("POLITICAL DNA BREAKDOWN", 92, 1268);

    const traitKeys: PoliticianTrait[] = [
      "frugality",
      "strategy",
      "bluntness",
      "diplomacy",
      "showmanship",
    ];
    let ty = 1318;
    traitKeys.forEach((t) => {
      const val = traits[t];
      ctx.fillStyle = "#2A2E24";
      ctx.font = "600 24px sans-serif";
      ctx.fillText(TRAIT_META[t].label, 92, ty);

      ctx.textAlign = "right";
      ctx.fillStyle = "#444E2C";
      ctx.font = "700 24px 'Courier New', monospace";
      ctx.fillText(`${val}%`, W - 92, ty);
      ctx.textAlign = "left";

      drawRoundedRect(ctx, 92, ty + 14, W - 184, 18, 9);
      ctx.fillStyle = "rgba(68, 78, 44, 0.14)";
      ctx.fill();

      drawRoundedRect(
        ctx,
        92,
        ty + 14,
        Math.max(24, ((W - 184) * val) / 100),
        18,
        9
      );
      ctx.fillStyle = val >= 75 ? "#7A1C2E" : "#444E2C";
      ctx.fill();

      ty += 76;
    });

    // Optional Coalition Banner
    if (data.coalition) {
      drawRoundedRect(ctx, 92, 1706, W - 184, 86, 18);
      ctx.fillStyle = "rgba(122, 28, 46, 0.08)";
      ctx.fill();
      ctx.fillStyle = "#7A1C2E";
      ctx.font = "700 22px sans-serif";
      ctx.fillText(
        truncateText(
          ctx,
          `Coalition with ${data.coalition.challengerName}: ${data.coalition.compatibility.score}% — ${data.coalition.compatibility.ticketTitle}`,
          W - 248
        ),
        124,
        1757
      );
    }

    // Footer
    ctx.fillStyle = "rgba(68, 78, 44, 0.25)";
    ctx.fillRect(92, 1812, W - 184, 2);

    ctx.fillStyle = "#444E2C";
    ctx.font = "700 22px 'Courier New', monospace";
    ctx.fillText("fey.lokinlabs.com.ng/games/politician", 92, 1854);

    ctx.textAlign = "right";
    ctx.fillStyle = "#7A1C2E";
    ctx.font = "700 22px sans-serif";
    ctx.fillText("See who you match →", W - 92, 1854);
    ctx.textAlign = "left";
  } else {
    // ── LANDSCAPE LAYOUT (1200 × 630) ──
    // Header
    ctx.fillStyle = "#444E2C";
    ctx.font = "700 15px 'Courier New', monospace";
    ctx.fillText("FEY · THE PARLOR · WHICH NIGERIAN POLITICIAN ARE YOU?", 66, 78);

    ctx.fillStyle = "#A67C1E";
    ctx.font = "700 15px 'Courier New', monospace";
    ctx.textAlign = "right";
    ctx.fillText("ELECTORAL MATCH CARD", W - 66, 78);
    ctx.textAlign = "left";

    ctx.fillStyle = "rgba(68, 78, 44, 0.2)";
    ctx.fillRect(66, 94, W - 132, 1.5);

    // Left Column: Crest + Name + Roast
    const cx = 152;
    const cy = 220;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fillStyle = primary.accentColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 65, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(250, 248, 242, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#FAF8F2";
    ctx.font = "700 54px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(primary.initials, cx, cy + 3);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    // Match Pill
    drawRoundedRect(ctx, 252, 146, 152, 34, 17);
    ctx.fillStyle = "#7A1C2E";
    ctx.fill();
    ctx.fillStyle = "#FAF8F2";
    ctx.font = "700 15px 'Courier New', monospace";
    ctx.fillText(`${matchPct}% MATCH`, 274, 168);

    ctx.fillStyle = "#6B675E";
    ctx.font = "600 16px sans-serif";
    ctx.fillText(
      truncateText(ctx, `${cleanName.toUpperCase()} GOT`, 280),
      418,
      168
    );

    ctx.fillStyle = "#1F2418";
    ctx.font = "700 46px Georgia, serif";
    ctx.fillText(primary.name, 252, 224, 455);

    ctx.fillStyle = "#444E2C";
    ctx.font = "italic 22px Georgia, serif";
    ctx.fillText(primary.archetype, 252, 260, 455);

    // Roast paragraph
    ctx.fillStyle = "#2A2E24";
    ctx.font = "400 20px Georgia, serif";
    wrapText(ctx, `“${primary.roast}”`, 66, 338, 630, 30, 4);

    // Running Mate Pill
    drawRoundedRect(ctx, 66, 470, 630, 56, 14);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.strokeStyle = "rgba(166, 124, 30, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#A67C1E";
    ctx.font = "700 13px 'Courier New', monospace";
    ctx.fillText("RUNNING MATE", 88, 495);

    ctx.fillStyle = "#1F2418";
    ctx.font = "700 18px Georgia, serif";
    ctx.fillText(
      truncateText(ctx, `${runningMate.name} · ${runningMate.archetype}`, 585),
      88,
      517
    );

    // Right Column: Political DNA Box
    drawRoundedRect(ctx, 730, 128, 404, 398, 20);
    ctx.fillStyle = "rgba(68, 78, 44, 0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(68, 78, 44, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#444E2C";
    ctx.font = "700 14px 'Courier New', monospace";
    ctx.fillText("POLITICAL DNA", 760, 168);

    const traitKeys: PoliticianTrait[] = [
      "frugality",
      "strategy",
      "bluntness",
      "diplomacy",
      "showmanship",
    ];
    let ty = 212;
    traitKeys.forEach((t) => {
      const val = traits[t];
      ctx.fillStyle = "#2A2E24";
      ctx.font = "600 16px sans-serif";
      ctx.fillText(TRAIT_META[t].label, 760, ty);

      ctx.textAlign = "right";
      ctx.fillStyle = "#444E2C";
      ctx.font = "700 16px 'Courier New', monospace";
      ctx.fillText(`${val}%`, 1104, ty);
      ctx.textAlign = "left";

      drawRoundedRect(ctx, 760, ty + 10, 344, 12, 6);
      ctx.fillStyle = "rgba(68, 78, 44, 0.14)";
      ctx.fill();

      drawRoundedRect(ctx, 760, ty + 10, Math.max(16, (344 * val) / 100), 12, 6);
      ctx.fillStyle = val >= 75 ? "#7A1C2E" : "#444E2C";
      ctx.fill();

      ty += 62;
    });

    // Footer
    ctx.fillStyle = "rgba(68, 78, 44, 0.2)";
    ctx.fillRect(66, 548, W - 132, 1.5);

    ctx.fillStyle = "#444E2C";
    ctx.font = "700 15px 'Courier New', monospace";
    ctx.fillText("fey.lokinlabs.com.ng/games/politician", 66, 580);

    ctx.textAlign = "right";
    ctx.fillStyle = "#7A1C2E";
    ctx.font = "700 15px sans-serif";
    ctx.fillText("Take the 10-question test →", W - 66, 580);
    ctx.textAlign = "left";
  }

  return canvas;
}

export async function downloadPoliticianCardPng(
  data: PoliticianCardData,
  format: CardFormat
): Promise<void> {
  const canvas = generatePoliticianCardCanvas(data, format);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) throw new Error("Failed to export card image.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fey-${data.result.primary.id}-${format}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Shares the PNG card via the native mobile Share Sheet when available
 * (1-tap WhatsApp Status / IG Story on iOS & Android), falling back to download.
 */
export async function shareOrDownloadPoliticianCardPng(
  data: PoliticianCardData,
  format: CardFormat,
  shareText?: string
): Promise<"shared" | "downloaded"> {
  const canvas = generatePoliticianCardCanvas(data, format);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!blob) throw new Error("Failed to export card image.");

  const filename = `fey-${data.result.primary.id}-${format}.png`;

  if (
    typeof navigator !== "undefined" &&
    typeof File !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    const file = new File([blob], filename, { type: "image/png" });
    if (
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: `${data.result.primary.name} (${data.result.matchPct}% Match)`,
          text: shareText,
        });
        return "shared";
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return "shared";
        }
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return "downloaded";
}
