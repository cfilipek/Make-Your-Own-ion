'use client'

import { Copy, ExternalLink, Globe } from 'lucide-react'
import { toast } from 'sonner'
import { setPublicShare } from '@/app/actions/teacher'
import { ConfirmSubmit } from '@/components/confirm-submit'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function PublicShareCard({
  gameId,
  token,
  consent,
  isDemo,
  available,
}: {
  gameId: string
  token: string | null
  consent: boolean
  isDemo: boolean
  available: boolean
}) {
  const path = token ? `/share/${token}` : null
  const canCreate = available && (consent || isDemo)

  return (
    <section id="public-share" aria-labelledby="public-share-title" className="flex flex-col gap-4 rounded-2xl border border-accent/40 bg-accent/5 p-6">
      <div className="flex items-center gap-2">
        <Globe className="size-5 text-accent" aria-hidden />
        <h2 id="public-share-title" className="font-pixel text-xl">
          Share with Maker staff
        </h2>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">
        A public link lets anyone with it play the published game without a class account. Public players see the game
        title and band, never the student&apos;s name or username, and cannot leave feedback.
      </p>

      {!isDemo ? (
        <p className="text-sm">
          Student permission:{' '}
          {consent ? <strong className="text-success">Given</strong> : <strong className="text-muted-foreground">Not given</strong>}
        </p>
      ) : null}

      {path ? (
        <div className="flex flex-wrap items-center gap-2">
          <code className="max-w-full truncate rounded-lg bg-background px-3 py-2 font-mono text-sm">{path}</code>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard
                .writeText(`${window.location.origin}${path}`)
                .then(() => toast.success('Public link copied'))
                .catch(() => toast.error('Could not copy. Select the link and copy it manually.'))
            }
            className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}
          >
            <Copy className="size-4" aria-hidden /> Copy link
          </button>
          <a href={path} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: 'outline' }), 'h-9 px-3')}>
            <ExternalLink className="size-4" aria-hidden /> Open
          </a>
          <form action={setPublicShare}>
            <input type="hidden" name="gameId" value={gameId} />
            <input type="hidden" name="value" value="false" />
            <ConfirmSubmit message="Turn off the public link? Anyone using it will lose access." className={cn(buttonVariants({ variant: 'destructive' }), 'h-9 px-3')}>
              Turn off link
            </ConfirmSubmit>
          </form>
        </div>
      ) : canCreate ? (
        <form action={setPublicShare}>
          <input type="hidden" name="gameId" value={gameId} />
          <input type="hidden" name="value" value="true" />
          <button type="submit" className={cn(buttonVariants({ size: 'lg' }), 'h-10 px-4')}>
            <Globe className="size-4" aria-hidden /> Create public link
          </button>
        </form>
      ) : (
        <p className="text-sm text-muted-foreground">
          {!available
            ? 'The game must be published and visible before it can be shared.'
            : 'The student has not given permission yet. They can turn it on in Step 5 (Publish) of their studio.'}
        </p>
      )}
    </section>
  )
}
