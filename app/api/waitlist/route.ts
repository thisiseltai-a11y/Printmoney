import { NextRequest, NextResponse } from 'next/server'
import { addWaitlistEntry, WaitlistError } from '@/lib/db'
import { sendWaitlistConfirmationEmail } from '@/lib/email'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const name = String(body.name || '').trim()
    const email = String(body.email || '').trim().toLowerCase()
    const city = body.city ? String(body.city).trim() : null

    if (!name) return NextResponse.json({ error: 'Enter your name.' }, { status: 400 })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 })
    }

    const entry = await addWaitlistEntry({ name, email, city })
    await sendWaitlistConfirmationEmail(email, name)

    return NextResponse.json({ entry })
  } catch (err) {
    if (err instanceof WaitlistError) return NextResponse.json({ error: err.message }, { status: err.status })
    console.error('Waitlist signup error:', err)
    return NextResponse.json({ error: 'Could not join the list — try again in a moment.' }, { status: 500 })
  }
}
