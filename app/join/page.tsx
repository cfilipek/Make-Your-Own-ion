import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { JoinForm } from '@/components/auth/auth-forms'
import { getCurrentUser } from '@/lib/auth'

export const metadata: Metadata = { title: 'Join your class' }

export default async function JoinPage() {
  const user = await getCurrentUser()
  if (user) redirect(user.role === 'teacher' ? '/teacher' : '/dashboard')

  return (
    <AuthShell
      title="Join your class"
      subtitle="Enter the code from your teacher, pick a username and password, and you will go straight to your creation studio."
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-accent underline-offset-4 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <JoinForm />
    </AuthShell>
  )
}
