import { apiGet, apiPost } from '../utils/api.js'

export function fetchDuplicateSuggestions(slug, { objectKey = '', status = 'pending' } = {}) {
  const params = new URLSearchParams()
  if (objectKey) params.set('object_key', objectKey)
  if (status) params.set('status', status)
  const qs = params.toString()
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/duplicates/${qs ? `?${qs}` : ''}`)
}

export function scanDuplicateSuggestions(slug, objectKey = null) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/duplicates/scan/`,
    objectKey ? { object_key: objectKey } : {},
  )
}

export function confirmDuplicateSuggestion(slug, suggestionId, primaryRecordId = null) {
  const body = primaryRecordId ? { primary_record_id: Number(primaryRecordId) } : {}
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/duplicates/${suggestionId}/confirm/`,
    body,
  )
}

export function dismissDuplicateSuggestion(slug, suggestionId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/duplicates/${suggestionId}/dismiss/`,
    {},
  )
}

export function reopenDuplicateSuggestion(slug, suggestionId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/duplicates/${suggestionId}/reopen/`,
    {},
  )
}
