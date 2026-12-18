import type { CookieOptions } from '@supabase/ssr'

export const IDLE_TIMEOUT_MS = 30 * 60 * 1000
export const ACTIVITY_COOKIE = 'mia_last_active'

// No maxAge/expires means the browser drops the cookie when it closes, so shared computers log out.
// Deletions (maxAge 0) must keep their expiry or the cookie would never be removed.
export function asBrowserSessionCookie(options: CookieOptions = {}): CookieOptions {
  if (options.maxAge === 0) return options
  const { maxAge: _maxAge, expires: _expires, ...rest } = options
  return rest
}

export const activityCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export function isIdle(lastActive: string | undefined, now = Date.now()): boolean {
  const ts = Number(lastActive)
  if (!lastActive || !Number.isFinite(ts)) return true
  return now - ts > IDLE_TIMEOUT_MS
}
