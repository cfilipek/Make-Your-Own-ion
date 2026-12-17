'use client'

import { AlertTriangle, Check, Loader2, RotateCw } from 'lucide-react'
import type { SaveStatus } from '@/hooks/use-autosave'

export function SaveIndicator({
  status,
  error,
  savedAt,
  onRetry,
}: {
  status: SaveStatus
  error: string | null
  savedAt: string | null
  onRetry: () => void
}) {
  if (status === 'error') {
    return (
      <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-1.5 text-sm text-destructive">
        <AlertTriangle className="size-4 shrink-0" aria-hidden />
        <span className="max-w-64 truncate" title={error ?? undefined}>
          Save failed{error ? `: ${error}` : ''}
        </span>
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline">
          <RotateCw className="size-3.5" aria-hidden /> Retry
        </button>
      </div>
    )
  }
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
      {status === 'saving' || status === 'pending' ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden /> Saving...
        </>
      ) : (
        <>
          <Check className="size-4 text-success" aria-hidden /> Saved
          {savedAt ? (
            <span className="hidden text-xs sm:inline">
              {new Date(savedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
            </span>
          ) : null}
        </>
      )}
    </div>
  )
}
