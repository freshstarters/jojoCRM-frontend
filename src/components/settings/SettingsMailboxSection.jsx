import { useEffect, useState } from 'react'
import {
  disconnectMailbox,
  fetchMailboxStatus,
  getMailboxConnectUrl,
} from '../../service/mailboxService.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'

function providerLabel(provider) {
  if (provider === 'google') return 'Google'
  if (provider === 'microsoft') return 'Microsoft'
  return provider || 'Mailbox'
}

export function SettingsMailboxSection({
  initialMailbox = null,
  userTimezone = 'Africa/Accra',
  onMailboxChanged,
  onAuditRecorded,
  onSessionExpired,
}) {
  const [statusData, setStatusData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function loadStatus() {
    setLoading(true)
    try {
      const { response, data } = await fetchMailboxStatus()
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not load mailbox status.')
        return
      }
      setStatusData(data)
    } catch {
      setError('Unable to reach the server to check mailbox status.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const connectedProvider = params.get('mailbox_connected')
    const mailboxError = params.get('mailbox_error')
    if (connectedProvider) {
      setNotice(`${providerLabel(connectedProvider)} mailbox connected for sending from records.`)
      params.delete('mailbox_connected')
    }
    if (mailboxError) {
      setError(mailboxError)
      params.delete('mailbox_error')
    }
    if (connectedProvider || mailboxError) {
      const nextSearch = params.toString()
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash || ''}`
      window.history.replaceState({}, '', nextUrl)
    }
    loadStatus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const mailbox = statusData?.mailbox_connection || initialMailbox || {
    connected: false,
    provider: null,
  }
  const providers = statusData?.providers || {}
  const googleConfigured = Boolean(providers.google?.configured)
  const microsoftConfigured = Boolean(providers.microsoft?.configured)
  const needsReconnect = mailbox?.status === 'needs_reconnect'
  const isConnected = Boolean(mailbox?.connected)

  function handleConnect(provider) {
    setError('')
    setNotice('')
    window.location.assign(getMailboxConnectUrl(provider))
  }

  async function handleConfirmDisconnect() {
    setDisconnecting(true)
    setError('')
    setNotice('')
    try {
      const { response, data } = await disconnectMailbox()
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not disconnect mailbox.')
        setDisconnectOpen(false)
        return
      }
      setDisconnectOpen(false)
      setNotice(
        data?.message ||
          'Mailbox disconnected. Further sends from records are disabled until you reconnect.',
      )
      await loadStatus()
      await onMailboxChanged?.()
      onAuditRecorded?.()
    } catch {
      setError('Unable to reach the server while disconnecting mailbox.')
      setDisconnectOpen(false)
    } finally {
      setDisconnecting(false)
    }
  }

  function formatTimestamp(isoString) {
    if (!isoString) return null
    const date = new Date(isoString)
    if (Number.isNaN(date.getTime())) return null
    try {
      return date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: userTimezone || 'Africa/Accra',
      })
    } catch {
      return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    }
  }

  const badgeClass = isConnected
    ? 'badge badge-success'
    : needsReconnect
      ? 'badge badge-warn'
      : 'badge badge-neutral'

  const badgeLabel = isConnected
    ? `Connected (${providerLabel(mailbox.provider)})`
    : needsReconnect
      ? `Reconnect required (${providerLabel(mailbox.provider)})`
      : 'Not connected'

  const lastSentFormatted = formatTimestamp(mailbox?.last_sent_at)

  return (
    <>
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">Mailbox connection</h2>
            <p className="text-xs text-sub mt-0.5">
              Connect Google or Microsoft to send email from records as yourself. Mailbox consent is separate from sign-in.
            </p>
          </div>
          <span className={badgeClass}>{badgeLabel}</span>
        </div>

        <FeedbackNotice message={error} tone="danger" />
        <FeedbackNotice message={notice} tone="success" />

        {needsReconnect && mailbox.last_error ? (
          <FeedbackNotice message={mailbox.last_error} tone="warn" />
        ) : null}

        {(isConnected || needsReconnect) && mailbox.email ? (
          <div className="crm-subtle p-3 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sub">Connected address</span>
              <span className="font-medium text-main">{mailbox.email}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sub">Mode</span>
              <span className="text-main">Send from records</span>
            </div>
            {lastSentFormatted ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sub">Last sent</span>
                <span className="text-main num-tabular">{lastSentFormatted}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={loading || !googleConfigured}
              onClick={() => handleConnect('google')}
              className="px-3 py-1.5 text-xs"
            >
              {isConnected && mailbox.provider === 'google'
                ? 'Reconnect Google'
                : needsReconnect && mailbox.provider === 'google'
                  ? 'Reconnect Google mailbox'
                  : 'Connect Google mailbox'}
            </Button>
            {!loading && !googleConfigured ? (
              <span className="badge badge-warn">Google not configured</span>
            ) : null}

            <Button
              type="button"
              variant="secondary"
              disabled={loading || !microsoftConfigured}
              onClick={() => handleConnect('microsoft')}
              className="px-3 py-1.5 text-xs"
            >
              {isConnected && mailbox.provider === 'microsoft'
                ? 'Reconnect Microsoft'
                : needsReconnect && mailbox.provider === 'microsoft'
                  ? 'Reconnect Microsoft mailbox'
                  : 'Connect Microsoft mailbox'}
            </Button>
            {!loading && !microsoftConfigured ? (
              <span className="badge badge-warn">Microsoft not configured</span>
            ) : null}
          </div>

          {(isConnected || needsReconnect) ? (
            <Button
              type="button"
              variant="secondary"
              disabled={disconnecting}
              onClick={() => setDisconnectOpen(true)}
              className="px-3 py-1.5 text-xs text-rose-600"
            >
              Disconnect mailbox
            </Button>
          ) : null}
        </div>
      </Card>

      <Modal
        open={disconnectOpen}
        title="Disconnect mailbox?"
        subtitle={mailbox?.email || ''}
        onClose={() => {
          if (!disconnecting) setDisconnectOpen(false)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={disconnecting}
              onClick={() => setDisconnectOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={disconnecting}
              onClick={handleConfirmDisconnect}
              className="px-3 py-1.5 text-xs font-semibold"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect mailbox'}
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub leading-relaxed">
          Disconnecting stops further email sends from records using{' '}
          <span className="font-medium text-main">{mailbox?.email || 'this mailbox'}</span>.
          Previously logged email activities stay on their records, and your sign-in methods remain unchanged.
        </p>
      </Modal>
    </>
  )
}
