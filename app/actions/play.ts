'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import { clientIp, getCurrentUser, rateLimit, teacherCanManageStudent } from '@/lib/auth'
import { cleanText, normalizeAnswer } from '@/lib/game/normalize'
import {
  MIN_ANSWERS,
  MIN_PROMPTS,
  PLAYTEST_CHECKLIST,
  PROMPT_COUNT,
  RARITIES,
  RARITY_POINTS,
  ROUND_SECONDS,
  tierIndexForScore,
  type Rarity,
} from '@/lib/game/constants'

type SnapshotAnswer = { answer: string; normalized: string; rarity: Rarity; aliases: string[] }
type SnapshotPrompt = { question: string; category: string | null; hint: string | null; answers: SnapshotAnswer[] }
type Snapshot = { concept: Record<string, string>; design: Record<string, unknown>; prompts: SnapshotPrompt[] }

export type PublicPrompt = { question: string; category: string | null; hint: string | null }
export type RevealAnswer = { answer: string; rarity: Rarity }

export type StartResult =
  | { ok: true; sessionId: string; prompts: PublicPrompt[]; timed: boolean }
  | { ok: false; error: string }

export type RoundResult =
  | {
      ok: true
      status: 'correct' | 'timeout' | 'skipped'
      answer: string | null
      rarity: Rarity | null
      points: number
      score: number
      reveal: RevealAnswer[]
      finished: boolean
      tierIndex: number | null
      maxScore: number
    }
  | { ok: true; status: 'incorrect'; attempts: number }
  | { ok: false; error: string }

const GRACE_MS = 2500
const uuid = z.string().uuid()

const sessionInput = z.object({
  gameId: uuid.optional(),
  shareToken: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/).optional(),
  mode: z.enum(['published', 'playtest', 'preview', 'public']),
  timed: z.boolean(),
})

function playable(snapshot: Snapshot): Snapshot {
  return {
    ...snapshot,
    prompts: (snapshot.prompts ?? []).filter((p) => p.question?.trim() && p.answers?.length > 0).slice(0, PROMPT_COUNT),
  }
}

export async function startSession(input: z.infer<typeof sessionInput>): Promise<StartResult> {
  const parsed = sessionInput.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'Invalid request.' }
  const { gameId, shareToken, mode, timed } = parsed.data

  // Public links work without an account; every other mode needs a signed-in user.
  const user = mode === 'public' ? null : await getCurrentUser()
  if (mode !== 'public' && !user) return { ok: false, error: 'Please log in again.' }
  if (mode === 'public' ? !shareToken : !gameId) return { ok: false, error: 'Invalid request.' }

  const limiterKey = user ? `start:${user.id}` : `start-public:${await clientIp()}`
  if (!(await rateLimit(limiterKey, 60, 600))) {
    return { ok: false, error: 'You are starting games too quickly. Wait a minute.' }
  }

  const admin = createAdminClient()
  const gameQuery = admin
    .from('games')
    .select('id, owner_id, is_demo, status, hidden, published_version_id, share_consent')
  const { data: game } = await (mode === 'public'
    ? gameQuery.eq('public_token', shareToken!).maybeSingle()
    : gameQuery.eq('id', gameId!).maybeSingle())
  if (!game) return { ok: false, error: 'Game not found.' }

  let snapshot: Snapshot | null = null
  let versionId: string | null = null

  if (mode === 'public' && !(game.share_consent || game.is_demo)) {
    return { ok: false, error: 'This game is not available right now.' }
  }

  if (mode === 'published' || mode === 'public') {
    if (game.status !== 'published' || game.hidden || !game.published_version_id) {
      return { ok: false, error: 'This game is not available right now.' }
    }
    const { data: version } = await admin
      .from('game_versions')
      .select('id, snapshot')
      .eq('id', game.published_version_id)
      .maybeSingle()
    if (!version) return { ok: false, error: 'This game is not available right now.' }
    snapshot = version.snapshot as Snapshot
    versionId = version.id
  } else {
    if (!user) return { ok: false, error: 'Please log in again.' }
    if (mode === 'playtest' && game.owner_id !== user.id) return { ok: false, error: 'Only the creator can playtest.' }
    if (mode === 'preview') {
      const allowed =
        user.role === 'teacher' && (game.is_demo || (game.owner_id && (await teacherCanManageStudent(user.id, game.owner_id))))
      if (!allowed) return { ok: false, error: 'You cannot preview this game.' }
    }
    const { data, error } = await admin.rpc('build_game_snapshot', { p_game_id: game.id })
    if (error || !data) return { ok: false, error: 'Could not load the draft.' }
    snapshot = data as Snapshot
  }

  const ready = playable(snapshot)
  if (ready.prompts.length === 0) {
    return { ok: false, error: 'Add at least one prompt with accepted answers before playing.' }
  }

  const { data: session, error } = await admin
    .from('play_sessions')
    .insert({ game_id: game.id, version_id: versionId, player_id: user?.id ?? null, mode, timed, snapshot: ready })
    .select('id')
    .single()
  if (error || !session) return { ok: false, error: 'Could not start the game. Try again.' }

  return {
    ok: true,
    sessionId: session.id,
    timed,
    prompts: ready.prompts.map((p) => ({ question: p.question, category: p.category, hint: p.hint })),
  }
}

