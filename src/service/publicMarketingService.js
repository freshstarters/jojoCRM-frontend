import { apiGet, apiPost } from '../utils/api.js'

export function fetchPublicContactConfig() {
  return apiGet('/api/v1/public/contact/')
}

export function submitContactInquiry(payload) {
  return apiPost('/api/v1/public/contact/', payload)
}
