'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { requireAdmin, logAdminAction, INTERNAL_TRAFFIC_COOKIE } from '@/lib/admin'
import { getSupabase, dbConfigured } from '@/lib/supabase'
import { runGenerationCycle } from '@/lib/predictionGeneration'
import { runSyncTick } from '@/lib/footballDataSync'

const CATEGORY_OPTIONS = ['topic', 'player', 'season'] as const

export async function createManualPrediction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  if (!dbConfigured()) redirect('/admin/predictions')

  const title = String(formData.get('title') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const resolutionCriteria = String(formData.get('resolutionCriteria') || '').trim()
  const category = String(formData.get('category') || 'topic')
  const optionsRaw = String(formData.get('options') || '')
  const options = optionsRaw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  const closesAtRaw = String(formData.get('closesAt') || '')
  const competitionCode = String(formData.get('competitionCode') || '').trim() || null

  if (!title || !resolutionCriteria || options.length < 2 || !CATEGORY_OPTIONS.includes(category as (typeof CATEGORY_OPTIONS)[number])) {
    redirect(`/admin/predictions?error=${encodeURIComponent('Title, resolution criteria, and at least 2 options are required.')}`)
  }

  const closesAt = closesAtRaw ? new Date(closesAtRaw) : new Date(Date.now() + 1000 * 60 * 60 * 24 * 7)
  if (Number.isNaN(closesAt.getTime())) {
    redirect(`/admin/predictions?error=${encodeURIComponent('Invalid closing date.')}`)
  }

  const supabase = getSupabase()
  const { data: row, error } = await supabase
    .from('predictions')
    .insert({
      category,
      title,
      description: description || null,
      resolution_criteria: resolutionCriteria,
      resolution_mode: 'manual',
      competition_code: competitionCode,
      source: 'manual',
      opens_at: new Date().toISOString(),
      closes_at: closesAt.toISOString(),
      status: 'open',
    })
    .select('id')
    .single()

  if (error || !row) {
    redirect(`/admin/predictions?error=${encodeURIComponent(error?.message ?? 'Could not create the prediction.')}`)
  }

  await supabase.from('prediction_options').insert(options.map((label, i) => ({ prediction_id: row.id, label, sort_order: i })))
  await logAdminAction(admin.id, 'create_prediction', 'prediction', row.id, { title })

  revalidatePath('/admin/predictions')
  revalidatePath('/')
  redirect('/admin/predictions?created=1')
}

export async function toggleFeatured(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  const id = Number(formData.get('id'))
  const next = formData.get('next') === 'true'
  if (!dbConfigured() || !Number.isFinite(id)) redirect('/admin/predictions')

  const supabase = getSupabase()
  await supabase.from('predictions').update({ featured: next }).eq('id', id)
  await logAdminAction(admin.id, next ? 'feature_prediction' : 'unfeature_prediction', 'prediction', id)

  revalidatePath('/admin/predictions')
  revalidatePath('/')
  redirect('/admin/predictions')
}

export async function voidPrediction(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  const id = Number(formData.get('id'))
  const reason = String(formData.get('reason') || '').trim()
  if (!dbConfigured() || !Number.isFinite(id)) redirect('/admin/predictions')

  const supabase = getSupabase()
  await supabase.from('predictions').update({ status: 'voided' }).eq('id', id)
  await logAdminAction(admin.id, 'void_prediction', 'prediction', id, reason ? { reason } : undefined)

  revalidatePath('/admin/predictions')
  revalidatePath('/')
  redirect('/admin/predictions?voided=1')
}

// For the exceptional cases the engine flags as 'awaiting_resolution'
// (season/player data it couldn't confidently read) — an admin picks the
// winning option by hand instead of the engine guessing.
export async function resolveExceptionalCase(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  const id = Number(formData.get('id'))
  const optionId = Number(formData.get('optionId'))
  if (!dbConfigured() || !Number.isFinite(id) || !Number.isFinite(optionId)) redirect('/admin/predictions')

  const supabase = getSupabase()
  const { error } = await supabase
    .from('predictions')
    .update({ status: 'resolved', resolved_option_id: optionId, resolved_at: new Date().toISOString() })
    .eq('id', id)
  if (!error) await logAdminAction(admin.id, 'resolve_exceptional', 'prediction', id, { optionId })

  revalidatePath('/admin/predictions')
  revalidatePath('/')
  redirect('/admin/predictions?resolved=1')
}

