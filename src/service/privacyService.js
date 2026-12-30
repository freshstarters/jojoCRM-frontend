import { apiGet, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'

export function fetchPublicPrivacyNotice() {
  return apiGet('/api/v1/public/privacy-notice/')
}

export function fetchWorkspacePrivacy(workspaceSlug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    workspaceSlug,
    'privacy',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/privacy/`),
    { force },
  )
}

function extractDownloadFilename(contentDisposition, fallback) {
  if (!contentDisposition) return fallback
  const match = /filename="([^"]+)"/i.exec(contentDisposition)
  return match?.[1] || fallback
}

export async function downloadWorkspaceExport(workspaceSlug) {
  const path = `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/export/`
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'same-origin',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    return {
      ok: false,
      status: response.status,
      error: data?.error || 'Could not export workspace data.',
    }
  }

  const blob = await response.blob()
  const filename = extractDownloadFilename(
    response.headers.get('Content-Disposition'),
    `${workspaceSlug}-workspace-export.zip`,
  )
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return { ok: true, filename }
}

export function deleteWorkspace(workspaceSlug, { confirmSlug, confirmPermanent, password = '' }) {
  const payload = {
    confirm_slug: confirmSlug,
    confirm_permanent: Boolean(confirmPermanent),
  }
  if (password) {
    payload.password = password
  }
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/delete/`, payload)
}
