import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'

export function listCustomTables(slug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'customTables',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/`),
    { force, subKey: 'list' },
  )
}

export function getCustomTableDetail(slug, tableKey) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/`,
  )
}

export function createCustomTable(slug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/`,
    payload,
  )
}

export function updateCustomTable(slug, tableKey, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/`,
    payload,
  )
}

export function deleteCustomTable(slug, tableKey) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/`,
  )
}

export function createCustomField(slug, tableKey, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/fields/`,
    payload,
  )
}

export function updateCustomField(slug, tableKey, fieldId, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/fields/${fieldId}/`,
    payload,
  )
}

export function deleteCustomField(slug, tableKey, fieldId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/fields/${fieldId}/`,
  )
}

export function reorderCustomFields(slug, tableKey, fieldIds) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/fields/reorder/`,
    { field_ids: fieldIds },
  )
}
