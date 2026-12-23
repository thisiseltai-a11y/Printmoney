import { Resend } from 'resend'
import { SITE_NAME, SITE_URL, BRAND_TAGLINE_SECONDARY, BRAND_COLORS } from '@/config/site'

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY
}

// Minimal branded HTML wrapper around a plain-text body — used for every
// transactional email so Resend sends both an HTML and a text part. Deliberately
// simple (one logo, one accent color, no layout engine) rather than a
// full template system, since there are only two email call sites today.
function renderHtml(text: string): string {
  const bodyHtml = text
    .split('\n')
    .map((line) => (line.trim() ? `<p style="margin:0 0 12px;">${line}</p>` : ''))
    .join('')
  return `<!DOCTYPE html>
<html>
  <body style="margin:0;padding:0;background:${BRAND_COLORS.pageBg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr><td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" style="max-width:480px;background:${BRAND_COLORS.cardBg};border-radius:16px;overflow:hidden;">
          <tr><td style="padding:28px 28px 20px;border-bottom:1px solid ${BRAND_COLORS.border};">
            <img src="${SITE_URL}/brand/email-logo.png" width="36" height="36" alt="${SITE_NAME}" style="border-radius:8px;vertical-align:middle;" />
            <span style="font-size:20px;font-weight:800;color:${BRAND_COLORS.dark};vertical-align:middle;margin-left:10px;">${SITE_NAME.toLowerCase()}</span>
          </td></tr>
          <tr><td style="padding:24px 28px;font-size:15px;line-height:1.6;color:${BRAND_COLORS.textPrimary};">
            ${bodyHtml}
          </td></tr>
          <tr><td style="padding:16px 28px 24px;font-size:12px;color:${BRAND_COLORS.textSecondary};border-top:1px solid ${BRAND_COLORS.border};">
            ${SITE_NAME} — ${BRAND_TAGLINE_SECONDARY}
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`
}

// Best-effort: swallows its own errors so an outage or bad address never
// breaks the calling flow (signup, a new-match notification, a digest
// cron run) — the in-app side effect already happened by the time this
// is called.
export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  if (!emailConfigured()) return
  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || `${SITE_NAME} <onboarding@resend.dev>`,
      to,
      subject,
      text,
      html: renderHtml(text),
    })
  } catch (err) {
    console.error('sendEmail failed:', err)
  }
}
