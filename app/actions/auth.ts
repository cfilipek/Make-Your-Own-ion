'use server'

import { randomUUID, timingSafeEqual } from 'node:crypto'
import { generateJoinCode } from '@/lib/join-code'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { ACTIVITY_COOKIE, activityCookieOptions } from '@/lib/session-activity'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { clientIp, rateLimit } from '@/lib/auth'
import { cleanText } from '@/lib/game/normalize'

export type FormState = { error?: string; ok?: boolean } | undefined

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, 'Usernames use 3-24 lowercase letters, numbers or underscores.')
const passwordSchema = z
  .string()
  .min(8, 'Passwords need at least 8 characters.')
  .max(72, 'Passwords can be at most 72 characters.')
const displayNameSchema = z
  .string()
  .transform((v) => cleanText(v, 40).trim())
  .pipe(z.string().min(1, 'Enter a display name.').max(40))

function internalEmail() {
  return `${randomUUID()}@accounts.makeyourownion.app`
}

async function createAccount(opts: {
  username: string
  password: string
  displayName: string
  role: 'student' | 'teacher'
  classId: string | null
}): Promise<{ userId?: string; email?: string; error?: string }> {
  const admin = createAdminClient()

  const { data: existing } = await admin
    .from('auth_identities')
    .select('user_id')
    .eq('username', opts.username)
    .maybeSingle()
  if (existing) return { error: 'That username is taken. Try another one.' }

  const email = internalEmail()
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: opts.password,
    email_confirm: true,
    app_metadata: { role: opts.role },
  })
  if (createError || !created.user) {
    console.error('[auth] createUser failed', createError?.message)
    if (createError?.message?.toLowerCase().includes('password')) {
      return { error: 'That password is too weak. Try a longer one.' }
    }
    return { error: 'We could not create your account. Please try again.' }
  }
  const userId = created.user.id

  const rollback = async () => {
    await admin.auth.admin.deleteUser(userId)
  }

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    username: opts.username,
    display_name: opts.displayName,
    role: opts.role,
    class_id: opts.classId,
  })
  if (profileError) {
    await rollback()
    if (profileError.code === '23505') return { error: 'That username is taken. Try another one.' }
    console.error('[auth] profile insert failed', profileError.message)
    return { error: 'We could not create your account. Please try again.' }
  }

  const { error: identityError } = await admin
    .from('auth_identities')
    .insert({ user_id: userId, username: opts.username, auth_email: email })
  if (identityError) {
    await rollback()
    return { error: 'That username is taken. Try another one.' }
  }

  if (opts.classId) {
    await admin.from('class_memberships').insert({ class_id: opts.classId, user_id: userId })
  }

  return { userId, email }
}

async function signInWithEmail(email: string, password: string) {
  const supabase = await createClient()
  const result = await supabase.auth.signInWithPassword({ email, password })
  if (!result.error) {
    const cookieStore = await cookies()
    cookieStore.set(ACTIVITY_COOKIE, String(Date.now()), activityCookieOptions)
  }
  return result
}

export async function touchSession() {
  // The proxy refreshes the activity cookie on every request, so reaching here is enough.
}

const joinSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6,10}$/, 'Class codes are 6-10 letters and numbers.'),
  displayName: displayNameSchema,
  username: usernameSchema,
  password: passwordSchema,
})

export async function joinClass(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = joinSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your details.' }
  const { code, displayName, username, password } = parsed.data

  const ip = await clientIp()
  // A whole school often shares one public IP, so this cap must fit several classes joining at once.
  if (!(await rateLimit(`join:${ip}`, 300, 600))) {
    return { error: 'Too many sign-up attempts. Wait a few minutes and try again.' }
  }

  const admin = createAdminClient()
  const { data: cls } = await admin
    .from('classes')
    .select('id, is_active')
    .eq('join_code', code)
    .maybeSingle()
  if (!cls || !cls.is_active) return { error: 'That class code is not valid. Check with your teacher.' }

  const result = await createAccount({ username, password, displayName, role: 'student', classId: cls.id })
  if (result.error || !result.email) return { error: result.error }

  const { error } = await signInWithEmail(result.email, password)
  if (error) return { error: 'Account created, but sign-in failed. Try logging in.' }
  redirect('/dashboard')
}

const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, 'Enter your password.').max(72),
})

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { error: 'Incorrect username or password.' }
  const { username, password } = parsed.data

  const ip = await clientIp()
  const [ipOk, userOk] = await Promise.all([
    rateLimit(`login-ip:${ip}`, 400, 300),
    rateLimit(`login-user:${username}`, 10, 300),
  ])
  if (!ipOk || !userOk) return { error: 'Too many login attempts. Wait a few minutes and try again.' }

  const admin = createAdminClient()
  const { data: identity } = await admin
    .from('auth_identities')
    .select('auth_email')
    .eq('username', username)
    .maybeSingle()
  if (!identity) return { error: 'Incorrect username or password.' }

  const { error } = await signInWithEmail(identity.auth_email, password)
  if (error) {
    if (error.status === 429) return { error: 'Too many login attempts. Wait a few minutes and try again.' }
    if (error.status && error.status >= 500) return { error: 'The login service is unavailable. Try again shortly.' }
    return { error: 'Incorrect username or password.' }
  }

  const next = formData.get('next')
  const safeNext = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
  redirect(safeNext)
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  ;(await cookies()).delete(ACTIVITY_COOKIE)
  redirect('/')
}

export async function logoutIdle() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  ;(await cookies()).delete(ACTIVITY_COOKIE)
  redirect('/login?expired=1')
}

const setupSchema = z.object({
  token: z.string().min(1).max(200),
  displayName: displayNameSchema,
  username: usernameSchema,
  password: z.string().min(12, 'Teacher passwords need at least 12 characters.').max(72),
})

function tokensMatch(a: string, b: string) {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

export async function setupTeacher(_prev: FormState, formData: FormData): Promise<FormState> {
  const expected = process.env.TEACHER_SETUP_TOKEN
  if (!expected || expected.length < 16) {
    return { error: 'Teacher setup is disabled. Set a TEACHER_SETUP_TOKEN (16+ characters) on the server.' }
  }
  const ip = await clientIp()
  if (!(await rateLimit(`setup:${ip}`, 5, 900))) {
    return { error: 'Too many attempts. Wait 15 minutes and try again.' }
  }

  const parsed = setupSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your details.' }
  if (!tokensMatch(parsed.data.token, expected)) return { error: 'That setup token is not valid.' }

  const result = await createAccount({
    username: parsed.data.username,
    password: parsed.data.password,
    displayName: parsed.data.displayName,
    role: 'teacher',
    classId: null,
  })
  if (result.error || !result.userId || !result.email) return { error: result.error }

  const admin = createAdminClient()
  for (const band of ['C', 'E', 'F'] as const) {
    await admin.from('classes').insert({
      name: `Foundations Band ${band}`,
      band,
      join_code: generateJoinCode(),
      teacher_id: result.userId,
    })
  }

  const { error } = await signInWithEmail(result.email, parsed.data.password)
  if (error) return { error: 'Account created, but sign-in failed. Try logging in.' }
  redirect('/teacher')
}
