import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { ArrowLeft } from 'lucide-react'
import { requireTeacher, teacherCanManageStudent } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { setGameFlag } from '@/app/actions/teacher'
import { PlayClient } from '@/components/play/play-client'
import { RarityBadge } from '@/components/game/rarity-badge'
import { ConfirmSubmit } from '@/components/confirm-submit'
import { PublicShareCard } from '@/components/teacher/public-share-card'
import { CONCEPT_FIELDS, normalizeConcept, normalizeDesign, PROGRESSIONS, presetById, type Rarity } from '@/lib/game/constants'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Student game' }

type Snapshot = {
  concept: Record<string, string>
  design: Record<string, unknown>
  prompts: { question: string; category: string | null; hint: string | null; answers: { answer: string; rarity: Rarity; aliases: string[] }[] }[]
}

export default async function TeacherGamePage({ params }: { params: Promise<{ id: string }> }) {
  const teacher = await requireTeacher()
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()

  const admin = createAdminClient()
  const { data: game } = await admin
    .from('games')
    .select(
      'id, owner_id, is_demo, title, status, slug, hidden, featured, play_count, share_consent, public_token, profiles:owner_id(display_name, username)',
    )
    .eq('id', id)
    .maybeSingle()
  if (!game) notFound()
  if (!game.is_demo && !(game.owner_id && (await teacherCanManageStudent(teacher.id, game.owner_id)))) notFound()

  const { data: snap } = await admin.rpc('build_game_snapshot', { p_game_id: id })
  const snapshot = (snap ?? { concept: {}, design: {}, prompts: [] }) as Snapshot
  const concept = normalizeConcept(snapshot.concept)
  const design = normalizeDesign(snapshot.design as never)
  const owner = game.profiles as unknown as { display_name: string; username: string } | null

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10">
      <Link href="/teacher" className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Teacher dashboard
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-pixel text-4xl" style={{ color: design.primary }}>
            {concept.title || game.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {owner ? `${owner.display_name} (@${owner.username})` : 'Demo game'} · {game.status}
            {game.hidden ? ' · hidden' : ''} · {game.play_count} plays
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {game.status === 'published' && game.slug && !game.hidden ? (
            <Link href={`/play/${game.slug}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 px-4')}>
              Open live game
            </Link>
          ) : null}
          {game.status === 'published' && !game.is_demo ? (
            <form action={setGameFlag}>
              <input type="hidden" name="gameId" value={game.id} />
              <input type="hidden" name="flag" value="unpublish" />
              <input type="hidden" name="value" value="true" />
              <ConfirmSubmit message="Unpublish this game? The student can fix it and republish." className={cn(buttonVariants({ variant: 'destructive' }), 'h-10 px-4')}>
                Unpublish
              </ConfirmSubmit>
            </form>
          ) : null}
          <form action={setGameFlag}>
            <input type="hidden" name="gameId" value={game.id} />
            <input type="hidden" name="flag" value="hidden" />
            <input type="hidden" name="value" value={String(!game.hidden)} />
            <button type="submit" className={cn(buttonVariants({ variant: 'outline' }), 'h-10 px-4')}>
              {game.hidden ? 'Unhide' : 'Hide'}
            </button>
          </form>
        </div>
      </div>

      <PublicShareCard
        gameId={game.id}
        token={game.public_token}
        consent={game.share_consent}
        isDemo={game.is_demo}
        available={game.status === 'published' && !game.hidden}
      />

      <section aria-labelledby="concept" className="grid gap-4 rounded-2xl border border-border bg-card p-6 md:grid-cols-2">
        <h2 id="concept" className="font-pixel text-xl md:col-span-2">
          Draft concept
        </h2>
        {CONCEPT_FIELDS.map((f) => (
          <div key={f.key} className="flex flex-col gap-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{f.label}</span>
            <p className="text-sm leading-relaxed">{concept[f.key] || <span className="text-muted-foreground">Empty</span>}</p>
          </div>
        ))}
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">World</span>
          <p className="text-sm">
            {design.icon} {presetById(design.preset).label} · {design.environment} · {PROGRESSIONS.find((p) => p.id === design.progression)?.label} · {design.avatar} ·{' '}
            {design.scoringUnit}
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tiers</span>
          <p className="text-sm">{design.tiers.join(' → ')}</p>
        </div>
      </section>

      <section aria-labelledby="prompts" className="flex flex-col gap-4">
        <h2 id="prompts" className="font-pixel text-xl">
          Draft prompts ({snapshot.prompts.length})
        </h2>
        <ol className="flex flex-col gap-3">
          {snapshot.prompts.map((p, i) => (
            <li key={i} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
              <p className="font-medium">
                <span className="mr-2 font-pixel text-accent">#{i + 1}</span>
                {p.question || <span className="text-muted-foreground">No question</span>}
                {p.category ? <span className="ml-2 text-xs text-muted-foreground">({p.category})</span> : null}
              </p>
              <ul className="flex flex-wrap gap-2">
                {p.answers.map((a) => (
                  <li key={a.answer} className="flex items-center gap-2 rounded-lg bg-muted px-2.5 py-1 text-sm">
                    {a.answer}
                    <RarityBadge rarity={a.rarity} />
                    {a.aliases.length ? <span className="text-xs text-muted-foreground">also: {a.aliases.join(', ')}</span> : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="preview" className="flex flex-col gap-4">
        <h2 id="preview" className="font-pixel text-xl">
          Preview the draft
        </h2>
        <PlayClient
          gameId={game.id}
          title={concept.title || game.title}
          tagline={concept.tagline}
          design={design}
          mode="preview"
          canGiveFeedback={false}
          hasCompleted={false}
          existingFeedback={null}
          promptCount={snapshot.prompts.length}
        />
      </section>
    </main>
  )
}
