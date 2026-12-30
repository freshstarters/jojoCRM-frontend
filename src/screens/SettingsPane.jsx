import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { CardListSkeleton } from '../components/LoadingSkeleton.jsx'
import { Modal } from '../components/Modal.jsx'
import { Select } from '../components/Select.jsx'
import { SettingsAppearanceSection } from '../components/SettingsAppearanceSection.jsx'
import { SettingsInvoiceStatusesSection } from '../components/SettingsInvoiceStatusesSection.jsx'
import { SettingsLayoutsSection } from '../components/SettingsLayoutsSection.jsx'
import { SettingsPacksSection } from '../components/SettingsPacksSection.jsx'
import { SettingsPeopleSection } from '../components/SettingsPeopleSection.jsx'
import { SettingsPipelinesSection } from '../components/SettingsPipelinesSection.jsx'
import { SettingsRolesSection } from '../components/SettingsRolesSection.jsx'
import { SettingsScriptsSection } from '../components/SettingsScriptsSection.jsx'
import { SettingsTicketStatusesSection } from '../components/SettingsTicketStatusesSection.jsx'
import { SettingsWorkspaceSection } from '../components/SettingsWorkspaceSection.jsx'
import { SettingsBillingSection } from '../components/settings/SettingsBillingSection.jsx'
import { SettingsActiveSessionsCard } from '../components/settings/SettingsActiveSessionsCard.jsx'
import { SettingsMailboxSection } from '../components/settings/SettingsMailboxSection.jsx'
import { SettingsNotificationsSection } from '../components/settings/SettingsNotificationsSection.jsx'
import { SettingsPrivacySection } from '../components/settings/SettingsPrivacySection.jsx'
import { SettingsSmsWalletSection } from '../components/settings/SettingsSmsWalletSection.jsx'
import { SettingsWhatsAppSection } from '../components/settings/SettingsWhatsAppSection.jsx'
import { Subtabs } from '../components/Subtabs.jsx'
import { UserAvatar } from '../components/UserAvatar.jsx'
import {
  renamePasskeyCredential,
  setAccountInitialPassword,
} from '../service/crmService.js'
import { deleteUserAvatar, uploadUserAvatar } from '../service/themeService.js'
import { apiDelete, apiGet, apiPatch, apiPost } from '../utils/api.js'
import { getSettingsTabs } from '../utils/catalog.js'
import { getTimezoneOptions } from '../utils/timezones.js'
import {
  createPasskeyCredential,
  formatWebAuthnError,
  isWebAuthnSupported,
} from '../utils/webauthn.js'

function formatTimestamp(isoString, timeZone) {
  if (!isoString) return 'Never used'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Recently'
  try {
    return date.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timeZone || 'Africa/Accra',
    })
  } catch {
    return date.toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  }
}

