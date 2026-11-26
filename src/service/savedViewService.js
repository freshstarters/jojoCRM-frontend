import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'

export async function listSavedViews(workspaceSlug, objectKey) {
  return apiGet(`/workspaces/${workspaceSlug}/saved-views/${objectKey}/`)
}

export async function createSavedView(workspaceSlug, objectKey, payload) {
  return apiPost(`/workspaces/${workspaceSlug}/saved-views/${objectKey}/`, payload)
}

export async function updateSavedView(workspaceSlug, objectKey, viewId, payload) {
  return apiPatch(
    `/workspaces/${workspaceSlug}/saved-views/${objectKey}/${viewId}/`,
    payload,
  )
}

export async function deleteSavedView(workspaceSlug, objectKey, viewId) {
  return apiDelete(
    `/workspaces/${workspaceSlug}/saved-views/${objectKey}/${viewId}/`,
  )
}

export async function setDefaultSavedView(workspaceSlug, objectKey, viewId) {
  return apiPost(
    `/workspaces/${workspaceSlug}/saved-views/${objectKey}/${viewId}/set-default/`,
    {},
  )
}

export async function runBulkRecordAction(
  workspaceSlug,
  objectKey,
  { action, recordIds, payload = {} },
) {
  return apiPost(`/workspaces/${workspaceSlug}/records/${objectKey}/bulk-action/`, {
    action,
    record_ids: recordIds,
    payload,
  })
}
