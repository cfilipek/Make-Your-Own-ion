import Link from 'next/link'
import { redirect } from 'next/navigation'
import { buttonVariants } from '@/components/ui/button'
import { Wordmark } from '@/components/brand'
import { getCurrentUser } from '@/lib/auth'
import { THEME_PRESETS } from '@/lib/game/constants'
import { cn } from '@/lib/utils'

const WORLDS = [
  { title: 'Hydrillion', prompt: 'Name a sea creature', preset: 'ocean' },
  { title: 'Galaxillion', prompt: 'Name something in orbit', preset: 'space' },
  { title: 'Snackillion', prompt: 'Name a crunchy snack', preset: 'food' },
]

const STEPS = ['Game concept', 'Design your world', 'Build your prompts', 'Playtest', 'Publish']

export default async function HomePage() {
  const user = await getCurrentUser()
  if (user) redirect(user.role === 'teacher' ? '/teacher' : '/dashboard')

  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-6">
      <header className="flex h-20 items-center justify-between">
        <Wordmark />
        <Link href="/login" className={cn(buttonVariants({ variant: 'ghost' }), 'h-10 px-4 text-sm')}>
          Log in
        </Link>
      </header>

      <section className="flex flex-1 flex-col justify-center gap-14 py-12">
        <div className="flex max-w-3xl flex-col gap-6">
          <p className="text-sm font-medium uppercase tracking-widest text-accent">
            UA Maker Academy · CTE Foundations · Unit 4
          </p>
          <h1 className="font-pixel text-5xl leading-tight text-balance md:text-7xl">
            Same mechanics.
            <br />
            <span className="text-primary">Different worlds.</span>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground text-pretty">
            Take one proven game loop, give it your own theme, prompts and audience, and publish a real game your
            classmates can play.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/join" className={cn(buttonVariants({ size: 'lg' }), 'h-12 px-6 text-base font-semibold')}>
              Join with class code
            </Link>
            <Link href="/login" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-12 px-6 text-base')}>
              I have an account
            </Link>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3" aria-label="One mechanic, three themes">
          {WORLDS.map((w) => {
            const preset = THEME_PRESETS.find((p) => p.id === w.preset)!
            return (
              <article
                key={w.title}
                className="flex flex-col gap-5 rounded-2xl border p-6"
                style={{ backgroundColor: preset.background, borderColor: `${preset.primary}55` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-3xl" aria-hidden>
                    {preset.icon}
                  </span>
                  <span className="rounded-full px-3 py-1 text-xs font-medium" style={{ backgroundColor: `${preset.primary}22`, color: preset.primary }}>
                    {preset.label}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="font-pixel text-2xl" style={{ color: preset.primary }}>
                    {w.title}
                  </h2>
                  <p className="text-sm text-foreground/80">{w.prompt}</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-foreground/60">
                  <span className="font-mono">25s</span>
                  <span aria-hidden>·</span>
                  <span>3-7 prompts</span>
                  <span aria-hidden>·</span>
                  <span>5 rarity tiers</span>
                </div>
              </article>
            )
          })}
        </div>

        <ol className="flex flex-wrap gap-x-8 gap-y-3 border-t border-border pt-8 text-sm text-muted-foreground">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className="font-pixel text-accent">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 py-8 text-xs text-muted-foreground">
        <span>Games are only visible to signed-in class members and teachers.</span>
        <Link href="/setup" className="underline-offset-4 hover:underline">
          Teacher setup
        </Link>
      </footer>
    </main>
  )
}
