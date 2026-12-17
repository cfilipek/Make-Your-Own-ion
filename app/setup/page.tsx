import type { Metadata } from 'next'
import { AuthShell } from '@/components/auth/auth-shell'
import { SetupForm } from '@/components/auth/auth-forms'

export const metadata: Metadata = { title: 'Teacher setup' }

export default function SetupPage() {
  const enabled = Boolean(process.env.TEACHER_SETUP_TOKEN && process.env.TEACHER_SETUP_TOKEN.length >= 16)
  return (
    <AuthShell
      title="Teacher setup"
      subtitle="Create a teacher account using the private setup token stored on the server. Three class codes (Bands C, E and F) are created for you automatically."
    >
      {enabled ? (
        <SetupForm />
      ) : (
        <p className="rounded-lg border border-border bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          Teacher setup is turned off. Add a <code className="font-mono text-foreground">TEACHER_SETUP_TOKEN</code>{' '}
          environment variable (16+ random characters) to enable it, then remove it after your account is created.
        </p>
      )}
    </AuthShell>
  )
}
