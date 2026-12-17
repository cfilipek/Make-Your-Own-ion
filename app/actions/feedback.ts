'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCurrentUser, rateLimit } from '@/lib/auth'
import { cleanText } from '@/lib/game/normalize'

const schema = z.object({
  gameId: z.string().uuid(),
  workedWell: z.string().transform((v) => cleanText(v, 500).trim()).pipe(z.string().min(3, 'Tell the creator what worked well.')),
  suggestion: z.string().transform((v) => cleanText(v, 500).trim()).pipe(z.string().min(3, 'Share one suggestion for improvement.')),
  themeMatch: z.coerce.number().int().min(1).max(5),
  playAgain: z.enum(['yes', 'maybe', 'no']),
})

export type FeedbackInput = z.input<typeof schema>

export async function submitFeedback(input: FeedbackInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Please log in again.' }
  if (user.role !== 'student') return { ok: false, error: 'Peer feedback is for students.' }

  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check your answers.' }
  const { gameId, workedWell, suggestion, themeMatch, playAgain } = parsed.data

  if (!(await rateLimit(`feedback:${user.id}`, 15, 600))) {
    return { ok: false, error: 'You are sending feedback too quickly. Wait a few minutes.' }
  }

  const admin = createAdminClient()
  const { data: game } = await admin.from('games').select('owner_id, is_demo, status, hidden').eq('id', gameId).maybeSingle()
  if (!game || game.status !== 'published' || game.hidden) return { ok: false, error: 'This game is not available.' }
  if (game.is_demo) return { ok: false, error: 'Feedback is for classmates\u2019 games.' }
  if (game.owner_id === user.id) return { ok: false, error: 'You cannot review your own game.' }

  const { count } = await admin
    .from('play_sessions')
    .select('id', { count: 'exact', head: true })
    .eq('game_id', gameId)
    .eq('player_id', user.id)
    .eq('mode', 'published')
    .eq('status', 'completed')
  if (!count) return { ok: false, error: 'Finish the game before leaving feedback.' }

  const { error } = await admin.from('feedback').upsert(
    {
      game_id: gameId,
      reviewer_id: user.id,
      worked_well: workedWell,
      suggestion,
      theme_match: themeMatch,
      play_again: playAgain,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'game_id,reviewer_id' },
  )
  if (error) return { ok: false, error: 'Could not save your feedback. Try again.' }
  revalidatePath('/feedback')
  return { ok: true }
}
