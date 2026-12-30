import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'

export async function listSavedViews(workspaceSlug, objectKey, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    workspaceSlug,
    'savedViews',
    () => apiGet(`/api/v1/workspaces/${workspaceSlug}/saved-views/${objectKey}/`),
    { force, subKey: String(objectKey || '') },
  )
}

export async function createSavedView(workspaceSlug, objectKey, payload) {
  return apiPost(`/api/v1/workspaces/${workspaceSlug}/saved-views/${objectKey}/`, payload)
}

export async function updateSavedView(workspaceSlug, objectKey, viewId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${workspaceSlug}/saved-views/${objectKey}/${viewId}/`,
    payload,
  )
}

export async function deleteSavedView(workspaceSlug, objectKey, viewId) {
  return apiDelete(
    `/api/v1/workspaces/${workspaceSlug}/saved-views/${objectKey}/${viewId}/`,
  )
}

export async function setDefaultSavedView(workspaceSlug, objectKey, viewId) {
  return apiPost(
    `/api/v1/workspaces/${workspaceSlug}/saved-views/${objectKey}/${viewId}/set-default/`,
    {},
  )
}

export async function runBulkRecordAction(
  workspaceSlug,
  objectKey,
  { action, recordIds, payload = {} },
) {
  return apiPost(`/api/v1/workspaces/${workspaceSlug}/records/${objectKey}/bulk-action/`, {
    action,
    record_ids: recordIds,
    payload,
  })
}
