import { useEffect, useState } from 'react'
import {
  getCampaignChannelBadgeClass,
  getCampaignChannelLabel,
  getCampaignSendPreview,
  sendCampaign,
} from '../../service/campaignService.js'
import { notifySmsWalletUpdated, formatGhs } from '../../service/smsWalletService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'

export function CampaignSendModal({
  open,
  onClose,
  workspaceSlug,
  campaign,
  userTimezone = 'Africa/Accra',
  onSent,
  onSessionExpired,
}) {
  const [preview, setPreview] = useState(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [wasOpen, setWasOpen] = useState(false)

  if (open && !wasOpen) {
    setWasOpen(true)
    setError('')
    setPreview(null)
    setLoadedKey('')
  } else if (!open && wasOpen) {
    setWasOpen(false)
    setLoadedKey('')
  }

  const requestKey = open && workspaceSlug && campaign?.id ? `${workspaceSlug}:${campaign.id}` : ''
  const loading = Boolean(open && requestKey && loadedKey !== requestKey)

  useEffect(() => {
    if (!open || !workspaceSlug || !campaign?.id) return undefined
    let cancelled = false

    getCampaignSendPreview(workspaceSlug, campaign.id)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load campaign send preview.')
          return
        }
        setPreview(data)
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to check campaign readiness.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey)
      })

    return () => {
      cancelled = true
    }
  }, [open, workspaceSlug, campaign?.id, requestKey, onSessionExpired])

  const channel = preview?.channel || campaign?.channel || 'email'
  const isEmail = channel === 'email'
  const isSms = channel === 'sms'
  const isCall = channel === 'call'
  const canSend = Boolean(preview?.can_send) && !loading && !sending

  async function handleConfirmSend() {
    if (!canSend || !workspaceSlug || !campaign?.id) return
    setError('')
    setSending(true)
    try {
      const { response, data } = await sendCampaign(workspaceSlug, campaign.id)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not send campaign.')
        return
      }
      if (isSms) {
        notifySmsWalletUpdated()
      }
      onSent?.(data)
      onClose()
    } catch {
      setError('Network error while sending campaign.')
    } finally {
      setSending(false)
    }
  }

  const primaryLabel = sending
    ? isCall
      ? 'Creating...'
      : 'Sending...'
    : isCall
      ? `Create ${preview?.eligible_count ?? 0} Call Activit${preview?.eligible_count === 1 ? 'y' : 'ies'}`
      : isSms
        ? `Send SMS (${preview?.eligible_count ?? 0})`
        : `Send Email (${preview?.eligible_count ?? 0})`

  return (
    <Modal
      open={open}
      onClose={sending ? undefined : onClose}
      title={isCall ? 'Create Phone-Call Tasks' : 'Send Campaign'}
      subtitle={campaign?.name || ''}
      maxWidthClass="max-w-lg"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={sending}
            onClick={onClose}
            className="px-3 py-1.5 text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!canSend}
            onClick={handleConfirmSend}
            className="px-3 py-1.5 text-xs"
          >
            {primaryLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className={getCampaignChannelBadgeClass(channel)}>
            {getCampaignChannelLabel(channel)}
          </span>
          {preview ? (
            <span className="text-[11px] text-sub num-tabular">
              {preview.visible_member_count} visible member
              {preview.visible_member_count === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        <FeedbackNotice tone="danger" message={error} />

        {loading ? (
          <div className="crm-subtle px-3 py-3 text-xs text-sub">
            Checking campaign readiness...
          </div>
        ) : preview ? (
          <>
            {Array.isArray(preview.warnings) && preview.warnings.length > 0 ? (
              <div className="space-y-1.5">
                {preview.warnings.map((w, idx) => (
                  <FeedbackNotice key={idx} tone="warn" message={w} />
                ))}
              </div>
            ) : null}

            {isEmail ? (
              <div className="crm-subtle p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Connected mailbox</span>
                  <span className="font-medium text-main">
                    {preview.mailbox?.email
                      ? `${preview.mailbox.email} (${preview.mailbox.provider})`
                      : 'Not connected'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Eligible recipients</span>
                  <span className="font-semibold text-main num-tabular">
                    {preview.eligible_count}
                  </span>
                </div>
                {preview.skipped_missing_email_count > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sub">Skipped (missing/invalid email)</span>
                    <span className="text-sub num-tabular">
                      {preview.skipped_missing_email_count}
                    </span>
                  </div>
                ) : null}
                {preview.skipped_duplicate_email_count > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sub">Skipped (duplicate email)</span>
                    <span className="text-sub num-tabular">
                      {preview.skipped_duplicate_email_count}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}

            {isSms ? (
              <div className="crm-subtle p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Approved Sender ID</span>
                  <span className="font-medium text-main">
                    {preview.approved_sender_id || 'Unapproved'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Wallet balance</span>
                  <span className="font-semibold text-main num-tabular">
                    {formatGhs(preview.wallet_balance_ghs || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Eligible consented recipients</span>
                  <span className="font-semibold text-main num-tabular">
                    {preview.eligible_count}
                  </span>
                </div>
                {preview.skipped_no_consent_count > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sub">Skipped (no SMS consent)</span>
                    <span className="text-sub num-tabular">
                      {preview.skipped_no_consent_count}
                    </span>
                  </div>
                ) : null}
                {preview.skipped_invalid_phone_count > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sub">Skipped (invalid phone)</span>
                    <span className="text-sub num-tabular">
                      {preview.skipped_invalid_phone_count}
                    </span>
                  </div>
                ) : null}
                {preview.skipped_duplicate_phone_count > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sub">Skipped (duplicate phone)</span>
                    <span className="text-sub num-tabular">
                      {preview.skipped_duplicate_phone_count}
                    </span>
                  </div>
                ) : null}
                <div className="border-t crm-border pt-2 flex items-center justify-between gap-2">
                  <span className="text-sub">
                    Estimated charge ({preview.segment_count} seg ×{' '}
                    {formatGhs(preview.cost_per_recipient_ghs || 0)})
                  </span>
                  <span className="font-semibold text-main num-tabular">
                    {formatGhs(preview.estimated_total_ghs || 0)}
                  </span>
                </div>
                {preview.final_body_preview ? (
                  <div className="pt-1">
                    <div className="text-[11px] text-sub mb-1">
                      Message with opt-out footer
                    </div>
                    <div className="rounded-lg border crm-border px-2.5 py-2 text-[11px] text-main whitespace-pre-wrap">
                      {preview.final_body_preview}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            {isCall ? (
              <div className="crm-subtle p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Call activities to create</span>
                  <span className="font-semibold text-main num-tabular">
                    {preview.eligible_count}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Assigned to</span>
                  <span className="font-medium text-main">
                    {preview.assigned_owner?.full_name ||
                      preview.assigned_owner?.email ||
                      'Campaign owner'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sub">Due date</span>
                  <span className="text-main num-tabular">
                    {preview.due_at ? formatDateTime(preview.due_at, userTimezone) : '-'}
                  </span>
                </div>
                <p className="text-[11px] text-sub pt-1 border-t crm-border">
                  Phone-call campaigns log call tasks only. No emails or SMS messages are sent.
                </p>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </Modal>
  )
}
