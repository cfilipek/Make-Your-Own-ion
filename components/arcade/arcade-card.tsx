import Link from 'next/link'
import { Play, Star } from 'lucide-react'
import { presetById } from '@/lib/game/constants'
import { readableText } from '@/lib/game/color'

export type ArcadeGame = {
  id: string
  slug: string
  title: string
  tagline: string | null
  creator_name: string | null
  band: string | null
  theme: string | null
  icon: string | null
  play_count: number
  featured: boolean
  is_demo: boolean
}

export function ArcadeCard({ game }: { game: ArcadeGame }) {
  const preset = presetById(game.theme ?? undefined)
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-primary/60">
      <div
        className="relative flex h-28 items-center justify-center text-5xl"
        style={{ backgroundColor: preset.background, color: readableText(preset.background) }}
        aria-hidden
      >
        {game.icon ?? preset.icon}
        {game.featured ? (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium text-rarity-legendary">
            <Star className="size-3" /> Featured
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-col gap-1">
          <h3 className="font-pixel text-xl leading-tight" style={{ color: preset.primary }}>
            {game.title}
          </h3>
          {game.tagline ? <p className="line-clamp-2 text-sm text-muted-foreground">{game.tagline}</p> : null}
        </div>
        <dl className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <div className="flex gap-1">
            <dt className="sr-only">Creator</dt>
            <dd>by {game.creator_name ?? 'Unknown'}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="sr-only">Band</dt>
            <dd>{game.is_demo ? 'Demo' : `Band ${game.band ?? '-'}`}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="sr-only">Theme</dt>
            <dd>{preset.label}</dd>
          </div>
          <div className="flex gap-1">
            <dt className="sr-only">Plays</dt>
            <dd>
              {game.play_count} {game.play_count === 1 ? 'play' : 'plays'}
            </dd>
          </div>
        </dl>
        <Link
          href={`/play/${game.slug}`}
          className="mt-auto inline-flex h-10 w-fit items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/85"
        >
          <Play className="size-4" aria-hidden /> Play <span className="sr-only">{game.title}</span>
        </Link>
      </div>
    </article>
  )
}
