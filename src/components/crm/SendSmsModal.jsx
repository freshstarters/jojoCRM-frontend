import { useEffect, useMemo, useState } from 'react'
import {
  analyzeSmsEncoding,
  appendOptOutPreview,
  fetchSmsWalletOverview,
  formatGhs,
  notifySmsWalletUpdated,
  sendSmsToRecipients,
} from '../../service/smsWalletService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'

export function SendSmsModal({
  open,
  onClose,
  workspaceSlug,
  objectKey,
  objectLabel,
  record,
  onSent,
  onSessionExpired,
}) {
  const [overview, setOverview] = useState(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [wasOpen, setWasOpen] = useState(false)

  if (open && !wasOpen) {
    setWasOpen(true)
    setError('')
    setMessage('')
  } else if (!open && wasOpen) {
    setWasOpen(false)
  }

  const requestKey = open && workspaceSlug ? `${workspaceSlug}:${record?.id || ''}` : ''
  const loading = Boolean(open && workspaceSlug && loadedKey !== requestKey)

  useEffect(() => {
    if (!open || !workspaceSlug) return undefined
    let cancelled = false

    fetchSmsWalletOverview(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load SMS wallet status.')
          return
        }
        setOverview(data)
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to check SMS wallet status.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey)
      })

    return () => {
      cancelled = true
    }
  }, [open, workspaceSlug, requestKey, onSessionExpired])

  const wallet = overview?.wallet || null
  const approvedSenderId = wallet?.approved_sender_id || ''
  const arkeselConfigured = Boolean(wallet?.providers?.arkesel_configured)
  const rateConfigured = Boolean(wallet?.rate_configured)
  const rateNumber = Number(wallet?.rate_per_segment_ghs || 0)
  const balanceNumber = Number(wallet?.balance_ghs || 0)
  const hasConsent = Boolean(record?.sms_consent)
  const hasPhone = Boolean(String(record?.phone || '').trim())
  const effectiveOptOut = wallet?.effective_opt_out_text || 'Reply STOP to opt out.'

  const previewText = useMemo(
    () => appendOptOutPreview(message, effectiveOptOut),
    [message, effectiveOptOut],
  )
  const metrics = useMemo(() => analyzeSmsEncoding(previewText), [previewText])
  const estimatedCost = useMemo(() => {
    if (!rateConfigured || metrics.segments <= 0) return 0
    return Math.round(metrics.segments * rateNumber * 100) / 100
  }, [rateConfigured, metrics.segments, rateNumber])

  const insufficientBalance =
    rateConfigured && estimatedCost > 0 && balanceNumber < estimatedCost
  const canSend =
    Boolean(approvedSenderId) &&
    arkeselConfigured &&
    rateConfigured &&
    hasConsent &&
    hasPhone &&
    !insufficientBalance

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canSend || sending || !record?.id) return
    setError('')
    setSending(true)
    try {
      const { response, data } = await sendSmsToRecipients(workspaceSlug, {
        recipients: [{ object_type: objectKey, object_id: record.id }],
        message,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not send SMS.')
        return
      }
      if (data?.failed_count > 0 && data?.sent_count === 0) {
        setError(
          data?.failed?.[0]?.error ||
            'SMS delivery failed and the wallet reserve was refunded.',
        )
        notifySmsWalletUpdated()
        return
      }
      notifySmsWalletUpdated()
      onSent?.(data)
      onClose?.()
    } catch {
      setError('Unable to reach the server while sending SMS.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Send SMS"
      subtitle={record?.display_label ? `${objectLabel}: ${record.display_label}` : objectLabel}
      onClose={() => {
        if (!sending) onClose?.()
      }}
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
          {approvedSenderId ? (
            <Button
              type="submit"
              form="send-record-sms-form"
              variant="primary"
              disabled={sending || loading || !canSend || !message.trim()}
              className="px-3 py-1.5 text-xs font-medium"
            >
              {sending ? 'Sending...' : 'Send SMS'}
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                if (workspaceSlug) {
                  window.location.assign(`/${workspaceSlug}/settings/sms-wallet`)
                }
              }}
              className="px-3 py-1.5 text-xs font-medium"
            >
              Open SMS Wallet settings
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <FeedbackNotice message={error} tone="danger" />

        {loading ? (
          <p className="text-sub py-2">Checking SMS wallet and Sender ID...</p>
        ) : (
          <>
            <div className="crm-subtle p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sub">Recipient</span>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-main num-tabular">
                    {record?.phone || 'No phone number'}
                  </span>
                  <span className={`badge ${hasConsent ? 'badge-success' : 'badge-warn'}`}>
                    {hasConsent ? 'SMS consent on' : 'SMS consent off'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sub">Sender ID</span>
                {approvedSenderId ? (
                  <span className="badge badge-success">{approvedSenderId}</span>
                ) : (
                  <span className="badge badge-warn">
                    {wallet?.pending_sender_id
                      ? `Pending (${wallet.pending_sender_id})`
                      : 'Not approved'}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sub">Wallet balance</span>
                <span className="font-semibold text-main num-tabular">
                  {formatGhs(balanceNumber)}
                </span>
              </div>
            </div>

            {!approvedSenderId ? (
              <FeedbackNotice
                tone="warn"
                message="An approved Sender ID is required before SMS can be sent. Submit your Sender ID in Settings > SMS Wallet and wait for Arkesel approval."
              />
            ) : !arkeselConfigured ? (
              <FeedbackNotice
                tone="warn"
                message="Arkesel SMS gateway credentials are not configured yet on the server."
              />
            ) : !rateConfigured ? (
              <FeedbackNotice
                tone="warn"
                message="SMS segment rate (SMS_RATE_PER_SEGMENT_GHS) is not configured yet on the server."
              />
            ) : !hasConsent ? (
              <FeedbackNotice
                tone="warn"
                message="SMS consent is turned off for this record. Enable SMS consent before sending."
              />
            ) : !hasPhone ? (
              <FeedbackNotice
                tone="warn"
                message="Add a valid phone number on this record before sending SMS."
              />
            ) : (
              <form id="send-record-sms-form" onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label htmlFor="record-sms-body" className="block text-[11px] font-medium text-sub mb-1">
                    SMS message
                  </label>
                  <textarea
                    id="record-sms-body"
                    rows={4}
                    required
                    maxLength={1000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Write your SMS message..."
                    disabled={sending}
                    className="crm-input w-full px-3 py-2 text-xs"
                  />
                </div>

                {previewText ? (
                  <div className="crm-subtle p-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-sub">
                      <span>Final message with opt-out instructions</span>
                      <span className="num-tabular">
                        {metrics.encoding} · {metrics.segments}{' '}
                        {metrics.segments === 1 ? 'segment' : 'segments'} ·{' '}
                        {formatGhs(estimatedCost)}
                      </span>
                    </div>
                    <p className="text-main whitespace-pre-wrap leading-relaxed">
                      {previewText}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-sub">
                    Opt-out text appended automatically: <span className="text-main">{effectiveOptOut}</span>
                  </p>
                )}

                {insufficientBalance ? (
                  <FeedbackNotice
                    tone="danger"
                    message={`Insufficient wallet balance. This send requires ${formatGhs(estimatedCost)}, but only ${formatGhs(balanceNumber)} is available.`}
                  />
                ) : null}
              </form>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
