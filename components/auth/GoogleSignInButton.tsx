import { signInWithGoogle } from '@/app/(auth)/actions'

// Shared by both the login and signup pages — identical form either way,
// just posts the carried-through return/vote params to the same server
// action (see app/(auth)/actions.ts for the OAuth + new-vs-existing-user
// branching).
export default function GoogleSignInButton({ returnTo, vote }: { returnTo?: string; vote?: string }) {
  return (
    <form action={signInWithGoogle}>
      <input type="hidden" name="return" value={returnTo ?? ''} />
      <input type="hidden" name="vote" value={vote ?? ''} />
      <button
        type="submit"
        className="flex w-full items-center justify-center gap-2 rounded-sm border border-line bg-panel py-3 font-semibold text-ink transition hover:bg-line/40"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path
            fill="#FFC107"
            d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l5.7-5.7C34.5 6 29.6 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z"
          />
          <path
            fill="#FF3D00"
            d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.8 1.1 8 3l5.7-5.7C34.5 6 29.6 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"
          />
          <path
            fill="#4CAF50"
            d="M24 44c5.5 0 10.3-1.9 14.1-5.1l-6.5-5.5C29.5 35 26.9 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5c3.3 6.5 10 11 17.8 10.9z"
          />
          <path
            fill="#1976D2"
            d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.4l6.5 5.5C40.9 36.6 44 30.9 44 24c0-1.3-.1-2.7-.4-3.5z"
          />
        </svg>
        Continue with Google
      </button>
    </form>
  )
}
