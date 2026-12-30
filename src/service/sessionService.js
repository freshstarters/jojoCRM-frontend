import { apiDelete, apiGet, apiPost } from '../utils/api.js'

export function fetchActiveSessions() {
  return apiGet('/api/v1/account/sessions/')
}

export function signOutOtherSessions() {
  return apiPost('/api/v1/account/sessions/sign-out-others/', {})
}

export function revokeUserSession(sessionId) {
  return apiDelete(`/api/v1/account/sessions/${sessionId}/`)
}
