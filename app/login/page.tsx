import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { LoginForm } from '@/components/auth/auth-forms'
import { getCurrentUser } from '@/lib/auth'

export const metadata: Metadata = { title: 'Log in' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string }>
}) {
  const user = await getCurrentUser()
  if (user) redirect(user.role === 'teacher' ? '/teacher' : '/dashboard')
  const { next, expired } = await searchParams

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in with your username to pick up right where you left off. Forgot your password? Ask your teacher to reset it."
      footer={
        <>
          New here?{' '}
          <Link href="/join" className="font-medium text-accent underline-offset-4 hover:underline">
            Join with a class code
          </Link>
        </>
      }
    >
      {expired ? (
        <p role="status" className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-3 text-sm leading-relaxed">
          You were logged out after 30 minutes without activity, or because the browser was closed. Your work was saved.
          Log in again to keep going.
        </p>
      ) : null}
      <LoginForm next={next} />
    </AuthShell>
  )
}
