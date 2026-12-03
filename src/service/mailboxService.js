import { apiGet, apiPatch, apiPost } from '../utils/api.js'

export function fetchMailboxStatus() {
  return apiGet('/api/v1/mailbox/')
}

export function getMailboxConnectUrl(provider, mode = 'send_only') {
  const params = new URLSearchParams()
  if (mode) {
    params.set('mode', mode)
  }
  return `/api/v1/mailbox/${encodeURIComponent(provider)}/start/?${params.toString()}`
}

export function disconnectMailbox() {
  return apiPost('/api/v1/mailbox/disconnect/', {})
}

export function updateMailboxMode(mode) {
  return apiPatch('/api/v1/mailbox/mode/', { mode })
}

export function syncMailboxNow({ background = false } = {}) {
  return apiPost('/api/v1/mailbox/sync/', { background: Boolean(background) })
}

export function sendRecordEmail(workspaceSlug, objectKey, recordId, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/${encodeURIComponent(recordId)}/send-email/`,
    payload,
  )
}
