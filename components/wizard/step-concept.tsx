'use client'

import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { CONCEPT_FIELDS, TITLE_EXAMPLES, type Concept } from '@/lib/game/constants'

export function StepConcept({ concept, onChange }: { concept: Concept; onChange: (c: Concept) => void }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_300px]">
      <div className="flex flex-col gap-6">
        {CONCEPT_FIELDS.map((f) => {
          const id = `concept-${f.key}`
          const value = concept[f.key]
          return (
            <div key={f.key} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-4">
                <Label htmlFor={id} className="text-base font-semibold">
                  {f.label}
                </Label>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {value.length}/{f.max}
                </span>
              </div>
              <p id={`${id}-help`} className="text-sm text-muted-foreground">
                {f.help}
              </p>
              {f.long ? (
                <Textarea
                  id={id}
                  value={value}
                  maxLength={f.max}
                  rows={3}
                  aria-describedby={`${id}-help`}
                  onChange={(e) => onChange({ ...concept, [f.key]: e.target.value })}
                  className="min-h-24 text-base leading-relaxed"
                />
              ) : (
                <Input
                  id={id}
                  value={value}
                  maxLength={f.max}
                  aria-describedby={`${id}-help`}
                  onChange={(e) => onChange({ ...concept, [f.key]: e.target.value })}
                  className="h-11 text-base"
                />
              )}
            </div>
          )
        })}
      </div>
      <aside className="flex flex-col gap-4 self-start rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-40">
        <h3 className="font-pixel text-lg">Title ideas</h3>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Creative titles often end in -ion. It is a suggestion, not a rule.
        </p>
        <ul className="flex flex-wrap gap-2">
          {TITLE_EXAMPLES.map((t) => (
            <li key={t} className="rounded-full bg-secondary px-3 py-1 text-sm font-pixel">
              {t}
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">Think like a designer</p>
          <p>The mechanic stays the same: name things, rarer answers score more. Your job is to change the world around it.</p>
        </div>
      </aside>
    </div>
  )
}
