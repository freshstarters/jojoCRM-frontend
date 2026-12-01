import { apiDelete, apiGet, apiPatch, ensureCsrfToken } from '../utils/api.js'

export function fetchWorkspaceTheme(slug) {
  return apiGet(`/api/v1/workspaces/${encodeURIComponent(slug)}/theme/`)
}

export function updateWorkspaceTheme(slug, payload) {
  return apiPatch(`/api/v1/workspaces/${encodeURIComponent(slug)}/theme/`, payload)
}

export function updatePersonalAppearance(slug, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/theme/personal/`,
    payload,
  )
}

export async function uploadWorkspaceLogo(slug, file) {
  const formData = new FormData()
  formData.append('logo', file)
  const headers = {}
  const csrfToken = await ensureCsrfToken()
  if (csrfToken) {
    headers['X-CSRFToken'] = csrfToken
  }
  const response = await fetch(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/theme/logo/`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers,
      body: formData,
    },
  )
  const data = await response.json().catch(() => ({}))
  return { response, data }
}

export function deleteWorkspaceLogo(slug) {
  return apiDelete(`/api/v1/workspaces/${encodeURIComponent(slug)}/theme/logo/`)
}

export async function uploadUserAvatar(file) {
  const formData = new FormData()
  formData.append('avatar', file)
  const headers = {}
  const csrfToken = await ensureCsrfToken()
  if (csrfToken) {
    headers['X-CSRFToken'] = csrfToken
  }
  const response = await fetch('/api/v1/account/avatar/', {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: formData,
  })
  const data = await response.json().catch(() => ({}))
  return { response, data }
}

export function deleteUserAvatar() {
  return apiDelete('/api/v1/account/avatar/')
}
