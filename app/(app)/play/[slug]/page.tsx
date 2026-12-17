import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { PlayClient } from '@/components/play/play-client'
import { normalizeConcept, normalizeDesign, presetById } from '@/lib/game/constants'
import type { ExistingFeedback } from '@/components/play/feedback-form'

export const metadata: Metadata = { title: 'Play' }

export default async function PlayPage({ params }: { params: Promise<{ slug: string }> }) {
  const user = await requireUser()
  const { slug } = await params
  if (!/^[a-z0-9-]{1,48}$/.test(slug)) notFound()

  const supabase = await createClient()
  const { data: game } = await supabase
    .from('games')
    .select('id, owner_id, is_demo, title, tagline, status, hidden, published_version_id, creator_name, band, theme, play_count')
    .eq('slug', slug)
    .maybeSingle()
  if (!game || game.status !== 'published' || game.hidden || !game.published_version_id) notFound()

  // Only concept + design leave the server; answer banks stay in the snapshot.
  const admin = createAdminClient()
  const { data: version } = await admin
    .from('game_versions')
    .select('snapshot')
    .eq('id', game.published_version_id)
    .maybeSingle()
  if (!version) notFound()
  const snapshot = version.snapshot as { concept: Record<string, string>; design: Record<string, unknown>; prompts?: unknown[] }
  const concept = normalizeConcept(snapshot.concept)
  const design = normalizeDesign(snapshot.design)

  const canGiveFeedback = user.role === 'student' && !game.is_demo && game.owner_id !== user.id
  let existing: ExistingFeedback = null
  let hasCompleted = false
  if (canGiveFeedback) {
    const [{ data: fb }, { count }] = await Promise.all([
      supabase
        .from('feedback')
        .select('worked_well, suggestion, theme_match, play_again')
        .eq('game_id', game.id)
        .eq('reviewer_id', user.id)
        .maybeSingle(),
      admin
        .from('play_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('game_id', game.id)
        .eq('player_id', user.id)
        .eq('mode', 'published')
        .eq('status', 'completed'),
    ])
    existing = (fb as ExistingFeedback) ?? null
    hasCompleted = Boolean(count)
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
      <p className="text-sm text-muted-foreground">
        by {game.creator_name ?? 'Unknown'} · {game.is_demo ? 'Demo game' : `Band ${game.band ?? '-'}`} · {presetById(game.theme ?? undefined).label} ·{' '}
        {game.play_count} {game.play_count === 1 ? 'play' : 'plays'}
      </p>
      {concept.description ? <p className="max-w-3xl text-base leading-relaxed text-pretty">{concept.description}</p> : null}
      <PlayClient
        gameId={game.id}
        title={concept.title || game.title}
        tagline={concept.tagline}
        design={design}
        mode="published"
        canGiveFeedback={canGiveFeedback}
        hasCompleted={hasCompleted}
        existingFeedback={existing}
        promptCount={snapshot.prompts?.length}
      />
    </main>
  )
}
