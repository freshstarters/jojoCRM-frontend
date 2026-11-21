import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'
import { getStageBadgeClass, getStageColor } from './crmService.js'

export const DEFAULT_TICKET_STATUSES = [
  { id: 'new', name: 'New', position: 1, tone: 'info', is_closed: false },
  { id: 'open', name: 'Open', position: 2, tone: 'warn', is_closed: false },
  { id: 'pending', name: 'Pending', position: 3, tone: 'neutral', is_closed: false },
  { id: 'resolved', name: 'Resolved', position: 4, tone: 'success', is_closed: true },
  { id: 'closed', name: 'Closed', position: 5, tone: 'neutral', is_closed: true },
]

export const TICKET_STATUS_TONE_FALLBACK = {
  new: 'info',
  open: 'warn',
  pending: 'neutral',
  resolved: 'success',
  closed: 'neutral',
}

export function getTicketStatusBadgeClass(tone, statusName = '') {
  const resolvedTone =
    tone ||
    TICKET_STATUS_TONE_FALLBACK[String(statusName || '').trim().toLowerCase()] ||
    'neutral'
  return getStageBadgeClass(resolvedTone, statusName)
}

export function getTicketStatusColor(tone, statusName = '') {
  const resolvedTone =
    tone ||
    TICKET_STATUS_TONE_FALLBACK[String(statusName || '').trim().toLowerCase()] ||
    'neutral'
  return getStageColor(resolvedTone, statusName)
}

export function normalizeTicketStatuses(rawStatuses) {
  if (!Array.isArray(rawStatuses) || rawStatuses.length === 0) {
    return DEFAULT_TICKET_STATUSES
  }
  return rawStatuses.map((item, idx) => {
    if (typeof item === 'string') {
      const lower = item.trim().toLowerCase()
      return {
        id: lower || String(idx + 1),
        name: item,
        position: idx + 1,
        tone: TICKET_STATUS_TONE_FALLBACK[lower] || 'neutral',
        is_closed: lower === 'resolved' || lower === 'closed',
      }
    }
    return {
      id: item.id,
      name: item.name,
      position: item.position ?? idx + 1,
      tone:
        item.tone ||
        TICKET_STATUS_TONE_FALLBACK[String(item.name || '').trim().toLowerCase()] ||
        'neutral',
      is_closed: Boolean(item.is_closed),
    }
  })
}

export function fetchWorkspaceTicketStatuses(slug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'ticketStatuses',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/ticket-statuses/`),
    { force },
  )
}

export function createTicketStatus(slug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ticket-statuses/`,
    payload,
  )
}

export function updateTicketStatus(slug, statusId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ticket-statuses/${statusId}/`,
    payload,
  )
}

export function reorderTicketStatuses(slug, statusIds) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ticket-statuses/reorder/`,
    { status_ids: statusIds },
  )
}

export function removeTicketStatus(slug, statusId, replacementStatusId = null) {
  const path = `/api/v1/workspaces/${encodeURIComponent(slug)}/ticket-statuses/${statusId}/`
  return replacementStatusId
    ? apiDelete(path, { replacement_status_id: Number(replacementStatusId) })
    : apiDelete(path)
}
