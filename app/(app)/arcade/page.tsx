import Link from 'next/link'
import type { Metadata } from 'next'
import { Dices, Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { ArcadeCard, type ArcadeGame } from '@/components/arcade/arcade-card'
import { THEME_PRESETS } from '@/lib/game/constants'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Maker Arcade' }

const PAGE_SIZE = 12
const FIELDS = 'id, slug, title, tagline, creator_name, band, theme, icon, play_count, featured, is_demo'

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`)
}

export default async function ArcadePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; band?: string; theme?: string; page?: string }>
}) {
  const sp = await searchParams
  const q = (sp.q ?? '').slice(0, 60).trim()
  const band = ['C', 'E', 'F'].includes(sp.band ?? '') ? sp.band! : ''
  const theme = THEME_PRESETS.some((p) => p.id === sp.theme) ? sp.theme! : ''
  const page = Math.max(1, Math.min(100, Number.parseInt(sp.page ?? '1', 10) || 1))
  const filtering = Boolean(q || band || theme)

  const supabase = await createClient()

  let query = supabase
    .from('games')
    .select(FIELDS, { count: 'exact' })
    .eq('status', 'published')
    .eq('hidden', false)
    .order('published_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
  if (q) query = query.ilike('title', `%${escapeLike(q)}%`)
  if (band) query = query.eq('band', band)
  if (theme) query = query.eq('theme', theme)

  const [{ data: games, count, error }, { data: featured }] = await Promise.all([
    query,
    filtering || page > 1
      ? Promise.resolve({ data: [] as ArcadeGame[] })
      : supabase.from('games').select(FIELDS).eq('status', 'published').eq('hidden', false).eq('featured', true).limit(6),
  ])

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE))
  const pageHref = (p: number) => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (band) params.set('band', band)
    if (theme) params.set('theme', theme)
    if (p > 1) params.set('page', String(p))
    const s = params.toString()
    return `/arcade${s ? `?${s}` : ''}`
  }

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-10 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-pixel text-4xl">Maker Arcade</h1>
          <p className="text-sm text-muted-foreground">Games built by Foundations Bands C, E and F.</p>
        </div>
        <Link href="/arcade/random" prefetch={false} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-11 px-5')}>
          <Dices className="size-4" aria-hidden /> Random game
        </Link>
      </div>

      <form role="search" className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4" action="/arcade">
        <div className="flex min-w-56 flex-1 flex-col gap-1">
          <label htmlFor="q" className="text-xs font-medium text-muted-foreground">
            Search by title
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              id="q"
              name="q"
              defaultValue={q}
              maxLength={60}
              placeholder="Hydrillion, Galaxillion..."
              className="h-11 w-full rounded-lg border border-input bg-input/30 pl-9 pr-3 text-sm"
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="band" className="text-xs font-medium text-muted-foreground">
            Band
          </label>
          <select id="band" name="band" defaultValue={band} className="h-11 rounded-lg border border-input bg-input/30 px-3 text-sm">
            <option value="">All bands</option>
            <option value="C">Band C</option>
            <option value="E">Band E</option>
            <option value="F">Band F</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="theme" className="text-xs font-medium text-muted-foreground">
            Theme
          </label>
          <select id="theme" name="theme" defaultValue={theme} className="h-11 rounded-lg border border-input bg-input/30 px-3 text-sm">
            <option value="">All themes</option>
            {THEME_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={cn(buttonVariants({ size: 'lg' }), 'h-11 px-5')}>
          Filter
        </button>
        {filtering ? (
          <Link href="/arcade" className="h-11 px-2 text-sm leading-[2.75rem] text-muted-foreground hover:text-foreground">
            Clear
          </Link>
        ) : null}
      </form>

      {error ? (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          The arcade could not load right now. Refresh to try again.
        </p>
      ) : null}

      {featured && featured.length > 0 ? (
        <section aria-labelledby="featured" className="flex flex-col gap-4">
          <h2 id="featured" className="font-pixel text-2xl">
            Teacher picks
          </h2>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(featured as ArcadeGame[]).map((g) => (
              <li key={g.id}>
                <ArcadeCard game={g} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="recent" className="flex flex-col gap-4">
        <h2 id="recent" className="font-pixel text-2xl">
          {filtering ? `Results (${count ?? 0})` : 'Recently published'}
        </h2>
        {games && games.length > 0 ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(games as ArcadeGame[]).map((g) => (
              <li key={g.id}>
                <ArcadeCard game={g} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
            {filtering ? 'No games match those filters yet.' : 'No games published yet. Be the first!'}
          </p>
        )}
        {totalPages > 1 ? (
          <nav aria-label="Pagination" className="flex items-center justify-center gap-3 pt-4">
            {page > 1 ? (
              <Link href={pageHref(page - 1)} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 px-4')}>
                Previous
              </Link>
            ) : null}
            <span className="text-sm text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            {page < totalPages ? (
              <Link href={pageHref(page + 1)} className={cn(buttonVariants({ variant: 'outline' }), 'h-10 px-4')}>
                Next
              </Link>
            ) : null}
          </nav>
        ) : null}
      </section>
    </main>
  )
}
