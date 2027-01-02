import { useEffect, useMemo, useState } from 'react'
import { AuthCardShell } from '../components/AuthCardShell.jsx'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { Checkbox } from '../components/Checkbox.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { CardListSkeleton } from '../components/LoadingSkeleton.jsx'
import { Modal } from '../components/Modal.jsx'
import { PrivacyNoticeContent } from '../components/PrivacyNoticeContent.jsx'
import { Select } from '../components/Select.jsx'
import { JojoIcon } from '../components/ai/JojoIcon.jsx'
import { WorkspaceSetupAdvisorModal } from '../components/ai/WorkspaceSetupAdvisorModal.jsx'
import { fetchPublicPrivacyNotice } from '../service/privacyService.js'
import { fetchPublicSeatPricing } from '../service/seatBillingService.js'
import { formatGhs } from '../service/smsWalletService.js'
import {
  apiPost,
  fetchAuthSession,
  fetchBusinessTypesCatalog,
} from '../utils/api.js'
import { clearWorkspaceClientCaches } from '../utils/clientCache.js'

function slugifyWorkspaceName(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

function readInitialSignupParams() {
  if (typeof window === 'undefined') {
    return { businessType: '', interval: 'monthly', seats: 5 }
  }
  const params = new URLSearchParams(window.location.search)
  const rawInterval = (params.get('interval') || '').trim().toLowerCase()
  const interval = rawInterval === 'yearly' ? 'yearly' : 'monthly'
  const rawSeats = parseInt(params.get('seats') || '', 10)
  const seats =
    Number.isFinite(rawSeats) && rawSeats >= 1 ? Math.min(10000, rawSeats) : 5
  const businessType = (params.get('business_type') || '').trim()
  return { businessType, interval, seats }
}

export function SignupScreen({
  initialSessionInfo,
  onSignedOut,
  onSignupSuccess,
  onNavigate,
}) {
  const initialParams = useMemo(() => readInitialSignupParams(), [])
  const [workspaceName, setWorkspaceName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [businessType, setBusinessType] = useState(initialParams.businessType)
  const [billingInterval, setBillingInterval] = useState(initialParams.interval)
  const [seatCount, setSeatCount] = useState(initialParams.seats)
  const [seatPricing, setSeatPricing] = useState(null)
  const [advisorOpen, setAdvisorOpen] = useState(false)
  const [advisorOverrides, setAdvisorOverrides] = useState(null)
  const [catalogData, setCatalogData] = useState(null)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [privacyNotice, setPrivacyNotice] = useState(null)
  const [privacyError, setPrivacyError] = useState('')
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false)
  const [privacyAccepted, setPrivacyAccepted] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [pendingVerification, setPendingVerification] = useState(() =>
    initialSessionInfo?.verificationRequired
      ? {
          email: initialSessionInfo.email || '',
          workspace: initialSessionInfo.workspace,
          hasSession: true,
          message:
            'Your workspace is awaiting email verification. Open the link in your email to unlock your workspace, or sign out to create a different workspace.',
        }
      : null,
  )
  const [activeSession, setActiveSession] = useState(() =>
    initialSessionInfo?.authenticated ? initialSessionInfo : null,
  )
  const [signingOut, setSigningOut] = useState(false)

  const minSeats = Math.max(1, Number(seatPricing?.minimum_billable_seats || 5))
  const effectiveSeatCount = Math.max(minSeats, Number(seatCount) || minSeats)
  const monthlyUnitPrice =
    seatPricing?.monthly_price_ghs != null ? Number(seatPricing.monthly_price_ghs) : null
  const yearlyUnitPrice =
    seatPricing?.yearly_price_ghs != null ? Number(seatPricing.yearly_price_ghs) : null
  const monthlyTotal =
    monthlyUnitPrice != null ? monthlyUnitPrice * effectiveSeatCount : null
  const yearlyTotal =
    yearlyUnitPrice != null ? yearlyUnitPrice * effectiveSeatCount : null
  const activeTotal = billingInterval === 'yearly' ? yearlyTotal : monthlyTotal
  const activeUnitPrice = billingInterval === 'yearly' ? yearlyUnitPrice : monthlyUnitPrice

  const effectiveSlug = slugEdited ? slug : slugifyWorkspaceName(workspaceName)

  const businessTypes = useMemo(
    () => catalogData?.business_types || [],
    [catalogData],
  )
  const businessTypeOptions = useMemo(
    () => businessTypes.map((bt) => ({ value: bt.key, label: bt.label })),
    [businessTypes],
  )
  const selectedBusinessType = useMemo(
    () => businessTypes.find((bt) => bt.key === businessType) || null,
    [businessTypes, businessType],
  )

  useEffect(() => {
    let cancelled = false
    async function loadCatalog() {
      setCatalogLoading(true)
      setCatalogError('')
      try {
        const { response, data } = await fetchBusinessTypesCatalog()
        if (cancelled) return
        if (!response.ok || !Array.isArray(data?.business_types)) {
          setCatalogError(data?.error || 'Could not load business types.')
          return
        }
        setCatalogData(data)
        if (initialParams.businessType) {
          const valid = data.business_types.some(
            (bt) => bt.key === initialParams.businessType,
          )
          if (!valid) {
            setBusinessType('')
          }
        }
      } catch {
        if (!cancelled) {
          setCatalogError('Unable to load business types from the server.')
        }
      } finally {
        if (!cancelled) {
          setCatalogLoading(false)
        }
      }
    }
    loadCatalog()
    fetchPublicSeatPricing()
      .then(({ response, data }) => {
        if (!cancelled && response.ok && data) {
          setSeatPricing(data)
          const minSeatsFromApi = Number(data.minimum_billable_seats || 5)
          if (Number.isFinite(minSeatsFromApi) && minSeatsFromApi >= 1) {
            setSeatCount((prev) => Math.max(prev, minSeatsFromApi))
          }
        }
      })
      .catch(() => {})
    fetchPublicPrivacyNotice()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          setPrivacyError(data?.error || 'Privacy notice is currently unavailable.')
          return
        }
        setPrivacyNotice(data)
        setPrivacyError('')
      })
      .catch(() => {
        if (!cancelled) {
          setPrivacyError('Could not load the privacy notice from the server.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [initialParams.businessType])

  useEffect(() => {
    if (initialSessionInfo !== undefined) {
      return undefined
    }
    let cancelled = false
    async function checkSession() {
      try {
        const { response, data } = await fetchAuthSession()
        if (cancelled || !response.ok) return
        if (data?.authenticated && data?.workspace?.slug) {
          setActiveSession(data)
        } else if (data?.verification_required) {
          setPendingVerification({
            email: data.email || '',
            workspace: data.workspace,
            hasSession: true,
            message:
              'Your workspace is awaiting email verification. Open the link in your email to unlock your workspace, or sign out to create a different workspace.',
          })
        }
      } catch {
        // Unauthenticated or unreachable session endpoint does not block signup view
      }
    }
    checkSession()
    return () => {
      cancelled = true
    }
  }, [initialSessionInfo])

  async function handleSignOutSession() {
    setSigningOut(true)
    setErrorMessage('')
    try {
      await apiPost('/api/v1/logout/', {})
      clearWorkspaceClientCaches({ broadcast: true })
      setActiveSession(null)
      setPendingVerification(null)
      onSignedOut?.()
      setStatusMessage('Signed out. You can now create a new workspace.')
    } catch {
      setErrorMessage('Could not sign out cleanly. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  function handleSlugChange(event) {
    const rawValue = event.target.value
    if (!rawValue) {
      setSlugEdited(false)
      setSlug('')
      return
    }
    const sanitized = rawValue
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .slice(0, 80)
    setSlugEdited(true)
    setSlug(sanitized)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setStatusMessage('')

    if (!businessType) {
      setErrorMessage('Select one of the 20 business types for your workspace.')
      return
    }
    if (!password || password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.')
      return
    }
    if (!privacyAccepted) {
      setErrorMessage('Please accept the Privacy Notice and Data Processing Terms to continue.')
      return
    }

    setSubmitting(true)

    try {
      const payload = {
        workspace_name: workspaceName,
        business_type: businessType,
        billing_interval: billingInterval,
        seat_count: effectiveSeatCount,
        email,
        password,
        privacy_terms_accepted: true,
        ...(privacyNotice?.version ? { privacy_terms_version: privacyNotice.version } : {}),
      }
      if (advisorOverrides) {
        if (advisorOverrides.contact_label) {
          payload.contact_label = advisorOverrides.contact_label
        }
        if (advisorOverrides.enable_table_keys?.length) {
          payload.enable_table_keys = advisorOverrides.enable_table_keys
        }
        if (advisorOverrides.disable_table_keys?.length) {
          payload.disable_table_keys = advisorOverrides.disable_table_keys
        }
        payload.setup_advisor_applied = true
      }
      const trimmedSlug = effectiveSlug.replace(/^-+|-+$/g, '')
      if (trimmedSlug) {
        payload.slug = trimmedSlug
      }

      const { response, data } = await apiPost('/api/v1/signup/', payload)

      if (!response.ok) {
        if (data?.verification_required) {
          setPendingVerification({
            email: data.email || email,
            workspace: data.workspace,
            hasSession: true,
            message:
              data.error ||
              'Verify your email address or sign out before creating a new workspace.',
          })
          return
        }
        setErrorMessage(
          data.error || 'Unable to create workspace. Please try again.'
        )
        return
      }

      if (data.verification_required) {
        setPendingVerification({
          email: data.user?.email || email,
          workspace: data.workspace,
          message:
            data.message ||
            'Verification message sent. Open the link in your email to unlock your workspace.',
        })
        return
      }

      if (data.workspace && data.workspace.slug) {
        onSignupSuccess(data)
      }
    } catch {
      setErrorMessage('Unable to reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendVerification() {
    if (!pendingVerification?.email) return
    setErrorMessage('')
    setStatusMessage('')
    setResending(true)
    try {
      const { response, data } = await apiPost('/api/v1/resend-verification/', {
        email: pendingVerification.email,
      })
      if (!response.ok) {
        setErrorMessage(data.error || 'Could not resend verification message.')
        return
      }
      setStatusMessage(
        data.message || 'A new verification message has been sent.'
      )
    } catch {
      setErrorMessage('Unable to reach the server. Please try again.')
    } finally {
      setResending(false)
    }
  }

  if (pendingVerification) {
    return (
      <AuthCardShell
        title="Verify your email address"
        subtitle={
          <>
            Your workspace{' '}
            <span className="font-semibold text-main">
              {pendingVerification.workspace?.name}
            </span>{' '}
            is created and stays closed until you open the verification link sent to{' '}
            <span className="font-semibold text-main">
              {pendingVerification.email}
            </span>
            .
          </>
        }
      >
        <FeedbackNotice message={pendingVerification.message} tone="info" />
        <FeedbackNotice message={statusMessage} tone="success" />
        <FeedbackNotice message={errorMessage} tone="danger" />

        <div className="space-y-2.5 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={resending}
            onClick={handleResendVerification}
            className="w-full py-2 text-xs font-medium"
          >
            {resending ? 'Sending verification email...' : 'Resend verification email'}
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => onNavigate('/login')}
            className="w-full py-2 text-xs font-medium"
          >
            Go to sign in
          </Button>
          {pendingVerification.hasSession ? (
            <Button
              type="button"
              variant="secondary"
              disabled={signingOut}
              onClick={handleSignOutSession}
              className="w-full py-2 text-xs font-medium"
            >
              {signingOut ? 'Signing out...' : 'Sign out'}
            </Button>
          ) : null}
        </div>
      </AuthCardShell>
    )
  }

  if (activeSession) {
    return (
      <AuthCardShell
        title="Already signed in"
        subtitle="Each jojoCRM account belongs to one workspace only."
      >
        <FeedbackNotice message={errorMessage} tone="danger" />

        <Card variant="subtle" className="p-3.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sub">Signed in as</span>
            <span className="font-medium text-main break-all">
              {activeSession.user?.email}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sub">Workspace</span>
            <span className="font-semibold text-main">
              {activeSession.workspace?.name}
            </span>
          </div>
        </Card>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Button
            type="button"
            variant="primary"
            className="flex-1 py-2 text-xs font-semibold"
            onClick={() => onSignupSuccess?.(activeSession)}
          >
            Return to workspace
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="flex-1 py-2 text-xs"
            disabled={signingOut}
            onClick={handleSignOutSession}
          >
            {signingOut ? 'Signing out...' : 'Sign out'}
          </Button>
        </div>
      </AuthCardShell>
    )
  }

  return (
    <AuthCardShell
      title="Create your workspace"
      subtitle="Registration runs a connection-location check and continues only when the connection is clearly in Ghana."
    >
      <FeedbackNotice message={errorMessage} tone="danger" />

      <form onSubmit={handleSubmit} className="space-y-4 text-xs" noValidate>
        <div>
          <label
            htmlFor="workspaceNameInput"
            className="block font-medium text-body mb-1"
          >
            Workspace name
          </label>
          <input
            id="workspaceNameInput"
            name="workspace_name"
            type="text"
            required
            autoComplete="organization"
            value={workspaceName}
            onChange={(event) => setWorkspaceName(event.target.value)}
            placeholder="Accra North Supply"
            className="crm-input w-full px-3 py-2"
          />
        </div>

        <div>
          <label
            htmlFor="workspaceSlugInput"
            className="block font-medium text-body mb-1"
          >
            Workspace URL
          </label>
          <div className="relative flex items-center">
            <span className="text-sub font-medium select-none absolute left-3 pointer-events-none">
              /
            </span>
            <input
              id="workspaceSlugInput"
              name="slug"
              type="text"
              autoComplete="off"
              spellCheck="false"
              maxLength={80}
              value={effectiveSlug}
              onChange={handleSlugChange}
              placeholder="accra-north-supply"
              className="crm-input w-full pl-6 pr-3 py-2 num-tabular"
            />
          </div>
          <p className="mt-1 text-[11px] text-sub">
            Lowercase letters, numbers, and hyphens only. Leave as generated or customize.
          </p>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label
              htmlFor="businessTypeSelect"
              className="block font-medium text-body"
            >
              Business type
            </label>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => setAdvisorOpen(true)}
              className="px-2.5 py-1 text-[11px] inline-flex items-center gap-1.5"
            >
              <JojoIcon className="w-3.5 h-3.5 text-[var(--brand-text)]" />
              <span>Ask Jojo Setup Advisor</span>
            </Button>
          </div>
          <Select
            id="businessTypeSelect"
            ariaLabel="Business type"
            value={businessType}
            onChange={(val) => {
              setBusinessType(val)
              setAdvisorOverrides(null)
            }}
            options={businessTypeOptions}
            placeholder={
              catalogLoading
                ? 'Loading 20 business types...'
                : 'Select one of the 20 business types'
            }
            disabled={catalogLoading || businessTypeOptions.length === 0 || submitting}
          />
          {advisorOverrides ? (
            <Card variant="subtle" className="mt-2 p-3 space-y-1.5 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="badge badge-success">Advisor setup applied</span>
                <button
                  type="button"
                  onClick={() => setAdvisorOverrides(null)}
                  className="text-sub hover:text-main underline cursor-pointer"
                >
                  Reset to pack defaults
                </button>
              </div>
              {advisorOverrides.contact_label ? (
                <div className="text-body">
                  Contact label: <span className="font-semibold text-main">{advisorOverrides.contact_label}</span>
                </div>
              ) : null}
              {advisorOverrides.enable_table_keys?.length ? (
                <div className="text-sub">
                  Extra tables to turn on: {advisorOverrides.enable_table_keys.join(', ')}
                </div>
              ) : null}
              {advisorOverrides.disable_table_keys?.length ? (
                <div className="text-sub">
                  Pack tables to keep off: {advisorOverrides.disable_table_keys.join(', ')}
                </div>
              ) : null}
            </Card>
          ) : null}
          {catalogError ? (
            <p className="mt-1 text-[11px] text-sub">{catalogError}</p>
          ) : (
            <p className="mt-1 text-[11px] text-sub">
              Creates the 5 core tables (Account, Contact, Activity, File, Tag) plus your 12-table pack.
            </p>
          )}
          {selectedBusinessType ? (
            <Card variant="subtle" className="mt-2 p-3 space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-main">
                  {selectedBusinessType.label}
                </span>
                <span className="badge badge-info num-tabular">
                  {selectedBusinessType.total_starter_tables} tables (5 core +{' '}
                  {selectedBusinessType.pack_table_count} pack)
                </span>
              </div>
              <p className="text-sub leading-relaxed">
                {selectedBusinessType.description}
              </p>
              {selectedBusinessType.default_contact_label !== 'Contact' ? (
                <div>
                  <span className="badge badge-info">
                    Contact labeled as {selectedBusinessType.default_contact_label}
                  </span>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-1">
                {selectedBusinessType.pack_objects.map((obj) => (
                  <span key={obj.key} className="badge badge-neutral">
                    {obj.label}
                  </span>
                ))}
              </div>
            </Card>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="block font-medium text-body">
              Plan &amp; Seats
            </label>
            <span className="text-[11px] text-sub">
              {seatPricing?.trial_days || 60}-day card trial · One per email
            </span>
          </div>

          <div className="rounded-lg border crm-border p-2.5 flex items-center justify-between gap-3">
            <div className="text-xs">
              <div className="font-medium text-main">Number of seats</div>
              <div className="text-[11px] text-sub">
                Minimum {minSeats} seats included per workspace
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease seats"
                disabled={effectiveSeatCount <= minSeats}
                onClick={() =>
                  setSeatCount((prev) => Math.max(minSeats, (Number(prev) || minSeats) - 1))
                }
                className="btn-secondary w-8 h-8 flex items-center justify-center text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                -
              </button>
              <input
                id="seatCountInput"
                type="number"
                min={minSeats}
                max={10000}
                step={1}
                aria-label="Number of seats"
                value={effectiveSeatCount}
                onChange={(event) => {
                  const parsed = parseInt(event.target.value, 10)
                  if (Number.isNaN(parsed)) {
                    setSeatCount(minSeats)
                  } else {
                    setSeatCount(Math.min(10000, Math.max(minSeats, parsed)))
                  }
                }}
                className="crm-input w-16 h-8 text-center text-xs font-semibold num-tabular px-1"
              />
              <button
                type="button"
                aria-label="Increase seats"
                disabled={effectiveSeatCount >= 10000}
                onClick={() =>
                  setSeatCount((prev) => Math.min(10000, (Number(prev) || minSeats) + 1))
                }
                className="btn-secondary w-8 h-8 flex items-center justify-center text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setBillingInterval('monthly')}
              className={`rounded-lg border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                billingInterval === 'monthly'
                  ? 'brand-soft border-current text-main font-semibold'
                  : 'crm-border text-body'
              }`}
            >
              <div>Monthly</div>
              <div className="text-[11px] text-sub num-tabular mt-0.5">
                {monthlyTotal != null
                  ? `${formatGhs(monthlyTotal)} / mo (${effectiveSeatCount} seats)`
                  : 'Configured in GHS'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setBillingInterval('yearly')}
              className={`rounded-lg border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                billingInterval === 'yearly'
                  ? 'brand-soft border-current text-main font-semibold'
                  : 'crm-border text-body'
              }`}
            >
              <div>Yearly</div>
              <div className="text-[11px] text-sub num-tabular mt-0.5">
                {yearlyTotal != null
                  ? `${formatGhs(yearlyTotal)} / yr (${effectiveSeatCount} seats)`
                  : 'Configured in GHS'}
              </div>
            </button>
          </div>

          <Card variant="subtle" className="p-2.5 text-[11px] space-y-0.5">
            <div className="flex items-center justify-between gap-2 text-main font-medium">
              <span>Due after {seatPricing?.trial_days || 60}-day trial</span>
              <span className="num-tabular">
                {activeTotal != null
                  ? `${formatGhs(activeTotal)} / ${billingInterval === 'yearly' ? 'year' : 'month'}`
                  : 'Configured in GHS'}
              </span>
            </div>
            <div className="text-sub num-tabular">
              {activeUnitPrice != null
                ? `${effectiveSeatCount} seats x ${formatGhs(activeUnitPrice)} per seat · Every feature included`
                : 'Every feature is included.'}
            </div>
            <div className="text-sub">
              After email verification, authorize a card in Settings &gt; Billing to start your trial. First charge runs on day {seatPricing?.trial_days || 60}.
            </div>
          </Card>
        </div>

        <div>
          <label
            htmlFor="emailInput"
            className="block font-medium text-body mb-1"
          >
            Email address
          </label>
          <input
            id="emailInput"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.com"
            className="crm-input w-full px-3 py-2"
          />
        </div>

        <div>
          <label
            htmlFor="passwordInput"
            className="block font-medium text-body mb-1"
          >
            Password
          </label>
          <input
            id="passwordInput"
            name="password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            className="crm-input w-full px-3 py-2"
          />
          <p className="mt-1 text-[11px] text-sub">
            Use at least 8 characters and avoid common passwords or your email address.
          </p>
        </div>

        <div>
          <label
            htmlFor="confirmPasswordInput"
            className="block font-medium text-body mb-1"
          >
            Confirm password
          </label>
          <input
            id="confirmPasswordInput"
            name="confirm_password"
            type="password"
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder="Repeat password"
            className="crm-input w-full px-3 py-2"
          />
        </div>

        <Card variant="subtle" className="p-3 space-y-2.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-main">
              Privacy Notice &amp; Processing Terms
            </span>
            <div className="flex items-center gap-2">
              {privacyNotice ? (
                <button
                  type="button"
                  onClick={() => setPrivacyModalOpen(true)}
                  className="text-[var(--brand-text)] hover:underline font-medium cursor-pointer"
                >
                  Read full terms
                </button>
              ) : null}
              <a
                href="/privacy"
                target="_blank"
                rel="noreferrer"
                className="text-sub hover:text-main underline"
              >
                Open page
              </a>
            </div>
          </div>

          {privacyError ? (
            <p className="text-sub leading-relaxed">{privacyError}</p>
          ) : privacyNotice ? (
            <div className="space-y-1.5 text-sub leading-relaxed">
              <p>
                Database hosted in{' '}
                <span className="font-medium text-main">
                  {privacyNotice.hosting?.database_location}
                </span>
                . Files (Cloudflare R2) hosted in{' '}
                <span className="font-medium text-main">
                  {privacyNotice.hosting?.file_storage_location}
                </span>
                . For CRM records, your workspace is the{' '}
                <span className="font-medium text-main">Data Controller</span> and jojoCRM is the{' '}
                <span className="font-medium text-main">Data Processor</span> (Ghana Act 843).
              </p>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {(privacyNotice.providers || [])
                  .filter((p) => p.enabled)
                  .map((p) => (
                    <span key={p.key} className="badge badge-neutral">
                      {p.name}
                    </span>
                  ))}
              </div>
            </div>
          ) : (
            <CardListSkeleton count={1} label="Loading hosting regions and active providers" />
          )}

          <div className="pt-1 border-t crm-border">
            <Checkbox
              id="signupPrivacyAcceptCheckbox"
              checked={privacyAccepted}
              disabled={submitting}
              onChange={(event) => setPrivacyAccepted(event.target.checked)}
            >
              <span className="text-[11px] text-body">
                I have read and accept the{' '}
                <a
                  href="/terms"
                  onClick={(event) => {
                    event.preventDefault()
                    onNavigate('/terms')
                  }}
                  className="text-main underline"
                >
                  Terms &amp; Agreement
                </a>{' '}
                and Privacy Notice &amp; Data Processing Terms.
              </span>
            </Checkbox>
          </div>
        </Card>

        <div className="pt-1">
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={submitting || !privacyAccepted}
            className="w-full py-2 text-xs font-medium"
          >
            Create workspace
          </Button>
        </div>
      </form>

      <div className="border-t crm-border pt-4 flex items-center justify-between text-xs text-sub">
        <span>Already have a workspace account?</span>
        <Button
          type="button"
          variant="secondary"
          onClick={() => onNavigate('/login')}
        >
          Sign in
        </Button>
      </div>
      <div className="flex items-center justify-center gap-3 text-[11px] text-sub">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault()
            onNavigate('/')
          }}
          className="hover:text-main underline"
        >
          Back to Home
        </a>
        <span>·</span>
        <a
          href="/pricing"
          onClick={(event) => {
            event.preventDefault()
            onNavigate('/pricing')
          }}
          className="hover:text-main underline"
        >
          Pricing
        </a>
        <span>·</span>
        <a
          href="/privacy"
          onClick={(event) => {
            event.preventDefault()
            onNavigate('/privacy')
          }}
          className="hover:text-main underline"
        >
          Privacy Notice
        </a>
        <span>·</span>
        <a
          href="/terms"
          onClick={(event) => {
            event.preventDefault()
            onNavigate('/terms')
          }}
          className="hover:text-main underline"
        >
          Terms &amp; Agreement
        </a>
      </div>

      <Modal
        open={privacyModalOpen}
        title="Privacy Notice & Data Processing Terms"
        subtitle="Hosting locations, active sub-processors, Act 843 roles, and export/deletion rights"
        onClose={() => setPrivacyModalOpen(false)}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPrivacyModalOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Close
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setPrivacyAccepted(true)
                setPrivacyModalOpen(false)
              }}
              className="px-3 py-1.5 text-xs font-medium"
            >
              Accept &amp; close
            </Button>
          </>
        }
      >
        <PrivacyNoticeContent notice={privacyNotice} />
      </Modal>

      <WorkspaceSetupAdvisorModal
        open={advisorOpen}
        onClose={() => setAdvisorOpen(false)}
        mode="onboarding"
        initialBusinessType={businessType}
        onApplyOnboarding={(applied) => {
          if (applied.business_type) {
            setBusinessType(applied.business_type)
          }
          setAdvisorOverrides({
            contact_label: applied.contact_label || '',
            enable_table_keys: applied.enable_table_keys || [],
            disable_table_keys: applied.disable_table_keys || [],
            summary: applied.summary || '',
          })
          setErrorMessage('')
        }}
      />
    </AuthCardShell>
  )
}
