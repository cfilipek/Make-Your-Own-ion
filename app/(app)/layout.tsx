import { AppHeader } from '@/components/app-header'
import { requireUser } from '@/lib/auth'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader user={user} />
      <div className="flex-1">{children}</div>
    </div>
  )
}
