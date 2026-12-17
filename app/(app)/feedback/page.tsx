import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'My Feedback' }

type Row = {
  id: string
  worked_well: string
  suggestion: string
  theme_match: number
  play_again: string
  updated_at: string
  games: { title: string; slug: string | null; owner_id: string | null } | null
}

const PLAY_AGAIN: Record<string, string> = { yes: 'Would play again', maybe: 'Might play again', no: 'Would not play again' }

function FeedbackCard({ f, showGame }: { f: Row; showGame: boolean }) {
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showGame && f.games ? (
          f.games.slug ? (
            <Link href={`/play/${f.games.slug}`} className="font-pixel text-lg text-accent underline-offset-4 hover:underline">
              {f.games.title}
            </Link>
          ) : (
            <span className="font-pixel text-lg">{f.games.title}</span>
          )
        ) : (
          <span className="font-pixel text-lg">{f.games?.title}</span>
        )}
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>Theme match {f.theme_match}/5</span>
          <span>{PLAY_AGAIN[f.play_again]}</span>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-success">Worked well</h3>
          <p className="text-sm leading-relaxed">{f.worked_well}</p>
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-rarity-legendary">Suggestion</h3>
          <p className="text-sm leading-relaxed">{f.suggestion}</p>
        </div>
      </div>
    </li>
  )
}

export default async function FeedbackPage() {
  const user = await requireUser()
  if (user.role === 'teacher') redirect('/teacher')
  const supabase = await createClient()

  const fields = 'id, worked_well, suggestion, theme_match, play_again, updated_at, games!inner(title, slug, owner_id)'
  const [{ data: received }, { data: given }] = await Promise.all([
    supabase.from('feedback').select(fields).eq('games.owner_id', user.id).eq('hidden', false).order('updated_at', { ascending: false }).limit(100),
    supabase.from('feedback').select(fields).eq('reviewer_id', user.id).order('updated_at', { ascending: false }).limit(100),
  ])

  const rec = (received ?? []) as unknown as Row[]
  const giv = (given ?? []) as unknown as Row[]

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="font-pixel text-4xl">My Feedback</h1>
        <p className="text-sm text-muted-foreground">Feedback is private between you, the reviewer and your teacher. Reviewer names are not shown.</p>
      </div>

      <section aria-labelledby="received" className="flex flex-col gap-4">
        <h2 id="received" className="font-pixel text-2xl">
          Received <span className="text-muted-foreground">({rec.length})</span>
        </h2>
        {rec.length ? (
          <ul className="flex flex-col gap-4">
            {rec.map((f) => (
              <FeedbackCard key={f.id} f={f} showGame={false} />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-muted-foreground">
            No feedback yet. Publish your game and share the link with classmates.
          </p>
        )}
      </section>

      <section aria-labelledby="given" className="flex flex-col gap-4">
        <h2 id="given" className="font-pixel text-2xl">
          Feedback you gave <span className="text-muted-foreground">({giv.length})</span>
        </h2>
        {giv.length ? (
          <ul className="flex flex-col gap-4">
            {giv.map((f) => (
              <FeedbackCard key={f.id} f={f} showGame />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border px-6 py-10 text-center text-muted-foreground">
            Play a game in the{' '}
            <Link href="/arcade" className="text-accent underline-offset-4 hover:underline">
              Maker Arcade
            </Link>{' '}
            and leave feedback when you finish.
          </p>
        )}
      </section>
    </main>
  )
}
