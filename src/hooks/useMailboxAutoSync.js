import { useEffect, useRef } from 'react'
import { syncMailboxNow } from '../service/mailboxService.js'

const AUTO_SYNC_INTERVAL_MS = 150000

export function useMailboxAutoSync({
  enabled = false,
  onSynced,
  onNeedsReconnect,
  onSessionExpired,
}) {
  const runningRef = useRef(false)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return undefined
    }

    async function runBackgroundSync() {
      if (runningRef.current) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return

      runningRef.current = true
      try {
        const { response, data } = await syncMailboxNow({ background: true })
        if (!response.ok) {
          if (response.status === 401) {
            if (String(data?.error || '').toLowerCase().includes('reconnect')) {
              onNeedsReconnect?.(data)
            } else {
              onSessionExpired?.(data?.error || data?.detail)
            }
          }
          return
        }
        if (Number(data?.synced_count || 0) > 0) {
          onSynced?.(data)
        }
      } catch {
        // Silent background retry on next interval
      } finally {
        runningRef.current = false
      }
    }

    const initialTimer = window.setTimeout(runBackgroundSync, 4000)
    const intervalId = window.setInterval(runBackgroundSync, AUTO_SYNC_INTERVAL_MS)

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        runBackgroundSync()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearTimeout(initialTimer)
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [enabled, onSynced, onNeedsReconnect, onSessionExpired])
}
