'use client'

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { saveDraft, savePrompts } from '@/app/actions/games'
import { useAutosave, type SaveStatus } from '@/hooks/use-autosave'
import { CONCEPT_FIELDS, isPromptSetReady, type Concept, type Design } from '@/lib/game/constants'
import { checkPrompt } from '@/lib/game/prompts'
import type { EditorGame } from '@/lib/data/studio'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { SaveIndicator } from './save-indicator'
import { StepConcept } from './step-concept'
import { StepDesign } from './step-design'
import { StepPrompts } from './step-prompts'
import { StepPlaytest } from './step-playtest'
import { StepPublish } from './step-publish'
import { toDraftPrompts, toPromptInput, type DraftPrompt } from './draft-prompts'

const STEPS = [
  { n: 1, label: 'Game Concept', intro: 'Decide what your game is about and who it is for.' },
  { n: 2, label: 'Design Your World', intro: 'Pick colors, an avatar and how players progress. The preview updates as you go.' },
  { n: 3, label: 'Build Your Prompts', intro: 'Write at least 3 prompts (up to 7 if you have time). Each needs at least 5 accepted answers with a rarity.' },
  { n: 4, label: 'Playtest', intro: 'Play your own game exactly as classmates will, then reflect.' },
  { n: 5, label: 'Publish', intro: 'Check the requirements and send your game to the Maker Arcade.' },
] as const

const STATUS_RANK: Record<SaveStatus, number> = { saved: 0, pending: 1, saving: 2, error: 3 }

