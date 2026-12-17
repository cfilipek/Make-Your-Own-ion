import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { Copy, Eye, Pencil, Trash2 } from 'lucide-react'
import { requireUser } from '@/lib/auth'
import { getMyGames } from '@/lib/data/studio'
import { duplicateGame, deleteGame } from '@/app/actions/games'
import { CreateGameButton } from '@/components/studio/create-game-button'
import { ProgressBar } from '@/components/progress-bar'
import { ConfirmSubmit } from '@/components/confirm-submit'
import { MAX_GAMES_PER_STUDENT, MIN_PROMPTS } from '@/lib/game/constants'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'My Studio' }

function StatusPill({ status, hidden }: { status: string; hidden: boolean }) {
  if (hidden) return <span className="rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-medium text-destructive">Paused by teacher</span>
  if (status === 'published') return <span className="rounded-full bg-success/15 px-2.5 py-1 text-xs font-medium text-success">Published</span>
  if (status === 'unpublished') return <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">Unpublished</span>
  return <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">Draft</span>
}

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser()
  if (user.role === 'teacher') redirect('/teacher')
  const { error } = await searchParams
  const games = await getMyGames(user.id)
  const canCreate = games.length < MAX_GAMES_PER_STUDENT

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-pixel text-3xl">My Studio</h1>
          <p className="text-sm text-muted-foreground">
            {games.length} of {MAX_GAMES_PER_STUDENT} games used
          </p>
        </div>
        {canCreate ? <CreateGameButton /> : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {games.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border px-6 py-16 text-center">
          <p className="text-muted-foreground">No games yet.</p>
          <CreateGameButton label="Create Your First -ion" />
        </div>
      ) : (
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {games.map((g) => (
            <li key={g.id} className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex items-center gap-4 p-5" style={{ backgroundColor: g.design.background }}>
                <span className="text-3xl" aria-hidden>
                  {g.design.icon}
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="truncate font-pixel text-xl" style={{ color: g.design.primary }}>
                    {g.title}
                  </h2>
                  <StatusPill status={g.status} hidden={g.hidden} />
                </div>
              </div>
              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="flex flex-col gap-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{g.progress.nextLabel}</span>
                    <span className="tabular-nums">{g.progress.percent}%</span>
                  </div>
                  <ProgressBar value={g.progress.percent} label={`${g.title} completion`} />
                </div>
                <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-muted px-2 py-2">
                    <dt className="text-muted-foreground">Prompts</dt>
                    <dd className="font-semibold tabular-nums">
                      {g.progress.promptsDone}/{Math.max(MIN_PROMPTS, g.progress.promptsTotal)}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-muted px-2 py-2">
                    <dt className="text-muted-foreground">Playtest</dt>
                    <dd className="font-semibold">{g.progress.playtested ? 'Done' : 'Not yet'}</dd>
                  </div>
                  <div className="rounded-lg bg-muted px-2 py-2">
                    <dt className="text-muted-foreground">Plays</dt>
                    <dd className="font-semibold tabular-nums">{g.playCount}</dd>
                  </div>
                </dl>
                <p className="text-xs text-muted-foreground">
                  Last saved{' '}
                  <time dateTime={g.updatedAt}>
                    {new Date(g.updatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Link href={`/studio/${g.id}?step=${g.progress.nextStep}`} className={cn(buttonVariants(), 'h-9 px-3')}>
                    <Pencil className="size-4" aria-hidden /> Edit
                  </Link>
                  {g.status === 'published' && g.slug && !g.hidden ? (
                    <Link href={`/play/${g.slug}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}>
                      <Eye className="size-4" aria-hidden /> Play live
                    </Link>
                  ) : null}
                  {canCreate ? (
                    <form action={duplicateGame}>
                      <input type="hidden" name="gameId" value={g.id} />
                      <button type="submit" className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}>
                        <Copy className="size-4" aria-hidden /> Duplicate
                      </button>
                    </form>
                  ) : null}
                  {g.status !== 'published' ? (
                    <form action={deleteGame}>
                      <input type="hidden" name="gameId" value={g.id} />
                      <ConfirmSubmit
                        message={`Delete "${g.title}" permanently? This cannot be undone.`}
                        className={cn(buttonVariants({ variant: 'ghost' }), 'h-9 px-3 text-destructive')}
                        aria-label={`Delete ${g.title}`}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </ConfirmSubmit>
                    </form>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
