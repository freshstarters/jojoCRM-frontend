import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'

import {
  OFFLINE_QUEUE_MAX_ITEMS,
  clearAllOfflineQueuesForUser,
  dismissOfflineQueueItem,
  enqueueOfflineWrite,
  getOfflineQueueItems,
  isEligibleOfflineWrite,
  replayOfflineQueue,
  resetOfflineQueueForTests,
  retryOfflineQueueItem,
  setOfflineQueueScope,
} from './offlineQueue.js'

class MemoryStorage {
  constructor() {
    this.map = new Map()
  }

  get length() {
    return this.map.size
  }

  key(idx) {
    return [...this.map.keys()][idx] ?? null
  }

  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null
  }

  setItem(k, v) {
    this.map.set(k, String(v))
  }

  removeItem(k) {
    this.map.delete(k)
  }
}

beforeEach(() => {
  globalThis.localStorage = new MemoryStorage()
  resetOfflineQueueForTests()
})

afterEach(() => {
  resetOfflineQueueForTests()
  delete globalThis.localStorage
})

test('eligibility filter allows CRM writes and blocks auth/billing/messaging/files', () => {
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/records/account/', 'POST', { name: 'A' }), true)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/records/contact/12/', 'PATCH', { name: 'B' }), true)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/saved-views/deal/', 'POST', {}), true)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/tags/', 'POST', { name: 'VIP' }), true)

  // Disallowed
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/records/account/', 'GET'), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/login/', 'POST', {}), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/billing/trial/', 'POST', {}), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/sms-wallet/send/', 'POST', {}), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/records/contact/1/send-email/', 'POST', {}), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/records/invoice/1/issue/', 'POST', {}), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/ai/chat/', 'POST', {}), false)
  assert.equal(isEligibleOfflineWrite('/api/v1/workspaces/kora/delete/', 'POST', {}), false)
})

test('queue isolates by workspaceSlug + userId and enforces 50-item cap', () => {
  setOfflineQueueScope({ workspaceSlug: 'ws-a', userId: '1' })
  for (let i = 0; i < OFFLINE_QUEUE_MAX_ITEMS; i += 1) {
    const res = enqueueOfflineWrite({
      method: 'POST',
      path: '/api/v1/workspaces/ws-a/records/account/',
      payload: { name: `Acc ${i}` },
    })
    assert.equal(res.queued, true)
  }
  const overCap = enqueueOfflineWrite({
    method: 'POST',
    path: '/api/v1/workspaces/ws-a/records/account/',
    payload: { name: 'Overflow' },
  })
  assert.equal(overCap.queued, false)
  assert.equal(getOfflineQueueItems('ws-a', '1').length, OFFLINE_QUEUE_MAX_ITEMS)
  assert.equal(getOfflineQueueItems('ws-b', '1').length, 0)
  assert.equal(getOfflineQueueItems('ws-a', '2').length, 0)

  clearAllOfflineQueuesForUser('1')
  assert.equal(getOfflineQueueItems('ws-a', '1').length, 0)
})

test('FIFO replay continues past independent conflicts and supports retry/dismiss', async () => {
  setOfflineQueueScope({ workspaceSlug: 'kora', userId: '7' })
  const first = enqueueOfflineWrite({
    method: 'PATCH',
    path: '/api/v1/workspaces/kora/records/contact/1/',
    payload: { name: 'Good 1' },
  }).item
  const bad = enqueueOfflineWrite({
    method: 'PATCH',
    path: '/api/v1/workspaces/kora/records/contact/2/',
    payload: { email: 'invalid' },
  }).item
  const third = enqueueOfflineWrite({
    method: 'POST',
    path: '/api/v1/workspaces/kora/records/account/',
    payload: { name: 'Good 3' },
  }).item

  const calls = []
  const summary = await replayOfflineQueue({
    workspaceSlug: 'kora',
    userId: '7',
    executeRequest: async (item) => {
      calls.push(item.id)
      if (item.id === bad.id) {
        return { response: { ok: false, status: 400 }, data: { error: 'Invalid email address.' } }
      }
      return { response: { ok: true, status: 200 }, data: { ok: true } }
    },
  })

  assert.deepEqual(calls, [first.id, bad.id, third.id])
  assert.equal(summary.replayed, 2)
  assert.equal(summary.failed, 1)

  const remaining = getOfflineQueueItems('kora', '7')
  assert.equal(remaining.length, 1)
  assert.equal(remaining[0].id, bad.id)
  assert.equal(remaining[0].status, 'failed')
  assert.equal(remaining[0].error, 'Invalid email address.')

  retryOfflineQueueItem(bad.id, 'kora', '7')
  assert.equal(getOfflineQueueItems('kora', '7')[0].status, 'pending')

  dismissOfflineQueueItem(bad.id, 'kora', '7')
  assert.equal(getOfflineQueueItems('kora', '7').length, 0)
})
