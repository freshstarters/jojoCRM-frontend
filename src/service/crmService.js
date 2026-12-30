import { apiDelete, apiGet, apiPatch, apiPost, ensureCsrfToken } from '../utils/api.js'
import { fetchWorkspaceLookupCached, invalidateClientCachesForMutation } from '../utils/clientCache.js'

const STAGE_TONE_BADGES = {
  neutral: 'badge badge-neutral',
  info: 'badge badge-info',
  indigo: 'badge badge-indigo',
  violet: 'badge badge-violet',
  teal: 'badge badge-teal',
  success: 'badge badge-success',
  warn: 'badge badge-warn',
  orange: 'badge badge-orange',
  danger: 'badge badge-danger',
  pink: 'badge badge-pink',
}

const STAGE_TONE_COLORS = {
  neutral: '#64748b',
  info: '#3b82f6',
  indigo: '#6366f1',
  violet: '#8b5cf6',
  teal: '#14b8a6',
  success: '#10b981',
  warn: '#f59e0b',
  orange: '#f97316',
  danger: '#f43f5e',
  pink: '#ec4899',
}

const STARTER_STAGE_TONE_FALLBACK = {
  new: 'neutral',
  qualified: 'info',
  proposal: 'warn',
  won: 'success',
  lost: 'danger',
}

export function resolveStageTone(tone, stageName = '') {
  if (tone && STAGE_TONE_BADGES[tone]) {
    return tone
  }
  const normalized = String(stageName || '').trim().toLowerCase()
  return STARTER_STAGE_TONE_FALLBACK[normalized] || 'neutral'
}

export function getStageBadgeClass(tone, stageName = '') {
  const resolved = resolveStageTone(tone, stageName)
  return STAGE_TONE_BADGES[resolved] || 'badge badge-neutral'
}

export function getStageColor(tone, stageName = '') {
  const resolved = resolveStageTone(tone, stageName)
  return STAGE_TONE_COLORS[resolved] || '#3b82f6'
}

export const WORKSPACE_UNPAID_TOOLTIP =
  'Workspace is unpaid (read-only). Complete payment in Settings > Billing to make changes.'

export function isWorkspaceReadOnly(permissions) {
  return Boolean(permissions?.workspace_read_only)
}

export function getRawObjectRights(permissions, objectKey) {
  if (permissions?.is_owner) {
    return {
      canCreate: true,
      canRead: true,
      canUpdate: true,
      canDelete: true,
    }
  }
  const entry = permissions?.object_rights?.[objectKey]
  if (!entry) {
    return {
      canCreate: false,
      canRead: false,
      canUpdate: false,
      canDelete: false,
    }
  }
  return {
    canCreate: Boolean(entry.create),
    canRead: Boolean(entry.read),
    canUpdate: Boolean(entry.update),
    canDelete: Boolean(entry.delete),
  }
}

export function canUserManageSalesSettings(permissions) {
  if (!permissions || isWorkspaceReadOnly(permissions)) return false
  if (permissions.can_manage_sales_settings !== undefined) {
    return Boolean(permissions.can_manage_sales_settings)
  }
  return Boolean(
    permissions.is_owner ||
      permissions.switches?.theme_and_layouts ||
      permissions.switches?.users_and_roles,
  )
}

export function getObjectRights(permissions, objectKey) {
  const raw = getRawObjectRights(permissions, objectKey)
  if (isWorkspaceReadOnly(permissions)) {
    return {
      canCreate: false,
      canRead: raw.canRead,
      canUpdate: false,
      canDelete: false,
    }
  }
  return raw
}

export function getFieldRights(permissions, objectKey) {
  if (permissions?.is_owner) {
    return {}
  }
  return permissions?.field_rights?.[objectKey] || {}
}

export function getFieldLevel(fieldRights, fieldKey) {
  return fieldRights?.[fieldKey] || 'editable'
}

export function isFieldHidden(fieldRights, fieldKey) {
  return getFieldLevel(fieldRights, fieldKey) === 'hidden'
}

