import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'

export function fetchAiAssists(slug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/ai/assists/`)
}

export function runAiAssist(slug, payload) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/ai/assists/run/`, payload)
}

export function confirmAiAssist(slug, runId, payload = {}) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ai/assists/${runId}/confirm/`,
    payload,
  )
}

export function declineAiAssist(slug, runId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ai/assists/${runId}/decline/`,
    {},
  )
}

export function fetchRecordAgentRuns(slug, objectKey, recordId) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/agent-runs/`,
  )
}

export function runPublicSetupAdvisor(payload) {
  return apiPost('/api/v1/catalog/setup-advisor/', payload)
}

export function fetchAiConversations(slug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/ai/conversations/`)
}

export function createAiConversation(slug, payload = {}) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/ai/conversations/`, payload)
}

export function fetchAiConversationDetail(slug, conversationId) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ai/conversations/${conversationId}/`,
  )
}

export function deleteAiConversation(slug, conversationId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ai/conversations/${conversationId}/`,
  )
}

export function updateAiConversationContext(slug, conversationId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ai/conversations/${conversationId}/context/`,
    payload,
  )
}

export function sendAiChatMessage(slug, conversationId, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/ai/conversations/${conversationId}/messages/`,
    payload,
  )
}

export function startAiChat(slug, payload) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/ai/chat/`, payload)
}

export const TICKET_SENTIMENT_OPTIONS = ['Positive', 'Neutral', 'Frustrated', 'Negative']
export const SUBSCRIPTION_RISK_OPTIONS = ['Low', 'Medium', 'High']

export function getLeadScoreBadgeClass(score) {
  const num = Number(score)
  if (!Number.isFinite(num)) return 'badge badge-neutral'
  if (num >= 70) return 'badge badge-success'
  if (num >= 40) return 'badge badge-warn'
  return 'badge badge-neutral'
}

export function getSentimentBadgeClass(sentiment) {
  switch (String(sentiment || '').toLowerCase()) {
    case 'positive':
      return 'badge badge-success'
    case 'frustrated':
      return 'badge badge-warn'
    case 'negative':
      return 'badge badge-danger'
    case 'neutral':
    default:
      return 'badge badge-neutral'
  }
}

export function getCancellationRiskBadgeClass(risk) {
  switch (String(risk || '').toLowerCase()) {
    case 'high':
      return 'badge badge-danger'
    case 'medium':
      return 'badge badge-warn'
    case 'low':
      return 'badge badge-success'
    default:
      return 'badge badge-neutral'
  }
}

export function getAssistStatusBadgeClass(status) {
  switch (status) {
    case 'confirmed':
      return 'badge badge-success'
    case 'pending_confirmation':
      return 'badge badge-warn'
    case 'declined':
      return 'badge badge-neutral'
    case 'failed':
      return 'badge badge-danger'
    default:
      return 'badge badge-info'
  }
}

export function formatAssistTypeLabel(assistType) {
  switch (assistType) {
    case 'record_summary':
      return 'Record summary'
    case 'follow_up_draft':
      return 'Follow-up draft'
    case 'deal_next_step':
      return 'Deal next step'
    case 'ticket_reply_draft':
      return 'Ticket reply draft'
    case 'workspace_question':
      return 'Ask Jojo'
    case 'paste_to_record':
      return 'Paste to record'
    case 'deal_win_probability':
      return 'Win probability'
    case 'lead_score':
      return 'Lead score'
    case 'duplicate_suggestions':
      return 'Duplicate suggestions'
    case 'ticket_priority_sentiment':
      return 'Priority & sentiment'
    case 'subscription_cancellation_risk':
      return 'Cancellation risk'
    case 'campaign_message_draft':
      return 'Campaign draft'
    case 'contract_summary':
      return 'Contract summary'
    case 'workspace_setup_advisor':
      return 'Workspace setup advisor'
    default:
      return String(assistType || '').replace(/_/g, ' ')
  }
}
