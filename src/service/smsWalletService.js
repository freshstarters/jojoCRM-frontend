import { apiGet, apiPatch, apiPost } from '../utils/api.js'
import { fetchWorkspaceLookupCached } from '../utils/clientCache.js'

const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1bÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà".split(
    '',
  ),
)
const GSM7_EXTENDED = new Set('^{}\\[~]|€'.split(''))

export function fetchSmsWalletOverview(workspaceSlug, { force = false } = {}) {
  return fetchWorkspaceLookupCached(
    workspaceSlug,
    'smsWallet',
    () => apiGet(`/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/sms-wallet/`),
    { force },
  )
}

export function submitSmsSenderId(workspaceSlug, senderId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/sms-wallet/sender-id/`,
    { sender_id: senderId },
  )
}

export function updateSmsWalletSettings(workspaceSlug, payload) {
  return apiPatch(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/sms-wallet/settings/`,
    payload,
  )
}

export function initiateSmsWalletTopUp(workspaceSlug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/sms-wallet/top-ups/`,
    payload,
  )
}

export function verifySmsWalletTopUp(workspaceSlug, reference) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/sms-wallet/top-ups/verify/`,
    { reference },
  )
}

export function sendSmsToRecipients(workspaceSlug, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(workspaceSlug)}/sms-wallet/send/`,
    payload,
  )
}

export function notifySmsWalletUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('jojocrm:sms-wallet-updated'))
  }
}

export function appendOptOutPreview(messageBody, optOutText) {
  const cleanBody = String(messageBody || '').trim()
  const cleanOptOut = String(optOutText || '').trim() || 'Reply STOP to opt out.'
  if (!cleanBody) return ''
  if (cleanBody.toLowerCase().includes(cleanOptOut.toLowerCase())) {
    return cleanBody
  }
  return `${cleanBody}\n${cleanOptOut}`
}

export function analyzeSmsEncoding(text) {
  const str = String(text || '')
  if (!str) {
    return { encoding: 'GSM-7', segments: 0, length: 0 }
  }
  let septets = 0
  let isGsm7 = true
  for (const ch of str) {
    if (GSM7_BASIC.has(ch)) {
      septets += 1
    } else if (GSM7_EXTENDED.has(ch)) {
      septets += 2
    } else {
      isGsm7 = false
      break
    }
  }
  if (isGsm7) {
    const segments = septets <= 160 ? 1 : Math.ceil(septets / 153)
    return { encoding: 'GSM-7', segments, length: septets }
  }
  const segments = str.length <= 70 ? 1 : Math.ceil(str.length / 67)
  return { encoding: 'UCS-2', segments, length: str.length }
}

export function formatGhs(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 'GHS 0.00'
  return `GHS ${num.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}
