'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { authConfigured, createSupabaseServerClient } from '@/lib/supabase/server'

const NOT_CONFIGURED_MESSAGE = "Accounts aren't set up on this deployment yet."

export async function login(formData: FormData) {
  if (!authConfigured()) redirect(`/login?error=${encodeURIComponent(NOT_CONFIGURED_MESSAGE)}`)

  const email = String(formData.get('email') || '')
  const password = String(formData.get('password') || '')
  const supabase = createSupabaseServerClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`)

  revalidatePath('/', 'layout')
  redirect('/')
}

export async function signup(formData: FormData) {
  if (!authConfigured()) redirect(`/signup?error=${encodeURIComponent(NOT_CONFIGURED_MESSAGE)}`)

  const email = String(formData.get('email') || '')
  const password = String(formData.get('password') || '')
  const supabase = createSupabaseServerClient()
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) redirect(`/signup?error=${encodeURIComponent(error.message)}`)

  revalidatePath('/', 'layout')
  // If the Supabase project requires email confirmation, signUp succeeds
  // but returns no active session yet — send them to check their inbox
  // instead of claiming they're logged in.
  if (data.session) redirect('/?new_signup=1')
  redirect('/signup?check_email=1')
}

export async function signOut() {
  if (!authConfigured()) redirect('/')
  const supabase = createSupabaseServerClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/')
}
