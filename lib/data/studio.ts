import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { computeProgress, type GameProgress } from '@/lib/game/progress'
import { normalizeConcept, normalizeDesign, type Concept, type Design, type Rarity } from '@/lib/game/constants'

export type StudioGame = {
  id: string
  title: string
  status: string
  slug: string | null
  hidden: boolean
  updatedAt: string
  playCount: number
  design: Design
  concept: Concept
  progress: GameProgress
}

type PromptRow = { question: string; accepted_answers: { count: number }[] }

// Uses the user's own session so RLS scopes rows to the owner.
export async function getMyGames(userId: string): Promise<StudioGame[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('games')
    .select(
      'id, title, status, slug, hidden, updated_at, play_count, game_drafts(concept, design, design_confirmed, updated_at), prompts(question, accepted_answers(count)), playtests(user_id)',
    )
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false })
  if (error) throw new Error(error.message)

  return (data ?? []).map((g) => {
    const draft = (Array.isArray(g.game_drafts) ? g.game_drafts[0] : g.game_drafts) as
      | { concept: Concept; design: Design; design_confirmed: boolean; updated_at: string }
      | null
    const prompts = (g.prompts as unknown as PromptRow[]) ?? []
    const playtests = (g.playtests as { user_id: string }[]) ?? []
    const concept = normalizeConcept(draft?.concept)
    return {
      id: g.id,
      title: g.title,
      status: g.status,
      slug: g.slug,
      hidden: g.hidden,
      updatedAt: draft?.updated_at ?? g.updated_at,
      playCount: g.play_count,
      design: normalizeDesign(draft?.design),
      concept,
      progress: computeProgress({
        concept,
        designConfirmed: Boolean(draft?.design_confirmed),
        prompts: prompts.map((p) => ({ question: p.question, answerCount: p.accepted_answers?.[0]?.count ?? 0 })),
        playtested: playtests.some((p) => p.user_id === userId),
        status: g.status,
      }),
    }
  })
}

export type EditorPrompt = {
  key: string
  question: string
  category: string
  hint: string
  answers: { key: string; answer: string; rarity: Rarity; aliases: string[] }[]
}

export type EditorGame = {
  id: string
  status: string
  slug: string | null
  hidden: boolean
  concept: Concept
  design: Design
  designConfirmed: boolean
  prompts: EditorPrompt[]
  playtested: boolean
  pendingPlaytestSessionId: string | null
  shareConsent: boolean
  savedAt: string
}

export async function getGameForEditor(gameId: string, userId: string): Promise<EditorGame | null> {
  const supabase = await createClient()
  const { data: game } = await supabase
    .from('games')
    .select('id, status, slug, hidden, owner_id, is_demo, share_consent, game_drafts(concept, design, design_confirmed, updated_at)')
    .eq('id', gameId)
    .maybeSingle()
  if (!game || game.owner_id !== userId || game.is_demo) return null

  const { data: prompts } = await supabase
    .from('prompts')
    .select('id, position, question, category, hint, accepted_answers(id, position, answer, rarity, answer_aliases(alias))')
    .eq('game_id', gameId)
    .order('position')

  const { data: playtest } = await supabase
    .from('playtests')
    .select('id')
    .eq('game_id', gameId)
    .eq('user_id', userId)
    .maybeSingle()

  // A finished playtest whose checklist was never submitted can be resumed instead of replayed.
  let pendingPlaytestSessionId: string | null = null
  if (!playtest) {
    const { data: pending } = await createAdminClient()
      .from('play_sessions')
      .select('id')
      .eq('game_id', gameId)
      .eq('player_id', userId)
      .eq('mode', 'playtest')
      .eq('status', 'completed')
      .order('completed_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    pendingPlaytestSessionId = pending?.id ?? null
  }

  const draft = (Array.isArray(game.game_drafts) ? game.game_drafts[0] : game.game_drafts) as
    | { concept: Concept; design: Design; design_confirmed: boolean; updated_at: string }
    | null

  type AnswerRow = { id: string; position: number; answer: string; rarity: Rarity; answer_aliases: { alias: string }[] }

  return {
    id: game.id,
    status: game.status,
    slug: game.slug,
    hidden: game.hidden,
    concept: normalizeConcept(draft?.concept),
    design: normalizeDesign(draft?.design),
    designConfirmed: Boolean(draft?.design_confirmed),
    playtested: Boolean(playtest),
    pendingPlaytestSessionId,
    shareConsent: Boolean(game.share_consent),
    savedAt: draft?.updated_at ?? new Date().toISOString(),
    prompts: (prompts ?? []).map((p) => ({
      key: p.id,
      question: p.question,
      category: p.category ?? '',
      hint: p.hint ?? '',
      answers: ((p.accepted_answers as unknown as AnswerRow[]) ?? [])
        .sort((a, b) => a.position - b.position)
        .map((a) => ({
          key: a.id,
          answer: a.answer,
          rarity: a.rarity,
          aliases: (a.answer_aliases ?? []).map((al) => al.alias),
        })),
    })),
  }
}
