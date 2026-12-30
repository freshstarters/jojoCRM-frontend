/**
 * Workspace- and user-scoped offline write queue and connectivity tracker (S8.4).
 *
 * - Scoped in localStorage by both workspaceSlug and userId.
 * - Capped at 50 pending writes per scope.
 * - Purged on logout, workspace delete, or 401 session expiry.
 * - Replays FIFO on reconnect, continuing past independent errors and surfacing
 *   conflicts for explicit per-item Retry or Dismiss.
 */

export const OFFLINE_QUEUE_MAX_ITEMS = 50
const QUEUE_KEY_PREFIX = 'jojocrm:offline-queue:'

let activeScope = { workspaceSlug: '', userId: '' }
let connectivityState =
  typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'online'
let replaying = false
let replayPromise = null

const listeners = new Set()

function getStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage
    }
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage
    }
  } catch {
    return null
  }
  return null
}

function getStorageKey(workspaceSlug = activeScope.workspaceSlug, userId = activeScope.userId) {
  const slug = String(workspaceSlug || '').trim()
  const uid = String(userId || '').trim()
  if (!slug || !uid) return ''
  return `${QUEUE_KEY_PREFIX}${encodeURIComponent(slug)}:${encodeURIComponent(uid)}`
}

function readItems(key) {
  const storage = getStorage()
  if (!storage || !key) return []
  try {
    const raw = storage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeItems(key, items) {
  const storage = getStorage()
  if (!storage || !key) return
  try {
    if (!items.length) {
      storage.removeItem(key)
    } else {
      storage.setItem(key, JSON.stringify(items))
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function emitState() {
  const snapshot = getOfflineSnapshot()
  for (const listener of listeners) {
    try {
      listener(snapshot)
    } catch {
      // Never break caller on listener errors
    }
  }
}

export function subscribeOfflineState(listener) {
  if (typeof listener !== 'function') return () => {}
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function setOfflineQueueScope({ workspaceSlug = '', userId = '' } = {}) {
  const nextSlug = String(workspaceSlug || '').trim()
  const nextUid = String(userId || '').trim()
  if (nextSlug === activeScope.workspaceSlug && nextUid === activeScope.userId) {
    return
  }
  activeScope = { workspaceSlug: nextSlug, userId: nextUid }
  emitState()
}

export function getOfflineQueueScope() {
  return { ...activeScope }
}

export function getConnectivityState() {
  return connectivityState
}

export function setConnectivityState(nextState) {
  const normalized =
    nextState === 'offline' || nextState === 'reconnecting' ? nextState : 'online'
  if (connectivityState === normalized) return
  connectivityState = normalized
  emitState()
}

export function getOfflineQueueItems(
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
) {
  return readItems(getStorageKey(workspaceSlug, userId))
}

export function getOfflineSnapshot() {
  const items = getOfflineQueueItems()
  const pendingItems = items.filter((item) => item.status === 'pending')
  const failedItems = items.filter((item) => item.status === 'failed')
  return {
    connectivity: connectivityState,
    isOffline: connectivityState === 'offline',
    isReconnecting: connectivityState === 'reconnecting' || replaying,
    replaying,
    pendingCount: pendingItems.length,
    failedCount: failedItems.length,
    items,
    pendingItems,
    failedItems,
  }
}

export function extractWorkspaceSlugFromPath(path) {
  const cleanPath = String(path || '').split('?')[0]
  const match = cleanPath.match(/^\/api\/v1\/workspaces\/([^/]+)(\/.*)?$/)
  if (!match) return ''
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

const EXCLUDED_SUBPATH_PREFIXES = [
  '/billing/',
  '/sms-wallet/',
  '/whatsapp/',
  '/ai/',
  '/scripts/',
  '/export/',
  '/delete',
  '/roles/',
  '/members/',
  '/invites/',
  '/packs/',
  '/custom-tables/',
  '/privacy/',
]

const EXCLUDED_SUBPATH_FRAGMENTS = [
  '/send-email',
  '/send-sms',
  '/send-whatsapp',
  '/send/',
  '/issue/',
  '/void/',
  '/run/',
  '/run-scheduled',
  '/run-due',
  '/convert',
  '/files/',
  '/audio',
  '/logo',
  '/avatar',
  '/import',
  '/verify',
]

export function isEligibleOfflineWrite(path, method, payload) {
  const upperMethod = String(method || '').toUpperCase()
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(upperMethod)) {
    return false
  }
  // Never queue binary / FormData payloads in localStorage.
  if (typeof FormData !== 'undefined' && payload instanceof FormData) {
    return false
  }

  const cleanPath = String(path || '').split('?')[0]
  if (!cleanPath.startsWith('/api/v1/workspaces/')) {
    return false
  }
  const match = cleanPath.match(/^\/api\/v1\/workspaces\/([^/]+)(\/.*)?$/)
  if (!match) return false
  const subPath = match[2] || '/'
  if (subPath === '/' || subPath === '') return false

  if (EXCLUDED_SUBPATH_PREFIXES.some((prefix) => subPath.startsWith(prefix))) {
    return false
  }
  if (EXCLUDED_SUBPATH_FRAGMENTS.some((fragment) => subPath.includes(fragment))) {
    return false
  }

  // Allow JSON writes to CRM records, activities, tags, layouts, saved views, notifications.
  return (
    subPath.startsWith('/records/') ||
    subPath.startsWith('/tags/') ||
    subPath.startsWith('/layouts/') ||
    subPath.startsWith('/saved-views/') ||
    subPath.startsWith('/notifications/') ||
    subPath.startsWith('/warehouses/') ||
    subPath.startsWith('/inventory/') ||
    subPath.startsWith('/customer-subscriptions/')
  )
}

function makeItemLabel(method, path) {
  const cleanPath = String(path || '').split('?')[0]
  const recMatch = cleanPath.match(/\/records\/([^/]+)(?:\/(\d+))?/)
  if (recMatch) {
    const objLabel = recMatch[1].replace(/_/g, ' ')
    const verb =
      method === 'POST'
        ? 'Create'
        : method === 'DELETE'
          ? 'Delete'
          : 'Update'
    return `${verb} ${objLabel}${recMatch[2] ? ` #${recMatch[2]}` : ''}`
  }
  if (cleanPath.includes('/saved-views/')) return `${method} saved view`
  if (cleanPath.includes('/layouts/')) return 'Update layout'
  if (cleanPath.includes('/tags/')) return `${method} tag`
  if (cleanPath.includes('/notifications/')) return 'Update notifications'
  return `${method} workspace change`
}

export function enqueueOfflineWrite({
  method,
  path,
  payload,
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
}) {
  const slug = String(workspaceSlug || extractWorkspaceSlugFromPath(path) || '').trim()
  const uid = String(userId || activeScope.userId || '').trim()
  const key = getStorageKey(slug, uid)
  if (!key) {
    return { queued: false, error: 'Offline queue scope is not active.' }
  }

  const items = readItems(key)
  if (items.length >= OFFLINE_QUEUE_MAX_ITEMS) {
    return {
      queued: false,
      error: `Offline queue limit (${OFFLINE_QUEUE_MAX_ITEMS}) reached. Reconnect to sync pending changes.`,
    }
  }

  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `oq-${Date.now()}-${Math.random().toString(36).slice(2)}`

  const entry = {
    id,
    workspaceSlug: slug,
    userId: uid,
    method: String(method).toUpperCase(),
    path: String(path),
    payload: payload === undefined ? null : payload,
    label: makeItemLabel(String(method).toUpperCase(), path),
    status: 'pending',
    error: '',
    statusCode: null,
    createdAt: new Date().toISOString(),
  }

  items.push(entry)
  writeItems(key, items)
  emitState()
  return { queued: true, item: entry }
}

export function dismissOfflineQueueItem(
  itemId,
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
) {
  const key = getStorageKey(workspaceSlug, userId)
  if (!key) return
  const next = readItems(key).filter((item) => item.id !== itemId)
  writeItems(key, next)
  emitState()
}

export function retryOfflineQueueItem(
  itemId,
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
) {
  const key = getStorageKey(workspaceSlug, userId)
  if (!key) return
  const next = readItems(key).map((item) =>
    item.id === itemId ? { ...item, status: 'pending', error: '', statusCode: null } : item,
  )
  writeItems(key, next)
  emitState()
}

export function markAllFailedItemsPending(
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
) {
  const key = getStorageKey(workspaceSlug, userId)
  if (!key) return
  const next = readItems(key).map((item) =>
    item.status === 'failed' ? { ...item, status: 'pending', error: '', statusCode: null } : item,
  )
  writeItems(key, next)
  emitState()
}

export function clearOfflineQueue(
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
) {
  const key = getStorageKey(workspaceSlug, userId)
  if (!key) return
  writeItems(key, [])
  emitState()
}

export function clearAllOfflineQueuesForUser(userId = activeScope.userId) {
  const storage = getStorage()
  if (!storage) return
  const suffix = userId ? `:${encodeURIComponent(String(userId))}` : ''
  const toDelete = []
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i)
    if (!k || !k.startsWith(QUEUE_KEY_PREFIX)) continue
    if (!suffix || k.endsWith(suffix)) {
      toDelete.push(k)
    }
  }
  for (const k of toDelete) {
    storage.removeItem(k)
  }
  emitState()
}

export async function replayOfflineQueue({
  workspaceSlug = activeScope.workspaceSlug,
  userId = activeScope.userId,
  executeRequest,
  onSuccess,
  onSessionExpired,
  onUnpaid,
  onComplete,
} = {}) {
  if (replayPromise) {
    return replayPromise
  }
  const key = getStorageKey(workspaceSlug, userId)
  if (!key || typeof executeRequest !== 'function') {
    return { replayed: 0, failed: 0, aborted: false }
  }

  replayPromise = (async () => {
    replaying = true
    setConnectivityState('reconnecting')
    emitState()

    let replayed = 0
    let failed = 0
    let aborted = false

    const snapshotItems = readItems(key)
    const pendingList = snapshotItems.filter((item) => item.status === 'pending')

    for (const target of pendingList) {
      try {
        const { response, data } = await executeRequest(target)
        const current = readItems(key)

        if (response.status === 401) {
          clearAllOfflineQueuesForUser(userId)
          aborted = true
          onSessionExpired?.(data?.error || data?.detail)
          break
        }

        if (response.status === 402 && data?.code === 'workspace_unpaid') {
          const updated = current.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  status: 'failed',
                  statusCode: 402,
                  error: data?.error || 'Workspace is unpaid (read-only).',
                }
              : item,
          )
          writeItems(key, updated)
          failed += 1
          onUnpaid?.(data)
          continue
        }

        if (response.ok) {
          const updated = current.filter((item) => item.id !== target.id)
          writeItems(key, updated)
          replayed += 1
          onSuccess?.(target, data)
        } else {
          const errMsg =
            data?.error || data?.detail || `Request failed (${response.status}).`
          const updated = current.map((item) =>
            item.id === target.id
              ? {
                  ...item,
                  status: 'failed',
                  statusCode: response.status,
                  error: errMsg,
                }
              : item,
          )
          writeItems(key, updated)
          failed += 1
        }
      } catch {
        // Network still unavailable — leave remaining items pending and stop replay.
        setConnectivityState('offline')
        aborted = true
        break
      }
    }

    replaying = false
    if (!aborted) {
      setConnectivityState('online')
      onComplete?.({ replayed, failed })
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('jojocrm:reconnected', {
            detail: { workspaceSlug, replayed, failed },
          }),
        )
      }
    }
    emitState()
    return { replayed, failed, aborted }
  })().finally(() => {
    replayPromise = null
  })

  return replayPromise
}

export function resetOfflineQueueForTests() {
  activeScope = { workspaceSlug: '', userId: '' }
  connectivityState = 'online'
  replaying = false
  replayPromise = null
  listeners.clear()
}
