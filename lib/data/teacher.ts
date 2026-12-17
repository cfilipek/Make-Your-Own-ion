import { createAdminClient } from '@/lib/supabase/admin'
import { computeProgress } from '@/lib/game/progress'
import { CONCEPT_FIELDS, normalizeConcept, type Concept } from '@/lib/game/constants'

export type Band = 'C' | 'E' | 'F'

export type TeacherClass = { id: string; name: string; band: Band; join_code: string; is_active: boolean }

export type ProgressRow = {
  studentId: string
  username: string
  displayName: string
  band: Band
  gameId: string | null
  gameTitle: string | null
  slug: string | null
  status: string | null
  hidden: boolean
  featured: boolean
  conceptFilled: number
  conceptTotal: number
  designDone: boolean
  promptsDone: number
  promptsTotal: number
  playtested: boolean
  published: boolean
  shareConsent: boolean
  publicToken: string | null
  feedbackReceived: number
  lastSaved: string | null
}

export type FeedbackItem = {
  id: string
  gameId: string
  gameTitle: string
  reviewerName: string
  workedWell: string
  suggestion: string
  themeMatch: number
  playAgain: string
  hidden: boolean
  updatedAt: string
}

export type TeacherOverview = {
  classes: TeacherClass[]
  rows: ProgressRow[]
  feedback: FeedbackItem[]
  stats: { students: number; gamesStarted: number; gamesPublished: number; playtests: number; feedback: number }
  demoGames: { id: string; title: string; slug: string | null; featured: boolean; hidden: boolean; public_token: string | null }[]
}

type PromptRow = { question: string; accepted_answers: { count: number }[] }

export async function getTeacherOverview(teacherId: string, band: Band | null): Promise<TeacherOverview> {
  const admin = createAdminClient()
  const { data: classes } = await admin
    .from('classes')
    .select('id, name, band, join_code, is_active')
    .eq('teacher_id', teacherId)
    .order('band')
  const allClasses = (classes ?? []) as TeacherClass[]
  const scoped = band ? allClasses.filter((c) => c.band === band) : allClasses
  const classBand = new Map(allClasses.map((c) => [c.id, c.band]))
  const classIds = scoped.map((c) => c.id)

  const empty = { students: 0, gamesStarted: 0, gamesPublished: 0, playtests: 0, feedback: 0 }
  const { data: demo } = await admin.from('games').select('id, title, slug, featured, hidden, public_token').eq('is_demo', true)
  if (classIds.length === 0) return { classes: allClasses, rows: [], feedback: [], stats: empty, demoGames: demo ?? [] }

  const { data: students } = await admin
    .from('profiles')
    .select('id, username, display_name, class_id')
    .in('class_id', classIds)
    .eq('role', 'student')
    .order('display_name')
  const studentList = students ?? []
  const studentIds = studentList.map((s) => s.id)
  const nameById = new Map(studentList.map((s) => [s.id, s.display_name]))

  const { data: games } = studentIds.length
    ? await admin
        .from('games')
        .select(
          'id, owner_id, title, slug, status, hidden, featured, share_consent, public_token, updated_at, game_drafts(concept, design_confirmed, updated_at), prompts(question, accepted_answers(count))',
        )
        .in('owner_id', studentIds)
    : { data: [] }
  const gameList = games ?? []
  const gameIds = gameList.map((g) => g.id)

  const [{ data: playtests }, { data: feedback }] = gameIds.length
    ? await Promise.all([
        admin.from('playtests').select('game_id, user_id').in('game_id', gameIds),
        admin
          .from('feedback')
          .select('id, game_id, reviewer_id, worked_well, suggestion, theme_match, play_again, hidden, updated_at')
          .in('game_id', gameIds)
          .order('updated_at', { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }]

  const playtested = new Set((playtests ?? []).map((p) => `${p.game_id}:${p.user_id}`))
  const fbCount = new Map<string, number>()
  for (const f of feedback ?? []) fbCount.set(f.game_id, (fbCount.get(f.game_id) ?? 0) + 1)
  const titleById = new Map(gameList.map((g) => [g.id, g.title]))

  const rows: ProgressRow[] = []
  for (const s of studentList) {
    const sBand = classBand.get(s.class_id!) as Band
    const owned = gameList.filter((g) => g.owner_id === s.id)
    const base = { studentId: s.id, username: s.username, displayName: s.display_name, band: sBand }
    if (owned.length === 0) {
      rows.push({
        ...base,
        gameId: null,
        gameTitle: null,
        slug: null,
        status: null,
        hidden: false,
        featured: false,
        conceptFilled: 0,
        conceptTotal: CONCEPT_FIELDS.length,
        designDone: false,
        promptsDone: 0,
        promptsTotal: 0,
        playtested: false,
        published: false,
        shareConsent: false,
        publicToken: null,
        feedbackReceived: 0,
        lastSaved: null,
      })
      continue
    }
    for (const g of owned) {
      const draft = (Array.isArray(g.game_drafts) ? g.game_drafts[0] : g.game_drafts) as
        | { concept: Concept; design_confirmed: boolean; updated_at: string }
        | null
      const prompts = (g.prompts as unknown as PromptRow[]) ?? []
      const p = computeProgress({
        concept: normalizeConcept(draft?.concept),
        designConfirmed: Boolean(draft?.design_confirmed),
        prompts: prompts.map((x) => ({ question: x.question, answerCount: x.accepted_answers?.[0]?.count ?? 0 })),
        playtested: playtested.has(`${g.id}:${s.id}`),
        status: g.status,
      })
      rows.push({
        ...base,
        gameId: g.id,
        gameTitle: g.title,
        slug: g.slug,
        status: g.status,
        hidden: g.hidden,
        featured: g.featured,
        conceptFilled: p.conceptFilled,
        conceptTotal: CONCEPT_FIELDS.length,
        designDone: p.designDone,
        promptsDone: p.promptsDone,
        promptsTotal: p.promptsTotal,
        playtested: p.playtested,
        published: p.published,
        shareConsent: g.share_consent,
        publicToken: g.public_token,
        feedbackReceived: fbCount.get(g.id) ?? 0,
        lastSaved: draft?.updated_at ?? g.updated_at,
      })
    }
  }

  const reviewerIds = Array.from(new Set((feedback ?? []).map((f) => f.reviewer_id)))
  const { data: reviewers } = reviewerIds.length
    ? await admin.from('profiles').select('id, display_name').in('id', reviewerIds)
    : { data: [] }
  const reviewerName = new Map((reviewers ?? []).map((r) => [r.id, r.display_name]))
  for (const [id, name] of nameById) reviewerName.set(id, name)

  return {
    classes: allClasses,
    rows,
    feedback: (feedback ?? []).map((f) => ({
      id: f.id,
      gameId: f.game_id,
      gameTitle: titleById.get(f.game_id) ?? 'Game',
      reviewerName: reviewerName.get(f.reviewer_id) ?? 'Student',
      workedWell: f.worked_well,
      suggestion: f.suggestion,
      themeMatch: f.theme_match,
      playAgain: f.play_again,
      hidden: f.hidden,
      updatedAt: f.updated_at,
    })),
    stats: {
      students: studentList.length,
      gamesStarted: gameList.length,
      gamesPublished: gameList.filter((g) => g.status === 'published').length,
      playtests: (playtests ?? []).length,
      feedback: (feedback ?? []).length,
    },
    demoGames: demo ?? [],
  }
}
