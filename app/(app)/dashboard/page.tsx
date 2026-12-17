import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { ArrowRight, Gamepad2, LayoutGrid, MessageSquareText, Sparkles } from 'lucide-react'
import { requireUser } from '@/lib/auth'
import { getMyGames } from '@/lib/data/studio'
import { createClient } from '@/lib/supabase/server'
import { CreateGameButton } from '@/components/studio/create-game-button'
import { ProgressBar } from '@/components/progress-bar'
import { buttonVariants } from '@/components/ui/button'
import { MAX_GAMES_PER_STUDENT } from '@/lib/game/constants'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Home' }

export default async function DashboardPage() {
  const user = await requireUser()
  if (user.role === 'teacher') redirect('/teacher')

  const games = await getMyGames(user.id)
  const supabase = await createClient()
  const { count: feedbackCount } = await supabase
    .from('feedback')
    .select('id, games!inner(owner_id)', { count: 'exact', head: true })
    .eq('games.owner_id', user.id)

  if (games.length === 0) {
    return (
      <main className="mx-auto flex max-w-3xl flex-col items-center gap-8 px-6 py-24 text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">Welcome, {user.displayName}</p>
        <h1 className="font-pixel text-4xl leading-tight text-balance md:text-5xl">
          Ready to build your own game world?
        </h1>
        <p className="max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">
          You will pick a theme, write 3 to 7 prompts and design how players progress. Everything saves automatically.
        </p>
        <CreateGameButton label="Create Your First -ion" large />
        <Link href="/arcade" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Or play Snackillion first to see how it works
        </Link>
      </main>
    )
  }

  const current = games[0]
  const tiles = [
    { href: '/studio', label: 'My Studio', desc: `${games.length} of ${MAX_GAMES_PER_STUDENT} games`, icon: LayoutGrid },
    { href: '/arcade', label: 'Maker Arcade', desc: 'Play classmates\u2019 games', icon: Gamepad2 },
    { href: '/feedback', label: 'My Feedback', desc: `${feedbackCount ?? 0} received`, icon: MessageSquareText },
  ]

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">Welcome back, {user.displayName}</p>
        <h1 className="font-pixel text-3xl">Your studio</h1>
      </div>

      <section
        aria-labelledby="current-game"
        className="flex flex-col gap-6 rounded-2xl border p-8 md:flex-row md:items-center md:justify-between"
        style={{ backgroundColor: current.design.background, borderColor: `${current.design.primary}55` }}
      >
        <div className="flex items-center gap-5">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-background/40 text-4xl" aria-hidden>
            {current.design.icon}
          </span>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium uppercase tracking-widest text-foreground/70">Current game</span>
            <h2 id="current-game" className="font-pixel text-3xl" style={{ color: current.design.primary }}>
              {current.title}
            </h2>
            <div className="flex w-64 items-center gap-3">
              <ProgressBar value={current.progress.percent} label="Game completion" className="bg-background/50" />
              <span className="text-sm font-medium tabular-nums">{current.progress.percent}%</span>
            </div>
          </div>
        </div>
        <Link
          href={`/studio/${current.id}?step=${current.progress.nextStep}`}
          className={cn(buttonVariants({ size: 'lg' }), 'h-12 px-6 text-base font-semibold')}
        >
          {current.progress.nextLabel}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <section aria-label="Studio areas" className="grid gap-4 md:grid-cols-4">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6">
          <div className="flex flex-col gap-2">
            <Sparkles className="size-5 text-accent" aria-hidden />
            <h3 className="font-semibold">Create an -ion</h3>
            <p className="text-sm text-muted-foreground">Start a new game from scratch.</p>
          </div>
          {games.length < MAX_GAMES_PER_STUDENT ? (
            <CreateGameButton label="New game" />
          ) : (
            <p className="text-xs text-muted-foreground">You have reached the 3-game limit.</p>
          )}
        </div>
        {tiles.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="group flex flex-col gap-2 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary/60"
          >
            <t.icon className="size-5 text-accent" aria-hidden />
            <h3 className="font-semibold">{t.label}</h3>
            <p className="text-sm text-muted-foreground">{t.desc}</p>
            <ArrowRight className="mt-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        ))}
      </section>
    </main>
  )
}
