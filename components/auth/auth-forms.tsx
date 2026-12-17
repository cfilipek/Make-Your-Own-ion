'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { Loader2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { joinClass, login, setupTeacher, type FormState } from '@/app/actions/auth'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'

function Field({
  id,
  label,
  hint,
  ...props
}: { id: string; label: string; hint?: string } & React.ComponentProps<'input'>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <Input id={id} name={id} className="h-11 text-base" aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint ? (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function SubmitButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(buttonVariants({ size: 'lg' }), 'h-12 w-full text-base font-semibold')}
    >
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {pending ? 'Working...' : children}
    </button>
  )
}

function ErrorBox({ state }: { state: FormState }) {
  if (!state?.error) return null
  return (
    <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {state.error}
    </p>
  )
}

export function JoinForm() {
  const [state, action] = useActionState(joinClass, undefined)
  return (
    <form action={action} className="flex flex-col gap-5">
      <Field
        id="code"
        label="Class join code"
        placeholder="e.g. K7Q2MX"
        autoComplete="off"
        autoCapitalize="characters"
        required
        maxLength={10}
        className="h-11 font-pixel text-lg uppercase tracking-widest"
        hint="Your teacher will give you this code."
      />
      <Field id="displayName" label="Display name" placeholder="The name classmates see" maxLength={40} required hint="Use your first name or the alias your teacher gave you." />
      <Field id="username" label="Username" placeholder="lowercase, no spaces" autoComplete="username" maxLength={24} required hint="3-24 letters, numbers or underscores. You will log in with this." />
      <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required hint="At least 8 characters. No email needed." />
      <ErrorBox state={state} />
      <SubmitButton>Join class</SubmitButton>
    </form>
  )
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(login, undefined)
  return (
    <form action={action} className="flex flex-col gap-5">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="username" label="Username" autoComplete="username" maxLength={24} required />
      <Field id="password" label="Password" type="password" autoComplete="current-password" maxLength={72} required />
      <ErrorBox state={state} />
      <SubmitButton>Log in</SubmitButton>
    </form>
  )
}

export function SetupForm() {
  const [state, action] = useActionState(setupTeacher, undefined)
  return (
    <form action={action} className="flex flex-col gap-5">
      <Field id="token" label="Setup token" type="password" autoComplete="off" required hint="The TEACHER_SETUP_TOKEN value configured on the server." />
      <Field id="displayName" label="Display name" placeholder="e.g. Ms. Rivera" maxLength={40} required />
      <Field id="username" label="Teacher username" autoComplete="username" maxLength={24} required />
      <Field id="password" label="Password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required hint="At least 12 characters." />
      <ErrorBox state={state} />
      <SubmitButton>Create teacher account</SubmitButton>
    </form>
  )
}
