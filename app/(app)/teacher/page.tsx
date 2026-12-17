import Link from 'next/link'
import type { Metadata } from 'next'
import { Check, Download, Eye, EyeOff, Globe, Minus, RefreshCw, Star } from 'lucide-react'
import { requireTeacher } from '@/lib/auth'
import { getTeacherOverview, type Band, type ProgressRow } from '@/lib/data/teacher'
import { rotateJoinCode, setFeedbackHidden, setGameFlag, toggleClassActive } from '@/app/actions/teacher'
import { CreateClassForm, ResetPasswordForm } from '@/components/teacher/teacher-forms'
import { ConfirmSubmit } from '@/components/confirm-submit'
import { MIN_PROMPTS } from '@/lib/game/constants'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = { title: 'Teacher dashboard' }

const TABS = [
  { id: 'progress', label: 'Student progress' },
  { id: 'classes', label: 'Classes & codes' },
  { id: 'feedback', label: 'Feedback moderation' },
] as const

function Yes({ on, label }: { on: boolean; label: string }) {
  return on ? (
    <span className="inline-flex items-center gap-1 text-success">
      <Check className="size-4" aria-hidden />
      <span className="sr-only">{label}: yes</span>
    </span>
  ) : (
    <span className="text-muted-foreground">
      <Minus className="size-4" aria-hidden />
      <span className="sr-only">{label}: no</span>
    </span>
  )
}

function FlagButton({ gameId, flag, value, label, icon: Icon, confirm }: { gameId: string; flag: string; value: boolean; label: string; icon: typeof Eye; confirm?: string }) {
  const cls = 'flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground'
  return (
    <form action={setGameFlag}>
      <input type="hidden" name="gameId" value={gameId} />
      <input type="hidden" name="flag" value={flag} />
      <input type="hidden" name="value" value={String(value)} />
      {confirm ? (
        <ConfirmSubmit message={confirm} className={cls} aria-label={label} title={label}>
          <Icon className="size-4" aria-hidden />
        </ConfirmSubmit>
      ) : (
        <button type="submit" className={cls} aria-label={label} title={label}>
          <Icon className="size-4" aria-hidden />
        </button>
      )}
    </form>
  )
}

