import { useEffect, useState } from 'react'
import {
  disconnectMailbox,
  fetchMailboxStatus,
  getMailboxConnectUrl,
  syncMailboxNow,
  updateMailboxMode,
} from '../../service/mailboxService.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'

function providerLabel(provider) {
  if (provider === 'google') return 'Google'
  if (provider === 'microsoft') return 'Microsoft'
  return provider || 'Mailbox'
}

const MAILBOX_MODE_OPTIONS = [
  { value: 'send_only', label: 'Send from records' },
  { value: 'two_way_sync', label: 'Two-way sync' },
]

function readMailboxCallbackQuery() {
  if (typeof window === 'undefined') {
    return { notice: '', error: '', hasParams: false }
  }
  const params = new URLSearchParams(window.location.search)
  const connectedProvider = params.get('mailbox_connected')
  const connectedMode = params.get('mailbox_mode')
  const mailboxError = params.get('mailbox_error')
  let notice = ''
  if (connectedProvider) {
    notice =
      connectedMode === 'two_way_sync'
        ? `${providerLabel(connectedProvider)} mailbox connected with two-way sync.`
        : `${providerLabel(connectedProvider)} mailbox connected for sending from records.`
  }
  return {
    notice,
    error: mailboxError || '',
    hasParams: Boolean(connectedProvider || mailboxError),
  }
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
  const [selectedMode, setSelectedMode] = useState(
    initialMailbox?.mode === 'two_way_sync' ? 'two_way_sync' : 'send_only',
  )
  const [switchingMode, setSwitchingMode] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)
  const [initialCallback] = useState(() => readMailboxCallbackQuery())
  const [notice, setNotice] = useState(initialCallback.notice)
  const [error, setError] = useState(initialCallback.error)

  const loadStatus = async () => {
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
      if (data?.mailbox_connection?.mode) {
        setSelectedMode(
          data.mailbox_connection.mode === 'two_way_sync' ? 'two_way_sync' : 'send_only',
        )
      }
    } catch {
      setError('Unable to reach the server to check mailbox status.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    if (params.has('mailbox_connected') || params.has('mailbox_error')) {
      params.delete('mailbox_connected')
      params.delete('mailbox_mode')
      params.delete('mailbox_error')
      const nextSearch = params.toString()
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash || ''}`
      window.history.replaceState({}, '', nextUrl)
    }
    fetchMailboxStatus()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load mailbox status.')
          return
        }
        setStatusData(data)
        if (data?.mailbox_connection?.mode) {
          setSelectedMode(
            data.mailbox_connection.mode === 'two_way_sync' ? 'two_way_sync' : 'send_only',
          )
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to check mailbox status.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [onSessionExpired])

  const mailbox = statusData?.mailbox_connection || initialMailbox || {
    connected: false,
    provider: null,
  }
  const providers = statusData?.providers || {}
  const googleConfigured = Boolean(providers.google?.configured)
  const microsoftConfigured = Boolean(providers.microsoft?.configured)
  const needsReconnect = mailbox?.status === 'needs_reconnect'
  const isConnected = Boolean(mailbox?.connected)
  const activeMode = mailbox?.mode === 'two_way_sync' ? 'two_way_sync' : selectedMode
  const isTwoWay = isConnected && mailbox?.mode === 'two_way_sync'

  function handleConnect(provider) {
    setError('')
    setNotice('')
    window.location.assign(getMailboxConnectUrl(provider, activeMode))
  }

  async function handleModeChange(nextMode) {
    setError('')
    setNotice('')
    setSelectedMode(nextMode)

    if (!isConnected && !needsReconnect) {
      return
    }
    if (nextMode === mailbox?.mode) {
      return
    }

    setSwitchingMode(true)
    try {
      const { response, data } = await updateMailboxMode(nextMode)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not update mailbox sync mode.')
        setSelectedMode(mailbox?.mode || 'send_only')
        return
      }
      if (data?.requires_reauth && data?.authorization_url) {
        window.location.assign(data.authorization_url)
        return
      }
      setNotice(
        nextMode === 'two_way_sync'
          ? 'Two-way sync enabled. Matching Contact and Lead emails will sync automatically.'
          : 'Switched to send-only mode. New mailbox messages will not be synced.',
      )
      await loadStatus()
      await onMailboxChanged?.()
      onAuditRecorded?.()
    } catch {
      setError('Unable to reach the server while updating mailbox mode.')
      setSelectedMode(mailbox?.mode || 'send_only')
    } finally {
      setSwitchingMode(false)
    }
  }

  async function handleSyncNow() {
    setSyncing(true)
    setError('')
    setNotice('')
    try {
      const { response, data } = await syncMailboxNow({ background: false })
      if (!response.ok) {
        if (response.status === 401) {
          if (String(data?.error || '').toLowerCase().includes('reconnect')) {
            setError(data.error)
            await loadStatus()
            await onMailboxChanged?.()
            return
          }
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not sync mailbox messages.')
        await loadStatus()
        return
      }
      const count = Number(data?.synced_count || 0)
      setNotice(
        count > 0
          ? `Synced ${count} matching ${count === 1 ? 'email' : 'emails'} onto CRM records.`
          : 'Mailbox checked — no new matching emails found.',
      )
      await loadStatus()
      await onMailboxChanged?.()
      if (count > 0) {
        onAuditRecorded?.()
      }
    } catch {
      setError('Unable to reach the server while syncing mailbox.')
    } finally {
      setSyncing(false)
    }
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
          'Mailbox disconnected. Further sends and two-way sync copies are disabled until you reconnect.',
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
  const lastSyncedFormatted = formatTimestamp(mailbox?.last_synced_at)

  return (
    <>
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">Mailbox connection</h2>
            <p className="text-xs text-sub mt-0.5">
              Connect Google or Microsoft to send email from records or enable two-way sync. Mailbox consent is separate from sign-in.
            </p>
          </div>
          <span className={badgeClass}>{badgeLabel}</span>
        </div>

        <FeedbackNotice message={error} tone="danger" />
        <FeedbackNotice message={notice} tone="success" />

        {needsReconnect && mailbox.last_error ? (
          <FeedbackNotice message={mailbox.last_error} tone="warn" />
        ) : null}

        {isConnected && mailbox.last_sync_error ? (
          <FeedbackNotice message={mailbox.last_sync_error} tone="warn" />
        ) : null}

        <div className="crm-subtle p-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-medium text-main">Sync mode</div>
              <div className="text-[11px] text-sub">
                {activeMode === 'two_way_sync'
                  ? 'Copies matching inbound and outbound Contact/Lead emails as text & metadata only. Unmatched mail and file attachments stay in your mailbox.'
                  : 'Sends plain-text emails from CRM records without reading your inbox.'}
              </div>
            </div>
            <div className="w-48 shrink-0">
              <Select
                ariaLabel="Mailbox sync mode"
                value={activeMode}
                onChange={handleModeChange}
                options={MAILBOX_MODE_OPTIONS}
                disabled={loading || switchingMode || syncing || disconnecting}
              />
            </div>
          </div>

          {(isConnected || needsReconnect) && mailbox.email ? (
            <div className="pt-2 border-t crm-border space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sub">Connected address</span>
                <span className="font-medium text-main">{mailbox.email}</span>
              </div>
              {lastSentFormatted ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sub">Last sent</span>
                  <span className="text-main num-tabular">{lastSentFormatted}</span>
                </div>
              ) : null}
              {isTwoWay ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sub">Last synced</span>
                  <span className="text-main num-tabular">
                    {lastSyncedFormatted || 'Not synced yet'}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={loading || !googleConfigured || switchingMode}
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
              disabled={loading || !microsoftConfigured || switchingMode}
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

            {isTwoWay ? (
              <Button
                type="button"
                variant="secondary"
                disabled={loading || syncing || switchingMode}
                onClick={handleSyncNow}
                className="px-3 py-1.5 text-xs"
              >
                {syncing ? 'Syncing...' : 'Sync now'}
              </Button>
            ) : null}
          </div>

          {(isConnected || needsReconnect) ? (
            <Button
              type="button"
              variant="secondary"
              disabled={disconnecting || switchingMode}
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
          Disconnecting stops further email sends and two-way sync copies using{' '}
          <span className="font-medium text-main">{mailbox?.email || 'this mailbox'}</span>.
          Previously copied email activities stay on their records, and your sign-in methods remain unchanged.
        </p>
      </Modal>
    </>
  )
}
