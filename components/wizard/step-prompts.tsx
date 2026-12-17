'use client'

import { useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ChevronDown, Circle, Copy, Plus, Trash2, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MAX_ANSWERS, MIN_ANSWERS, MIN_PROMPTS, PROMPT_COUNT, RARITIES, RARITY_LABEL, RARITY_POINTS, type Rarity } from '@/lib/game/constants'
import { checkPrompt } from '@/lib/game/prompts'
import { EXAMPLE_PROMPTS } from '@/lib/game/examples'
import { RarityBadge } from '@/components/game/rarity-badge'
import { clonePrompt, newAnswer, newPrompt, splitAliases, type DraftPrompt } from './draft-prompts'
import { cn } from '@/lib/utils'

function issuesFor(p: DraftPrompt) {
  return checkPrompt({
    question: p.question,
    category: p.category,
    hint: p.hint,
    answers: p.answers.map((a) => ({ answer: a.answer, rarity: a.rarity, aliases: splitAliases(a.aliasesText) })),
  })
}

function PromptCard({
  prompt,
  index,
  total,
  onChange,
  onMove,
  onDuplicate,
  onDelete,
  canDuplicate,
}: {
  prompt: DraftPrompt
  index: number
  total: number
  onChange: (p: DraftPrompt) => void
  onMove: (dir: -1 | 1) => void
  onDuplicate: () => void
  onDelete: () => void
  canDuplicate: boolean
}) {
  const issues = issuesFor(prompt)
  const pid = `p-${prompt.key}`

  const updateAnswer = (key: string, patch: Partial<DraftPrompt['answers'][number]>) =>
    onChange({ ...prompt, answers: prompt.answers.map((a) => (a.key === key ? { ...a, ...patch } : a)) })

  return (
    <li className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-pixel text-xl text-accent">#{index + 1}</span>
          {issues.complete ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
              <CheckCircle2 className="size-4" aria-hidden /> Complete
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">
              {issues.missingQuestion ? 'Needs a question · ' : ''}
              {issues.uniqueAnswers}/{MIN_ANSWERS} answers
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onMove(-1)} disabled={index === 0} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30" aria-label={`Move prompt ${index + 1} up`}>
            <ArrowUp className="size-4" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30" aria-label={`Move prompt ${index + 1} down`}>
            <ArrowDown className="size-4" />
          </button>
          <button type="button" onClick={onDuplicate} disabled={!canDuplicate} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30" aria-label={`Duplicate prompt ${index + 1}`}>
            <Copy className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Delete prompt #${index + 1}?`)) onDelete()
            }}
            className="rounded-md p-2 text-destructive hover:bg-destructive/10"
            aria-label={`Delete prompt ${index + 1}`}
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${pid}-q`} className="text-sm font-semibold">
          Prompt
        </Label>
        <Input
          id={`${pid}-q`}
          value={prompt.question}
          maxLength={200}
          placeholder="e.g. Name a fruit that is commonly red."
          onChange={(e) => onChange({ ...prompt, question: e.target.value })}
          className="h-12 text-base"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${pid}-c`} className="text-sm font-medium">
            Category <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input id={`${pid}-c`} value={prompt.category} maxLength={40} onChange={(e) => onChange({ ...prompt, category: e.target.value })} className="h-10" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${pid}-h`} className="text-sm font-medium">
            Hint <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input id={`${pid}-h`} value={prompt.hint} maxLength={120} onChange={(e) => onChange({ ...prompt, hint: e.target.value })} className="h-10" />
        </div>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-semibold">Accepted answers</legend>
        <div className="hidden grid-cols-[1fr_140px_1fr_36px] gap-2 px-1 text-xs text-muted-foreground md:grid">
          <span>Answer</span>
          <span>Rarity</span>
          <span>Other spellings (comma separated)</span>
          <span className="sr-only">Remove</span>
        </div>
        <ul className="flex flex-col gap-2">
          {prompt.answers.map((a, ai) => (
            <li key={a.key} className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_140px_1fr_36px]">
              <Input
                aria-label={`Answer ${ai + 1}`}
                value={a.answer}
                maxLength={60}
                placeholder={`Answer ${ai + 1}`}
                onChange={(e) => updateAnswer(a.key, { answer: e.target.value })}
                className="h-10"
              />
              <select
                aria-label={`Rarity for answer ${ai + 1}`}
                value={a.rarity}
                onChange={(e) => updateAnswer(a.key, { rarity: e.target.value as Rarity })}
                className="h-10 rounded-lg border border-input bg-input/30 px-2 text-sm"
              >
                {RARITIES.map((r) => (
                  <option key={r} value={r}>
                    {RARITY_LABEL[r]} ({RARITY_POINTS[r]})
                  </option>
                ))}
              </select>
              <Input
                aria-label={`Other spellings for answer ${ai + 1}`}
                value={a.aliasesText}
                maxLength={300}
                placeholder="e.g. apples, red apple"
                onChange={(e) => updateAnswer(a.key, { aliasesText: e.target.value })}
                className="h-10"
              />
              <button
                type="button"
                onClick={() => onChange({ ...prompt, answers: prompt.answers.filter((x) => x.key !== a.key) })}
                className="flex h-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={`Remove answer ${ai + 1}`}
              >
                <X className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={prompt.answers.length >= MAX_ANSWERS}
          onClick={() => onChange({ ...prompt, answers: [...prompt.answers, newAnswer()] })}
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden /> Add answer
        </button>
      </fieldset>

      {issues.duplicates.length > 0 || issues.aliasConflicts.length > 0 ? (
        <div role="alert" className="flex flex-col gap-1 rounded-lg border border-rarity-legendary/40 bg-rarity-legendary/10 px-4 py-3 text-sm">
          {issues.duplicates.length > 0 ? (
            <p className="flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0 text-rarity-legendary" aria-hidden />
              Duplicate answers (only the first is kept): {issues.duplicates.join(', ')}
            </p>
          ) : null}
          {issues.aliasConflicts.length > 0 ? (
            <p className="flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0 text-rarity-legendary" aria-hidden />
              These spellings clash with another answer and will be ignored: {issues.aliasConflicts.join(', ')}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  )
}

export function StepPrompts({ prompts, onChange }: { prompts: DraftPrompt[]; onChange: (p: DraftPrompt[]) => void }) {
  const [examplesOpen, setExamplesOpen] = useState(false)
  const completeCount = prompts.filter((p) => issuesFor(p).complete).length

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= prompts.length) return
    const copy = [...prompts]
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    onChange(copy)
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
      <div className="flex flex-col gap-5">
        {prompts.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
            <p className="text-muted-foreground">
              Your game needs at least {MIN_PROMPTS} prompts (up to {PROMPT_COUNT} if you have time). Start with the first one.
            </p>
          </div>
        ) : (
          <ol className="flex flex-col gap-5">
            {prompts.map((p, i) => (
              <PromptCard
                key={p.key}
                prompt={p}
                index={i}
                total={prompts.length}
                canDuplicate={prompts.length < PROMPT_COUNT}
                onChange={(np) => onChange(prompts.map((x) => (x.key === p.key ? np : x)))}
                onMove={(dir) => move(i, dir)}
                onDuplicate={() => {
                  const copy = [...prompts]
                  copy.splice(i + 1, 0, clonePrompt(p))
                  onChange(copy)
                }}
                onDelete={() => onChange(prompts.filter((x) => x.key !== p.key))}
              />
            ))}
          </ol>
        )}
        {prompts.length < PROMPT_COUNT ? (
          <button
            type="button"
            onClick={() => onChange([...prompts, newPrompt()])}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/60 text-sm font-semibold text-foreground hover:bg-primary/10"
          >
            <Plus className="size-4" aria-hidden />
            {prompts.length < MIN_PROMPTS
              ? `Add prompt ${prompts.length + 1} of ${MIN_PROMPTS} required`
              : `Add a bonus prompt (${prompts.length + 1} of up to ${PROMPT_COUNT})`}
          </button>
        ) : null}
      </div>

      <aside className="flex flex-col gap-5 self-start lg:sticky lg:top-40">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-baseline justify-between">
            <h3 className="font-pixel text-lg">Checklist</h3>
            <span className="font-pixel text-2xl tabular-nums text-accent">
              {completeCount}/{Math.max(MIN_PROMPTS, prompts.length)}
            </span>
          </div>
          <ol className="flex flex-col gap-1.5 text-sm">
            {Array.from({ length: Math.max(MIN_PROMPTS, prompts.length) }).map((_, i) => {
              const p = prompts[i]
              const done = p ? issuesFor(p).complete : false
              return (
                <li key={i} className={cn('flex items-center gap-2', done ? 'text-foreground' : 'text-muted-foreground')}>
                  {done ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                  <span className="truncate">{p?.question || `Prompt ${i + 1}`}</span>
                  {i >= MIN_PROMPTS ? <span className="ml-auto shrink-0 text-xs text-accent">bonus</span> : null}
                </li>
              )
            })}
          </ol>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {MIN_PROMPTS} prompts are required. Add up to {PROMPT_COUNT - MIN_PROMPTS} bonus prompts if you have time.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Each prompt needs at least {MIN_ANSWERS} unique answers. Matching ignores capitals and extra spaces. Add other spellings so close answers count.
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
          <h3 className="font-pixel text-lg">Rarity points</h3>
          <p className="text-xs text-muted-foreground">Your best guess at how rare each answer is.</p>
          <ul className="flex flex-wrap gap-2">
            {RARITIES.map((r) => (
              <li key={r}>
                <RarityBadge rarity={r} showPoints />
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-card">
          <button
            type="button"
            onClick={() => setExamplesOpen((o) => !o)}
            aria-expanded={examplesOpen}
            className="flex w-full items-center justify-between p-6 text-left"
          >
            <span className="font-pixel text-lg">Example bank</span>
            <ChevronDown className={cn('size-4 transition-transform', examplesOpen && 'rotate-180')} aria-hidden />
          </button>
          {examplesOpen ? (
            <div className="flex flex-col gap-5 px-6 pb-6">
              <p className="text-xs leading-relaxed text-muted-foreground">
                For inspiration only. Published games must use prompts you write yourself.
              </p>
              {EXAMPLE_PROMPTS.map((ex) => (
                <div key={ex.question} className="flex flex-col gap-2">
                  <p className="text-sm font-medium">{ex.question}</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {ex.answers.map(([a, r]) => (
                      <li key={a} className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs">
                        {a} <span className="text-muted-foreground">· {RARITY_LABEL[r]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  )
}