export function SettingsPane({
  workspace,
  user,
  permissions,
  permissionsRevision = 0,
  seatBillingSummary = null,
  activeTab: controlledTab,
  onTabChange,
  onWorkspaceUpdated,
  themeData = null,
  onThemeUpdated,
  onUserUpdated,
  onAuditRecorded,
  onNotificationsChanged,
  onSessionExpired,
  onWorkspaceDeleted,
}) {
  const isOwner = Boolean(permissions?.is_owner || permissions?.can_manage_seat_plan)
  const canViewBilling =
    isOwner ||
    !(seatBillingSummary?.hide_billing_from_non_owners === true)
  const settingsTabs = useMemo(
    () => getSettingsTabs(workspace, { canViewBilling }),
    [workspace, canViewBilling],
  )
  const validTabIds = useMemo(
    () => new Set(settingsTabs.map((tab) => tab.id)),
    [settingsTabs],
  )
  const [internalTab, setInternalTab] = useState('workspace')
  const activeTab = validTabIds.has(controlledTab)
    ? controlledTab
    : validTabIds.has(internalTab)
      ? internalTab
      : 'workspace'

  function handleTabChange(nextTab) {
    setInternalTab(nextTab)
    onTabChange?.(nextTab)
  }
  const [methods, setMethods] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [draftTimezone, setDraftTimezone] = useState(null)
  const selectedTimezone = draftTimezone ?? (user?.timezone || 'Africa/Accra')
  const [savingTimezone, setSavingTimezone] = useState(false)
  const [timezoneError, setTimezoneError] = useState('')
  const [timezoneStatus, setTimezoneStatus] = useState('')
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [avatarStatus, setAvatarStatus] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordStatus, setPasswordStatus] = useState('')

  const [unlinkTarget, setUnlinkTarget] = useState(null)
  const [unlinkingProvider, setUnlinkingProvider] = useState(false)

  const [passkeyLabel, setPasskeyLabel] = useState('')
  const [registering, setRegistering] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [renamingPasskeyId, setRenamingPasskeyId] = useState(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [savingPasskeyId, setSavingPasskeyId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [actionStatus, setActionStatus] = useState('')

  const timezoneOptions = useMemo(
    () => getTimezoneOptions(selectedTimezone),
    [selectedTimezone],
  )

  const fetchMethods = useCallback(async () => {
    try {
      const { response, data } = await apiGet('/api/v1/auth/methods/')
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setLoadError(data.error || 'Could not load sign-in methods.')
        return
      }
      setLoadError('')
      setMethods(data)
    } catch {
      setLoadError('Could not load sign-in methods.')
    } finally {
      setLoading(false)
    }
  }, [onSessionExpired])

  useEffect(() => {
    let cancelled = false
    apiGet('/api/v1/auth/methods/')
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          setLoadError(data.error || 'Could not load sign-in methods.')
          return
        }
        setLoadError('')
        setMethods(data)
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Could not load sign-in methods.')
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

  async function handleSaveTimezone(event) {
    event.preventDefault()
    setTimezoneError('')
    setTimezoneStatus('')
    setSavingTimezone(true)
    try {
      const { response, data } = await apiPatch('/api/v1/account/profile/', {
        timezone: selectedTimezone,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setTimezoneError(data?.error || 'Could not update timezone.')
        return
      }
      if (data?.user) {
        onUserUpdated?.(data.user)
        setDraftTimezone(null)
      }
      if (data?.changed) {
        onAuditRecorded?.()
      }
      setTimezoneStatus(data?.message || `Timezone updated to ${selectedTimezone}.`)
    } catch {
      setTimezoneError('Unable to reach the server. Please try again.')
    } finally {
      setSavingTimezone(false)
    }
  }

  async function handleUploadAvatar(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setAvatarError('')
    setAvatarStatus('')
    setAvatarBusy(true)
    try {
      const { response, data } = await uploadUserAvatar(file)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setAvatarError(data?.error || 'Could not upload profile photo.')
        return
      }
      onUserUpdated?.(
        data?.user || {
          ...(user || {}),
          avatar_url: data?.avatar_url || null,
        },
      )
      onAuditRecorded?.()
      setAvatarStatus(data?.message || 'Profile photo updated.')
    } catch {
      setAvatarError('Unable to reach the server. Please try again.')
    } finally {
      setAvatarBusy(false)
    }
  }

  async function handleRemoveAvatar() {
    setAvatarError('')
    setAvatarStatus('')
    setAvatarBusy(true)
    try {
      const { response, data } = await deleteUserAvatar()
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setAvatarError(data?.error || 'Could not remove profile photo.')
        return
      }
      onUserUpdated?.(
        data?.user || {
          ...(user || {}),
          avatar_url: null,
        },
      )
      onAuditRecorded?.()
      setAvatarStatus(data?.message || 'Profile photo removed.')
    } catch {
      setAvatarError('Unable to reach the server. Please try again.')
    } finally {
      setAvatarBusy(false)
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordStatus('')

    const hasExistingPassword = Boolean(methods?.has_password)
    if (hasExistingPassword && !currentPassword) {
      setPasswordError('Enter your current password.')
      return
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }

    setChangingPassword(true)
    try {
      const { response, data } = hasExistingPassword
        ? await apiPost('/api/v1/account/password/change/', {
            current_password: currentPassword,
            new_password: newPassword,
          })
        : await setAccountInitialPassword(newPassword)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setPasswordError(
          data?.error ||
            (hasExistingPassword
              ? 'Could not update password.'
              : 'Could not set initial password.'),
        )
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordStatus(
        data?.message ||
          (hasExistingPassword
            ? 'Your password has been updated.'
            : 'Your password has been set.'),
      )
      onAuditRecorded?.()
      if (!hasExistingPassword) {
        await fetchMethods()
      }
    } catch {
      setPasswordError('Unable to reach the server. Please try again.')
    } finally {
      setChangingPassword(false)
    }
  }

  async function handleConfirmUnlink() {
    if (!unlinkTarget) return
    setActionError('')
    setActionStatus('')
    setUnlinkingProvider(true)
    try {
      const { response, data } = await apiDelete(
        `/api/v1/auth/providers/${encodeURIComponent(unlinkTarget)}/`,
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not unlink sign-in identity.')
        setUnlinkTarget(null)
        return
      }
      const providerLabel = unlinkTarget === 'google' ? 'Google' : 'Microsoft'
      setUnlinkTarget(null)
      setActionStatus(
        data?.message ||
          `${providerLabel} sign-in unlinked. Email and password login remains active.`,
      )
      onAuditRecorded?.()
      await fetchMethods()
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setUnlinkingProvider(false)
    }
  }

  async function handleRegisterPasskey(event) {
    event.preventDefault()
    setActionError('')
    setActionStatus('')

    if (!isWebAuthnSupported()) {
      setActionError('Passkeys are not supported in this browser.')
      return
    }

    setRegistering(true)
    try {
      const { response: optRes, data: optData } = await apiPost(
        '/api/v1/auth/passkey/register/options/',
        { name: passkeyLabel.trim() }
      )
      if (!optRes.ok || !optData.options) {
        if (optRes.status === 401) {
          onSessionExpired?.(optData?.error || optData?.detail)
          return
        }
        setActionError(optData.error || 'Could not start passkey registration.')
        return
      }

      const credential = await createPasskeyCredential(optData.options)
      const { response: verifyRes, data: verifyData } = await apiPost(
        '/api/v1/auth/passkey/register/verify/',
        {
          credential,
          name: passkeyLabel.trim(),
        }
      )
      if (!verifyRes.ok) {
        if (verifyRes.status === 401) {
          onSessionExpired?.(verifyData?.error || verifyData?.detail)
          return
        }
        setActionError(verifyData.error || 'Could not verify new passkey.')
        return
      }

      setPasskeyLabel('')
      setActionStatus(
        `Passkey "${verifyData.passkey?.name || 'Passkey'}" registered. Email and password sign-in remains active.`
      )
      onAuditRecorded?.()
      await fetchMethods()
    } catch (err) {
      setActionError(formatWebAuthnError(err))
    } finally {
      setRegistering(false)
    }
  }

  async function handleSavePasskeyRename(event, passkeyId) {
    event.preventDefault()
    const trimmed = renameDraft.trim()
    if (!trimmed) {
      setActionError('Passkey label is required.')
      return
    }
    setActionError('')
    setActionStatus('')
    setSavingPasskeyId(passkeyId)
    try {
      const { response, data } = await renamePasskeyCredential(passkeyId, trimmed)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data?.error || 'Could not rename passkey.')
        return
      }
      setRenamingPasskeyId(null)
      setRenameDraft('')
      setActionStatus(data?.message || `Passkey renamed to "${trimmed}".`)
      if (data?.changed) {
        onAuditRecorded?.()
      }
      await fetchMethods()
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setSavingPasskeyId(null)
    }
  }

  async function handleDeletePasskey(passkeyId) {
    setActionError('')
    setActionStatus('')
    setDeletingId(passkeyId)
    try {
      const { response, data } = await apiDelete(
        `/api/v1/auth/passkey/${passkeyId}/`
      )
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setActionError(data.error || 'Could not remove passkey.')
        return
      }
      setActionStatus('Passkey removed from your account.')
      onAuditRecorded?.()
      await fetchMethods()
    } catch {
      setActionError('Unable to reach the server. Please try again.')
    } finally {
      setDeletingId(null)
    }
  }

  const email = methods?.email || user?.email || ''
  const userTimezone = user?.timezone || 'Africa/Accra'
  const googleInfo = methods?.providers?.google
  const microsoftInfo = methods?.providers?.microsoft
  const mailbox = methods?.mailbox_connection || {
    connected: false,
    provider: null,
  }
  const passkeys = methods?.passkeys || []

  return (
    <section id="pane-settings" className="space-y-5 w-full max-w-4xl mx-auto my-6">
      <div className="pb-4 border-b crm-border">
        <h1 className="text-xl font-semibold text-main tracking-tight">
          Settings
        </h1>
        <p className="text-xs text-sub mt-0.5">
          Manage your workspace profile, starter packs, members, roles, and account security.
        </p>
      </div>

      <Subtabs
        tabs={settingsTabs}
        activeId={activeTab}
        onChange={handleTabChange}
        ariaLabel="Settings sections"
        scrollable
      />

      {activeTab === 'workspace' && (
        <SettingsWorkspaceSection
          workspace={workspace}
          permissions={permissions}
          onWorkspaceUpdated={onWorkspaceUpdated}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'packs' && (
        <SettingsPacksSection
          workspace={workspace}
          permissions={permissions}
          onWorkspaceUpdated={onWorkspaceUpdated}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'security' && (
        <>
          {loading && (
            <Card className="p-6">
              <CardListSkeleton count={4} label="Loading sign-in settings" />
            </Card>
          )}

          {!loading && loadError && (
            <Card className="p-6">
              <p className="text-xs text-sub">{loadError}</p>
            </Card>
          )}

          {!loading && !loadError && (
            <div className="space-y-5">
              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-main">
                      Profile & timezone
                    </h2>
                    <p className="text-xs text-sub mt-0.5">
                      Signed in as <span className="font-medium text-main">{email}</span>.
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      permissions?.is_owner ? 'badge-info' : 'badge-neutral'
                    }`}
                  >
                    {permissions?.role_name ||
                      (permissions?.is_owner ? 'Owner' : 'Staff')}
                  </span>
                </div>

                <FeedbackNotice message={avatarError} tone="danger" />
                <FeedbackNotice message={avatarStatus} tone="success" />
                <FeedbackNotice message={timezoneError} tone="danger" />
                <FeedbackNotice message={timezoneStatus} tone="success" />

                <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b crm-border">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      email={email}
                      avatarUrl={user?.avatar_url}
                      size="lg"
                    />
                    <div>
                      <div className="text-xs font-medium text-main">Profile photo</div>
                      <p className="text-[11px] text-sub">
                        PNG, JPEG, or WebP up to 2 MB. Shown in the sidebar and workspace directory.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer">
                      <span>{avatarBusy ? 'Updating...' : 'Upload photo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={avatarBusy}
                        onChange={handleUploadAvatar}
                      />
                    </label>
                    {user?.avatar_url ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={avatarBusy}
                        onClick={handleRemoveAvatar}
                        className="px-3 py-1.5 text-xs font-medium"
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>

                <form
                  onSubmit={handleSaveTimezone}
                  className="flex flex-col sm:flex-row gap-3 sm:items-end text-xs"
                >
                  <div className="flex-1 space-y-1.5">
                    <label
                      htmlFor="account-timezone-select"
                      className="block text-xs font-medium text-main"
                    >
                      IANA timezone
                    </label>
                    <Select
                      id="account-timezone-select"
                      ariaLabel="Account timezone"
                      value={selectedTimezone}
                      onChange={setDraftTimezone}
                      options={timezoneOptions}
                      disabled={savingTimezone}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={savingTimezone}
                    disabled={savingTimezone}
                    className="px-4 py-2 text-xs font-medium shrink-0"
                  >
                    {savingTimezone ? 'Saving...' : 'Save timezone'}
                  </Button>
                </form>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-main">
                      Password
                    </h2>
                    <p className="text-xs text-sub mt-0.5">
                      {methods?.has_password
                        ? 'Update your password after verifying your current password. Your active session stays signed in.'
                        : 'Set an initial password for email-and-password sign-in without leaving your signed-in session.'}
                    </p>
                  </div>
                  <span
                    className={`badge ${
                      methods?.has_password ? 'badge-success' : 'badge-neutral'
                    }`}
                  >
                    {methods?.has_password ? 'Configured' : 'Not set'}
                  </span>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
                  <input
                    type="text"
                    autoComplete="username"
                    value={user?.email || ''}
                    readOnly
                    className="hidden"
                    aria-hidden="true"
                    tabIndex={-1}
                  />
                  <FeedbackNotice message={passwordError} tone="danger" />
                  <FeedbackNotice message={passwordStatus} tone="success" />

                  <div
                    className={`grid grid-cols-1 ${
                      methods?.has_password ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                    } gap-3`}
                  >
                    {methods?.has_password ? (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="current-password-input"
                          className="block font-medium text-main"
                        >
                          Current password
                        </label>
                        <input
                          id="current-password-input"
                          type="password"
                          autoComplete="current-password"
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          className="crm-input w-full px-3 py-2 text-sm"
                          disabled={changingPassword}
                        />
                      </div>
                    ) : null}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="new-password-input"
                        className="block font-medium text-main"
                      >
                        {methods?.has_password ? 'New password' : 'Password'}
                      </label>
                      <input
                        id="new-password-input"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 8 characters"
                        className="crm-input w-full px-3 py-2 text-sm"
                        disabled={changingPassword}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="confirm-new-password-input"
                        className="block font-medium text-main"
                      >
                        {methods?.has_password ? 'Confirm new password' : 'Confirm password'}
                      </label>
                      <input
                        id="confirm-new-password-input"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="crm-input w-full px-3 py-2 text-sm"
                        disabled={changingPassword}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      loading={changingPassword}
                      disabled={changingPassword}
                      className="px-4 py-2 text-xs font-medium"
                    >
                      {changingPassword
                        ? methods?.has_password
                          ? 'Updating...'
                          : 'Setting password...'
                        : methods?.has_password
                          ? 'Update password'
                          : 'Set password'}
                    </Button>
                  </div>
                </form>
              </Card>

              <FeedbackNotice message={actionError} tone="danger" />
              <FeedbackNotice message={actionStatus} tone="success" />

              <SettingsActiveSessionsCard
                userTimezone={userTimezone}
                onAuditRecorded={onAuditRecorded}
                onSessionExpired={onSessionExpired}
              />

              <Card className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-main">
                      Sign-in methods
                    </h2>
                    <p className="text-xs text-sub mt-0.5">
                      All sign-in methods open the same verified account ({email}).
                    </p>
                  </div>
                  <span className="badge badge-success">Verified email</span>
                </div>

                <div className="divide-y crm-border text-xs">
                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-main">Email and password</div>
                      <div className="text-sub">
                        Always available alongside Google, Microsoft, and passkeys.
                      </div>
                    </div>
                    <span
                      className={`badge ${
                        methods?.has_password ? 'badge-success' : 'badge-neutral'
                      }`}
                    >
                      {methods?.has_password ? 'Active' : 'Not set'}
                    </span>
                  </div>

                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-main">Google</div>
                      <div className="text-sub">
                        {googleInfo?.linked
                          ? `Last used: ${formatTimestamp(googleInfo.last_used_at, userTimezone)}`
                          : 'Sign in using your matching Google account email.'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`badge ${
                          googleInfo?.linked
                            ? 'badge-success'
                            : googleInfo?.configured
                              ? 'badge-neutral'
                              : 'badge-warn'
                        }`}
                      >
                        {googleInfo?.linked
                          ? 'Linked'
                          : googleInfo?.configured
                            ? 'Available'
                            : 'Not configured'}
                      </span>
                      {googleInfo?.linked ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setUnlinkTarget('google')}
                          className="px-2.5 py-1 text-xs"
                        >
                          Unlink
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  <div className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-main">Microsoft</div>
                      <div className="text-sub">
                        {microsoftInfo?.linked
                          ? `Last used: ${formatTimestamp(microsoftInfo.last_used_at, userTimezone)}`
                          : 'Sign in using your matching Microsoft account email.'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`badge ${
                          microsoftInfo?.linked
                            ? 'badge-success'
                            : microsoftInfo?.configured
                              ? 'badge-neutral'
                              : 'badge-warn'
                        }`}
                      >
                        {microsoftInfo?.linked
                          ? 'Linked'
                          : microsoftInfo?.configured
                            ? 'Available'
                            : 'Not configured'}
                      </span>
                      {microsoftInfo?.linked ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setUnlinkTarget('microsoft')}
                          className="px-2.5 py-1 text-xs"
                        >
                          Unlink
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </Card>

          <SettingsMailboxSection
            initialMailbox={mailbox}
            userTimezone={userTimezone}
            onMailboxChanged={async () => {
              await fetchMethods()
              await onUserUpdated?.()
            }}
            onAuditRecorded={onAuditRecorded}
            onSessionExpired={onSessionExpired}
          />

          <Card className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b crm-border pb-3">
              <div>
                <h2 className="text-base font-semibold text-main">Passkeys</h2>
                <p className="text-xs text-sub mt-0.5">
                  Optional passwordless sign-in. Registering a passkey does not disable email and password or require a second factor.
                </p>
              </div>
              <span className="badge badge-info num-tabular">
                {passkeys.length} registered
              </span>
            </div>

            <form
              onSubmit={handleRegisterPasskey}
              className="flex flex-col sm:flex-row gap-2 text-xs"
            >
              <input
                type="text"
                maxLength={100}
                value={passkeyLabel}
                onChange={(event) => setPasskeyLabel(event.target.value)}
                placeholder="Passkey label (optional, e.g. Work laptop)"
                aria-label="Passkey label"
                className="crm-input flex-1 px-3 py-2"
              />
              <Button
                type="submit"
                variant="primary"
                loading={registering}
                disabled={registering}
                className="px-4 py-2 text-xs font-medium shrink-0"
              >
                {registering ? 'Waiting for passkey...' : 'Register passkey'}
              </Button>
            </form>

            {passkeys.length === 0 ? (
              <p className="text-xs text-sub">No passkeys registered yet.</p>
            ) : (
              <div className="divide-y crm-border text-xs">
                {passkeys.map((pk) => {
                  const isRenaming = renamingPasskeyId === pk.id
                  const isSavingRename = savingPasskeyId === pk.id
                  return (
                    <div
                      key={pk.id}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      {isRenaming ? (
                        <form
                          onSubmit={(e) => handleSavePasskeyRename(e, pk.id)}
                          className="flex flex-1 flex-wrap items-center gap-2"
                        >
                          <input
                            type="text"
                            maxLength={100}
                            required
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            aria-label={`Rename passkey ${pk.name}`}
                            className="crm-input flex-1 min-w-[12rem] px-3 py-1.5 text-xs"
                            disabled={isSavingRename}
                          />
                          <Button
                            type="submit"
                            variant="primary"
                            loading={isSavingRename}
                            disabled={isSavingRename}
                            className="px-2.5 py-1 text-xs font-medium"
                          >
                            {isSavingRename ? 'Saving...' : 'Save'}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isSavingRename}
                            onClick={() => {
                              setRenamingPasskeyId(null)
                              setRenameDraft('')
                            }}
                            className="px-2.5 py-1 text-xs"
                          >
                            Cancel
                          </Button>
                        </form>
                      ) : (
                        <>
                          <div>
                            <div className="font-medium text-main">{pk.name}</div>
                            <div className="text-sub">
                              Added {formatTimestamp(pk.created_at, userTimezone)} · Last used:{' '}
                              {formatTimestamp(pk.last_used_at, userTimezone)}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={deletingId === pk.id}
                              onClick={() => {
                                setActionError('')
                                setActionStatus('')
                                setRenamingPasskeyId(pk.id)
                                setRenameDraft(pk.name || '')
                              }}
                              className="px-2.5 py-1 text-xs"
                            >
                              Rename
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={deletingId === pk.id}
                              onClick={() => handleDeletePasskey(pk.id)}
                              className="px-2.5 py-1 text-xs"
                            >
                              {deletingId === pk.id ? 'Removing...' : 'Remove'}
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
            </div>
          )}
        </>
      )}

      {activeTab === 'people' && (
        <SettingsPeopleSection
          workspace={workspace}
          user={user}
          permissions={permissions}
          permissionsRevision={permissionsRevision}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'roles' && (
        <SettingsRolesSection
          workspace={workspace}
          workspaceSlug={workspace?.slug}
          permissions={permissions}
          permissionsRevision={permissionsRevision}
          onWorkspaceUpdated={onWorkspaceUpdated}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'pipelines' && (
        <SettingsPipelinesSection
          workspace={workspace}
          permissions={permissions}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'invoice-statuses' && (
        <SettingsInvoiceStatusesSection
          workspace={workspace}
          permissions={permissions}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'ticket-statuses' && (
        <SettingsTicketStatusesSection
          workspace={workspace}
          permissions={permissions}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'layouts' && (
        <SettingsLayoutsSection
          workspace={workspace}
          permissions={permissions}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'appearance' && (
        <SettingsAppearanceSection
          workspace={workspace}
          themeData={themeData}
          onThemeUpdated={onThemeUpdated}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'scripts' && (
        <SettingsScriptsSection
          workspace={workspace}
          permissions={permissions}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'billing' && (
        <SettingsBillingSection
          workspace={workspace}
          permissions={permissions}
          userTimezone={user?.timezone || 'Africa/Accra'}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'sms-wallet' && (
        <SettingsSmsWalletSection
          workspace={workspace}
          permissions={permissions}
          userTimezone={user?.timezone || 'Africa/Accra'}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'whatsapp' && (
        <SettingsWhatsAppSection
          workspace={workspace}
          userTimezone={user?.timezone || 'Africa/Accra'}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'notifications' && (
        <SettingsNotificationsSection
          workspace={workspace}
          workspaceSlug={workspace?.slug || ''}
          onPreferencesChanged={onNotificationsChanged}
          onSessionExpired={onSessionExpired}
        />
      )}

      {activeTab === 'privacy' && (
        <SettingsPrivacySection
          workspace={workspace}
          permissions={permissions}
          userTimezone={user?.timezone || 'Africa/Accra'}
          onAuditRecorded={onAuditRecorded}
          onSessionExpired={onSessionExpired}
          onWorkspaceDeleted={onWorkspaceDeleted}
        />
      )}

      <Modal
        open={Boolean(unlinkTarget)}
        title={`Unlink ${unlinkTarget === 'google' ? 'Google' : 'Microsoft'} sign-in`}
        subtitle="Remove this external identity from your account"
        onClose={() => {
          if (!unlinkingProvider) setUnlinkTarget(null)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              className="px-3 py-1.5 text-xs"
              disabled={unlinkingProvider}
              onClick={() => setUnlinkTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              className="px-3 py-1.5 text-xs font-semibold"
              loading={unlinkingProvider}
              disabled={unlinkingProvider}
              onClick={handleConfirmUnlink}
            >
              {unlinkingProvider
                ? 'Unlinking...'
                : `Unlink ${unlinkTarget === 'google' ? 'Google' : 'Microsoft'}`}
            </Button>
          </>
        }
      >
        <p className="text-xs text-sub leading-relaxed">
          Unlinking {unlinkTarget === 'google' ? 'Google' : 'Microsoft'} only disconnects that sign-in identity. Email and password sign-in and your active session remain unaffected.
        </p>
      </Modal>
    </section>
  )
}
