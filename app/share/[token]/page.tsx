import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase/admin'
import { Wordmark } from '@/components/brand'
import { GameEngine } from '@/components/game/game-engine'
import { normalizeConcept, normalizeDesign, presetById } from '@/lib/game/constants'

export const metadata: Metadata = {
  title: 'Shared game',
  robots: { index: false, follow: false },
}

export default async function SharedGamePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) notFound()

  const admin = createAdminClient()
  const { data: game } = await admin
    .from('games')
    .select('id, is_demo, status, hidden, share_consent, published_version_id, band, theme')
    .eq('public_token', token)
    .maybeSingle()
  if (!game || game.status !== 'published' || game.hidden || !game.published_version_id) notFound()
  if (!game.share_consent && !game.is_demo) notFound()

  const { data: version } = await admin.from('game_versions').select('snapshot').eq('id', game.published_version_id).maybeSingle()
  if (!version) notFound()

  // Only concept, design and the prompt count reach the page; answers stay on the server.
  const snapshot = version.snapshot as { concept: Record<string, string>; design: Record<string, unknown>; prompts?: unknown[] }
  const concept = normalizeConcept(snapshot.concept)
  const design = normalizeDesign(snapshot.design)

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Wordmark href={`/share/${token}`} />
          <span className="text-xs text-muted-foreground">Shared by a UA Maker Academy teacher</span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
        <p className="text-sm text-muted-foreground">
          {game.is_demo ? 'Demo game' : `Created by a CTE Foundations student · Band ${game.band ?? '-'}`} ·{' '}
          {presetById(game.theme ?? undefined).label}
        </p>
        {concept.description ? <p className="max-w-3xl text-base leading-relaxed text-pretty">{concept.description}</p> : null}
        <GameEngine
          gameId={game.id}
          shareToken={token}
          mode="public"
          title={concept.title}
          tagline={concept.tagline}
          design={design}
          promptCount={snapshot.prompts?.length}
          showArcadeLink={false}
        />
      </main>
      <footer className="mx-auto w-full max-w-5xl px-6 py-8 text-xs text-muted-foreground">
        Make-Your-Own-ion · Same mechanics. Different worlds.
      </footer>
    </div>
  )
}
