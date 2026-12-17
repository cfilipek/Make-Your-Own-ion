'use client'

import { useFormStatus } from 'react-dom'
import { Loader2, Plus } from 'lucide-react'
import { createGame } from '@/app/actions/games'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function Inner({ label, large }: { label: string; large?: boolean }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        buttonVariants({ size: 'lg' }),
        large ? 'h-14 px-8 font-pixel text-xl' : 'h-11 px-5 text-sm font-semibold',
      )}
    >
      {pending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Plus className="size-5" aria-hidden />}
      {pending ? 'Creating...' : label}
    </button>
  )
}

export function CreateGameButton({ label = 'Create an -ion', large }: { label?: string; large?: boolean }) {
  return (
    <form action={createGame}>
      <Inner label={label} large={large} />
    </form>
  )
}
