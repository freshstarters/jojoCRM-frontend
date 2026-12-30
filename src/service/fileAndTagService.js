import { apiDelete, apiGet, apiPost, ensureCsrfToken } from '../utils/api.js'
import {
  fetchWorkspaceLookupCached,
  invalidateClientCachesForMutation,
} from '../utils/clientCache.js'

export const TAG_TONES = [
  { value: 'neutral', label: 'Slate' },
  { value: 'info', label: 'Blue' },
  { value: 'success', label: 'Green' },
  { value: 'warn', label: 'Amber' },
  { value: 'danger', label: 'Red' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Violet' },
  { value: 'teal', label: 'Teal' },
  { value: 'orange', label: 'Orange' },
  { value: 'pink', label: 'Pink' },
]

export function getTagBadgeClass(color) {
  const tone = (color || 'neutral').toLowerCase()
  return `badge badge-${tone}`
}

export function formatFileSize(bytes) {
  const num = Number(bytes || 0)
  if (!Number.isFinite(num) || num <= 0) return '0 B'
  if (num < 1024) return `${num} B`
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
  return `${(num / (1024 * 1024)).toFixed(2)} MB`
}

export function fetchWorkspaceTags(slug, q = '', { force = false } = {}) {
  const cleanQ = String(q || '').trim()
  const qs = cleanQ ? `?q=${encodeURIComponent(cleanQ)}` : ''
  const path = `/api/v1/workspaces/${encodeURIComponent(slug)}/tags/${qs}`
  if (cleanQ) {
    return apiGet(path)
  }
  return fetchWorkspaceLookupCached(
    slug,
    'tags',
    () => apiGet(path),
    { force, subKey: 'workspace' },
  )
}

export function createWorkspaceTag(slug, { name, color = 'neutral' }) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(slug)}/tags/`, {
    name,
    color,
  })
}

export function deleteWorkspaceTag(slug, tagId) {
  return apiDelete(`/api/v1/workspaces/${encodeURIComponent(slug)}/tags/${tagId}/`)
}

export function fetchRecordTags(slug, objectKey, recordId, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'tags',
    () =>
      apiGet(
        `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/tags/`,
      ),
    { force, subKey: `${objectKey}:${recordId}` },
  )
}

export function addRecordTag(slug, objectKey, recordId, tagPayload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/tags/`,
    tagPayload,
  )
}

export function removeRecordTag(slug, objectKey, recordId, tagId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/tags/${tagId}/`,
  )
}

export function fetchRecordFiles(slug, objectKey, recordId, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    slug,
    'recordFiles',
    () =>
      apiGet(
        `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/files/`,
      ),
    { force, subKey: `${objectKey}:${recordId}` },
  )
}

export async function uploadRecordFile(slug, objectKey, recordId, file, notes = '') {
  const csrfToken = await ensureCsrfToken()
  const formData = new FormData()
  formData.append('file', file)
  if (notes) {
    formData.append('notes', notes)
  }

  const path = `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/files/`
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

export function getRecordFileDownloadUrl(
  slug,
  objectKey,
  recordId,
  fileId,
  { disposition = 'attachment' } = {},
) {
  const qs = disposition === 'inline' ? '?disposition=inline' : ''
  return `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/files/${fileId}/download/${qs}`
}

export function deleteRecordFile(slug, objectKey, recordId, fileId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/${encodeURIComponent(objectKey)}/${recordId}/files/${fileId}/`,
  )
}