export async function setTemplateEnabled(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  const key = String(formData.get('key') || '')
  const enabled = formData.get('enabled') === 'true'
  if (!dbConfigured() || !key) redirect('/admin/templates')

  const supabase = getSupabase()
  await supabase.from('prediction_templates').update({ enabled, updated_at: new Date().toISOString() }).eq('key', key)
  await logAdminAction(admin.id, enabled ? 'enable_template' : 'disable_template', 'prediction_template', key)

  revalidatePath('/admin/templates')
  redirect('/admin/templates')
}

export async function updateTemplateConfig(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  const key = String(formData.get('key') || '')
  const maxPerRun = Number(formData.get('maxPerRun'))
  const minScore = Number(formData.get('minScore'))
  if (!dbConfigured() || !key || !Number.isFinite(maxPerRun) || !Number.isFinite(minScore)) {
    redirect(`/admin/templates?error=${encodeURIComponent('Invalid values.')}`)
  }

  const supabase = getSupabase()
  await supabase
    .from('prediction_templates')
    .update({ max_per_run: Math.max(1, Math.round(maxPerRun)), min_score: Math.min(1, Math.max(0, minScore)), updated_at: new Date().toISOString() })
    .eq('key', key)
  await logAdminAction(admin.id, 'update_template_config', 'prediction_template', key, { maxPerRun, minScore })

  revalidatePath('/admin/templates')
  redirect('/admin/templates?updated=1')
}

// "Configure generation frequency" in practice: the daily cron cadence
// itself is a Vercel project setting, not something this dashboard can
// change. What it can do is trigger an out-of-schedule run on demand —
// the practical equivalent for a one-off refresh.
export async function runGenerationNow() {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  if (!dbConfigured()) redirect('/admin')

  try {
    await runGenerationCycle()
    await logAdminAction(admin.id, 'manual_generation_run', 'generation_run')
  } catch (err) {
    console.error('runGenerationNow failed:', err)
    redirect(`/admin?error=${encodeURIComponent('Generation run failed — check the server logs.')}`)
  }

  revalidatePath('/admin')
  revalidatePath('/')
  redirect('/admin?ran=1')
}

// Same "trigger an out-of-schedule run" idea as runGenerationNow above, but
// for the football-data.org stats sync (lib/footballDataSync.ts) — the
// cron can only process a bounded number of matches per invocation to
// respect the vendor's rate limit, so after a long gap there can be a real
// multi-day backlog. This button is the fastest honest way to burn that
// down faster than the schedule alone.
//
// runSyncTick() holds its own mutual-exclusion lock (sync_runs), so if the
// cron (or another admin) is already mid-run this just reports that back
// instead of actually starting a second, overlapping run.
export async function runSyncNow() {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  if (!dbConfigured()) redirect('/admin')

  try {
    const result = await runSyncTick({ trigger: 'manual' })
    if (result.skipped) {
      await logAdminAction(admin.id, 'manual_sync_run_skipped', 'sync_run', undefined, { reason: result.reason })
      redirect(`/admin?error=${encodeURIComponent('A sync is already running — try again in a minute.')}`)
    }
    await logAdminAction(admin.id, 'manual_sync_run', 'sync_run', result.runId)
  } catch (err) {
    console.error('runSyncNow failed:', err)
    redirect(`/admin?error=${encodeURIComponent('Sync run failed — check the server logs.')}`)
  }

  revalidatePath('/admin')
  redirect('/admin?synced=1')
}

// Non-destructive correction tool for Phase 5's "audit for duplicate or
// missing statistics": marks a competition's already-processed matches as
// pending again so they flow back through the now-idempotent pipeline
// (apply_match_stats in supabase/schema.sql). This can only ever correct
// fd_player_stats toward what each match's real event data says — it
// never zeroes or deletes anything itself, and reprocessing a match that
// was already correct nets a zero delta. Safe to run repeatedly.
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

export async function requeueForReconciliation(formData: FormData) {
  const admin = await requireAdmin()
  if (!admin) redirect('/')
  const competitionCode = String(formData.get('competitionCode') || '').trim()
  if (!dbConfigured() || !competitionCode) redirect('/admin')

  const supabase = getSupabase()
  const { error, count } = await supabase
    .from('fd_sync_queue')
    .update({ processed: false, processed_at: null, claimed_at: null, claimed_by: null }, { count: 'exact' })
    .eq('competition_code', competitionCode)
    .eq('processed', true)

  if (error) {
    redirect(`/admin?error=${encodeURIComponent(`Reconcile failed for ${competitionCode}: ${error.message}`)}`)
  }
  await logAdminAction(admin.id, 'requeue_for_reconciliation', 'sync_queue', competitionCode, { requeued: count ?? 0 })

  revalidatePath('/admin')
  redirect(`/admin?synced=1`)
}
