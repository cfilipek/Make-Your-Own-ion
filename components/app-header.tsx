import Link from 'next/link'
import { LogOut } from 'lucide-react'
import { Wordmark } from '@/components/brand'
import { NavLinks } from '@/components/nav-links'
import { logout } from '@/app/actions/auth'
import type { AppUser } from '@/lib/auth'

export function AppHeader({ user }: { user: AppUser }) {
  const links =
    user.role === 'teacher'
      ? [
          { href: '/teacher', label: 'Teacher' },
          { href: '/arcade', label: 'Maker Arcade' },
        ]
      : [
          { href: '/dashboard', label: 'Home' },
          { href: '/studio', label: 'My Studio' },
          { href: '/arcade', label: 'Maker Arcade' },
          { href: '/feedback', label: 'My Feedback' },
        ]

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
        <div className="flex items-center gap-8">
          <Wordmark href={user.role === 'teacher' ? '/teacher' : '/dashboard'} />
          <NavLinks links={links} />
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden flex-col items-end leading-tight sm:flex">
            <span className="text-sm font-medium">{user.displayName}</span>
            <span className="text-xs text-muted-foreground">
              {user.role === 'teacher' ? 'Teacher' : `Band ${user.band ?? '-'}`} · @{user.username}
            </span>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </div>
      <nav aria-label="Mobile" className="flex gap-1 overflow-x-auto border-t border-border px-4 py-2 md:hidden">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
