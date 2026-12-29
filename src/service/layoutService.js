import { apiDelete, apiGet, apiPut } from '../utils/api.js'
import { fetchWorkspaceLookupCached, invalidateWorkspaceClientCache } from '../utils/clientCache.js'

const inflightDashboardLayouts = new Map()

export function fetchDashboardLayout(slug) {
  const key = String(slug || '')
  if (inflightDashboardLayouts.has(key)) {
    return inflightDashboardLayouts.get(key)
  }
  const promise = apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/dashboard/`,
  ).finally(() => {
    inflightDashboardLayouts.delete(key)
  })
  inflightDashboardLayouts.set(key, promise)
  return promise
}

export async function saveUserDashboardLayout(slug, widgets) {
  const result = await apiPut(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/dashboard/`,
    { widgets },
  )
  if (result.response.ok) {
    invalidateWorkspaceClientCache(slug)
  }
  return result
}

export async function resetUserDashboardLayout(slug) {
  const result = await apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/dashboard/`,
  )
  if (result.response.ok) {
    invalidateWorkspaceClientCache(slug)
  }
  return result
}

export async function saveWorkspaceDashboardLayout(slug, widgets) {
  const result = await apiPut(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/dashboard/default/`,
    { widgets },
  )
  if (result.response.ok) {
    invalidateWorkspaceClientCache(slug)
  }
  return result
}

export function fetchRecordLayout(slug, objectKey, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'recordLayouts',
    () =>
      apiGet(
        `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/records/${encodeURIComponent(objectKey)}/`,
      ),
    { force, subKey: String(objectKey || '') },
  )
}

export async function saveRecordLayout(slug, objectKey, sections) {
  const result = await apiPut(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/records/${encodeURIComponent(objectKey)}/`,
    { sections },
  )
  if (result.response.ok) {
    invalidateWorkspaceClientCache(slug)
  }
  return result
}

export async function resetRecordLayout(slug, objectKey) {
  const result = await apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/layouts/records/${encodeURIComponent(object_key_safe(objectKey))}/`,
  )
  if (result.response.ok) {
    invalidateWorkspaceClientCache(slug)
  }
  return result
}

function object_key_safe(val) {
  return String(val || '').trim()
}
