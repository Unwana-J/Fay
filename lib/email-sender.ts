import { SITE_URL } from "@/lib/seo";
import {
  getEmailCtaLabel,
  parseEditorialEmailBlocks,
  parseInlineBold,
  stripInlineMarkdown,
} from "@/lib/admin-broadcasts-shared";

const RESEND_API_URL = "https://api.resend.com/emails";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function getEmailFromAddress(): string {
  return process.env.RESEND_FROM_EMAIL?.trim() || "Fey <hello@fey.lokinlabs.com.ng>";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInlineHtml(text: string): string {
  return parseInlineBold(text)
    .map((seg) =>
      seg.bold
        ? `<strong style="color:#1E2211;font-weight:700;">${escapeHtml(seg.text)}</strong>`
        : escapeHtml(seg.text)
    )
    .join("");
}

export function buildBroadcastEmailHtml(params: {
  subject: string;
  body: string;
  path: string;
}): { html: string; text: string } {
  const baseUrl = SITE_URL.replace(/\/$/, "");
  const safePath = params.path.startsWith("/") ? params.path : "/";
  const ctaHref = `${baseUrl}${safePath}`;
  const ctaLabel = getEmailCtaLabel(safePath);
  const escapedSubject = escapeHtml(params.subject);
  const blocks = parseEditorialEmailBlocks(params.body);

  const renderedBlocks = blocks
    .map((block) => {
      if (block.type === "heading") {
        return `<div style="margin:24px 0 12px 0;padding-top:16px;border-top:1px solid #EAE4D8;font-size:11px;font-weight:700;letter-spacing:0.13em;text-transform:uppercase;color:#444E2C;">${escapeHtml(block.text)}</div>`;
      }

      if (block.type === "quote") {
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0 20px 0;">
          <tr>
            <td style="background-color:#F4EFE6;border-left:3px solid #7A1C2E;border-radius:0 8px 8px 0;padding:14px 18px;font-family:Georgia,'Times New Roman',serif;font-size:15.5px;line-height:1.6;font-style:italic;color:#1E2211;">
              ${renderInlineHtml(block.text)}
            </td>
          </tr>
        </table>`;
      }

      if (block.type === "list") {
        const rows = block.items
          .map(
            (item) => `<tr>
              <td valign="top" width="16" style="padding:0 8px 12px 0;color:#7A1C2E;font-size:15px;line-height:1.6;font-weight:700;">&bull;</td>
              <td valign="top" style="padding:0 0 12px 0;font-size:14.5px;line-height:1.62;color:#2C3022;">
                ${
                  item.lead
                    ? `<strong style="color:#1E2211;font-weight:700;">${escapeHtml(item.lead)}</strong> &mdash; ${renderInlineHtml(item.text)}`
                    : renderInlineHtml(item.text)
                }
              </td>
            </tr>`
          )
          .join("");
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 12px 0;">${rows}</table>`;
      }

      if (block.type === "divider") {
        return `<hr style="border:none;border-top:1px solid #EAE4D8;margin:22px 0;" />`;
      }

      return `<p style="margin:0 0 15px 0;font-size:15px;line-height:1.7;color:#2C3022;">${renderInlineHtml(block.text)}</p>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapedSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4EFE6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif;color:#1E2211;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4EFE6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FDFCFA;border:1px solid #DCD5C9;border-top:4px solid #7A1C2E;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 16px 32px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.15em;text-transform:uppercase;color:#444E2C;margin-bottom:12px;">
                FEY &middot; THINK DEEPER, ARTICULATE CLEARLY
              </div>
              <h1 style="margin:0 0 20px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;font-weight:700;color:#1E2211;">
                ${escapedSubject}
              </h1>
              ${renderedBlocks}
              <div style="padding-top:12px;padding-bottom:10px;">
                <a href="${escapeHtml(ctaHref)}" style="display:inline-block;background-color:#7A1C2E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:13px 26px;border-radius:10px;letter-spacing:0.01em;">
                  ${escapeHtml(ctaLabel)}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 24px 32px;border-top:1px solid #EAE4D8;background-color:#F9F6F0;">
              <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#525645;">
                Sent by <strong style="color:#444E2C;">Fey</strong> (Lokin Labs)
              </p>
              <p style="margin:0;font-size:11.5px;line-height:1.5;color:#6E735F;">
                <a href="${escapeHtml(baseUrl)}" style="color:#444E2C;text-decoration:underline;">fey.lokinlabs.com.ng</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(`${baseUrl}/games`)}" style="color:#444E2C;text-decoration:underline;">The Parlor</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(`${baseUrl}/about`)}" style="color:#444E2C;text-decoration:underline;">About Fey</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainBody = blocks
    .map((block) => {
      if (block.type === "heading") return block.text.toUpperCase();
      if (block.type === "quote") return `"${stripInlineMarkdown(block.text)}"`;
      if (block.type === "list") {
        return block.items
          .map((item) =>
            item.lead
              ? `- ${item.lead} — ${stripInlineMarkdown(item.text)}`
              : `- ${stripInlineMarkdown(item.text)}`
          )
          .join("\n");
      }
      if (block.type === "divider") return "---";
      return stripInlineMarkdown(block.text);
    })
    .join("\n\n");

  const text = `${params.subject}\n\n${plainBody}\n\n${ctaLabel}: ${ctaHref}\n\n— Fey (Lokin Labs)\n${baseUrl}`;

  return { html, text };
}

export async function sendBroadcastEmail(params: {
  to: string;
  subject: string;
  body: string;
  path: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  const { html, text } = buildBroadcastEmailHtml({
    subject: params.subject,
    body: params.body,
    path: params.path,
  });

  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getEmailFromAddress(),
        to: [params.to],
        subject: params.subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errJson = (await res.json().catch(() => null)) as { message?: string } | null;
      return {
        ok: false,
        error: errJson?.message || `Resend returned HTTP ${res.status}`,
      };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err as Error).message || "Network error contacting Resend." };
  }
}
