import { Resend } from 'resend'
import { SITE_NAME } from '@/config/site'

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY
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
    })
  } catch (err) {
    console.error('sendEmail failed:', err)
  }
}