type SessionRow = {
  id: string
  game_id: string
  player_id: string | null
  mode: string
  timed: boolean
  snapshot: Snapshot
  status: string
  current_round: number
  round_started_at: string | null
  round_attempts: number
  score: number
}

// Signed-in sessions must belong to the caller. Anonymous public sessions are
// reachable only by whoever holds the random session id returned at start.
async function loadSession(sessionId: string, userId: string | null): Promise<SessionRow | null> {
  if (!uuid.safeParse(sessionId).success) return null
  const admin = createAdminClient()
  const { data } = await admin
    .from('play_sessions')
    .select('id, game_id, player_id, mode, timed, snapshot, status, current_round, round_started_at, round_attempts, score')
    .eq('id', sessionId)
    .maybeSingle()
  if (!data) return null
  if (data.player_id === null ? data.mode !== 'public' : data.player_id !== userId) return null
  return data as SessionRow
}

export async function beginRound(
  sessionId: string,
  roundIndex: number,
): Promise<{ ok: true; remainingMs: number | null } | { ok: false; error: string }> {
  const user = await getCurrentUser()
  const session = await loadSession(sessionId, user?.id ?? null)
  if (!session || session.status !== 'active' || session.current_round !== roundIndex) {
    return { ok: false, error: 'This round is no longer active.' }
  }

  let startedAt = session.round_started_at
  if (!startedAt) {
    startedAt = new Date().toISOString()
    const admin = createAdminClient()
    await admin
      .from('play_sessions')
      .update({ round_started_at: startedAt, round_attempts: 0 })
      .eq('id', sessionId)
      .eq('current_round', roundIndex)
      .is('round_started_at', null)
  }
  if (!session.timed) return { ok: true, remainingMs: null }
  const elapsed = Date.now() - new Date(startedAt).getTime()
  return { ok: true, remainingMs: Math.max(0, ROUND_SECONDS * 1000 - elapsed) }
}

async function resolveRound(
  session: SessionRow,
  roundIndex: number,
  outcome: 'correct' | 'timeout' | 'skipped',
  match: SnapshotAnswer | null,
  guess: string | null,
): Promise<RoundResult> {
  const admin = createAdminClient()
  const prompts = session.snapshot.prompts
  const prompt = prompts[roundIndex]
  const points = match ? RARITY_POINTS[match.rarity] : 0
  const isLast = roundIndex === prompts.length - 1
  const newScore = session.score + points
  const now = new Date()
  const elapsed = session.round_started_at ? now.getTime() - new Date(session.round_started_at).getTime() : null
  const maxScore = prompts.length * RARITY_POINTS.legendary

  const reveal = [...prompt.answers]
    .sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity))
    .map((a) => ({ answer: a.answer, rarity: a.rarity }))

  const { data: updated } = await admin
    .from('play_sessions')
    .update({
      current_round: roundIndex + 1,
      round_started_at: null,
      round_attempts: 0,
      score: newScore,
      status: isLast ? 'completed' : 'active',
      completed_at: isLast ? now.toISOString() : null,
    })
    .eq('id', session.id)
    .eq('current_round', roundIndex)
    .eq('status', 'active')
    .select('id')

  if (!updated || updated.length === 0) {
    const { data: existing } = await admin
      .from('round_results')
      .select('outcome, matched_answer, rarity, points')
      .eq('session_id', session.id)
      .eq('round_index', roundIndex)
      .maybeSingle()
    const { data: fresh } = await admin.from('play_sessions').select('score, status').eq('id', session.id).single()
    if (!existing || !fresh) return { ok: false, error: 'This round is no longer active.' }
    const finished = fresh.status === 'completed'
    return {
      ok: true,
      status: existing.outcome as 'correct' | 'timeout' | 'skipped',
      answer: existing.matched_answer,
      rarity: existing.rarity as Rarity | null,
      points: existing.points,
      score: fresh.score,
      reveal,
      finished,
      tierIndex: finished ? tierIndexForScore((fresh.score / maxScore) * 700) : null,
      maxScore,
    }
  }

  await admin.from('round_results').insert({
    session_id: session.id,
    round_index: roundIndex,
    submitted_answer: guess,
    matched_answer: match?.answer ?? null,
    rarity: match?.rarity ?? null,
    points,
    outcome,
    attempts: session.round_attempts + (outcome === 'correct' ? 1 : 0),
    elapsed_ms: elapsed,
  })

  if (isLast && session.mode === 'published') {
    await admin.rpc('increment_play_count', { p_game_id: session.game_id })
    revalidatePath('/arcade')
  }

  return {
    ok: true,
    status: outcome,
    answer: match?.answer ?? null,
    rarity: match?.rarity ?? null,
    points,
    score: newScore,
    reveal,
    finished: isLast,
    tierIndex: isLast ? tierIndexForScore((newScore / maxScore) * 700) : null,
    maxScore,
  }
}

