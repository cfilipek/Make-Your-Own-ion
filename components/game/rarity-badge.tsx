import { RARITY_LABEL, RARITY_POINTS, type Rarity } from '@/lib/game/constants'
import { cn } from '@/lib/utils'

const STYLES: Record<Rarity, string> = {
  common: 'border-rarity-common/50 text-rarity-common',
  uncommon: 'border-rarity-uncommon/50 text-rarity-uncommon',
  rare: 'border-rarity-rare/50 text-rarity-rare',
  epic: 'border-rarity-epic/50 text-rarity-epic',
  legendary: 'border-rarity-legendary/60 text-rarity-legendary',
}

export function RarityBadge({ rarity, showPoints, className }: { rarity: Rarity; showPoints?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border bg-background/60 px-2.5 py-0.5 text-xs font-semibold',
        STYLES[rarity],
        className,
      )}
    >
      {RARITY_LABEL[rarity]}
      {showPoints ? <span className="font-normal opacity-80">· {RARITY_POINTS[rarity]}</span> : null}
    </span>
  )
}
