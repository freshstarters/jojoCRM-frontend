import { apiDelete, apiGet, apiPost } from '../utils/api.js'

export const CAMPAIGN_CHANNELS = [
  { value: 'email', label: 'Email' },
  { value: 'sms', label: 'SMS' },
  { value: 'call', label: 'Phone calls' },
]

export const CAMPAIGN_STATUSES = ['Draft', 'Planned', 'Paused', 'Cancelled']
export const CAMPAIGN_FILTER_STATUSES = ['Draft', 'Planned', 'Paused', 'Cancelled', 'Sent']

const CHANNEL_LABELS = {
  email: 'Email',
  sms: 'SMS',
  call: 'Phone calls',
}

const CHANNEL_BADGES = {
  email: 'badge badge-info',
  sms: 'badge badge-teal',
  call: 'badge badge-indigo',
}

const CHANNEL_COLORS = {
  email: '#3b82f6',
  sms: '#10b981',
  call: '#6366f1',
}

const STATUS_BADGES = {
  draft: 'badge badge-neutral',
  planned: 'badge badge-info',
  paused: 'badge badge-warn',
  cancelled: 'badge badge-danger',
  sent: 'badge badge-success',
}

export function getCampaignChannelLabel(channel) {
  const key = String(channel || '').trim().toLowerCase()
  return CHANNEL_LABELS[key] || channel || 'Unknown'
}

export function getCampaignChannelBadgeClass(channel) {
  const key = String(channel || '').trim().toLowerCase()
  return CHANNEL_BADGES[key] || 'badge badge-neutral'
}

export function getCampaignChannelColor(channel) {
  const key = String(channel || '').trim().toLowerCase()
  return CHANNEL_COLORS[key] || '#64748b'
}

export function getCampaignStatusBadgeClass(status) {
  const key = String(status || '').trim().toLowerCase()
  return STATUS_BADGES[key] || 'badge badge-neutral'
}

export function listCampaignMembers(slug, campaignId) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/campaign/${campaignId}/members/`,
  )
}

export function addCampaignMembers(slug, campaignId, payload) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/campaign/${campaignId}/members/`,
    payload,
  )
}

export function removeCampaignMember(slug, campaignId, memberId) {
  return apiDelete(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/campaign/${campaignId}/members/${memberId}/`,
  )
}

export function getCampaignSendPreview(slug, campaignId) {
  return apiGet(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/campaign/${campaignId}/send-preview/`,
  )
}

export function sendCampaign(slug, campaignId) {
  return apiPost(
    `/api/v1/workspaces/${encodeURIComponent(slug)}/records/campaign/${campaignId}/send/`,
    {},
  )
}

const DELIVERY_BADGES = {
  sent: { label: 'Sent', className: 'badge badge-success' },
  activity_created: { label: 'Call logged', className: 'badge badge-indigo' },
  skipped: { label: 'Skipped', className: 'badge badge-warn' },
  failed: { label: 'Failed', className: 'badge badge-danger' },
}

export function getCampaignDeliveryBadge(deliveryStatus) {
  const key = String(deliveryStatus || '').trim().toLowerCase()
  return DELIVERY_BADGES[key] || null
}