export async function submitAnswer(sessionId: string, roundIndex: number, guess: string): Promise<RoundResult> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: 'This round is no longer active.' }
  const user = await getCurrentUser()
  if (!(await rateLimit(`answer:${sessionId}`, 300, 900))) {
    return { ok: false, error: 'Too many guesses. Slow down a little.' }
  }
  const session = await loadSession(sessionId, user?.id ?? null)
  if (!session || session.status !== 'active' || session.current_round !== roundIndex || !session.round_started_at) {
    return { ok: false, error: 'This round is no longer active.' }
  }
  const prompt = session.snapshot.prompts[roundIndex]
  if (!prompt) return { ok: false, error: 'This round is no longer active.' }

  const elapsed = Date.now() - new Date(session.round_started_at).getTime()
  if (session.timed && elapsed > ROUND_SECONDS * 1000 + GRACE_MS) {
    return resolveRound(session, roundIndex, 'timeout', null, null)
  }

  const cleaned = cleanText(guess, 60).trim()
  const normalized = normalizeAnswer(cleaned)
  if (!normalized) return { ok: true, status: 'incorrect', attempts: session.round_attempts }

  const match = prompt.answers.find((a) => a.normalized === normalized || a.aliases?.includes(normalized)) ?? null
  if (!match) {
    const admin = createAdminClient()
    const attempts = session.round_attempts + 1
    await admin
      .from('play_sessions')
      .update({ round_attempts: attempts })
      .eq('id', sessionId)
      .eq('current_round', roundIndex)
    return { ok: true, status: 'incorrect', attempts }
  }
  return resolveRound(session, roundIndex, 'correct', match, cleaned)
}

export async function forfeitRound(
  sessionId: string,
  roundIndex: number,
  reason: 'timeout' | 'skipped',
): Promise<RoundResult> {
  const user = await getCurrentUser()
  const session = await loadSession(sessionId, user?.id ?? null)
  if (!session || session.status !== 'active' || session.current_round !== roundIndex) {
    return { ok: false, error: 'This round is no longer active.' }
  }
  return resolveRound(session, roundIndex, reason === 'timeout' ? 'timeout' : 'skipped', null, null)
}

export async function completePlaytest(
  gameId: string,
  sessionId: string,
  checklist: boolean[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Please log in again.' }
  if (!uuid.safeParse(gameId).success) return { ok: false, error: 'Invalid game.' }
  if (!Array.isArray(checklist) || checklist.length !== PLAYTEST_CHECKLIST.length || checklist.some((c) => c !== true)) {
    return { ok: false, error: 'Answer every playtest checklist question first.' }
  }
  const session = await loadSession(sessionId, user.id)
  if (!session || session.game_id !== gameId || session.mode !== 'playtest' || session.status !== 'completed') {
    return { ok: false, error: 'Finish a full playtest round first.' }
  }
  const complete =
    session.snapshot.prompts.length >= MIN_PROMPTS &&
    session.snapshot.prompts.length <= PROMPT_COUNT &&
    session.snapshot.prompts.every((p) => new Set(p.answers.map((a) => a.normalized)).size >= MIN_ANSWERS)
  if (!complete) {
    return { ok: false, error: 'This playtest used an unfinished game. Every prompt (3 to 7) needs a question and 5+ answers, then playtest again.' }
  }

  const admin = createAdminClient()
  const { data: game } = await admin.from('games').select('owner_id').eq('id', gameId).maybeSingle()
  if (!game || game.owner_id !== user.id) return { ok: false, error: 'Only the creator can playtest.' }

  const { error } = await admin.from('playtests').upsert(
    { game_id: gameId, user_id: user.id, session_id: sessionId, checklist, completed_at: new Date().toISOString() },
    { onConflict: 'game_id,user_id' },
  )
  if (error) return { ok: false, error: 'Could not save your playtest. Try again.' }
  revalidatePath('/studio')
  return { ok: true }
}
