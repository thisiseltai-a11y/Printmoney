import { Resend } from 'resend'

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
      from: process.env.RESEND_FROM_EMAIL || 'Rokade <onboarding@resend.dev>',
      to,
      subject: "You're on the list — Rokade",
      text: `Hey ${firstName},\n\nYou're on the Rokade waitlist. We're lining up chess nights at bars and kava bars around South Florida, plus free online lessons — you'll be the first to hear when a night near you is set.\n\n— Rokade`,
    })
  } catch (err) {
    console.error('sendWaitlistConfirmationEmail failed:', err)
  }
}
