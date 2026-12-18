import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ACTIVITY_COOKIE, activityCookieOptions, asBrowserSessionCookie, isIdle } from '@/lib/session-activity'

const PROTECTED_PREFIXES = ['/dashboard', '/studio', '/arcade', '/play', '/feedback', '/teacher']

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { secure: process.env.NODE_ENV === 'production' },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, asBrowserSessionCookie(options)),
          )
        },
      },
    },
  )

  const path = request.nextUrl.pathname
  const isProtected = PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'))
  let expired = false

  // Login and join set the activity cookie, so a missing or stale one means the session sat idle
  // (or survived a browser restart) and must end before anyone else can use it.
  if (hasAuthCookie && isIdle(request.cookies.get(ACTIVITY_COOKIE)?.value)) {
    await supabase.auth.signOut({ scope: 'local' })
    expired = true
  }

  const {
    data: { user },
  } = expired ? { data: { user: null } } : await supabase.auth.getUser()

  if (!user && isProtected) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(path)}${expired ? '&expired=1' : ''}`
    const redirect = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((c) => redirect.cookies.set(c))
    redirect.cookies.delete(ACTIVITY_COOKIE)
    return redirect
  }

  if (user) {
    supabaseResponse.cookies.set(ACTIVITY_COOKIE, String(Date.now()), activityCookieOptions)
  } else if (expired) {
    supabaseResponse.cookies.delete(ACTIVITY_COOKIE)
  }

  return supabaseResponse
}
