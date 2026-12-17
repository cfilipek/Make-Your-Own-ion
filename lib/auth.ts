import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export type AppUser = {
  id: string
  username: string
  displayName: string
  role: 'student' | 'teacher'
  classId: string | null
  band: 'C' | 'E' | 'F' | null
}

export const getCurrentUser = cache(async (): Promise<AppUser | null> => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, username, display_name, role, class_id, classes:class_id(band)')
    .eq('id', user.id)
    .maybeSingle()
  if (!profile) return null

  const cls = profile.classes as unknown as { band: AppUser['band'] } | null
  return {
    id: profile.id,
    username: profile.username,
    displayName: profile.display_name,
    role: profile.role as AppUser['role'],
    classId: profile.class_id,
    band: cls?.band ?? null,
  }
})

export async function requireUser(): Promise<AppUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

export async function requireTeacher(): Promise<AppUser> {
  const user = await requireUser()
  if (user.role !== 'teacher') redirect('/dashboard')
  return user
}

export async function teacherCanManageStudent(teacherId: string, studentId: string): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin
    .from('profiles')
    .select('id, classes:class_id!inner(teacher_id)')
    .eq('id', studentId)
    .eq('role', 'student')
    .maybeSingle()
  const cls = data?.classes as unknown as { teacher_id: string } | null
  return cls?.teacher_id === teacherId
}

export async function clientIp(): Promise<string> {
  const h = await headers()
  return (
    h.get('x-nf-client-connection-ip') ??
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    h.get('x-real-ip') ??
    'unknown'
  )
}

// Returns true when the action is allowed. Fails closed if the limiter errors.
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('check_rate_limit', {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  })
  if (error) {
    console.error('[rate-limit] failed', error.message)
    return false
  }
  return data === true
}
