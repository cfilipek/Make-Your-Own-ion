'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { KeyRound, Loader2 } from 'lucide-react'
import { createClass, resetStudentPassword } from '@/app/actions/teacher'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function Submit({ children, className }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={cn(buttonVariants(), 'h-9 px-3', className)}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  )
}

export function ResetPasswordForm({ studentId, name }: { studentId: string; name: string }) {
  const [state, action] = useActionState(resetStudentPassword, undefined)
  return (
    <details className="group relative">
      <summary
        className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label={`Reset password for ${name}`}
        title="Reset password"
      >
        <KeyRound className="size-4" aria-hidden />
      </summary>
      <form
        action={action}
        className="absolute right-0 z-10 mt-2 flex w-72 flex-col gap-3 rounded-xl border border-border bg-popover p-4 shadow-xl"
      >
        <input type="hidden" name="studentId" value={studentId} />
        <label htmlFor={`pw-${studentId}`} className="text-sm font-medium">
          New temporary password for {name}
        </label>
        <input
          id={`pw-${studentId}`}
          name="password"
          type="text"
          minLength={8}
          maxLength={72}
          required
          autoComplete="off"
          className="h-10 rounded-lg border border-input bg-input/30 px-3 font-mono text-sm"
        />
        {state?.error ? <p className="text-xs text-destructive">{state.error}</p> : null}
        {state?.message ? <p className="text-xs text-success">{state.message}</p> : null}
        <Submit>Reset password</Submit>
      </form>
    </details>
  )
}

export function CreateClassForm() {
  const [state, action] = useActionState(createClass, undefined)
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="class-name" className="text-xs font-medium text-muted-foreground">
          Class name
        </label>
        <input id="class-name" name="name" maxLength={60} required placeholder="Foundations Band C" className="h-10 w-56 rounded-lg border border-input bg-input/30 px-3 text-sm" />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="class-band" className="text-xs font-medium text-muted-foreground">
          Band
        </label>
        <select id="class-band" name="band" className="h-10 rounded-lg border border-input bg-input/30 px-3 text-sm">
          <option value="C">C</option>
          <option value="E">E</option>
          <option value="F">F</option>
        </select>
      </div>
      <Submit className="h-10">Create class</Submit>
      {state?.error ? <p className="w-full text-xs text-destructive">{state.error}</p> : null}
      {state?.message ? <p className="w-full text-xs text-success">{state.message}</p> : null}
    </form>
  )
}
