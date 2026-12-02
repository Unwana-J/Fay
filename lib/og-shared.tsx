import React from "react";

export interface OgLoadedFonts {
  loraBold: ArrayBuffer;
  interSemiBold: ArrayBuffer;
}

let cachedFonts: OgLoadedFonts | null = null;

function isValidTtfOrOtf(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 12) return false;
  const v = new Uint8Array(buf, 0, 4);
  const isTtf = v[0] === 0x00 && v[1] === 0x01 && v[2] === 0x00 && v[3] === 0x00;
  const isOtf = v[0] === 0x4f && v[1] === 0x54 && v[2] === 0x54 && v[3] === 0x4f; // OTTO
  return isTtf || isOtf;
}

async function fetchGoogleTtf(familyParam: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${familyParam}&display=swap`,
      {
        headers: {
          // Safari 5 UA causes Google Fonts to serve raw .ttf files compatible with Satori
          "User-Agent":
            "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; en-us) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
        },
      }
    ).then((r) => r.text());
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"]?(?:truetype|opentype)['"]?\)/i);
    if (!match?.[1]) return null;
    const fontUrl = match[1].replace(/['"]/g, "");
    const buf = await fetch(fontUrl).then((r) => r.arrayBuffer());
    return isValidTtfOrOtf(buf) ? buf : null;
  } catch {
    return null;
  }
}

export async function getOgFonts(): Promise<OgLoadedFonts | null> {
  if (cachedFonts) return cachedFonts;
  const [loraBold, interSemiBold] = await Promise.all([
    fetchGoogleTtf("Lora:wght@700"),
    fetchGoogleTtf("Inter:wght@600"),
  ]);
  if (loraBold && interSemiBold) {
    cachedFonts = { loraBold, interSemiBold };
    return cachedFonts;
  }
  return null;
}

export function buildOgFontOptions(ogFonts: OgLoadedFonts | null) {
  if (!ogFonts) return undefined;
  return [
    {
      name: "Lora",
      data: ogFonts.loraBold,
      style: "normal" as const,
      weight: 700 as const,
    },
    {
      name: "Inter",
      data: ogFonts.interSemiBold,
      style: "normal" as const,
      weight: 600 as const,
    },
  ];
}

export function FeyButterflyMark({ size = 46 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M 40,42 C 20,8 2,16 6,38 C 8,48 26,50 42,54"
        strokeWidth="2.5"
        stroke="#7A1C2E"
        fill="#7A1C2E"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 42,54 C 20,48 8,63 13,72 C 16,78 28,68 41,62"
        strokeWidth="2.5"
        stroke="#7A1C2E"
        fill="#7A1C2E"
        opacity="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 22,26 C 28,34 36,38 41,41"
        strokeWidth="1.2"
        stroke="#FDFCFA"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 24,56 C 30,58 35,57 41,54"
        strokeWidth="1.2"
        stroke="#FDFCFA"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 60,42 C 80,8 98,16 94,38 C 92,48 74,50 58,54"
        strokeWidth="2.5"
        stroke="#7A1C2E"
        fill="#7A1C2E"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 58,54 C 80,48 92,63 87,72 C 84,78 72,68 59,62"
        strokeWidth="2.5"
        stroke="#7A1C2E"
        fill="#7A1C2E"
        opacity="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 78,26 C 72,34 64,38 59,41"
        strokeWidth="1.2"
        stroke="#FDFCFA"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 76,56 C 70,58 65,57 59,54"
        strokeWidth="1.2"
        stroke="#FDFCFA"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 49,30 C 37,30 32,38 32,48 C 32,54 36,58 41,60 C 44,61 48,58 49,55 Z"
        fill="#FDFCFA"
        stroke="#A67C1E"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 38,40 C 35,45 42,48 48,46"
        stroke="#A67C1E"
        strokeWidth="1.3"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 36,50 C 40,52 43,49 48,52"
        stroke="#A67C1E"
        strokeWidth="1.3"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 51,30 C 63,30 68,38 68,48 C 68,54 64,58 59,60 C 56,61 52,58 51,55 Z"
        fill="#FDFCFA"
        stroke="#A67C1E"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 62,40 C 65,45 58,48 52,46"
        stroke="#A67C1E"
        strokeWidth="1.3"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 64,50 C 60,52 57,49 52,52"
        stroke="#A67C1E"
        strokeWidth="1.3"
        opacity="0.75"
        strokeLinecap="round"
      />
      <path
        d="M 50,54 L 50,78"
        stroke="#A67C1E"
        strokeWidth="1.8"
        opacity="0.85"
        strokeLinecap="round"
      />
      <circle cx="50" cy="61" r="2.2" fill="#A67C1E" />
      <circle cx="50" cy="68" r="1.6" fill="#A67C1E" />
      <circle cx="50" cy="74" r="1.2" fill="#A67C1E" />
    </svg>
  );
}
