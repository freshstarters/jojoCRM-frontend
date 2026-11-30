import { apiDelete, apiGet, apiPost } from '../utils/api.js'

export function listScriptAllowlist(slug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/scripts/allowlist/`)
}

export function addScriptAllowlistUrl(slug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/scripts/allowlist/`,
    payload,
  )
}

export function deleteScriptAllowlistUrl(slug, entryId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/scripts/allowlist/${entryId}/`,
  )
}

export function runCustomTableScript(slug, tableKey, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/custom-tables/${encodeURIComponent(tableKey)}/scripts/run/`,
    payload,
  )
}
