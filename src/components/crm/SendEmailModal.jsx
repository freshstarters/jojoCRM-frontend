import { useEffect, useState } from 'react'
import { fetchMailboxStatus, sendRecordEmail } from '../../service/mailboxService.js'
import { Button } from '../Button.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'

function extractDefaultRecipients(record) {
  if (!record) return ''
  const candidates = []
  if (typeof record.email === 'string' && record.email.trim()) {
    candidates.push(record.email.trim())
  }
  if (typeof record.contact?.email === 'string' && record.contact.email.trim()) {
    candidates.push(record.contact.email.trim())
  }
  if (typeof record.account?.email === 'string' && record.account.email.trim()) {
    candidates.push(record.account.email.trim())
  }
  if (Array.isArray(record.linked_records)) {
    for (const group of record.linked_records) {
      if (!Array.isArray(group?.items)) continue
      for (const item of group.items) {
        if (typeof item?.email === 'string' && item.email.trim()) {
          candidates.push(item.email.trim())
        }
      }
    }
  }
  const unique = Array.from(new Set(candidates.map((v) => v.toLowerCase())))
  return unique[0] || ''
}

function providerLabel(provider) {
  if (provider === 'google') return 'Google'
  if (provider === 'microsoft') return 'Microsoft'
  return provider || 'Mailbox'
}

export function SendEmailModal({
  open,
  onClose,
  workspaceSlug,
  objectKey,
  objectLabel,
  record,
  onSent,
  onSessionExpired,
}) {
  const [mailbox, setMailbox] = useState(null)
  const [loadedKey, setLoadedKey] = useState('')
  const [toInput, setToInput] = useState('')
  const [ccInput, setCcInput] = useState('')
  const [bccInput, setBccInput] = useState('')
  const [showCcBcc, setShowCcBcc] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [wasOpenKey, setWasOpenKey] = useState('')

  const requestKey = open ? `${workspaceSlug || ''}:${objectKey || ''}:${record?.id || ''}` : ''
  if (requestKey && requestKey !== wasOpenKey) {
    setWasOpenKey(requestKey)
    setError('')
    setToInput(extractDefaultRecipients(record))
    setCcInput('')
    setBccInput('')
    setShowCcBcc(false)
    setSubject('')
    setBody('')
  } else if (!open && wasOpenKey) {
    setWasOpenKey('')
  }

  const loadingMailbox = Boolean(open && loadedKey !== requestKey)

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false

    fetchMailboxStatus()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not check mailbox connection.')
          return
        }
        setMailbox(data?.mailbox_connection || { connected: false, provider: null })
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to check mailbox status.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedKey(requestKey)
      })

    return () => {
      cancelled = true
    }
  }, [open, requestKey, onSessionExpired])

  const isConnected = Boolean(mailbox?.connected)
  const needsReconnect = mailbox?.status === 'needs_reconnect'

  async function handleSubmit(event) {
    event.preventDefault()
    if (!isConnected || sending) return
    setError('')
    setSending(true)
    try {
      const { response, data } = await sendRecordEmail(
        workspaceSlug,
        objectKey,
        record.id,
        {
          to: toInput,
          cc: ccInput,
          bcc: bccInput,
          subject,
          body,
        },
      )
      if (!response.ok) {
        if (response.status === 401) {
          if (data?.error && data.error.toLowerCase().includes('reconnect')) {
            setMailbox((prev) => ({
              ...(prev || {}),
              connected: false,
              status: 'needs_reconnect',
              last_error: data.error,
            }))
            setError(data.error)
            return
          }
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not send email.')
        return
      }
      onSent?.(data?.activity)
      onClose?.()
    } catch {
      setError('Unable to reach the server while sending email.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Send email"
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
          {isConnected ? (
            <Button
              type="submit"
              form="send-record-email-form"
              variant="primary"
              disabled={sending || loadingMailbox}
              className="px-3 py-1.5 text-xs font-medium"
            >
              {sending ? 'Sending...' : 'Send email'}
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                if (workspaceSlug) {
                  window.location.assign(`/${workspaceSlug}/settings?tab=security`)
                }
              }}
              className="px-3 py-1.5 text-xs font-medium"
            >
              Open mailbox settings
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <FeedbackNotice message={error} tone="danger" />

        {loadingMailbox ? (
          <p className="text-sub py-2">Checking connected mailbox...</p>
        ) : !isConnected ? (
          <FeedbackNotice
            tone="warn"
            message={
              needsReconnect
                ? mailbox?.last_error ||
                  'Your mailbox connection expired or was revoked. Reconnect it in Settings before sending email.'
                : 'No mailbox is connected. Connect a Google or Microsoft mailbox in Settings to send email from records.'
            }
          />
        ) : (
          <form id="send-record-email-form" onSubmit={handleSubmit} className="space-y-3">
            <div className="crm-subtle px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sub">From</span>
              <span className="font-medium text-main">
                {mailbox.email} ({providerLabel(mailbox.provider)})
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="record-email-to" className="text-[11px] font-medium text-sub">
                  To (comma-separated)
                </label>
                {!showCcBcc ? (
                  <button
                    type="button"
                    onClick={() => setShowCcBcc(true)}
                    className="text-[11px] text-main underline hover:opacity-80"
                  >
                    Add CC / BCC
                  </button>
                ) : null}
              </div>
              <input
                id="record-email-to"
                type="text"
                required
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                placeholder="recipient@example.com"
                disabled={sending}
                className="crm-input w-full px-3 py-1.5 text-xs"
              />
            </div>

            {showCcBcc ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label htmlFor="record-email-cc" className="block text-[11px] font-medium text-sub mb-1">
                    CC
                  </label>
                  <input
                    id="record-email-cc"
                    type="text"
                    value={ccInput}
                    onChange={(e) => setCcInput(e.target.value)}
                    placeholder="cc@example.com"
                    disabled={sending}
                    className="crm-input w-full px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="record-email-bcc" className="block text-[11px] font-medium text-sub mb-1">
                    BCC
                  </label>
                  <input
                    id="record-email-bcc"
                    type="text"
                    value={bccInput}
                    onChange={(e) => setBccInput(e.target.value)}
                    placeholder="bcc@example.com"
                    disabled={sending}
                    className="crm-input w-full px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label htmlFor="record-email-subject" className="block text-[11px] font-medium text-sub mb-1">
                Subject
              </label>
              <input
                id="record-email-subject"
                type="text"
                required
                maxLength={255}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject"
                disabled={sending}
                className="crm-input w-full px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label htmlFor="record-email-body" className="block text-[11px] font-medium text-sub mb-1">
                Message
              </label>
              <textarea
                id="record-email-body"
                rows={6}
                required
                maxLength={20000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message..."
                disabled={sending}
                className="crm-input w-full px-3 py-2 text-xs"
              />
            </div>
          </form>
        )}
      </div>
    </Modal>
  )
}
