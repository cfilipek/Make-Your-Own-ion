'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { getCurrentUser, rateLimit } from '@/lib/auth'
import { cleanText, normalizeAnswer } from '@/lib/game/normalize'
import { RESERVED_QUESTIONS } from '@/lib/game/examples'
import { toPromptPayload } from '@/lib/game/prompts'
import { CONCEPT_FIELDS, PROGRESSIONS, THEME_PRESETS, PUBLISH_CHECKLIST } from '@/lib/game/constants'

export type SaveResult = { ok: true; savedAt: string } | { ok: false; error: string }

const uuid = z.string().uuid()

function rpcError(message: string | undefined): string {
  if (!message) return 'Something went wrong. Your changes were not saved.'
  if (message.includes('GAME_LIMIT')) return 'You can have up to 3 games. Delete or reuse one first.'
  if (message.includes('FORBIDDEN')) return 'You do not have permission to edit this game.'
  if (message.includes('CONCEPT_INCOMPLETE')) return 'Finish every field in Step 1: Game Concept.'
  if (message.includes('DESIGN_INCOMPLETE')) return 'Confirm your world design in Step 2.'
  if (message.includes('PROMPTS_INCOMPLETE')) return 'Your game needs 3 to 7 prompts, each with question text.'
  if (message.includes('ANSWERS_INCOMPLETE')) return 'Every prompt needs at least 5 unique accepted answers.'
  if (message.includes('PLAYTEST_REQUIRED')) return 'Complete a playtest in Step 4 before publishing.'
  if (message.includes('CHECKLIST_INCOMPLETE')) return 'Check every item on the publishing checklist.'
  if (message.includes('GAME_HIDDEN_BY_TEACHER')) return 'Your teacher has paused this game. Talk to them before republishing.'
  return 'Something went wrong. Your changes were not saved.'
}

async function requireStudentSession() {
  const user = await getCurrentUser()
  if (!user) throw new Error('NOT_AUTHENTICATED')
  return user
}

export async function createGame() {
  await requireStudentSession()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_game')
  if (error || !data) {
    redirect(`/studio?error=${encodeURIComponent(rpcError(error?.message))}`)
  }
  revalidatePath('/studio')
  redirect(`/studio/${data}?step=1`)
}

export async function duplicateGame(formData: FormData) {
  await requireStudentSession()
  const id = uuid.safeParse(formData.get('gameId'))
  if (!id.success) return
  const supabase = await createClient()
  const { error } = await supabase.rpc('duplicate_game', { p_game_id: id.data })
  revalidatePath('/studio')
  if (error) redirect(`/studio?error=${encodeURIComponent(rpcError(error.message))}`)
}