export function isFieldReadOnly(fieldRights, fieldKey) {
  return getFieldLevel(fieldRights, fieldKey) === 'read_only'
}

export function isFieldEditable(fieldRights, fieldKey) {
  return getFieldLevel(fieldRights, fieldKey) === 'editable'
}

export function filterWritablePayload(rawPayload, fieldRights, payloadToFieldMap = {}) {
  const filtered = {}
  for (const [payloadKey, value] of Object.entries(rawPayload || {})) {
    const fieldKey = payloadToFieldMap[payloadKey] || payloadKey
    if (isFieldEditable(fieldRights, fieldKey)) {
      filtered[payloadKey] = value
    }
  }
  return filtered
}

export function canUserConvertLead(permissions, workspace) {
  const enabledKeys = workspace?.enabled_object_keys || []
  const conversionEnabled =
    enabledKeys.includes('lead') &&
    enabledKeys.includes('deal') &&
    enabledKeys.includes('account') &&
    enabledKeys.includes('contact')
  if (!conversionEnabled) {
    return { conversionEnabled: false, canConvert: false }
  }
  const leadRights = getObjectRights(permissions, 'lead')
  const dealRights = getObjectRights(permissions, 'deal')
  const accountRights = getObjectRights(permissions, 'account')
  const contactRights = getObjectRights(permissions, 'contact')
  const canConvert = Boolean(
    leadRights.canRead &&
      leadRights.canUpdate &&
      dealRights.canCreate &&
      (accountRights.canCreate || accountRights.canRead) &&
      (contactRights.canCreate || contactRights.canRead),
  )
  return { conversionEnabled: true, canConvert }
}

export function fetchDashboardSummary(
  slug,
  { period = 'all_time', pipelineId = 'all', force = false } = {},
) {
  const params = new URLSearchParams()
  if (period && period !== 'all_time') params.set('period', period)
  if (pipelineId && pipelineId !== 'all') params.set('pipeline_id', String(pipelineId))
  const qs = params.toString()
  const cacheKey =
    (!period || period === 'all_time') && (!pipelineId || pipelineId === 'all')
      ? 'dashboard'
      : `dashboard:${period || 'all_time'}:${pipelineId || 'all'}`
  return fetchWorkspaceLookupCached(
    slug,
    cacheKey,
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/dashboard/${qs ? `?${qs}` : ''}`),
    { force },
  )
}

export function fetchCrmOptions(slug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'options',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/crm/options/`),
    { force },
  )
}

export function fetchWorkspacePacks(slug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'packs',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/packs/`),
    { force },
  )
}

export function listCrmRecords(
  slug,
  objectKey,
  params = {},
  { force = false, onRevalidated } = {},
) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  const basePath = `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/`
  const url = qs ? `${basePath}?${qs}` : basePath
  return fetchWorkspaceLookupCached(
    slug,
    'crmLists',
    () => apiGet(url),
    { force, subKey: `${objectKey}:${qs}`, onRevalidated },
  )
}

export function getCrmRecord(
  slug,
  objectKey,
  recordId,
  { force = false, onRevalidated } = {},
) {
  return fetchWorkspaceLookupCached(
    slug,
    'crmDetails',
    () =>
      apiGet(
        `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/`,
      ),
    { force, subKey: `${objectKey}:${recordId}`, onRevalidated },
  )
}

export function createCrmRecord(slug, objectKey, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/`,
    payload,
  )
}

export function updateCrmRecord(slug, objectKey, recordId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/`,
    payload,
  )
}

export function deleteCrmRecord(slug, objectKey, recordId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/`,
  )
}

export async function createRecordActivity(slug, objectKey, recordId, payload, audioFile = null) {
  const path = `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/activities/`
  if (audioFile) {
    const csrfToken = await ensureCsrfToken()
    const formData = new FormData()
    Object.entries(payload || {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        formData.append(key, String(value))
      }
    })
    formData.append('audio_file', audioFile)
    const response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
      body: formData,
    })
    if (response.ok) {
      invalidateClientCachesForMutation(path, 'POST')
    }
    const data = await response.json().catch(() => ({}))
    return { response, data }
  }
  return apiPost(path, payload)
}

