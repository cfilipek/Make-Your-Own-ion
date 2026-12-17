'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error'
type Result = { ok: true; savedAt: string } | { ok: false; error: string }

// Debounced autosave. Only one save is in flight at a time; edits made during
// a save trigger a follow-up save. Failed saves keep the local state intact
// and retry automatically with backoff.
export function useAutosave<T>(value: T, save: (v: T) => Promise<Result>, delay = 900) {
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<string | null>(null)

  const serialized = JSON.stringify(value)
  const lastSaved = useRef(serialized)
  const latest = useRef({ value, serialized })
  const saveRef = useRef(save)
  const inFlight = useRef<Promise<void> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const failures = useRef(0)

  useEffect(() => {
    latest.current = { value, serialized }
    saveRef.current = save
  })

  const run = useCallback(async (): Promise<void> => {
    if (inFlight.current) {
      await inFlight.current
      if (latest.current.serialized !== lastSaved.current) return run()
      return
    }
    const snap = latest.current
    if (snap.serialized === lastSaved.current) {
      setStatus('saved')
      return
    }
    setStatus('saving')
    const job = (async () => {
      let res: Result
      try {
        res = await saveRef.current(snap.value)
      } catch {
        res = { ok: false, error: 'Could not reach the server. Your changes are not saved yet.' }
      }
      if (res.ok) {
        failures.current = 0
        lastSaved.current = snap.serialized
        setSavedAt(res.savedAt)
        setError(null)
        setStatus(latest.current.serialized === snap.serialized ? 'saved' : 'pending')
      } else {
        failures.current += 1
        setError(res.error)
        setStatus('error')
        if (retryTimer.current) clearTimeout(retryTimer.current)
        const wait = Math.min(30000, 3000 * 2 ** (failures.current - 1))
        retryTimer.current = setTimeout(() => void run(), wait)
      }
    })()
    inFlight.current = job
    await job
    inFlight.current = null
    if (latest.current.serialized !== lastSaved.current && failures.current === 0) return run()
  }, [])

  useEffect(() => {
    if (serialized === lastSaved.current) return
    setStatus((s) => (s === 'error' || s === 'saving' ? s : 'pending'))
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void run(), delay)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [serialized, delay, run])

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (latest.current.serialized !== lastSaved.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      if (retryTimer.current) clearTimeout(retryTimer.current)
    }
  }, [])

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current)
    failures.current = 0
    await run()
    return latest.current.serialized === lastSaved.current
  }, [run])

  return { status, error, savedAt, flush }
}