export function Wizard({
  game,
  initialStep,
  displayName,
  band,
}: {
  game: EditorGame
  initialStep: number
  displayName: string
  band: string | null
}) {
  const [step, setStep] = useState(initialStep)
  const [concept, setConcept] = useState<Concept>(game.concept)
  const [design, setDesign] = useState<Design>(game.design)
  const [designConfirmed, setDesignConfirmed] = useState(game.designConfirmed)
  const [prompts, setPrompts] = useState<DraftPrompt[]>(() => toDraftPrompts(game.prompts))
  const [playtested, setPlaytested] = useState(game.playtested)

  const draftValue = useMemo(() => ({ concept, design, designConfirmed }), [concept, design, designConfirmed])
  const promptValue = useMemo(() => toPromptInput(prompts), [prompts])

  const draftSave = useAutosave(draftValue, (v) => saveDraft(game.id, v))
  const promptSave = useAutosave(promptValue, (v) => savePrompts(game.id, v))

  const worst = STATUS_RANK[draftSave.status] >= STATUS_RANK[promptSave.status] ? draftSave : promptSave
  const latestSavedAt = [draftSave.savedAt, promptSave.savedAt, game.savedAt].filter(Boolean).sort().at(-1) ?? null

  const flushAll = useCallback(async () => {
    const [a, b] = await Promise.all([draftSave.flush(), promptSave.flush()])
    return a && b
  }, [draftSave, promptSave])

  const conceptFilled = CONCEPT_FIELDS.filter((f) => concept[f.key].trim()).length
  const conceptDone = conceptFilled === CONCEPT_FIELDS.length
  const promptsComplete = promptValue.filter((p) => checkPrompt(p).complete).length
  const promptsReady = isPromptSetReady(prompts.length, promptsComplete)

  const stepDone: Record<number, boolean> = {
    1: conceptDone,
    2: designConfirmed,
    3: promptsReady,
    4: playtested,
    5: game.status === 'published',
  }

  async function goTo(n: number) {
    if (n === 4 || n === 5) await flushAll()
    else void flushAll()
    setStep(n)
    window.history.replaceState(null, '', `?step=${n}`)
    window.scrollTo({ top: 0 })
  }

  function next() {
    if (step === 2) setDesignConfirmed(true)
    void goTo(Math.min(5, step + 1))
  }

  const current = STEPS[step - 1]

  return (
    <div className="flex flex-col">
      <div className="sticky top-16 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <Link href="/studio" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="size-4" aria-hidden /> My Studio
            </Link>
            <SaveIndicator
              status={worst.status}
              error={worst.error}
              savedAt={latestSavedAt}
              onRetry={() => void flushAll()}
            />
          </div>
          <nav aria-label="Creation steps">
            <ol className="grid grid-cols-5 gap-2">
              {STEPS.map((s) => (
                <li key={s.n}>
                  <button
                    type="button"
                    onClick={() => goTo(s.n)}
                    aria-current={step === s.n ? 'step' : undefined}
                    className={cn(
                      'flex w-full flex-col gap-1.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted',
                      step === s.n && 'bg-muted',
                    )}
                  >
                    <span
                      className={cn(
                        'h-1.5 w-full rounded-full',
                        stepDone[s.n] ? 'bg-accent' : step === s.n ? 'bg-primary' : 'bg-secondary',
                      )}
                    />
                    <span className="flex items-center gap-1.5 text-xs font-medium">
                      {stepDone[s.n] ? <Check className="size-3.5 text-accent" aria-hidden /> : <span className="font-pixel text-muted-foreground">{s.n}</span>}
                      <span className={cn('truncate', step === s.n ? 'text-foreground' : 'text-muted-foreground')}>{s.label}</span>
                      {stepDone[s.n] ? <span className="sr-only">(complete)</span> : null}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col gap-2">
          <p className="text-sm font-medium text-accent">Step {step} of 5</p>
          <h1 className="font-pixel text-4xl">{current.label}</h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">{current.intro}</p>
          {game.status === 'published' && step < 5 ? (
            <p className="text-sm text-muted-foreground">
              This game is live. Your edits are saved to a draft and go live only when you republish in Step 5.
            </p>
          ) : null}
        </header>

        {step === 1 ? <StepConcept concept={concept} onChange={setConcept} /> : null}
        {step === 2 ? <StepDesign design={design} onChange={setDesign} title={concept.title} tagline={concept.tagline} /> : null}
        {step === 3 ? <StepPrompts prompts={prompts} onChange={setPrompts} /> : null}
        {step === 4 ? (
          <StepPlaytest
            gameId={game.id}
            title={concept.title}
            tagline={concept.tagline}
            design={design}
            promptsComplete={promptsComplete}
            promptsTotal={prompts.length}
            playtested={playtested}
            pendingSessionId={game.pendingPlaytestSessionId}
            onPlaytested={() => setPlaytested(true)}
          />
        ) : null}
        {step === 5 ? (
          <StepPublish
            gameId={game.id}
            concept={concept}
            design={design}
            conceptDone={conceptDone}
            designConfirmed={designConfirmed}
            promptsComplete={promptsComplete}
            promptsTotal={prompts.length}
            promptsReady={promptsReady}
            playtested={playtested}
            shareConsent={game.shareConsent}
            status={game.status}
            slug={game.slug}
            hidden={game.hidden}
            displayName={displayName}
            band={band}
            ensureSaved={flushAll}
            onGoToStep={(s) => void goTo(s)}
          />
        ) : null}

        {step < 5 ? (
          <div className="flex items-center justify-between border-t border-border pt-6">
            {step > 1 ? (
              <button type="button" onClick={() => goTo(step - 1)} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-12 px-5')}>
                <ArrowLeft className="size-4" aria-hidden /> Back
              </button>
            ) : (
              <span />
            )}
            {step === 4 && !playtested ? (
              <span className="ml-auto mr-4 text-sm text-muted-foreground">Save the playtest checklist to unlock publishing.</span>
            ) : null}
            <button type="button" onClick={next} className={cn(buttonVariants({ size: 'lg' }), 'h-12 px-6 text-base font-semibold')}>
              {step === 2 ? 'Confirm design & continue' : 'Continue'}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </main>
    </div>
  )
}
