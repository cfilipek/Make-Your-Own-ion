'use client'

import { useEffect, useRef } from 'react'
import { logoutIdle, touchSession } from '@/app/actions/auth'
import { IDLE_TIMEOUT_MS } from '@/lib/session-activity'

const ACTIVITY_KEY = 'mia:last-activity'
const PING_EVERY_MS = 5 * 60 * 1000
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

// Shared across tabs through storage so one active tab keeps the others alive.
function readLastActivity() {
  const v = Number(window.localStorage.getItem(ACTIVITY_KEY))
  return Number.isFinite(v) && v > 0 ? v : Date.now()
}

export function IdleLogout() {
  const lastPing = useRef(Date.now())
  const loggingOut = useRef(false)

  useEffect(() => {
    window.localStorage.setItem(ACTIVITY_KEY, String(Date.now()))

    function markActive() {
      const now = Date.now()
      window.localStorage.setItem(ACTIVITY_KEY, String(now))
      if (now - lastPing.current > PING_EVERY_MS) {
        lastPing.current = now
        void touchSession()
      }
    }

    function check() {
      if (loggingOut.current) return
      if (Date.now() - readLastActivity() > IDLE_TIMEOUT_MS) {
        loggingOut.current = true
        void logoutIdle()
      }
    }

    EVENTS.forEach((e) => window.addEventListener(e, markActive, { passive: true }))
    document.addEventListener('visibilitychange', check)
    const id = window.setInterval(check, 30 * 1000)
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, markActive))
      document.removeEventListener('visibilitychange', check)
      window.clearInterval(id)
    }
  }, [])

  return null
}