export async function deleteGame(formData: FormData) {
  await requireStudentSession()
  const id = uuid.safeParse(formData.get('gameId'))
  if (!id.success) return
  const supabase = await createClient()
  const { error } = await supabase.from('games').delete().eq('id', id.data).neq('status', 'published')
  revalidatePath('/studio')
  if (error) redirect(`/studio?error=${encodeURIComponent('Published games cannot be deleted.')}`)
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const progressionIds = PROGRESSIONS.map((p) => p.id) as [string, ...string[]]
const presetIds = THEME_PRESETS.map((p) => p.id) as [string, ...string[]]

const designSchema = z.object({
  preset: z.enum(presetIds),
  primary: hex,
  secondary: hex,
  background: hex,
  icon: z.string().max(16),
  environment: z.string().max(40),
  progression: z.enum(progressionIds),
  avatar: z.string().max(16),
  scoringUnit: z.string().max(20),
  tiers: z.array(z.string().max(30)).length(5),
})

export async function saveDraft(
  gameId: string,
  input: { concept: Record<string, unknown>; design: unknown; designConfirmed: boolean },
): Promise<SaveResult> {
  try {
    const user = await requireStudentSession()
    if (!uuid.safeParse(gameId).success) return { ok: false, error: 'Invalid game.' }
    if (!(await rateLimit(`save:${user.id}`, 240, 60))) {
      return { ok: false, error: 'Saving too fast. Retrying shortly.' }
    }

    const concept: Record<string, string> = {}
    for (const f of CONCEPT_FIELDS) concept[f.key] = cleanText(input.concept?.[f.key], f.max)

    const design = designSchema.safeParse(input.design)
    if (!design.success) return { ok: false, error: 'Some design values are invalid.' }
    const cleanDesign = {
      ...design.data,
      icon: cleanText(design.data.icon, 16),
      avatar: cleanText(design.data.avatar, 16),
      environment: cleanText(design.data.environment, 40),
      scoringUnit: cleanText(design.data.scoringUnit, 20),
      tiers: design.data.tiers.map((t) => cleanText(t, 30)),
    }

    const supabase = await createClient()
    const { data, error } = await supabase.rpc('save_game_draft', {
      p_game_id: gameId,
      p_concept: concept,
      p_design: cleanDesign,
      p_design_confirmed: Boolean(input.designConfirmed),
    })
    if (error) return { ok: false, error: rpcError(error.message) }
    return { ok: true, savedAt: data as string }
  } catch {
    return { ok: false, error: 'Could not reach the server. Your changes are not saved yet.' }
  }
}

export async function savePrompts(gameId: string, prompts: unknown): Promise<SaveResult> {
  try {
    const user = await requireStudentSession()
    if (!uuid.safeParse(gameId).success) return { ok: false, error: 'Invalid game.' }
    if (!(await rateLimit(`save:${user.id}`, 240, 60))) {
      return { ok: false, error: 'Saving too fast. Retrying shortly.' }
    }
    const payload = toPromptPayload(prompts)
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('save_game_prompts', { p_game_id: gameId, p_prompts: payload })
    if (error) return { ok: false, error: rpcError(error.message) }
    return { ok: true, savedAt: data as string }
  } catch {
    return { ok: false, error: 'Could not reach the server. Your changes are not saved yet.' }
  }
}

export async function setShareConsent(
  gameId: string,
  consent: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await requireStudentSession()
    if (!uuid.safeParse(gameId).success) return { ok: false, error: 'Invalid game.' }
    const supabase = await createClient()
    const { error } = await supabase.rpc('set_share_consent', { p_game_id: gameId, p_consent: consent === true })
    if (error) return { ok: false, error: rpcError(error.message) }
    revalidatePath('/studio')
    return { ok: true }
  } catch {
    return { ok: false, error: 'Could not reach the server. Try again.' }
  }
}

export async function publishGame(
  gameId: string,
  checklist: boolean[],
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  try {
    const user = await requireStudentSession()
    if (!uuid.safeParse(gameId).success) return { ok: false, error: 'Invalid game.' }
    if (!(await rateLimit(`publish:${user.id}`, 10, 300))) {
      return { ok: false, error: 'Too many publish attempts. Wait a few minutes.' }
    }
    const list = Array.isArray(checklist) ? checklist.slice(0, PUBLISH_CHECKLIST.length).map((c) => c === true) : []
    const supabase = await createClient()

    const { data: questions } = await supabase.from('prompts').select('question').eq('game_id', gameId)
    const reserved = new Set(RESERVED_QUESTIONS.map(normalizeAnswer))
    if ((questions ?? []).some((q) => reserved.has(normalizeAnswer(q.question)))) {
      return { ok: false, error: 'Replace the example prompts with your own before publishing.' }
    }

    const { data, error } = await supabase.rpc('publish_game', { p_game_id: gameId, p_checklist: list })
    if (error || !data) return { ok: false, error: rpcError(error?.message) }
    revalidatePath('/studio')
    revalidatePath('/arcade')
    revalidatePath('/dashboard')
    return { ok: true, slug: data as string }
  } catch {
    return { ok: false, error: 'Could not reach the server. Your game was not published.' }
  }
}
