import { apiGet, apiPatch, apiPost } from '../utils/api.js'

export const LEAD_WINDOW_OPTIONS = [
  { value: '7', label: '7 days before' },
  { value: '14', label: '14 days before' },
  { value: '30', label: '30 days before' },
]

export const SUBSCRIPTION_WINDOW_OPTIONS = [
  { value: '0', label: 'On or past billing date' },
  { value: '7', label: '7 days ahead' },
  { value: '14', label: '14 days ahead' },
  { value: '30', label: '30 days ahead' },
]

export function fetchNotificationCenter(slug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/`)
}

export function markNotificationRead(slug, notificationId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/${notificationId}/read/`,
    {}
  )
}

export function markAllNotificationsRead(slug) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/read-all/`, {})
}

export function dismissNotification(slug, notificationId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/${notificationId}/dismiss/`,
    {}
  )
}

export function acknowledgeReminder(slug, { reminder_id, due_date = '', action = 'dismiss', snooze_days = 1 }) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/reminders/ack/`,
    {
      reminder_id,
      due_date,
      action,
      snooze_days,
    }
  )
}

export function fetchNotificationPreferences(slug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/preferences/`)
}

export function updateNotificationPreferences(slug, payload) {
  return apiPatch(`/api/v1/workspaces/${encodeURIComponent(slug)}/notifications/preferences/`, payload)
}
