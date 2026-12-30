import { apiGet, apiPatch, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'

export function fetchPublicSeatPricing() {
  return apiGet('/api/v1/public/seat-pricing/')
}

export function fetchSeatBillingOverview(workspaceSlug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    workspaceSlug,
    'billing',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/`),
    { force },
  )
}

export function updateSeatBillingSettings(workspaceSlug, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/`,
    payload,
  )
}

export function initiateSeatTrial(workspaceSlug, payload = {}) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/trial/`,
    payload,
  )
}

export function initiateCardSeatPayment(workspaceSlug, payload = {}) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/card-payment/`,
    payload,
  )
}

export function initiateMobileMoneyPrepay(workspaceSlug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/mobile-money-prepay/`,
    payload,
  )
}

export function verifySeatBillingPayment(workspaceSlug, reference) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/verify/`,
    { reference },
  )
}

export function getSeatBillingReceiptPdfUrl(
  workspaceSlug,
  paymentId,
  { disposition = 'attachment' } = {},
) {
  const qs = disposition === 'inline' ? '?disposition=inline' : ''
  return `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/billing/payments/${paymentId}/receipt/${qs}`
}

export function notifySeatBillingUpdated(detail = null) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('jojocrm:seat-billing-updated', { detail }),
    )
  }
}

export function formatBillingStatusBadge(status) {
  switch (status) {
    case 'trialing':
      return { label: '60-day trial', className: 'badge badge-info' }
    case 'active':
      return { label: 'Active', className: 'badge badge-success' }
    case 'unpaid':
      return { label: 'Unpaid', className: 'badge badge-danger' }
    default:
      return { label: 'Pending card setup', className: 'badge badge-warn' }
  }
}
