'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Circle, Copy, ExternalLink, Loader2, Rocket } from 'lucide-react'
import { toast } from 'sonner'
import { publishGame, setShareConsent } from '@/app/actions/games'
import { MIN_PROMPTS, PROMPT_COUNT, PUBLISH_CHECKLIST, presetById, type Concept, type Design } from '@/lib/game/constants'
import { readableText } from '@/lib/game/color'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function StepPublish({
  gameId,
  concept,
  design,
  conceptDone,
  designConfirmed,
  promptsComplete,
  promptsTotal,
  promptsReady,
  playtested,
  shareConsent: initialConsent,
  status,
  slug: initialSlug,
  hidden,
  displayName,
  band,
  ensureSaved,
  onGoToStep,
}: {
  gameId: string
  concept: Concept
  design: Design
  conceptDone: boolean
  designConfirmed: boolean
  promptsComplete: number
  promptsTotal: number
  promptsReady: boolean
  playtested: boolean
  shareConsent: boolean
  status: string
  slug: string | null
  hidden: boolean
  displayName: string
  band: string | null
  ensureSaved: () => Promise<boolean>
  onGoToStep: (s: number) => void
}) {
  const [checks, setChecks] = useState<boolean[]>(PUBLISH_CHECKLIST.map(() => false))
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [slug, setSlug] = useState<string | null>(status === 'published' ? initialSlug : null)
  const [justPublished, setJustPublished] = useState(false)
  const [consent, setConsent] = useState(initialConsent)
  const [consentSaving, setConsentSaving] = useState(false)

  async function toggleConsent(next: boolean) {
    setConsentSaving(true)
    const res = await setShareConsent(gameId, next)
    setConsentSaving(false)
    if (!res.ok) return toast.error(res.error)
    setConsent(next)
    toast.success(next ? 'Thanks! Your teacher can now share this game with Maker staff.' : 'Sharing turned off. Any public link has been removed.')
  }

  const requirements = [
    { label: 'Game concept complete', done: conceptDone, step: 1 },
    { label: 'World design confirmed', done: designConfirmed, step: 2 },
    {
      label: `${MIN_PROMPTS}-${PROMPT_COUNT} prompts, each with 5+ answers (${promptsComplete}/${Math.max(MIN_PROMPTS, promptsTotal)} complete)`,
      done: promptsReady,
      step: 3,
    },
    { label: 'Playtest completed', done: playtested, step: 4 },
  ]
  const ready = requirements.every((r) => r.done) && checks.every(Boolean) && !hidden
  const shareUrl = slug ? `/play/${slug}` : null
  const text = readableText(design.background)

  async function publish() {
    setPublishing(true)
    setError(null)
    const saved = await ensureSaved()
    if (!saved) {
      setPublishing(false)
      setError('Your latest changes have not saved yet. Fix the save error, then publish.')
      return
    }
    const res = await publishGame(gameId, checks)
    setPublishing(false)
    if (!res.ok) return setError(res.error)
    setSlug(res.slug)
    setJustPublished(true)
    toast.success(status === 'published' ? 'Game republished' : 'Your game is live in the Maker Arcade!')
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-8">
        {hidden ? (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Your teacher paused this game. Talk to them before publishing again.
          </p>
        ) : null}
        <section aria-labelledby="req" className="flex flex-col gap-3">
          <h3 id="req" className="text-base font-semibold">
            Requirements
          </h3>
          <ul className="flex flex-col gap-2">
            {requirements.map((r) => (
              <li key={r.label} className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3">
                <span className={cn('flex items-center gap-3 text-sm', !r.done && 'text-muted-foreground')}>
                  {r.done ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <Circle className="size-5" aria-hidden />}
                  {r.label}
                  <span className="sr-only">{r.done ? '(done)' : '(not done)'}</span>
                </span>
                {!r.done ? (
                  <button type="button" onClick={() => onGoToStep(r.step)} className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                    Go to step {r.step}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-base font-semibold">Publishing checklist</legend>
          {PUBLISH_CHECKLIST.map((q, i) => (
            <label key={q} className="flex cursor-pointer items-center gap-3 text-base">
              <input
                type="checkbox"
                checked={checks[i]}
                onChange={(e) => setChecks((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                className="size-5 accent-[var(--accent)]"
              />
              {q}
            </label>
          ))}
        </fieldset>

        {error ? (
          <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          onClick={publish}
          disabled={!ready || publishing}
          className={cn(buttonVariants({ size: 'lg' }), 'h-14 w-fit px-8 font-pixel text-xl')}
        >
          {publishing ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Rocket className="size-5" aria-hidden />}
          {status === 'published' || slug ? 'Republish game' : 'Publish game'}
        </button>
        {status === 'published' && !justPublished ? (
          <p className="text-sm text-muted-foreground">
            Your live game keeps its last published version until you republish. Draft edits never break the live game.
          </p>
        ) : null}

        <section aria-labelledby="staff-share" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
          <h3 id="staff-share" className="text-base font-semibold">
            Share beyond your class <span className="font-normal text-muted-foreground">(optional)</span>
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            With your permission, your teacher can create a public link so other UA Maker Academy staff can play your
            game without an account. Public players see your game and band, never your name or username. You can turn
            this off at any time and the link stops working right away.
          </p>
          <label className="flex cursor-pointer items-center gap-3 text-base">
            <input
              type="checkbox"
              checked={consent}
              disabled={consentSaving}
              onChange={(e) => void toggleConsent(e.target.checked)}
              className="size-5 accent-[var(--accent)]"
            />
            I allow my teacher to share this game with Maker staff
            {consentSaving ? <Loader2 className="size-4 animate-spin" aria-label="Saving" /> : null}
          </label>
        </section>

        {shareUrl ? (
          <section aria-labelledby="share" className="flex flex-col gap-3 rounded-2xl border border-accent/40 bg-accent/5 p-6">
            <h3 id="share" className="font-pixel text-xl">
              {justPublished ? 'You are live!' : 'Share link'}
            </h3>
            <p className="text-sm text-muted-foreground">Only signed-in classmates and teachers can open this link.</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="rounded-lg bg-background px-3 py-2 font-mono text-sm">{shareUrl}</code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    .writeText(`${window.location.origin}${shareUrl}`)
                    .then(() => toast.success('Link copied'))
                    .catch(() => toast.error('Could not copy. Select the link and copy it manually.'))
                }}
                className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}
              >
                <Copy className="size-4" aria-hidden /> Copy
              </button>
              <Link href={`/play/${slug}`} className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}>
                <ExternalLink className="size-4" aria-hidden /> Open
              </Link>
            </div>
          </section>
        ) : null}
      </div>

      <aside className="flex flex-col gap-3 self-start lg:sticky lg:top-40">
        <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Arcade card preview</h3>
        <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex h-32 items-center justify-center text-6xl" style={{ backgroundColor: design.background, color: text }} aria-hidden>
            {design.icon}
          </div>
          <div className="flex flex-col gap-2 p-5">
            <h4 className="font-pixel text-xl" style={{ color: design.primary }}>
              {concept.title || 'Untitled -ion'}
            </h4>
            <p className="text-sm text-muted-foreground">{concept.tagline || 'Your tagline'}</p>
            <p className="text-xs text-muted-foreground">
              by {displayName} · Band {band ?? '-'} · {presetById(design.preset).label}
            </p>
          </div>
        </article>
      </aside>
    </div>
  )
}
