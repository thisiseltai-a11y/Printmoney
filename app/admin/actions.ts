'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { requireAdmin, logAdminAction, INTERNAL_TRAFFIC_COOKIE } from '@/lib/admin'
import { setPlatformSetting } from '@/lib/platformSettings'

// Lets an admin mark THIS BROWSER (not just their logged-in account) as
// internal traffic — so testing while signed out, or testing from a
// non-admin "QA" account on the same device, still gets excluded from the
// customer-facing analytics numbers. Independent of auth: a cookie, not a
// user-row flag. ~2yr, httpOnly — only /api/track and recordSignupEvent
// ever read it server-side.
export async function setInternalTrafficCookie(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')

  const enabled = formData.get('enabled') === 'true'
  const returnTo = String(formData.get('returnTo') || '/admin/analytics')

  if (enabled) {
    cookies().set(INTERNAL_TRAFFIC_COOKIE, '1', {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 365 * 2,
    })
  } else {
    cookies().delete(INTERNAL_TRAFFIC_COOKIE)
  }
  await logAdminAction(admin.id, enabled ? 'mark_device_internal' : 'unmark_device_internal', 'analytics')

  redirect(returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/admin/analytics')
}

export async function updateMonetizationModeAction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')

  const mode = formData.get('mode') === 'B' ? 'B' : 'A'
  await setPlatformSetting('incoming_message_monetization_mode', mode)
  await logAdminAction(admin.id, 'update_monetization_mode', 'platform_setting', 'incoming_message_monetization_mode', { mode })

  revalidatePath('/admin/pricing')
}
