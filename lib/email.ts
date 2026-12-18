import { Resend } from 'resend'
import { SITE_NAME } from '@/config/site'

export function emailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY
}

// Best-effort: swallows its own errors so a Resend outage or bad address
// never breaks the waitlist signup itself — the person still gets added to
// the list even if the confirmation email fails to send.
export async function sendWaitlistConfirmationEmail(to: string, name: string) {
  if (!emailConfigured()) return
  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const firstName = name.trim().split(/\s+/)[0] || 'there'

    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || `${SITE_NAME} <onboarding@resend.dev>`,
      to,
      subject: "You're on the list",
      text: `Hey ${firstName},\n\nYou're on the ${SITE_NAME} waitlist. We'll let you know as soon as we have something to share.\n\n${SITE_NAME}`,
    })
  } catch (err) {
    console.error('sendWaitlistConfirmationEmail failed:', err)
  }
}
