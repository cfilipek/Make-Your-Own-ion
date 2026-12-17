import { Wordmark } from '@/components/brand'

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-12">
      <Wordmark className="text-2xl" />
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-xl shadow-primary/5">
        <div className="mb-6 flex flex-col gap-2">
          <h1 className="font-pixel text-3xl text-balance">{title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{subtitle}</p>
        </div>
        {children}
      </div>
      {footer ? <div className="text-sm text-muted-foreground">{footer}</div> : null}
    </main>
  )
}
