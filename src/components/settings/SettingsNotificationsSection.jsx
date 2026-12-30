import { useCallback, useEffect, useState } from 'react'
import {
  LEAD_WINDOW_OPTIONS,
  SUBSCRIPTION_WINDOW_OPTIONS,
  fetchNotificationPreferences,
  updateNotificationPreferences,
} from '../../service/notificationService.js'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { Select } from '../Select.jsx'
import { Switch } from '../Switch.jsx'

export function SettingsNotificationsSection({
  workspace,
  workspaceSlug,
  onPreferencesChanged,
  onSessionExpired,
}) {
  const [prefs, setPrefs] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const enabledKeys = workspace?.enabled_object_keys
  const hasEnabledSet = Array.isArray(enabledKeys) && enabledKeys.length > 0
  const isEnabled = (key) => !hasEnabledSet || enabledKeys.includes(key)

  const loadPrefs = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    setError('')
    try {
      const { response, data } = await fetchNotificationPreferences(workspaceSlug)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not load notification preferences.')
        return
      }
      setPrefs(data?.preferences || null)
    } catch {
      setError('Network error while loading notification preferences.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, onSessionExpired])

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    fetchNotificationPreferences(workspaceSlug)
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setError(data?.error || 'Could not load notification preferences.')
          return
        }
        setPrefs(data?.preferences || null)
        setError('')
      })
      .catch(() => {
        if (!cancelled) setError('Network error while loading notification preferences.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, onSessionExpired])

  async function savePatch(patch) {
    if (!workspaceSlug || !prefs) return
    const optimistic = { ...prefs, ...patch }
    setPrefs(optimistic)
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const { response, data } = await updateNotificationPreferences(workspaceSlug, patch)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not save notification preferences.')
        await loadPrefs()
        return
      }
      setPrefs(data?.preferences || optimistic)
      setNotice('Notification preferences saved.')
      onPreferencesChanged?.()
    } catch {
      setError('Network error while saving notification preferences.')
      await loadPrefs()
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Card className="p-6">
        <CardListSkeleton count={3} label="Loading notification preferences" />
      </Card>
    )
  }

  if (!prefs) {
    return (
      <Card className="p-6">
        <FeedbackNotice message={error || 'Notification preferences unavailable.'} tone="danger" />
      </Card>
    )
  }

  return (
    <Card className="p-6 space-y-5">
      <div className="border-b crm-border pb-4">
        <h2 className="text-base font-semibold text-main">Reminders & Notification Center</h2>
        <p className="text-xs text-sub mt-0.5">
          Enable or mute reminder categories in your topbar Notification Center and choose lead-time windows.
        </p>
      </div>

      {error ? <FeedbackNotice message={error} tone="danger" /> : null}
      {notice ? <FeedbackNotice message={notice} tone="success" /> : null}

      <div className="divide-y crm-border">
        {isEnabled('activity') ? (
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-main">Overdue assigned tasks</p>
              <p className="text-[11px] text-sub">
                Surface incomplete Activity tasks assigned to you past their due time.
              </p>
            </div>
            <Switch
              checked={prefs.overdue_tasks_enabled}
              disabled={saving}
              ariaLabel="Overdue assigned tasks"
              onChange={(val) => savePatch({ overdue_tasks_enabled: val })}
            />
          </div>
        ) : null}

        {isEnabled('appointment') ? (
          <div className="py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-[14rem] flex-1">
              <p className="text-xs font-medium text-main">Upcoming appointments</p>
              <p className="text-[11px] text-sub">
                Remind you of upcoming Appointments within the selected lead-time window.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-40">
                <Select
                  value={String(prefs.upcoming_appointments_days)}
                  options={LEAD_WINDOW_OPTIONS}
                  disabled={saving || !prefs.upcoming_appointments_enabled}
                  ariaLabel="Upcoming appointments window"
                  onChange={(val) => savePatch({ upcoming_appointments_days: Number(val) })}
                />
              </div>
              <Switch
                checked={prefs.upcoming_appointments_enabled}
                disabled={saving}
                ariaLabel="Upcoming appointments"
                onChange={(val) => savePatch({ upcoming_appointments_enabled: val })}
              />
            </div>
          </div>
        ) : null}

        {isEnabled('visit') ? (
          <div className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-main">Visit follow-ups</p>
              <p className="text-[11px] text-sub">
                Highlight Visits assigned to you that have a pending follow-up note.
              </p>
            </div>
            <Switch
              checked={prefs.visit_followups_enabled}
              disabled={saving}
              ariaLabel="Visit follow-ups"
              onChange={(val) => savePatch({ visit_followups_enabled: val })}
            />
          </div>
        ) : null}

        {isEnabled('contract') ? (
          <div className="py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-[14rem] flex-1">
              <p className="text-xs font-medium text-main">Expiring contracts</p>
              <p className="text-[11px] text-sub">
                Alert on active Contracts approaching their end or renewal date.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-40">
                <Select
                  value={String(prefs.expiring_contracts_days)}
                  options={LEAD_WINDOW_OPTIONS}
                  disabled={saving || !prefs.expiring_contracts_enabled}
                  ariaLabel="Expiring contracts window"
                  onChange={(val) => savePatch({ expiring_contracts_days: Number(val) })}
                />
              </div>
              <Switch
                checked={prefs.expiring_contracts_enabled}
                disabled={saving}
                ariaLabel="Expiring contracts"
                onChange={(val) => savePatch({ expiring_contracts_enabled: val })}
              />
            </div>
          </div>
        ) : null}

        {isEnabled('policy') ? (
          <div className="py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-[14rem] flex-1">
              <p className="text-xs font-medium text-main">Policy renewals</p>
              <p className="text-[11px] text-sub">
                Alert on Policies approaching their renewal date.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-40">
                <Select
                  value={String(prefs.policy_renewals_days)}
                  options={LEAD_WINDOW_OPTIONS}
                  disabled={saving || !prefs.policy_renewals_enabled}
                  ariaLabel="Policy renewals window"
                  onChange={(val) => savePatch({ policy_renewals_days: Number(val) })}
                />
              </div>
              <Switch
                checked={prefs.policy_renewals_enabled}
                disabled={saving}
                ariaLabel="Policy renewals"
                onChange={(val) => savePatch({ policy_renewals_enabled: val })}
              />
            </div>
          </div>
        ) : null}

        {isEnabled('customer_subscription') ? (
          <div className="py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-[14rem] flex-1">
              <p className="text-xs font-medium text-main">Due customer subscriptions</p>
              <p className="text-[11px] text-sub">
                Alert on active Customer Subscriptions whose next billing date is due.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-44">
                <Select
                  value={String(prefs.due_subscriptions_days)}
                  options={SUBSCRIPTION_WINDOW_OPTIONS}
                  disabled={saving || !prefs.due_subscriptions_enabled}
                  ariaLabel="Due subscriptions window"
                  onChange={(val) => savePatch({ due_subscriptions_days: Number(val) })}
                />
              </div>
              <Switch
                checked={prefs.due_subscriptions_enabled}
                disabled={saving}
                ariaLabel="Due customer subscriptions"
                onChange={(val) => savePatch({ due_subscriptions_enabled: val })}
              />
            </div>
          </div>
        ) : null}
      </div>
    </Card>
  )
}
