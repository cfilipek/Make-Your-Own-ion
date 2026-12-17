'use client'

import { useRef, useState } from 'react'
import { CheckCircle2, ClipboardCheck, Loader2 } from 'lucide-react'
import { GameEngine, type FinishInfo } from '@/components/game/game-engine'
import { completePlaytest } from '@/app/actions/play'
import { MIN_PROMPTS, PLAYTEST_CHECKLIST, isPromptSetReady, type Design } from '@/lib/game/constants'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function StepPlaytest({
  gameId,
  title,
  tagline,
  design,
  promptsComplete,
  promptsTotal,
  playtested,
  pendingSessionId,
  onPlaytested,
}: {
  gameId: string
  title: string
  tagline: string
  design: Design
  promptsComplete: number
  promptsTotal: number
  playtested: boolean
  pendingSessionId: string | null
  onPlaytested: () => void
}) {
  const [finished, setFinished] = useState<FinishInfo | null>(() =>
    pendingSessionId && !playtested ? { sessionId: pendingSessionId, score: 0, tierIndex: 0, timed: true } : null,
  )
  const [checks, setChecks] = useState<boolean[]>(PLAYTEST_CHECKLIST.map(() => false))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const checklistRef = useRef<HTMLElement>(null)

  const tickedCount = checks.filter(Boolean).length
  const allTicked = tickedCount === checks.length

  async function submit() {
    if (!finished || saving) return
    setSaving(true)
    setError(null)
    const res = await completePlaytest(gameId, finished.sessionId, checks)
    setSaving(false)
    if (!res.ok) return setError(res.error)
    setDone(true)
    onPlaytested()
  }

  const checklist = finished ? (
    <section
      ref={checklistRef}
      aria-labelledby="pt-check"
      tabIndex={-1}
      className="flex scroll-mt-48 flex-col gap-5 rounded-2xl border-2 border-accent/60 bg-card p-6 outline-none"
    >
      <div className="flex items-center gap-2">
        <ClipboardCheck className="size-5 text-accent" aria-hidden />
        <h3 id="pt-check" className="font-pixel text-xl">
          {done ? 'Playtest recorded' : 'Last step: playtest checklist'}
        </h3>
      </div>
      {done ? (
        <p className="flex items-center gap-2 text-base font-medium text-success" role="status">
          <CheckCircle2 className="size-5" aria-hidden /> Your playtest is saved. Continue to Step 5 to publish.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            You finished the game. Tick all 5 boxes and save to mark your playtest complete. If something is off, fix it
            and playtest again.
          </p>
          <ul className="flex flex-col gap-3">
            {PLAYTEST_CHECKLIST.map((q, i) => (
              <li key={q}>
                <label className="flex cursor-pointer items-center gap-3 text-base">
                  <input
                    type="checkbox"
                    checked={checks[i]}
                    onChange={(e) => setChecks((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                    className="size-5 accent-[var(--accent)]"
                  />
                  {q}
                </label>
              </li>
            ))}
          </ul>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={submit}
              disabled={saving || !allTicked}
              className={cn(buttonVariants({ size: 'lg' }), 'h-11 w-fit px-5 font-semibold')}
            >
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              Save playtest
            </button>
            {!allTicked ? (
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {tickedCount} of {checks.length} ticked
              </span>
            ) : null}
          </div>
        </>
      )}
    </section>
  ) : null

  return (
    <div className="flex flex-col gap-8">
      {!isPromptSetReady(promptsTotal, promptsComplete) ? (
        <p className="rounded-lg border border-rarity-legendary/40 bg-rarity-legendary/10 px-4 py-3 text-sm leading-relaxed">
          You have {promptsComplete}/{Math.max(MIN_PROMPTS, promptsTotal)} complete prompts. You can try your game now,
          but the playtest only counts toward publishing once you have at least {MIN_PROMPTS} prompts and every prompt is
          complete.
        </p>
      ) : null}
      {playtested && !done ? (
        <p className="flex items-center gap-2 rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm">
          <CheckCircle2 className="size-4 text-success" aria-hidden /> You already completed a playtest. Playtest again any time after making changes.
        </p>
      ) : null}

      {pendingSessionId && !playtested ? checklist : null}

      <GameEngine
        key={gameId}
        gameId={gameId}
        mode="playtest"
        title={title}
        tagline={tagline}
        design={design}
        promptCount={promptsTotal || undefined}
        onFinished={(info) => {
          setFinished(info)
          setDone(false)
          setError(null)
          setChecks(PLAYTEST_CHECKLIST.map(() => false))
          requestAnimationFrame(() => {
            checklistRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            checklistRef.current?.focus({ preventScroll: true })
          })
        }}
        showArcadeLink={false}
      />

      {pendingSessionId && !playtested ? null : checklist}
    </div>
  )
}
