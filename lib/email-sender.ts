import { SITE_URL } from "@/lib/seo";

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

export function buildBroadcastEmailHtml(params: {
  subject: string;
  body: string;
  path: string;
}): { html: string; text: string } {
  const safePath = params.path.startsWith("/") ? params.path : "/";
  const ctaHref = `${SITE_URL.replace(/\/$/, "")}${safePath}`;
  const escapedSubject = escapeHtml(params.subject);
  const paragraphs = params.body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.65;color:#2C3022;">${escapeHtml(p)}</p>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapedSubject}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F5F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif;color:#16190D;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F5F0;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #DCD5C9;border-top:4px solid #7A1C2E;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 12px 32px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#444E2C;margin-bottom:10px;">
                FEY · THINK DEEPER
              </div>
              <h1 style="margin:0 0 18px 0;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;font-weight:700;color:#16190D;">
                ${escapedSubject}
              </h1>
              ${paragraphs}
              <div style="padding-top:10px;padding-bottom:8px;">
                <a href="${escapeHtml(ctaHref)}" style="display:inline-block;background-color:#7A1C2E;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:700;padding:12px 24px;border-radius:10px;">
                  Open Fey
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px 24px 32px;border-top:1px solid #EFECE5;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6E735F;">
                Sent by <strong style="color:#444E2C;">Fey</strong> (Lokin Labs) · <a href="${escapeHtml(SITE_URL)}" style="color:#444E2C;text-decoration:underline;">fey.lokinlabs.com.ng</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${params.subject}\n\n${params.body}\n\nOpen Fey: ${ctaHref}\n\n— Fey (Lokin Labs)`;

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
