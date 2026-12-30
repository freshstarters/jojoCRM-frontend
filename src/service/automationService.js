import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'

export const TRIGGER_OPTIONS = [
  { value: 'record_created', label: 'Record created' },
  { value: 'record_updated', label: 'Record updated' },
  { value: 'field_changed', label: 'Field changed' },
  { value: 'date_offset', label: 'Date-field offset' },
  { value: 'low_stock', label: 'Low-stock reorder threshold' },
  { value: 'daily_schedule', label: 'Daily schedule' },
]

export const CONDITION_OPERATOR_OPTIONS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Does not equal' },
  { value: 'contains', label: 'Contains' },
  { value: 'not_contains', label: 'Does not contain' },
  { value: 'starts_with', label: 'Starts with' },
  { value: 'ends_with', label: 'Ends with' },
  { value: 'greater_than', label: 'Greater than' },
  { value: 'greater_or_equal', label: 'Greater or equal' },
  { value: 'less_than', label: 'Less than' },
  { value: 'less_or_equal', label: 'Less or equal' },
  { value: 'is_empty', label: 'Is empty' },
  { value: 'is_not_empty', label: 'Is not empty' },
]

export const ACTION_TYPE_OPTIONS = [
  { value: 'create_record', label: 'Create record' },
  { value: 'update_record', label: 'Update record' },
  { value: 'send_email', label: 'Send email' },
  { value: 'in_app_notification', label: 'In-app notification' },
  { value: 'webhook', label: 'Webhook (HTTPS)' },
  { value: 'run_script', label: 'Run S5.2 script' },
  { value: 'run_agent', label: 'Unattended agent' },
]

export const VISIBILITY_OPTIONS = [
  { value: 'workspace', label: 'Whole workspace' },
  { value: 'role', label: 'Specific role' },
  { value: 'owner', label: 'Owner only' },
]

export function getTriggerLabel(triggerType) {
  return TRIGGER_OPTIONS.find((opt) => opt.value === triggerType)?.label || triggerType
}

export function getExecutionStatusBadge(status) {
  if (status === 'success') return { label: 'Success', cls: 'badge-success' }
  if (status === 'partial_error') return { label: 'Partial error', cls: 'badge-warn' }
  if (status === 'refused') return { label: 'Refused', cls: 'badge-danger' }
  if (status === 'failed') return { label: 'Failed', cls: 'badge-danger' }
  if (status === 'skipped') return { label: 'Skipped', cls: 'badge-neutral' }
  return { label: status || 'Never run', cls: 'badge-neutral' }
}

export function getVisibilityLabel(rule) {
  if (!rule) return 'Workspace'
  if (rule.visibility === 'owner') return 'Owner only'
  if (rule.visibility === 'role') return rule.shared_role_name || 'Role'
  return 'Whole workspace'
}

export function fetchAutomations(slug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'automations',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/`),
    { force, subKey: 'list' },
  )
}

export function fetchAutomationDetail(slug, ruleId) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/${ruleId}/`)
}

export function createAutomation(slug, payload) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/`, payload)
}

export function updateAutomation(slug, ruleId, payload) {
  return apiPatch(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/${ruleId}/`, payload)
}

export function deleteAutomation(slug, ruleId) {
  return apiDelete(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/${ruleId}/`)
}

export function runAutomationOnce(slug, ruleId, payload = {}) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/${ruleId}/run/`, payload)
}

export function fetchAutomationTargetRecords(slug, ruleId) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/${ruleId}/target-records/`)
}

export function runScheduledAutomationsNow(slug, payload = {}) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/automations/run-scheduled/`, payload)
}
