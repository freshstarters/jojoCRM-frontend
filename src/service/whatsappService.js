import { apiGet, apiPost, ensureCsrfToken } from '../utils/api.js'
import { invalidateClientCachesForMutation } from '../utils/clientCache.js'

export function fetchWhatsAppStatus(workspaceSlug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/whatsapp/`)
}

export function connectWhatsApp(workspaceSlug, payload) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/whatsapp/connect/`, payload)
}

export function disconnectWhatsApp(workspaceSlug) {
  return apiPost(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/whatsapp/disconnect/`, {})
}

export async function sendRecordWhatsApp(workspaceSlug, objectKey, recordId, payload, audioFile = null) {
  const path = `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/records/${encodeURIComponent(objectKey)}/${recordId}/send-whatsapp/`
  if (audioFile) {
    const csrfToken = await ensureCsrfToken()
    const formData = new FormData()
    formData.append('mode', payload?.mode || 'audio')
    if (payload?.body) formData.append('body', payload.body)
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

export function notifyWhatsAppUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('jojocrm:whatsapp-updated'))
  }
}
