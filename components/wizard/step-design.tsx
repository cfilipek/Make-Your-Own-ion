'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PROGRESSIONS, THEME_PRESETS, designFromPreset, presetById, type Design, type Progression } from '@/lib/game/constants'
import { readableText } from '@/lib/game/color'
import { ProgressionTrack } from '@/components/game/progression-track'
import { cn } from '@/lib/utils'

const AVATARS = ['🤿', '🚀', '👷', '🦊', '🛹', '🏃', '👾', '🌱', '🛒', '⚪', '🐢', '🦖', '🤖', '🐝', '🧙']
const ICONS = ['🌊', '🪐', '⛏️', '🌲', '🏙️', '🏟️', '🕹️', '🌷', '🍿', '◼️', '🎸', '🏔️', '🧪', '🎨', '⚡']

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-14 cursor-pointer rounded-lg border border-border bg-transparent p-1"
        />
        <span className="font-mono text-xs uppercase text-muted-foreground">{value}</span>
      </div>
    </div>
  )
}

function EmojiPicker({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            aria-pressed={value === o}
            aria-label={`${label}: ${o}`}
            className={cn(
              'flex size-10 items-center justify-center rounded-lg border text-xl transition-colors',
              value === o ? 'border-accent bg-accent/15' : 'border-border hover:border-muted-foreground',
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function DesignPreview({ design, title, tagline }: { design: Design; title: string; tagline: string }) {
  const text = readableText(design.background)
  return (
    <div
      className="flex flex-col gap-5 rounded-2xl border p-6"
      style={{ backgroundColor: design.background, color: text, borderColor: `${design.primary}55` }}
    >
      <div className="flex items-center gap-3">
        <span className="text-4xl" aria-hidden>
          {design.icon}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-pixel text-2xl" style={{ color: design.primary }}>
            {title || 'Your -ion'}
          </span>
          <span className="truncate text-sm opacity-75">{tagline || 'Your tagline appears here'}</span>
        </div>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="opacity-75">{design.environment}</span>
        <span className="font-pixel" style={{ color: design.secondary }}>
          240 {design.scoringUnit}
        </span>
      </div>
      <ProgressionTrack design={design} progress={0.4} collected={[true, true, false, true, false, false, false]} />
      <ol className="flex flex-wrap gap-1.5 text-xs">
        {design.tiers.map((t, i) => (
          <li key={i} className="rounded-md border px-2 py-1" style={{ borderColor: `${design.primary}44` }}>
            {t || `Tier ${i + 1}`}
          </li>
        ))}
      </ol>
    </div>
  )
}

export function StepDesign({
  design,
  onChange,
  title,
  tagline,
}: {
  design: Design
  onChange: (d: Design) => void
  title: string
  tagline: string
}) {
  const set = <K extends keyof Design>(key: K, value: Design[K]) => onChange({ ...design, [key]: value })
  const preset = presetById(design.preset)

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-10">
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-base font-semibold">Start from a theme preset</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {THEME_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={design.preset === p.id}
                onClick={() => onChange(designFromPreset(p, design.tiers))}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-xs font-medium transition-colors',
                  design.preset === p.id ? 'border-accent' : 'border-transparent hover:border-border',
                )}
                style={{ backgroundColor: p.background, color: readableText(p.background) }}
              >
                <span className="text-2xl" aria-hidden>
                  {p.icon}
                </span>
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Choosing a preset resets colors and icons but keeps your tier names.</p>
        </fieldset>

        <div className="grid grid-cols-3 gap-4">
          <ColorField id="primary" label="Primary color" value={design.primary} onChange={(v) => set('primary', v)} />
          <ColorField id="secondary" label="Secondary color" value={design.secondary} onChange={(v) => set('secondary', v)} />
          <ColorField id="background" label="Background color" value={design.background} onChange={(v) => set('background', v)} />
        </div>

        <EmojiPicker label="Game icon" value={design.icon} options={Array.from(new Set([preset.icon, ...ICONS]))} onChange={(v) => set('icon', v)} />
        <EmojiPicker label="Player avatar" value={design.avatar} options={Array.from(new Set([preset.avatar, ...AVATARS]))} onChange={(v) => set('avatar', v)} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="environment" className="text-sm font-medium">
              Background environment
            </Label>
            <Input id="environment" value={design.environment} maxLength={40} onChange={(e) => set('environment', e.target.value)} className="h-11" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="scoringUnit" className="text-sm font-medium">
              Scoring unit
            </Label>
            <Input
              id="scoringUnit"
              value={design.scoringUnit}
              maxLength={20}
              placeholder="meters, gems, crumbs..."
              onChange={(e) => set('scoringUnit', e.target.value)}
              className="h-11"
            />
          </div>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-base font-semibold">Progression direction</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {PROGRESSIONS.map((p) => (
              <label
                key={p.id}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-3 text-sm transition-colors',
                  design.progression === p.id ? 'border-accent bg-accent/10' : 'border-border hover:border-muted-foreground',
                )}
              >
                <input
                  type="radio"
                  name="progression"
                  value={p.id}
                  checked={design.progression === p.id}
                  onChange={() => set('progression', p.id as Progression)}
                  className="accent-[var(--accent)]"
                />
                {p.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-base font-semibold">Achievement tiers</legend>
          <p className="text-sm text-muted-foreground">Name the five ranks players can earn, from lowest to highest.</p>
          <div className="grid gap-2 sm:grid-cols-5">
            {design.tiers.map((t, i) => (
              <div key={i} className="flex flex-col gap-1">
                <Label htmlFor={`tier-${i}`} className="text-xs text-muted-foreground">
                  Tier {i + 1}
                </Label>
                <Input
                  id={`tier-${i}`}
                  value={t}
                  maxLength={30}
                  onChange={(e) => {
                    const tiers = [...design.tiers]
                    tiers[i] = e.target.value
                    set('tiers', tiers)
                  }}
                  className="h-10"
                />
              </div>
            ))}
          </div>
        </fieldset>
      </div>
      <aside className="flex flex-col gap-3 self-start lg:sticky lg:top-40">
        <h3 className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Live preview</h3>
        <DesignPreview design={design} title={title} tagline={tagline} />
      </aside>
    </div>
  )
}