function ProgressTable({ rows }: { rows: ProgressRow[] }) {
  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">No students have joined yet. Share a class code from the Classes tab.</p>
  }
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full min-w-[1000px] text-sm">
        <caption className="sr-only">Student progress</caption>
        <thead className="bg-card text-left text-xs uppercase tracking-wider text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Student</th>
            <th scope="col" className="px-3 py-3 font-medium">Band</th>
            <th scope="col" className="px-3 py-3 font-medium">Game</th>
            <th scope="col" className="px-3 py-3 font-medium">Concept</th>
            <th scope="col" className="px-3 py-3 font-medium">Design</th>
            <th scope="col" className="px-3 py-3 font-medium">Prompts</th>
            <th scope="col" className="px-3 py-3 font-medium">Playtest</th>
            <th scope="col" className="px-3 py-3 font-medium">Status</th>
            <th scope="col" className="px-3 py-3 font-medium">Feedback</th>
            <th scope="col" className="px-3 py-3 font-medium">Last saved</th>
            <th scope="col" className="px-3 py-3 font-medium"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={`${r.studentId}-${r.gameId ?? 'none'}`} className="align-middle hover:bg-card/60">
              <td className="px-4 py-3">
                <div className="flex flex-col">
                  <span className="font-medium">{r.displayName}</span>
                  <span className="text-xs text-muted-foreground">@{r.username}</span>
                </div>
              </td>
              <td className="px-3 py-3 font-pixel">{r.band}</td>
              <td className="max-w-48 truncate px-3 py-3">{r.gameTitle ?? <span className="text-muted-foreground">Not started</span>}</td>
              <td className="px-3 py-3 tabular-nums">{r.gameId ? `${r.conceptFilled}/${r.conceptTotal}` : '-'}</td>
              <td className="px-3 py-3"><Yes on={r.designDone} label="Design" /></td>
              <td className="px-3 py-3 tabular-nums">{r.gameId ? `${r.promptsDone}/${Math.max(MIN_PROMPTS, r.promptsTotal)}` : '-'}</td>
              <td className="px-3 py-3"><Yes on={r.playtested} label="Playtest" /></td>
              <td className="px-3 py-3">
                {r.hidden ? (
                  <span className="text-destructive">Hidden</span>
                ) : r.published ? (
                  <span className="text-success">
                    Published{r.featured ? ' · Featured' : ''}
                    {r.publicToken ? <span className="block text-xs text-accent">Public link on</span> : null}
                    {!r.publicToken && r.shareConsent ? <span className="block text-xs text-muted-foreground">OK to share</span> : null}
                  </span>
                ) : (
                  <span className="text-muted-foreground">{r.status === 'unpublished' ? 'Unpublished' : r.gameId ? 'Draft' : '-'}</span>
                )}
              </td>
              <td className="px-3 py-3 tabular-nums">{r.feedbackReceived}</td>
              <td className="px-3 py-3 text-xs text-muted-foreground">
                {r.lastSaved ? new Date(r.lastSaved).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-'}
              </td>
              <td className="px-3 py-3">
                <div className="flex items-center justify-end gap-1">
                  {r.gameId ? (
                    <>
                      <Link href={`/teacher/games/${r.gameId}`} className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`View ${r.gameTitle}`} title="View draft & preview">
                        <Eye className="size-4" aria-hidden />
                      </Link>
                      {r.published && (r.shareConsent || r.publicToken) ? (
                        <Link
                          href={`/teacher/games/${r.gameId}#public-share`}
                          className={cn(
                            'flex size-8 items-center justify-center rounded-md hover:bg-muted',
                            r.publicToken ? 'text-accent' : 'text-muted-foreground hover:text-foreground',
                          )}
                          aria-label={r.publicToken ? 'Manage public link' : 'Share with Maker staff'}
                          title={r.publicToken ? 'Manage public link' : 'Share with Maker staff'}
                        >
                          <Globe className="size-4" aria-hidden />
                        </Link>
                      ) : null}
                      {r.published ? (
                        <FlagButton gameId={r.gameId} flag="featured" value={!r.featured} label={r.featured ? 'Unfeature' : 'Feature in arcade'} icon={Star} />
                      ) : null}
                      <FlagButton
                        gameId={r.gameId}
                        flag="hidden"
                        value={!r.hidden}
                        label={r.hidden ? 'Unhide game' : 'Hide game'}
                        icon={r.hidden ? Eye : EyeOff}
                        confirm={r.hidden ? undefined : `Hide "${r.gameTitle}" from the arcade? The student cannot republish until you unhide it.`}
                      />
                    </>
                  ) : null}
                  <ResetPasswordForm studentId={r.studentId} name={r.displayName} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default async function TeacherPage({ searchParams }: { searchParams: Promise<{ band?: string; tab?: string }> }) {
  const teacher = await requireTeacher()
  const sp = await searchParams
  const band = (['C', 'E', 'F'].includes(sp.band ?? '') ? sp.band : null) as Band | null
  const tab = TABS.some((t) => t.id === sp.tab) ? sp.tab! : 'progress'
  const data = await getTeacherOverview(teacher.id, band)

  const href = (b: string | null, t: string) => {
    const p = new URLSearchParams()
    if (b) p.set('band', b)
    if (t !== 'progress') p.set('tab', t)
    const s = p.toString()
    return `/teacher${s ? `?${s}` : ''}`
  }

  const stats = [
    { label: 'Registered students', value: data.stats.students },
    { label: 'Games started', value: data.stats.gamesStarted },
    { label: 'Games published', value: data.stats.gamesPublished },
    { label: 'Completed playtests', value: data.stats.playtests },
    { label: 'Peer feedback', value: data.stats.feedback },
  ]

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-pixel text-4xl">Teacher dashboard</h1>
          <p className="text-sm text-muted-foreground">Unit 4: Video Games · {teacher.displayName}</p>
        </div>
        <a href={`/teacher/export${band ? `?band=${band}` : ''}`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'h-11 px-5')}>
          <Download className="size-4" aria-hidden /> Export CSV
        </a>
      </div>

      <nav aria-label="Band" className="flex flex-wrap gap-2">
        {[null, 'C', 'E', 'F'].map((b) => (
          <Link
            key={b ?? 'all'}
            href={href(b, tab)}
            aria-current={band === b ? 'page' : undefined}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
              band === b ? 'border-accent bg-accent text-accent-foreground' : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {b ? `Band ${b}` : 'All bands'}
          </Link>
        ))}
      </nav>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5">
            <span className="font-pixel text-3xl tabular-nums">{s.value}</span>
            <span className="text-xs text-muted-foreground">{s.label}</span>
          </div>
        ))}
      </section>

      <nav aria-label="Dashboard sections" className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={href(band, t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={cn(
              '-mb-px border-b-2 px-4 py-2.5 text-sm font-medium',
              tab === t.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
            {t.id === 'feedback' ? ` (${data.feedback.length})` : ''}
          </Link>
        ))}
      </nav>

      {tab === 'progress' ? <ProgressTable rows={data.rows} /> : null}

      {tab === 'classes' ? (
        <section className="flex flex-col gap-6">
          <ul className="grid gap-4 md:grid-cols-3">
            {data.classes
              .filter((c) => !band || c.band === band)
              .map((c) => (
                <li key={c.id} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold">{c.name}</h2>
                    <span className="font-pixel text-accent">Band {c.band}</span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground">Join code</span>
                    <span className={cn('font-pixel text-3xl tracking-[0.2em]', !c.is_active && 'line-through opacity-50')}>{c.join_code}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={rotateJoinCode}>
                      <input type="hidden" name="classId" value={c.id} />
                      <ConfirmSubmit message="Rotate this code? The old code stops working immediately." className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}>
                        <RefreshCw className="size-4" aria-hidden /> Rotate code
                      </ConfirmSubmit>
                    </form>
                    <form action={toggleClassActive}>
                      <input type="hidden" name="classId" value={c.id} />
                      <input type="hidden" name="active" value={String(!c.is_active)} />
                      <button type="submit" className={cn(buttonVariants({ variant: 'ghost' }), 'h-9 px-3')}>
                        {c.is_active ? 'Close joining' : 'Reopen joining'}
                      </button>
                    </form>
                  </div>
                </li>
              ))}
          </ul>
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-semibold">Add a class</h2>
            <CreateClassForm />
          </div>
          {data.demoGames.length > 0 ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
              <h2 className="font-semibold">Demo games</h2>
              <ul className="flex flex-col gap-2">
                {data.demoGames.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3">
                    <Link href={`/teacher/games/${g.id}`} className="font-pixel text-accent underline-offset-4 hover:underline">
                      {g.title}
                    </Link>
                    <div className="flex items-center gap-1">
                      <FlagButton gameId={g.id} flag="featured" value={!g.featured} label={g.featured ? 'Unfeature' : 'Feature in arcade'} icon={Star} />
                      <FlagButton gameId={g.id} flag="hidden" value={!g.hidden} label={g.hidden ? 'Unhide' : 'Hide'} icon={g.hidden ? Eye : EyeOff} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === 'feedback' ? (
        data.feedback.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">No peer feedback yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {data.feedback.map((f) => (
              <li key={f.id} className={cn('flex flex-col gap-3 rounded-2xl border border-border bg-card p-5', f.hidden && 'opacity-60')}>
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span>
                    <strong>{f.reviewerName}</strong> on <span className="font-pixel text-accent">{f.gameTitle}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      Theme {f.themeMatch}/5 · Play again: {f.playAgain}
                    </span>
                  </span>
                  <form action={setFeedbackHidden}>
                    <input type="hidden" name="feedbackId" value={f.id} />
                    <input type="hidden" name="value" value={String(!f.hidden)} />
                    <button type="submit" className={cn(buttonVariants({ variant: f.hidden ? 'outline' : 'destructive' }), 'h-8 px-3')}>
                      {f.hidden ? 'Restore' : 'Hide from creator'}
                    </button>
                  </form>
                </div>
                <div className="grid gap-3 text-sm md:grid-cols-2">
                  <p><span className="text-xs font-semibold uppercase tracking-wider text-success">Worked well </span>{f.workedWell}</p>
                  <p><span className="text-xs font-semibold uppercase tracking-wider text-rarity-legendary">Suggestion </span>{f.suggestion}</p>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </main>
  )
}
