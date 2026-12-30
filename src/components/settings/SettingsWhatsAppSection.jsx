import { useEffect, useState } from 'react'
import {
  connectWhatsApp,
  disconnectWhatsApp,
  fetchWhatsAppStatus,
  notifyWhatsAppUpdated,
} from '../../service/whatsappService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { Checkbox } from '../Checkbox.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { Modal } from '../Modal.jsx'

export function SettingsWhatsAppSection({
  workspace,
  userTimezone = 'Africa/Accra',
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug || ''
  const [loading, setLoading] = useState(true)
  const [connection, setConnection] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [phoneNumberId, setPhoneNumberId] = useState('')
  const [wabaId, setWabaId] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [verifyToken, setVerifyToken] = useState('')
  const [callingEnabled, setCallingEnabled] = useState(true)
  const [saving, setSaving] = useState(false)

  const [disconnectOpen, setDisconnectOpen] = useState(false)
  const [disconnecting, setDisconnecting] = useState(false)

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    fetchWhatsAppStatus(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load WhatsApp Business status.')
          return
        }
        const conn = data?.whatsapp_connection || null
        setConnection(conn)
        if (conn) {
          setPhoneNumberId(conn.phone_number_id || '')
          setWabaId(conn.waba_id || '')
          setCallingEnabled(conn.calling_enabled !== false)
        }
        setError('')
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server while loading WhatsApp settings.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, onSessionExpired])

  async function handleConnect(event) {
    event.preventDefault()
    if (!workspaceSlug || saving) return
    setError('')
    setNotice('')
    setSaving(true)
    try {
      const payload = {
        phone_number_id: phoneNumberId.trim(),
        waba_id: wabaId.trim(),
        access_token: accessToken.trim(),
        app_secret: appSecret.trim(),
        verify_token: verifyToken.trim(),
        calling_enabled: callingEnabled,
      }
      const { response, data } = await connectWhatsApp(workspaceSlug, payload)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not connect WhatsApp Business number.')
        return
      }
      setConnection(data?.whatsapp_connection || null)
      setAccessToken('')
      setAppSecret('')
      setVerifyToken('')
      setNotice(data?.message || 'WhatsApp Business number connected.')
      notifyWhatsAppUpdated()
      onAuditRecorded?.()
    } catch {
      setError('Unable to reach the server while connecting WhatsApp.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDisconnect() {
    if (!workspaceSlug || disconnecting) return
    setError('')
    setNotice('')
    setDisconnecting(true)
    try {
      const { response, data } = await disconnectWhatsApp(workspaceSlug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not disconnect WhatsApp Business.')
        return
      }
      setConnection(data?.whatsapp_connection || null)
      setDisconnectOpen(false)
      setNotice(
        data?.message || 'WhatsApp Business disconnected. Existing timeline logs were preserved.',
      )
      notifyWhatsAppUpdated()
      onAuditRecorded?.()
    } catch {
      setError('Unable to reach the server while disconnecting WhatsApp.')
    } finally {
      setDisconnecting(false)
    }
  }

  const isConnected = Boolean(connection?.connected)
  const canManage = Boolean(connection?.can_manage)

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-3">
          <div>
            <h2 className="text-base font-semibold text-main">
              WhatsApp Business Cloud API
            </h2>
            <p className="text-xs text-sub mt-0.5">
              Connect a Meta WhatsApp Business phone number to sync inbound and outbound chats, voice notes/audio recordings (audio stored in CRM storage; non-audio media is never stored), and WhatsApp call logs onto matching Contacts and open Leads.
            </p>
          </div>
          <span className={isConnected ? 'badge badge-success' : 'badge badge-neutral'}>
            {isConnected ? 'Connected' : 'Disconnected'}
          </span>
        </div>

        <FeedbackNotice message={error} tone="danger" />
        <FeedbackNotice message={notice} tone="success" />

        {loading ? (
          <CardListSkeleton count={2} label="Loading WhatsApp connection" />
        ) : (
          <div className="space-y-4">
            {isConnected ? (
              <div className="crm-subtle p-3.5 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sub">Business number: </span>
                    <span className="font-medium text-main num-tabular">
                      {connection.display_phone_number || connection.phone_number_id}
                    </span>
                    {connection.verified_name ? (
                      <span className="text-sub ml-1.5">({connection.verified_name})</span>
                    ) : null}
                  </div>
                  <span className="badge badge-info">
                    {connection.calling_enabled ? 'Calling webhooks enabled' : 'Messaging only'}
                  </span>
                </div>
                <div className="text-[11px] text-sub flex flex-wrap gap-x-4 gap-y-1 num-tabular">
                  <span>Phone Number ID: {connection.phone_number_id}</span>
                  <span>WABA ID: {connection.waba_id}</span>
                  {connection.connected_at ? (
                    <span>Connected: {formatDateTime(connection.connected_at, userTimezone)}</span>
                  ) : null}
                  {connection.last_webhook_at ? (
                    <span>Last webhook: {formatDateTime(connection.last_webhook_at, userTimezone)}</span>
                  ) : null}
                </div>
                {connection.last_error ? (
                  <p className="text-[11px] text-rose-600 pt-1">
                    Last sync error: {connection.last_error}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="crm-subtle p-3.5 space-y-1.5 text-xs">
              <div className="font-medium text-main">Meta Webhook Callback URLs</div>
              <p className="text-[11px] text-sub">
                Configure either URL in Meta Developer Dashboard under WhatsApp &gt; Configuration &gt; Webhook and subscribe to <code className="font-mono">messages</code> and <code className="font-mono">calls</code>.
              </p>
              <div className="space-y-1 text-[11px] font-mono text-main break-all">
                <div>Unified: {connection?.webhook_url || '/api/v1/webhooks/whatsapp/'}</div>
                <div>
                  Workspace: {connection?.workspace_webhook_url || `/api/v1/webhooks/whatsapp/${workspaceSlug}/`}
                </div>
              </div>
            </div>

            {canManage ? (
              <form onSubmit={handleConnect} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wa-phone-number-id" className="block text-[11px] font-medium text-sub mb-1">
                      Phone Number ID
                    </label>
                    <input
                      id="wa-phone-number-id"
                      type="text"
                      autoComplete="off"
                      value={phoneNumberId}
                      onChange={(e) => setPhoneNumberId(e.target.value)}
                      placeholder="e.g. 104293847123456"
                      className="crm-input w-full px-3 py-1.5 text-xs num-tabular"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="wa-waba-id" className="block text-[11px] font-medium text-sub mb-1">
                      WhatsApp Business Account ID (WABA ID)
                    </label>
                    <input
                      id="wa-waba-id"
                      type="text"
                      autoComplete="off"
                      value={wabaId}
                      onChange={(e) => setWabaId(e.target.value)}
                      placeholder="e.g. 109283746512345"
                      className="crm-input w-full px-3 py-1.5 text-xs num-tabular"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="wa-access-token" className="block text-[11px] font-medium text-sub mb-1">
                    System-User Access Token {connection?.has_access_token ? '(leave blank to keep existing)' : ''}
                  </label>
                  <input
                    id="wa-access-token"
                    type="password"
                    autoComplete="new-password"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder={connection?.has_access_token ? 'Stored securely (enter new token to replace)' : 'EAA...'}
                    className="crm-input w-full px-3 py-1.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="wa-app-secret" className="block text-[11px] font-medium text-sub mb-1">
                      Meta App Secret{' '}
                      {connection?.platform_app_secret_configured
                        ? '(optional — platform default configured)'
                        : connection?.has_app_secret
                          ? '(leave blank to keep existing)'
                          : ''}
                    </label>
                    <input
                      id="wa-app-secret"
                      type="password"
                      autoComplete="off"
                      value={appSecret}
                      onChange={(e) => setAppSecret(e.target.value)}
                      placeholder="Used to verify X-Hub-Signature-256"
                      className="crm-input w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="wa-verify-token" className="block text-[11px] font-medium text-sub mb-1">
                      Webhook Verify Token{' '}
                      {connection?.platform_verify_token_configured
                        ? '(optional — platform default configured)'
                        : connection?.has_verify_token
                          ? '(leave blank to keep existing)'
                          : ''}
                    </label>
                    <input
                      id="wa-verify-token"
                      type="password"
                      autoComplete="off"
                      value={verifyToken}
                      onChange={(e) => setVerifyToken(e.target.value)}
                      placeholder="Must match Meta Webhook Verify Token"
                      className="crm-input w-full px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <Checkbox
                    checked={callingEnabled}
                    onChange={(e) => setCallingEnabled(Boolean(e?.target?.checked))}
                    label="Sync WhatsApp Business Calling webhooks (direction, status, duration)"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t crm-border">
                  {isConnected ? (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setDisconnectOpen(true)}
                      disabled={saving || disconnecting}
                      className="px-3 py-1.5 text-xs text-rose-600"
                    >
                      Disconnect WhatsApp
                    </Button>
                  ) : (
                    <span className="text-[11px] text-sub">
                      Credentials are verified against Meta Graph API before saving.
                    </span>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={saving || !phoneNumberId.trim() || !wabaId.trim()}
                    className="px-3 py-1.5 text-xs font-medium"
                  >
                    {saving ? 'Verifying & saving...' : isConnected ? 'Update connection' : 'Verify & connect'}
                  </Button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-sub">
                Only the workspace Owner can connect or disconnect WhatsApp Business.
              </p>
            )}
          </div>
        )}
      </Card>

      <Modal
        open={disconnectOpen}
        onClose={() => (!disconnecting ? setDisconnectOpen(false) : null)}
        title="Disconnect WhatsApp Business"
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
              onClick={handleDisconnect}
              className="px-3 py-1.5 text-xs"
            >
              {disconnecting ? 'Disconnecting...' : 'Disconnect'}
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub leading-relaxed">
          Disconnecting stops new WhatsApp message, audio, and call syncing and clears stored Meta credentials. Existing WhatsApp messages, audio recordings, and call logs already on your Contacts and Leads will remain on their timelines.
        </p>
      </Modal>
    </div>
  )
}
