import Link from 'next/link'
import { cn } from '@/lib/utils'

export function Wordmark({ className, href = '/' }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn('font-pixel text-lg font-bold tracking-tight text-foreground', className)}
      aria-label="Make-Your-Own-ion home"
    >
      Make-Your-Own<span className="text-accent">-ion</span>
    </Link>
  )
}
