import { ensureCsrfToken } from '../utils/api.js'
import { invalidateClientCachesForMutation } from '../utils/clientCache.js'
import {
  WORKSPACE_UNPAID_TOOLTIP,
  getObjectRights,
  isWorkspaceReadOnly,
} from './crmService.js'

export function canUserImport(permissions, objectKey) {
  if (!permissions || !objectKey) return false
  if (isWorkspaceReadOnly(permissions)) return false
  const rights = getObjectRights(permissions, objectKey)
  if (!rights.canCreate) return false
  if (permissions.is_owner) return true
  return Boolean(permissions.switches?.import)
}

export function canUserExport(permissions, objectKey) {
  if (!permissions || !objectKey) return false
  const rights = getObjectRights(permissions, objectKey)
  if (!rights.canRead) return false
  if (permissions.is_owner) return true
  return Boolean(permissions.switches?.export)
}

export function getImportDisabledTooltip(permissions, objectKey, roleName = 'Staff') {
  if (!permissions) return ''
  if (isWorkspaceReadOnly(permissions)) {
    return WORKSPACE_UNPAID_TOOLTIP
  }
  const rights = getObjectRights(permissions, objectKey)
  if (!permissions.is_owner && !permissions.switches?.import) {
    return `Your ${roleName} role does not have the Import switch enabled`
  }
  if (!rights.canCreate) {
    return `Your ${roleName} role does not have create permission`
  }
  return ''
}

export function getExportDisabledTooltip(permissions, objectKey, roleName = 'Staff') {
  if (!permissions) return ''
  const rights = getObjectRights(permissions, objectKey)
  if (!permissions.is_owner && !permissions.switches?.export) {
    return `Your ${roleName} role does not have the Export switch enabled`
  }
  if (!rights.canRead) {
    return `Your ${roleName} role does not have read permission`
  }
  return ''
}

export async function previewCsvImport(workspaceSlug, objectKey, file) {
  const csrfToken = await ensureCsrfToken()
  const formData = new FormData()
  formData.append('file', file)

  const path = `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/import/preview/`
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
    body: formData,
  })
  const data = await response.json().catch(() => ({}))
  return { response, data }
}

export async function executeCsvImport(workspaceSlug, objectKey, file, mapping) {
  const csrfToken = await ensureCsrfToken()
  const formData = new FormData()
  formData.append('file', file)
  formData.append('mapping', JSON.stringify(mapping || {}))

  const path = `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/import/`
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: csrfToken ? { 'X-CSRFToken': csrfToken } : {},
    body: formData,
  })
  if (response.ok) {
    invalidateClientCachesForMutation(path, 'POST')
    invalidateClientCachesForMutation(
      `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/`,
      'POST',
    )
  }
  const data = await response.json().catch(() => ({}))
  return { response, data }
}

function extractDownloadFilename(contentDisposition, fallback) {
  if (!contentDisposition) return fallback
  const match = /filename="([^"]+)"/i.exec(contentDisposition)
  return match?.[1] || fallback
}

export async function exportCsvRecords(workspaceSlug, objectKey) {
  const path = `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/export/`
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'same-origin',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    return {
      ok: false,
      status: response.status,
      error: data.error || 'Unable to export CSV.',
    }
  }

  const blob = await response.blob()
  const filename = extractDownloadFilename(
    response.headers.get('Content-Disposition'),
    `${workspaceSlug}-${objectKey}.csv`,
  )
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return { ok: true, status: response.status, filename }
}

export function downloadImportErrorsCsv(errors, objectKey = 'records') {
  if (!Array.isArray(errors) || errors.length === 0) return
  const escapeCell = (val) => {
    const str = String(val ?? '')
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const lines = [
    ['Row', 'Field', 'Reason'].join(','),
    ...errors.map((err) =>
      [
        escapeCell(err.row_number),
        escapeCell(err.field),
        escapeCell(err.reason),
      ].join(','),
    ),
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${objectKey}-import-errors.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
