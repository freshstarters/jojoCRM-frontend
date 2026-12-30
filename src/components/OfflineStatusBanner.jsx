import { useEffect, useState } from 'react'
import { flushOfflineQueue } from '../utils/api.js'
import {
  dismissOfflineQueueItem,
  getOfflineSnapshot,
  markAllFailedItemsPending,
  retryOfflineQueueItem,
  setConnectivityState,
  setOfflineQueueScope,
  subscribeOfflineState,
} from '../utils/offlineQueue.js'
import { Button } from './Button.jsx'
import { LoadingSpinner } from './LoadingSpinner.jsx'

export function OfflineStatusBanner({
  workspaceSlug = '',
  userId = '',
  onSessionExpired,
  onUnpaid,
  onSynced,
}) {
  const [snap, setSnap] = useState(() => getOfflineSnapshot())
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    setOfflineQueueScope({ workspaceSlug, userId })
    const syncSnap = () => setSnap(getOfflineSnapshot())
    syncSnap()
    const unsubscribe = subscribeOfflineState(setSnap)

    function handleOffline() {
      setConnectivityState('offline')
    }

    function handleOnline() {
      setConnectivityState('reconnecting')
      void flushOfflineQueue({
        workspaceSlug,
        userId,
        onSessionExpired,
        onUnpaid,
        onComplete: (summary) => {
          onSynced?.(summary)
        },
      })
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)

    // If the app booted online with leftover pending items for this scope, replay automatically.
    if (
      typeof navigator !== 'undefined' &&
      navigator.onLine !== false &&
      getOfflineSnapshot().pendingCount > 0
    ) {
      handleOnline()
    }

    return () => {
      unsubscribe()
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [workspaceSlug, userId, onSessionExpired, onUnpaid, onSynced])

  const shouldRender =
    snap.isOffline || snap.isReconnecting || snap.pendingCount > 0 || snap.failedCount > 0
  if (!shouldRender) {
    return null
  }

  async function handleRetryOne(itemId) {
    retryOfflineQueueItem(itemId, workspaceSlug, userId)
    await flushOfflineQueue({
      workspaceSlug,
      userId,
      onSessionExpired,
      onUnpaid,
      onComplete: (summary) => onSynced?.(summary),
    })
  }

  async function handleRetryAll() {
    markAllFailedItemsPending(workspaceSlug, userId)
    await flushOfflineQueue({
      workspaceSlug,
      userId,
      onSessionExpired,
      onUnpaid,
      onComplete: (summary) => onSynced?.(summary),
    })
  }

  const hasErrors = snap.failedCount > 0 && !snap.isOffline && !snap.isReconnecting

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="offline-status-banner"
      className="mb-3 rounded-xl border crm-border crm-card px-4 py-2.5 text-xs space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {snap.isOffline ? (
            <span className="badge badge-warn">Offline</span>
          ) : snap.isReconnecting ? (
            <span className="badge badge-info inline-flex items-center gap-1.5">
              <LoadingSpinner size="sm" />
              Reconnecting
            </span>
          ) : (
            <span className="badge badge-danger">Sync conflicts</span>
          )}

          <span className="font-medium text-main">
            {snap.isOffline
              ? snap.pendingCount > 0
                ? `You are offline. ${snap.pendingCount} change(s) saved offline and will sync when reconnected.`
                : 'You are offline. Eligible CRM changes will be queued locally and synced automatically.'
              : snap.isReconnecting
                ? snap.pendingCount > 0
                  ? `Syncing ${snap.pendingCount} queued change(s) and refreshing workspace state...`
                  : 'Reconnecting and refreshing workspace state...'
                : `${snap.failedCount} queued change(s) could not sync automatically.`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {snap.failedCount > 0 ? (
            <>
              <Button
                type="button"
                variant="secondary"
                className="px-2.5 py-1 text-[11px]"
                onClick={() => setExpanded((prev) => !prev)}
              >
                {expanded ? 'Hide details' : 'View conflicts'}
              </Button>
              {hasErrors ? (
                <Button
                  type="button"
                  variant="primary"
                  className="px-2.5 py-1 text-[11px]"
                  onClick={handleRetryAll}
                >
                  Retry all
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      {expanded && snap.failedItems.length > 0 ? (
        <div className="border-t crm-border pt-2 space-y-1.5">
          {snap.failedItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg crm-subtle px-3 py-2"
            >
              <div className="min-w-0">
                <div className="font-medium text-main truncate">{item.label}</div>
                <div className="text-[11px] text-sub">
                  {item.error || 'Sync failed.'}
                  {item.statusCode ? ` (HTTP ${item.statusCode})` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="secondary"
                  className="px-2 py-1 text-[11px]"
                  onClick={() => handleRetryOne(item.id)}
                >
                  Retry
                </Button>
                <button
                  type="button"
                  onClick={() => dismissOfflineQueueItem(item.id, workspaceSlug, userId)}
                  className="text-[11px] font-medium text-rose-600 hover:underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
