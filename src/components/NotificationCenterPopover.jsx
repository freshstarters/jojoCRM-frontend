import { useCallback, useEffect, useRef, useState } from 'react'
import {
  dismissNotification,
  fetchNotificationCenter,
  markAllNotificationsRead,
  markNotificationRead,
} from '../service/notificationService.js'
import { Button } from './Button.jsx'
import { FeedbackNotice } from './FeedbackNotice.jsx'
import { Subtabs } from './Subtabs.jsx'

function formatRelativeTime(isoString) {
  if (!isoString) return ''
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return ''
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 1000))
  if (diffSec < 60) return 'Just now'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return parsed.toLocaleDateString()
}

export function NotificationCenterPopover({
  workspaceSlug,
  refreshKey = 0,
  onOpenLinkedRecord,
  onOpenSettingsTab,
  onSessionExpired,
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('inbox')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [payload, setPayload] = useState({
    notifications: [],
    mailbox_alerts: [],
    reminders: [],
    unread_count: 0,
    unread_notifications_count: 0,
    mailbox_alerts_count: 0,
    reminders_count: 0,
  })
  const containerRef = useRef(null)

  const loadNotifications = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    setError('')
    try {
      const { response, data } = await fetchNotificationCenter(workspaceSlug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not load notifications.')
        return
      }
      if (data) {
        setPayload(data)
      }
    } catch {
      setError('Network error while loading notifications.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, onSessionExpired])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications, refreshKey])

  useEffect(() => {
    if (!workspaceSlug) return undefined
    const timer = window.setInterval(() => {
      loadNotifications()
    }, 60000)
    return () => window.clearInterval(timer)
  }, [workspaceSlug, loadNotifications])

  useEffect(() => {
    if (!open) return undefined
    loadNotifications()
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open, loadNotifications])

  async function handleMarkRead(notificationId) {
    try {
      const { response, data } = await markNotificationRead(workspaceSlug, notificationId)
      if (response.ok) {
        await loadNotifications()
      } else if (response.status === 401) {
        onSessionExpired?.(data?.error || data?.detail)
      }
    } catch {
      // ignore transient error
    }
  }

  async function handleMarkAllRead() {
    try {
      const { response, data } = await markAllNotificationsRead(workspaceSlug)
      if (response.ok) {
        await loadNotifications()
      } else if (response.status === 401) {
        onSessionExpired?.(data?.error || data?.detail)
      }
    } catch {
      // ignore transient error
    }
  }

  async function handleDismiss(notificationId) {
    try {
      const { response, data } = await dismissNotification(workspaceSlug, notificationId)
      if (response.ok) {
        await loadNotifications()
      } else if (response.status === 401) {
        onSessionExpired?.(data?.error || data?.detail)
      }
    } catch {
      // ignore transient error
    }
  }

  function handleOpenRecord(objectType, objectId) {
    if (!objectType || !objectId) return
    setOpen(false)
    onOpenLinkedRecord?.(objectType, objectId)
  }

  const unreadCount = Number(payload.unread_count || 0)
  const remindersCount = Number(payload.reminders_count || 0)
  const mailboxAlerts = payload.mailbox_alerts || []
  const notifications = payload.notifications || []
  const reminders = payload.reminders || []

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="icon"
        onClick={() => setOpen((prev) => !prev)}
        data-tooltip="Notifications"
        aria-label="Notifications"
        aria-expanded={open}
        className="relative"
      >
        <svg
          className="w-4 h-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 ? (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-1 -right-1 min-w-[1.05rem] h-[1.05rem] px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold leading-none flex items-center justify-center num-tabular"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : remindersCount > 0 ? (
          <span
            data-testid="notification-reminder-dot"
            className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-500"
          />
        ) : null}
      </Button>

      {open ? (
        <div
          className="crm-card shadow-xl w-[22rem] sm:w-[25rem] max-h-[32rem] flex flex-col absolute right-0 mt-2 z-50 overflow-hidden"
          role="dialog"
          aria-label="Notification Center"
        >
          <div className="px-4 py-3 border-b crm-border flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-main">Notification Center</h3>
              <p className="text-[11px] text-sub num-tabular">
                {unreadCount} unread, {remindersCount} reminder{remindersCount === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {tab === 'inbox' && Number(payload.unread_notifications_count || 0) > 0 ? (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-medium text-brand hover:underline"
                >
                  Mark all read
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenSettingsTab?.('notifications')
                }}
                className="text-[11px] font-medium text-sub hover:text-main"
              >
                Preferences
              </button>
            </div>
          </div>

          <div className="px-3 pt-2 border-b crm-border">
            <Subtabs
              tabs={[
                { id: 'inbox', label: `Inbox (${notifications.length + mailboxAlerts.length})` },
                { id: 'reminders', label: `Reminders (${reminders.length})` },
              ]}
              activeId={tab}
              onChange={setTab}
              ariaLabel="Notification sections"
            />
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {error ? <FeedbackNotice message={error} tone="danger" /> : null}
            {loading && notifications.length === 0 && reminders.length === 0 ? (
              <p className="text-xs text-sub py-4 text-center">Loading notifications...</p>
            ) : null}

            {tab === 'inbox' ? (
              <>
                {mailboxAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="crm-subtle p-3 rounded-xl border border-rose-500/30 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-danger">Mailbox reconnect required</span>
                      <span className="text-[11px] text-sub uppercase">{alert.provider}</span>
                    </div>
                    <p className="text-xs font-medium text-main">{alert.email}</p>
                    <p className="text-[11px] text-sub">{alert.message}</p>
                    <div>
                      <Button
                        type="button"
                        variant="secondary"
                        className="px-2.5 py-1 text-[11px]"
                        onClick={() => {
                          setOpen(false)
                          onOpenSettingsTab?.(alert.action_subtab || 'security')
                        }}
                      >
                        Reconnect mailbox
                      </Button>
                    </div>
                  </div>
                ))}

                {notifications.length === 0 && mailboxAlerts.length === 0 && !loading ? (
                  <p className="text-xs text-sub py-6 text-center">No unread or active notifications.</p>
                ) : null}

                {notifications.map((item) => (
                  <div
                    key={item.id}
                    className={`crm-subtle p-3 rounded-xl space-y-1.5 ${
                      item.is_read ? 'opacity-75' : 'border border-sky-500/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!item.is_read ? (
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                        ) : null}
                        <span className="text-xs font-semibold text-main truncate">{item.title}</span>
                      </div>
                      <span className="text-[10px] text-sub shrink-0">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>
                    {item.message ? (
                      <p className="text-[11px] text-body whitespace-pre-wrap">{item.message}</p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div>
                        {item.target_object_type && item.target_object_id ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenRecord(item.target_object_type, item.target_object_id)
                            }
                            className="text-[11px] font-medium text-brand hover:underline"
                          >
                            Open {item.target_label || item.target_object_type}
                          </button>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {!item.is_read ? (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(item.id)}
                            className="text-[11px] text-sub hover:text-main"
                          >
                            Mark read
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleDismiss(item.id)}
                          className="text-[11px] text-rose-600 hover:underline"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </>
            ) : null}

            {tab === 'reminders' ? (
              <>
                {reminders.length === 0 && !loading ? (
                  <p className="text-xs text-sub py-6 text-center">
                    No active reminders for your enabled preferences.
                  </p>
                ) : null}
                {reminders.map((rem) => (
                  <div key={rem.id} className="crm-subtle p-3 rounded-xl space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="badge badge-warn">{rem.category_label}</span>
                      {rem.object_type && rem.object_id ? (
                        <button
                          type="button"
                          onClick={() => handleOpenRecord(rem.object_type, rem.object_id)}
                          className="text-[11px] font-medium text-brand hover:underline"
                        >
                          Open
                        </button>
                      ) : null}
                    </div>
                    <p className="text-xs font-medium text-main">{rem.title}</p>
                    {rem.subtitle ? <p className="text-[11px] text-sub">{rem.subtitle}</p> : null}
                  </div>
                ))}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
