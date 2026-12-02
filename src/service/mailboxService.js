import { apiGet, apiPost } from '../utils/api.js'

export function fetchMailboxStatus() {
  return apiGet('/api/v1/mailbox/')
}

export function getMailboxConnectUrl(provider) {
  return `/api/v1/mailbox/${encodeURIComponent(provider)}/start/`
}

export function disconnectMailbox() {
  return apiPost('/api/v1/mailbox/disconnect/', {})
}

export function sendRecordEmail(workspaceSlug, objectKey, recordId, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/${encodeURIComponent(recordId)}/send-email/`,
    payload,
  )
}
