import { presetById, type Design } from '@/lib/game/constants'
import { cn } from '@/lib/utils'

export function ProgressionTrack({
  design,
  progress,
  collected,
  slots = 7,
  className,
}: {
  design: Design
  progress: number
  collected: boolean[]
  slots?: number
  className?: string
}) {
  const p = Math.max(0, Math.min(1, progress))
  const scenery = presetById(design.preset).scenery
  const label = `${design.environment}: ${Math.round(p * 100)}% progress`

  const frame = cn('relative overflow-hidden rounded-xl border', className)
  const frameStyle = { borderColor: `${design.primary}44`, backgroundColor: `${design.primary}0f` }

  if (design.progression === 'descending' || design.progression === 'climbing') {
    const down = design.progression === 'descending'
    return (
      <div role="img" aria-label={label} className={cn(frame, 'h-56 w-full')} style={frameStyle}>
        <div className="absolute inset-y-3 left-1/2 w-0.5 -translate-x-1/2 rounded-full" style={{ backgroundColor: `${design.primary}33` }} />
        {scenery.map((s, i) => (
          <span
            key={i}
            aria-hidden
            className="absolute text-lg opacity-50"
            style={{ top: `${10 + i * 18}%`, left: i % 2 === 0 ? '18%' : '72%' }}
          >
            {s}
          </span>
        ))}
        <span
          aria-hidden
          className="absolute left-1/2 -translate-x-1/2 text-3xl transition-all duration-700 ease-out"
          style={down ? { top: `calc(${p * 80}% + 4px)` } : { bottom: `calc(${p * 80}% + 4px)` }}
        >
          {design.avatar}
        </span>
      </div>
    )
  }

  if (design.progression === 'traveling') {
    return (
      <div role="img" aria-label={label} className={cn(frame, 'h-28 w-full')} style={frameStyle}>
        <div className="absolute inset-x-4 top-1/2 h-0.5 rounded-full" style={{ backgroundColor: `${design.primary}33` }} />
        {scenery.map((s, i) => (
          <span key={i} aria-hidden className="absolute top-2 text-base opacity-50" style={{ left: `${8 + i * 20}%` }}>
            {s}
          </span>
        ))}
        <span
          aria-hidden
          className="absolute top-1/2 -translate-y-1/2 text-3xl transition-all duration-700 ease-out"
          style={{ left: `calc(${p * 85}% + 8px)` }}
        >
          {design.avatar}
        </span>
      </div>
    )
  }

  if (design.progression === 'growing') {
    return (
      <div role="img" aria-label={label} className={cn(frame, 'flex h-40 w-full items-end justify-center pb-4')} style={frameStyle}>
        <span
          aria-hidden
          className="inline-block origin-bottom transition-transform duration-700 ease-out"
          style={{ transform: `scale(${1 + p * 2.2})`, fontSize: '1.75rem' }}
        >
          {design.avatar}
        </span>
      </div>
    )
  }

  if (design.progression === 'collecting') {
    return (
      <div role="img" aria-label={`${collected.filter(Boolean).length} of ${slots} collected`} className={cn(frame, 'flex w-full items-center gap-3 p-4')} style={frameStyle}>
        <span aria-hidden className="text-3xl">
          {design.avatar}
        </span>
        <div className="flex flex-1 flex-wrap gap-2">
          {Array.from({ length: slots }).map((_, i) => (
            <span
              key={i}
              aria-hidden
              className={cn(
                'flex size-10 items-center justify-center rounded-lg border text-xl transition-all duration-500',
                collected[i] ? 'animate-pop-in' : 'opacity-30',
              )}
              style={{ borderColor: `${design.primary}55` }}
            >
              {collected[i] ? scenery[i % scenery.length] : ''}
            </span>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div role="img" aria-label={label} className={cn(frame, 'flex w-full items-center gap-3 p-4')} style={frameStyle}>
      <span aria-hidden className="text-3xl">
        {design.avatar}
      </span>
      <div className="h-5 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: `${design.primary}22` }}>
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${p * 100}%`, backgroundColor: design.primary }}
        />
      </div>
      <span className="w-12 text-right font-mono text-sm tabular-nums">{Math.round(p * 100)}%</span>
    </div>
  )
}
