'use client'

import { useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { submitFeedback } from '@/app/actions/feedback'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type ExistingFeedback = {
  worked_well: string
  suggestion: string
  theme_match: number
  play_again: 'yes' | 'maybe' | 'no'
} | null

export function FeedbackForm({ gameId, title, existing }: { gameId: string; title: string; existing: ExistingFeedback }) {
  const [workedWell, setWorkedWell] = useState(existing?.worked_well ?? '')
  const [suggestion, setSuggestion] = useState(existing?.suggestion ?? '')
  const [themeMatch, setThemeMatch] = useState<number>(existing?.theme_match ?? 0)
  const [playAgain, setPlayAgain] = useState<string>(existing?.play_again ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    if (!themeMatch || !playAgain) return setError('Answer every question.')
    setSaving(true)
    setError(null)
    const res = await submitFeedback({
      gameId,
      workedWell,
      suggestion,
      themeMatch,
      playAgain: playAgain as 'yes' | 'maybe' | 'no',
    })
    setSaving(false)
    if (!res.ok) return setError(res.error)
    setSaved(true)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6" aria-labelledby="fb-title">
      <div className="flex flex-col gap-1">
        <h2 id="fb-title" className="font-pixel text-2xl">
          {existing ? 'Update your feedback' : 'Give feedback'}
        </h2>
        <p className="text-sm text-muted-foreground">Only the creator of {title} and your teacher will see this.</p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="fb-well" className="text-base font-semibold">
          What worked well about this game?
        </Label>
        <Textarea id="fb-well" value={workedWell} onChange={(e) => setWorkedWell(e.target.value)} maxLength={500} rows={3} required className="text-base" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="fb-sugg" className="text-base font-semibold">
          What is one suggestion for improvement?
        </Label>
        <Textarea id="fb-sugg" value={suggestion} onChange={(e) => setSuggestion(e.target.value)} maxLength={500} rows={3} required className="text-base" />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-semibold">How well did the theme match the gameplay?</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className={cn(
                'flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border px-3 font-pixel text-lg transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                themeMatch === n ? 'border-accent bg-accent/15' : 'border-border hover:border-muted-foreground',
              )}
            >
              <input type="radio" name="themeMatch" value={n} checked={themeMatch === n} onChange={() => setThemeMatch(n)} className="sr-only" />
              {n}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">1 = not at all, 5 = perfectly</p>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-semibold">Would you play this game again?</legend>
        <div className="flex flex-wrap gap-2">
          {[
            { v: 'yes', l: 'Yes' },
            { v: 'maybe', l: 'Maybe' },
            { v: 'no', l: 'No' },
          ].map((o) => (
            <label
              key={o.v}
              className={cn(
                'flex h-11 cursor-pointer items-center rounded-lg border px-5 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                playAgain === o.v ? 'border-accent bg-accent/15' : 'border-border hover:border-muted-foreground',
              )}
            >
              <input type="radio" name="playAgain" value={o.v} checked={playAgain === o.v} onChange={() => setPlayAgain(o.v)} className="sr-only" />
              {o.l}
            </label>
          ))}
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="flex items-center gap-2 text-sm font-medium text-success">
          <CheckCircle2 className="size-4" aria-hidden /> Feedback saved. You can revise it any time.
        </p>
      ) : null}
      <button type="submit" disabled={saving} className={cn(buttonVariants({ size: 'lg' }), 'h-11 w-fit px-5 font-semibold')}>
        {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {existing || saved ? 'Save changes' : 'Send feedback'}
      </button>
    </form>
  )
}
