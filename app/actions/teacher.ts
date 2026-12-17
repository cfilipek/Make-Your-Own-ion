'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCurrentUser, rateLimit, teacherCanManageStudent } from '@/lib/auth'
import { generateJoinCode } from '@/lib/join-code'
import { cleanText } from '@/lib/game/normalize'

export type ActionState = { ok?: boolean; error?: string; message?: string } | undefined

async function teacherOrThrow() {
  const user = await getCurrentUser()
  if (!user || user.role !== 'teacher') throw new Error('FORBIDDEN')
  return user
}

const uuid = z.string().uuid()

async function canManageGame(teacherId: string, gameId: string) {
  const admin = createAdminClient()
  const { data: game } = await admin.from('games').select('owner_id, is_demo').eq('id', gameId).maybeSingle()
  if (!game) return false
  if (game.is_demo) return true
  return game.owner_id ? teacherCanManageStudent(teacherId, game.owner_id) : false
}

async function ownsClass(teacherId: string, classId: string) {
  const admin = createAdminClient()
  const { data } = await admin.from('classes').select('id').eq('id', classId).eq('teacher_id', teacherId).maybeSingle()
  return Boolean(data)
}

export async function createClass(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const teacher = await teacherOrThrow()
  const parsed = z
    .object({ name: z.string().transform((v) => cleanText(v, 60).trim()).pipe(z.string().min(1)), band: z.enum(['C', 'E', 'F']) })
    .safeParse({ name: formData.get('name'), band: formData.get('band') })
  if (!parsed.success) return { error: 'Enter a class name and band.' }
  const admin = createAdminClient()
  for (let attempt = 0; attempt < 5; attempt++) {
    const { error } = await admin
      .from('classes')
      .insert({ name: parsed.data.name, band: parsed.data.band, join_code: generateJoinCode(), teacher_id: teacher.id })
    if (!error) {
      revalidatePath('/teacher')
      return { ok: true, message: 'Class created.' }
    }
    if (error.code !== '23505') break
  }
  return { error: 'Could not create the class. Try again.' }
}

export async function rotateJoinCode(formData: FormData) {
  const teacher = await teacherOrThrow()
  const id = uuid.safeParse(formData.get('classId'))
  if (!id.success || !(await ownsClass(teacher.id, id.data))) return
  const admin = createAdminClient()
  for (let attempt = 0; attempt < 5; attempt++) {
    const { error } = await admin.from('classes').update({ join_code: generateJoinCode() }).eq('id', id.data)
    if (!error || error.code !== '23505') break
  }
  revalidatePath('/teacher')
}

export async function toggleClassActive(formData: FormData) {
  const teacher = await teacherOrThrow()
  const id = uuid.safeParse(formData.get('classId'))
  if (!id.success || !(await ownsClass(teacher.id, id.data))) return
  const admin = createAdminClient()
  const active = formData.get('active') === 'true'
  await admin.from('classes').update({ is_active: active }).eq('id', id.data)
  revalidatePath('/teacher')
}

export async function resetStudentPassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const teacher = await teacherOrThrow()
  const parsed = z
    .object({ studentId: uuid, password: z.string().min(8, 'Temporary passwords need 8+ characters.').max(72) })
    .safeParse({ studentId: formData.get('studentId'), password: formData.get('password') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input.' }
  if (!(await rateLimit(`reset:${teacher.id}`, 60, 600))) return { error: 'Too many resets. Wait a few minutes.' }
  if (!(await teacherCanManageStudent(teacher.id, parsed.data.studentId))) return { error: 'You cannot manage this student.' }

  const admin = createAdminClient()
  const { error } = await admin.auth.admin.updateUserById(parsed.data.studentId, { password: parsed.data.password })
  if (error) return { error: 'Could not reset the password. Try a longer one.' }
  return { ok: true, message: 'Password reset. Share the temporary password with the student.' }
}

export async function setGameFlag(formData: FormData) {
  const teacher = await teacherOrThrow()
  const id = uuid.safeParse(formData.get('gameId'))
  const flag = z.enum(['hidden', 'featured', 'unpublish']).safeParse(formData.get('flag'))
  if (!id.success || !flag.success) return
  if (!(await canManageGame(teacher.id, id.data))) return
  const value = formData.get('value') === 'true'
  const admin = createAdminClient()
  if (flag.data === 'unpublish') {
    await admin.from('games').update({ status: 'unpublished', featured: false }).eq('id', id.data).eq('is_demo', false)
  } else if (flag.data === 'hidden') {
    await admin.from('games').update({ hidden: value, ...(value ? { featured: false } : {}) }).eq('id', id.data)
  } else {
    await admin.from('games').update({ featured: value }).eq('id', id.data)
  }
  revalidatePath('/teacher')
  revalidatePath('/arcade')
}

// Creates (or revokes) a public link Maker staff can open without a class account.
// Only allowed for published, visible games whose creator has given consent.
export async function setPublicShare(formData: FormData) {
  const teacher = await teacherOrThrow()
  const id = uuid.safeParse(formData.get('gameId'))
  if (!id.success || !(await canManageGame(teacher.id, id.data))) return
  const enable = formData.get('value') === 'true'
  const admin = createAdminClient()

  if (!enable) {
    await admin.from('games').update({ public_token: null, public_shared_at: null }).eq('id', id.data)
  } else {
    const { data: game } = await admin
      .from('games')
      .select('status, hidden, share_consent, is_demo, public_token')
      .eq('id', id.data)
      .maybeSingle()
    if (!game || game.status !== 'published' || game.hidden || !(game.share_consent || game.is_demo)) return
    if (!game.public_token) {
      await admin
        .from('games')
        .update({ public_token: randomBytes(18).toString('base64url'), public_shared_at: new Date().toISOString() })
        .eq('id', id.data)
    }
  }
  revalidatePath('/teacher')
  revalidatePath(`/teacher/games/${id.data}`)
}

export async function setFeedbackHidden(formData: FormData) {
  const teacher = await teacherOrThrow()
  const id = uuid.safeParse(formData.get('feedbackId'))
  if (!id.success) return
  const admin = createAdminClient()
  const { data: fb } = await admin.from('feedback').select('game_id').eq('id', id.data).maybeSingle()
  if (!fb || !(await canManageGame(teacher.id, fb.game_id))) return
  await admin.from('feedback').update({ hidden: formData.get('value') === 'true' }).eq('id', id.data)
  revalidatePath('/teacher')
}