export function fetchLeadConversionPreview(slug, leadId) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/lead/${leadId}/conversion-preview/`,
  )
}

export function convertLeadRecord(slug, leadId, payload = {}) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/lead/${leadId}/convert/`,
    payload,
  )
}

export function updateWorkspaceRole(slug, roleId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/roles/${roleId}/`,
    payload,
  )
}

export function cloneWorkspaceRole(slug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/roles/`,
    payload,
  )
}

export function deleteWorkspaceRole(slug, roleId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/roles/${roleId}/`,
  )
}

export function updateWorkspaceMemberRole(slug, memberId, roleId) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/members/${memberId}/`,
    { role_id: Number(roleId) },
  )
}

export function setAccountInitialPassword(newPassword) {
  return apiPost('/api/v1/account/password/set/', {
    new_password: newPassword,
  })
}

export function renamePasskeyCredential(passkeyId, name) {
  return apiPatch(`/api/v1/auth/passkey/${passkeyId}/`, { name })
}

export function fetchWorkspacePipeline(slug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'pipelines',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/`),
    { force },
  )
}

export function listWorkspacePipelines(slug, { force = false } = {}) {
  return fetchWorkspacePipeline(slug, { force })
}

export function createWorkspacePipeline(slug, payload) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/`, payload)
}

export function fetchWorkspacePipelineDetail(slug, pipelineId) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/`,
  )
}

export function updateWorkspacePipeline(slug, pipelineId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/`,
    payload,
  )
}

export function setDefaultPipeline(slug, pipelineId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/set-default/`,
    {},
  )
}

export function deleteWorkspacePipeline(slug, pipelineId, payload = null) {
  const path = `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/`
  return payload ? apiDelete(path, payload) : apiDelete(path)
}

export function receivePurchaseToInventory(slug, recordId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/purchase/${recordId}/receive/`,
    {},
  )
}

export function renewMembership(slug, recordId, payload = {}) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/membership/${recordId}/renew/`,
    payload,
  )
}

export function createPipelineStage(slug, pipelineId, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/stages/`,
    payload,
  )
}

export function updatePipelineStage(slug, pipelineId, stageId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/stages/${stageId}/`,
    payload,
  )
}

export function reorderPipelineStages(slug, pipelineId, stageIds) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/stages/reorder/`,
    { stage_ids: stageIds },
  )
}

export function removePipelineStage(slug, pipelineId, stageId, moveToStageId = null) {
  const path = `/api/v1/workspaces/${encodeURIComponent(slug)}/pipelines/${pipelineId}/stages/${stageId}/`
  return moveToStageId
    ? apiDelete(path, { move_to_stage_id: Number(moveToStageId) })
    : apiDelete(path)
}

export function fetchDealsBoard(slug, params = {}, { force = false } = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  const basePath = `/api/v1/workspaces/${encodeURIComponent(slug)}/deals/board/`
  const url = qs ? `${basePath}?${qs}` : basePath
  if (params?.q) {
    return apiGet(url)
  }
  return fetchWorkspaceLookupCached(slug, 'dealsBoard', () => apiGet(url), {
    force,
    subKey: qs || 'default',
  })
}

export function searchWorkspaceRecords(slug, params = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  const basePath = `/api/v1/workspaces/${encodeURIComponent(slug)}/search/`
  return apiGet(qs ? `${basePath}?${qs}` : basePath)
}

export function fetchWorkspaceAudit(slug, params = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  const basePath = `/api/v1/workspaces/${encodeURIComponent(slug)}/audit/`
  return apiGet(qs ? `${basePath}?${qs}` : basePath)
}

export function fetchRecordAudit(slug, objectKey, recordId, params = {}, { force = false } = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value))
    }
  }
  const qs = search.toString()
  const basePath = `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/audit/`
  const url = qs ? `${basePath}?${qs}` : basePath
  return fetchWorkspaceLookupCached(slug, 'recordAudit', () => apiGet(url), {
    force,
    subKey: `${objectKey}:${recordId}:${qs || 'p1'}`,
  })
}
