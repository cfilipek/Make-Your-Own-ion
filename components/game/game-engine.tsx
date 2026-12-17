'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Clock, Lightbulb, Loader2, RotateCcw, SkipForward } from 'lucide-react'
import { beginRound, forfeitRound, startSession, submitAnswer, type PublicPrompt, type RoundResult } from '@/app/actions/play'
import { RARITIES, RARITY_LABEL, RARITY_POINTS, ROUND_SECONDS, type Design, type Rarity } from '@/lib/game/constants'
import { readableText } from '@/lib/game/color'
import { ProgressionTrack } from './progression-track'
import { RarityBadge } from './rarity-badge'
import { cn } from '@/lib/utils'

type Mode = 'published' | 'playtest' | 'preview' | 'public'
type Phase = 'intro' | 'starting' | 'playing' | 'reveal' | 'finished'
type Resolved = Extract<RoundResult, { ok: true; status: 'correct' | 'timeout' | 'skipped' }>

export type FinishInfo = { sessionId: string; score: number; tierIndex: number; timed: boolean }

export function GameEngine({
  gameId,
  mode,
  title,
  tagline,
  design,
  shareToken,
  promptCount,
  onFinished,
  showArcadeLink = mode === 'published',
}: {
  gameId: string
  shareToken?: string
  promptCount?: number
  mode: Mode
  title: string
  tagline: string
  design: Design
  onFinished?: (info: FinishInfo) => void
  showArcadeLink?: boolean
}) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [untimed, setUntimed] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [prompts, setPrompts] = useState<PublicPrompt[]>([])
  const [timed, setTimed] = useState(true)
  const [round, setRound] = useState(0)
  const [score, setScore] = useState(0)
  const [maxScore, setMaxScore] = useState(700)
  const [results, setResults] = useState<(Rarity | null)[]>([])
  const [guess, setGuess] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [remaining, setRemaining] = useState(ROUND_SECONDS * 1000)
  const [last, setLast] = useState<Resolved | null>(null)
  const [finish, setFinish] = useState<FinishInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hintOpen, setHintOpen] = useState(false)

  const deadline = useRef<number | null>(null)
  const timeoutFired = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)

  const text = readableText(design.background)
  const onPrimary = readableText(design.primary)

  const enterRound = useCallback(async (sid: string, idx: number) => {
    setError(null)
    const res = await beginRound(sid, idx)
    if (!res.ok) {
      setError(res.error)
      return
    }
    timeoutFired.current = false
    deadline.current = res.remainingMs === null ? null : Date.now() + res.remainingMs
    setRemaining(res.remainingMs ?? ROUND_SECONDS * 1000)
    setRound(idx)
    setGuess('')
    setMessage(null)
    setHintOpen(false)
    setPhase('playing')
    requestAnimationFrame(() => inputRef.current?.focus())
  }, [])

  const applyResult = useCallback(
    (res: Resolved, idx: number) => {
      setScore(res.score)
      setMaxScore(res.maxScore)
      setResults((r) => {
        const copy = [...r]
        copy[idx] = res.rarity
        return copy
      })
      setLast(res)
      setPhase('reveal')
      if (res.finished && sessionId) {
        const info = { sessionId, score: res.score, tierIndex: res.tierIndex ?? 0, timed }
        setFinish(info)
      }
      requestAnimationFrame(() => nextRef.current?.focus())
    },
    [sessionId, timed],
  )

  const forfeit = useCallback(
    async (reason: 'timeout' | 'skipped') => {
      if (!sessionId || busy) return
      setBusy(true)
      const res = await forfeitRound(sessionId, round, reason)
      setBusy(false)
      if (!res.ok) return setError(res.error)
      if (res.status !== 'incorrect') applyResult(res, round)
    },
    [sessionId, round, busy, applyResult],
  )

  useEffect(() => {
    if (phase !== 'playing' || !timed || deadline.current === null) return
    const id = window.setInterval(() => {
      const left = Math.max(0, (deadline.current ?? 0) - Date.now())
      setRemaining(left)
      if (left <= 0 && !timeoutFired.current) {
        timeoutFired.current = true
        window.clearInterval(id)
        void forfeit('timeout')
      }
    }, 200)
    return () => window.clearInterval(id)
  }, [phase, timed, forfeit])

  async function start() {
    setPhase('starting')
    setError(null)
    const res = await startSession(
      mode === 'public' ? { shareToken, mode, timed: !untimed } : { gameId, mode, timed: !untimed },
    )
    if (!res.ok) {
      setError(res.error)
      setPhase('intro')
      return
    }
    setSessionId(res.sessionId)
    setPrompts(res.prompts)
    setTimed(res.timed)
    setScore(0)
    setResults([])
    setFinish(null)
    setLast(null)
    await enterRound(res.sessionId, 0)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!sessionId || busy || !guess.trim()) return
    setBusy(true)
    const res = await submitAnswer(sessionId, round, guess)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    if (res.status === 'incorrect') {
      setMessage('Not on the list. Try another answer!')
      setGuess('')
      const el = inputRef.current
      el?.focus()
      if (el && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }],
          { duration: 280 },
        )
      }
      return
    }
    applyResult(res, round)
  }

  function next() {
    if (!sessionId) return
    if (last?.finished && finish) {
      setPhase('finished')
      onFinished?.(finish)
      return
    }
    void enterRound(sessionId, round + 1)
  }

  const totalPrompts = prompts.length || promptCount || 7
  const collected = Array.from({ length: totalPrompts }, (_, i) => Boolean(results[i]))
  const progress = maxScore ? score / maxScore : 0
  const seconds = Math.ceil(remaining / 1000)
  const prompt = prompts[round]

  return (
    <section
      aria-label={`${title} game`}
      className="flex flex-col gap-6 rounded-2xl border p-6 md:p-8"
      style={{ backgroundColor: design.background, color: text, borderColor: `${design.primary}55` }}
    >
      {phase === 'intro' || phase === 'starting' ? (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <span className="text-5xl" aria-hidden>
              {design.icon}
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-pixel text-4xl text-balance" style={{ color: design.primary }}>
                {title || 'Untitled -ion'}
              </h2>
              {tagline ? <p className="text-lg opacity-80">{tagline}</p> : null}
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-widest opacity-70">How to play</h3>
              <ul className="flex flex-col gap-2 text-sm leading-relaxed">
                <li>You will see {totalPrompts} prompts, one at a time.</li>
                <li>Type one answer per prompt{untimed ? '.' : ` within ${ROUND_SECONDS} seconds.`}</li>
                <li>Wrong answer? Keep guessing while time remains.</li>
                <li>Rarer answers earn more {design.scoringUnit}.</li>
              </ul>
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-widest opacity-70">Rarity</h3>
              <ul className="flex flex-wrap gap-2">
                {RARITIES.map((r) => (
                  <li key={r}>
                    <RarityBadge rarity={r} showPoints />
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <label className="flex w-fit cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={untimed}
              onChange={(e) => setUntimed(e.target.checked)}
              className="size-4"
              style={{ accentColor: design.primary }}
            />
            Untimed mode (accessibility) — results are labeled untimed
          </label>
          {error ? (
            <p role="alert" className="rounded-lg bg-background/50 px-4 py-3 text-sm">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={start}
            disabled={phase === 'starting'}
            className="inline-flex h-14 w-fit items-center gap-2 rounded-xl px-8 font-pixel text-xl transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
            style={{ backgroundColor: design.primary, color: onPrimary, outlineColor: design.secondary }}
          >
            {phase === 'starting' ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
            {mode === 'playtest' ? 'Start playtest' : 'Start game'}
          </button>
        </div>
      ) : null}

      {phase === 'playing' || phase === 'reveal' ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
            <span className="font-pixel text-lg">
              Round {round + 1}
              <span className="opacity-60">/{prompts.length}</span>
            </span>
            <span className="font-pixel text-lg tabular-nums" aria-live="polite">
              {score} <span className="font-sans text-sm opacity-70">{design.scoringUnit}</span>
            </span>
            {timed ? (
              <span
                className={cn('inline-flex items-center gap-2 font-mono text-lg tabular-nums', seconds <= 5 && phase === 'playing' && 'animate-pulse')}
                aria-label={`${seconds} seconds left`}
              >
                <Clock className="size-4" aria-hidden />
                {phase === 'playing' ? `${seconds}s` : '--'}
              </span>
            ) : (
              <span className="rounded-full border px-3 py-1 text-xs" style={{ borderColor: `${design.primary}66` }}>
                Untimed
              </span>
            )}
          </div>

          {timed && phase === 'playing' ? (
            <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: `${design.primary}22` }}>
              <div
                className="h-full rounded-full transition-[width] duration-200 ease-linear"
                style={{ width: `${(remaining / (ROUND_SECONDS * 1000)) * 100}%`, backgroundColor: design.secondary }}
              />
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="flex flex-col gap-5">
              {prompt?.category ? (
                <span className="w-fit rounded-full px-3 py-1 text-xs font-medium" style={{ backgroundColor: `${design.primary}22`, color: design.primary }}>
                  {prompt.category}
                </span>
              ) : null}
              <h3 className="font-pixel text-3xl leading-snug text-balance">{prompt?.question}</h3>

              {phase === 'playing' ? (
                <>
                  <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
                    <label htmlFor="guess" className="sr-only">
                      Your answer
                    </label>
                    <input
                      id="guess"
                      ref={inputRef}
                      value={guess}
                      onChange={(e) => setGuess(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault()
                      }}
                      maxLength={60}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="Type your answer"
                      className="h-14 flex-1 rounded-xl border-2 bg-background/40 px-4 text-lg outline-none placeholder:opacity-50 focus-visible:ring-2"
                      style={{ borderColor: `${design.primary}88`, color: text }}
                    />
                    <button
                      type="submit"
                      disabled={busy || !guess.trim()}
                      className="h-14 rounded-xl px-6 font-semibold disabled:opacity-50"
                      style={{ backgroundColor: design.primary, color: onPrimary }}
                    >
                      {busy ? <Loader2 className="size-5 animate-spin" aria-label="Checking" /> : 'Submit'}
                    </button>
                  </form>
                  <p role="status" aria-live="polite" className="min-h-5 text-sm">
                    {message}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {prompt?.hint ? (
                      <button
                        type="button"
                        onClick={() => setHintOpen((o) => !o)}
                        aria-expanded={hintOpen}
                        className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"
                        style={{ borderColor: `${design.primary}55` }}
                      >
                        <Lightbulb className="size-4" aria-hidden />
                        {hintOpen ? prompt.hint : 'Show hint'}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => forfeit('skipped')}
                      disabled={busy}
                      className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm opacity-80"
                      style={{ borderColor: `${design.primary}55` }}
                    >
                      <SkipForward className="size-4" aria-hidden />
                      Pass (0 points)
                    </button>
                  </div>
                </>
              ) : null}

              {phase === 'reveal' && last ? (
                <div className="flex flex-col gap-4 animate-pop-in" aria-live="polite">
                  {last.status === 'correct' && last.rarity ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xl font-semibold">{last.answer}</span>
                      <RarityBadge rarity={last.rarity} className="text-sm" />
                      <span className="font-pixel text-xl" style={{ color: design.primary }}>
                        +{last.points} {design.scoringUnit}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xl font-semibold">{last.status === 'timeout' ? "Time's up! 0 points." : 'Passed. 0 points.'}</p>
                  )}
                  <div className="flex flex-col gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-widest opacity-70">Accepted answers</h4>
                    <ul className="flex flex-wrap gap-2">
                      {last.reveal.map((a) => (
                        <li
                          key={a.answer}
                          className={cn(
                            'flex items-center gap-2 rounded-lg bg-background/40 px-3 py-1.5 text-sm',
                            a.answer === last.answer && 'ring-2',
                          )}
                          style={a.answer === last.answer ? { boxShadow: `0 0 0 2px ${design.primary}` } : undefined}
                        >
                          {a.answer}
                          <span className="text-xs opacity-70">{RARITY_LABEL[a.rarity]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    ref={nextRef}
                    type="button"
                    onClick={next}
                    className="h-12 w-fit rounded-xl px-6 font-semibold"
                    style={{ backgroundColor: design.primary, color: onPrimary }}
                  >
                    {last.finished ? 'See final results' : 'Next prompt'}
                  </button>
                </div>
              ) : null}
              {error ? (
                <p role="alert" className="rounded-lg bg-background/50 px-4 py-3 text-sm">
                  {error}
                </p>
              ) : null}
            </div>
            <ProgressionTrack design={design} progress={progress} collected={collected} slots={prompts.length} />
          </div>
        </div>
      ) : null}

      {phase === 'finished' && finish ? (
        <div className="flex flex-col gap-6 animate-pop-in">
          <div className="flex flex-col gap-2">
            <span className="text-sm uppercase tracking-widest opacity-70">
              {design.environment} complete · {finish.timed ? 'Timed' : 'Untimed'} result
            </span>
            <h2 className="font-pixel text-4xl text-balance" style={{ color: design.primary }}>
              {design.tiers[finish.tierIndex] ?? 'Finished'}
            </h2>
            <p className="text-lg">
              You earned <strong className="font-pixel text-2xl">{finish.score}</strong> of {maxScore} {design.scoringUnit}.
            </p>
          </div>
          <ol className="flex flex-wrap gap-2" aria-label="Achievement tiers">
            {design.tiers.map((t, i) => (
              <li
                key={i}
                className="rounded-lg border px-3 py-1.5 text-sm"
                style={
                  i === finish.tierIndex
                    ? { backgroundColor: design.primary, color: onPrimary, borderColor: design.primary }
                    : { borderColor: `${design.primary}44`, opacity: i < finish.tierIndex ? 0.9 : 0.5 }
                }
              >
                {t}
              </li>
            ))}
          </ol>
          <ul className="flex flex-wrap gap-2" aria-label="Round results">
            {results.map((r, i) => (
              <li key={i}>
                {r ? <RarityBadge rarity={r} /> : <span className="rounded-full border px-2.5 py-0.5 text-xs opacity-60">Round {i + 1}: 0</span>}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setPhase('intro')}
              className="inline-flex h-12 items-center gap-2 rounded-xl px-6 font-semibold"
              style={{ backgroundColor: design.primary, color: onPrimary }}
            >
              <RotateCcw className="size-4" aria-hidden /> Play again
            </button>
            {showArcadeLink ? (
              <Link
                href="/arcade"
                className="inline-flex h-12 items-center rounded-xl border px-6 font-semibold"
                style={{ borderColor: `${design.primary}66` }}
              >
                Back to Maker Arcade
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      <p className="sr-only">Points per rarity: {RARITIES.map((r) => `${RARITY_LABEL[r]} ${RARITY_POINTS[r]}`).join(', ')}</p>
    </section>
  )
}
