import { useEffect, useState } from 'react'
import {
  fetchActiveSessions,
  revokeUserSession,
  signOutOtherSessions,
} from '../../service/sessionService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { Modal } from '../Modal.jsx'

export function SettingsActiveSessionsCard({
  userTimezone = 'Africa/Accra',
  onAuditRecorded,
  onSessionExpired,
}) {
  const [sessions, setSessions] = useState([])
  const [otherCount, setOtherCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [signingOutOthers, setSigningOutOthers] = useState(false)
  const [revokingId, setRevokingId] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchActiveSessions()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load active sessions.')
          return
        }
        setError('')
        setSessions(Array.isArray(data?.sessions) ? data.sessions : [])
        setOtherCount(Number(data?.other_sessions_count || 0))
      })
      .catch(() => {
        if (!cancelled) {
          setError('Network error while loading active sessions.')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [onSessionExpired])

  async function handleConfirmSignOutOthers() {
    setError('')
    setNotice('')
    setSigningOutOthers(true)
    try {
      const { response, data } = await signOutOtherSessions()
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not sign out other devices.')
        return
      }
      setSessions(Array.isArray(data?.sessions) ? data.sessions : [])
      setOtherCount(Number(data?.other_sessions_count || 0))
      setNotice(data?.message || 'Signed out all other devices.')
      setConfirmOpen(false)
      onAuditRecorded?.()
    } catch {
      setError('Network error while signing out other devices.')
    } finally {
      setSigningOutOthers(false)
    }
  }

  async function handleRevokeSession(sessionId) {
    setError('')
    setNotice('')
    setRevokingId(sessionId)
    try {
      const { response, data } = await revokeUserSession(sessionId)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not sign out that session.')
        return
      }
      setSessions(Array.isArray(data?.sessions) ? data.sessions : [])
      setOtherCount(Number(data?.other_sessions_count || 0))
      setNotice(data?.message || 'Device session signed out.')
      onAuditRecorded?.()
    } catch {
      setError('Network error while signing out that session.')
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <Card className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b crm-border pb-3">
        <div>
          <h2 className="text-base font-semibold text-main">Active sessions</h2>
          <p className="text-xs text-sub mt-0.5">
            Devices currently signed in to your account. Sign out unrecognized sessions immediately.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          disabled={loading || otherCount === 0 || signingOutOthers}
          onClick={() => setConfirmOpen(true)}
          className="px-3 py-1.5 text-xs font-medium shrink-0"
        >
          Sign out all other devices
        </Button>
      </div>

      <FeedbackNotice message={error} tone="danger" />
      <FeedbackNotice message={notice} tone="success" />

      {loading ? (
        <CardListSkeleton count={2} label="Loading active sessions" />
      ) : sessions.length === 0 ? (
        <p className="text-xs text-sub">No active sessions found.</p>
      ) : (
        <div className="divide-y crm-border text-xs">
          {sessions.map((item) => (
            <div
              key={item.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-main">{item.device_label}</span>
                  {item.is_current ? (
                    <span className="badge badge-success">Current device</span>
                  ) : (
                    <span className="badge badge-neutral">Other device</span>
                  )}
                </div>
                <div className="text-[11px] text-sub num-tabular">
                  {item.ip_address ? `IP ${item.ip_address} · ` : ''}
                  Signed in {formatDateTime(item.created_at, userTimezone)} · Last active{' '}
                  {formatDateTime(item.last_seen_at, userTimezone)}
                </div>
              </div>
              {!item.is_current ? (
                <Button
                  type="button"
                  variant="secondary"
                  loading={revokingId === item.id}
                  disabled={revokingId === item.id || signingOutOthers}
                  onClick={() => handleRevokeSession(item.id)}
                  className="px-2.5 py-1 text-[11px] text-rose-600"
                >
                  Sign out
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={confirmOpen}
        title="Sign out all other devices?"
        subtitle="Revoke every other browser session on your account"
        onClose={() => {
          if (!signingOutOthers) setConfirmOpen(false)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={signingOutOthers}
              onClick={() => setConfirmOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={signingOutOthers}
              disabled={signingOutOthers}
              onClick={handleConfirmSignOutOthers}
              className="px-3 py-1.5 text-xs font-medium"
            >
              Sign out other devices
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub leading-relaxed">
          All other signed-in browsers and devices ({otherCount}) will be signed out immediately. This current session will stay active.
        </p>
      </Modal>
    </Card>
  )
}
