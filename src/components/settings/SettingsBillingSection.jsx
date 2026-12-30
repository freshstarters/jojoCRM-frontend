import { useCallback, useEffect, useState } from 'react'
import {
  fetchSeatBillingOverview,
  formatBillingStatusBadge,
  getSeatBillingReceiptPdfUrl,
  initiateCardSeatPayment,
  initiateMobileMoneyPrepay,
  initiateSeatTrial,
  notifySeatBillingUpdated,
  updateSeatBillingSettings,
  verifySeatBillingPayment,
} from '../../service/seatBillingService.js'
import { formatGhs } from '../../service/smsWalletService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { Modal } from '../Modal.jsx'
import { NumberInput } from '../NumberInput.jsx'
import { Select } from '../Select.jsx'
import { Switch } from '../Switch.jsx'

const INTERVAL_OPTIONS = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

const MOMO_PROVIDER_OPTIONS = [
  { value: 'mtn', label: 'MTN Mobile Money' },
  { value: 'telecel', label: 'Telecel Cash' },
  { value: 'airteltigo', label: 'AirtelTigo Money' },
]

function paymentKindLabel(kind) {
  switch (kind) {
    case 'trial_authorization':
      return 'Trial card authorization'
    case 'card_authorization_update':
      return 'Card update authorization'
    case 'card_renewal':
      return 'Card renewal'
    case 'card_payment':
      return 'Card payment'
    case 'mobile_money_prepay':
      return 'Mobile money prepay'
    default:
      return kind || 'Payment'
  }
}

function paymentStatusBadge(status) {
  if (status === 'succeeded') return { label: 'Paid', className: 'badge badge-success' }
  if (status === 'failed') return { label: 'Failed', className: 'badge badge-danger' }
  return { label: 'Pending', className: 'badge badge-warn' }
}

function formatDateOnly(isoString, timeZone) {
  if (!isoString) return 'Not scheduled'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return 'Not scheduled'
  try {
    return date.toLocaleDateString(undefined, {
      dateStyle: 'medium',
      timeZone: timeZone || 'Africa/Accra',
    })
  } catch {
    return date.toLocaleDateString(undefined, { dateStyle: 'medium' })
  }
}

export function SettingsBillingSection({
  workspace,
  permissions,
  userTimezone = 'Africa/Accra',
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug || ''
  const isOwner = Boolean(permissions?.is_owner || permissions?.can_manage_seat_plan)

  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [savingSettings, setSavingSettings] = useState(false)
  const [seatCountDraft, setSeatCountDraft] = useState(null)
  const [startingTrial, setStartingTrial] = useState(false)
  const [startingCardPay, setStartingCardPay] = useState(false)
  const [verifyingRef, setVerifyingRef] = useState(false)

  // Mobile Money Prepay modal state
  const [momoModalOpen, setMomoModalOpen] = useState(false)
  const [momoProvider, setMomoProvider] = useState('mtn')
  const [momoInterval, setMomoInterval] = useState('monthly')
  const [initiatingMomo, setInitiatingMomo] = useState(false)

  const applyOverview = useCallback(
    ({ response, data }) => {
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return false
        }
        setLoadError(data?.error || 'Could not load seat billing details.')
        return false
      }
      setLoadError('')
      setOverview(data)
      if (data?.subscription?.billing_interval) {
        setMomoInterval(data.subscription.billing_interval)
      }
      notifySeatBillingUpdated(
        data?.subscription
          ? { ...data.subscription, expiry_warning: data.expiry_warning ?? null }
          : null,
      )
      return true
    },
    [onSessionExpired],
  )

  const loadOverview = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    try {
      const res = await fetchSeatBillingOverview(workspaceSlug)
      applyOverview(res)
    } catch {
      setLoadError('Unable to reach the server to load seat billing.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, applyOverview])

  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    const ref = params.get('billing_reference') || params.get('reference') || ''

    async function init() {
      if (ref && isOwner) {
        setVerifyingRef(true)
        setError('')
        try {
          const { response, data } = await verifySeatBillingPayment(workspaceSlug, ref)
          if (cancelled) return
          if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          }
          if (response.ok) {
            setOverview(data)
            notifySeatBillingUpdated(
        data?.subscription
          ? { ...data.subscription, expiry_warning: data.expiry_warning ?? null }
          : null,
      )
            if (data?.verified) {
              setNotice(data?.message || 'Payment confirmed.')
              onAuditRecorded?.()
            } else {
              setError(data?.message || 'Payment has not completed yet.')
            }
          } else {
            setError(data?.error || 'Could not verify the Paystack billing payment.')
          }
        } catch {
          if (!cancelled) {
            setError('Unable to verify the Paystack billing payment right now.')
          }
        } finally {
          if (!cancelled) {
            setVerifyingRef(false)
            params.delete('billing_reference')
            params.delete('reference')
            params.delete('trxref')
            const nextQuery = params.toString()
            const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`
            window.history.replaceState({}, '', nextUrl)
          }
        }
      }
      if (!cancelled) {
        await loadOverview()
      }
    }

    init()
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, isOwner, loadOverview, onAuditRecorded, onSessionExpired])

  async function handleUpdateSettings(patch, successMessage) {
    setError('')
    setNotice('')
    setSavingSettings(true)
    try {
      const { response, data } = await updateSeatBillingSettings(workspaceSlug, patch)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not update billing settings.')
        return
      }
      setOverview(data)
      notifySeatBillingUpdated(
        data?.subscription
          ? { ...data.subscription, expiry_warning: data.expiry_warning ?? null }
          : null,
      )
      setNotice(successMessage)
      onAuditRecorded?.()
    } catch {
      setError('Unable to reach the server to save billing settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  async function handleStartTrial() {
    setError('')
    setNotice('')
    setStartingTrial(true)
    try {
      const { response, data } = await initiateSeatTrial(workspaceSlug, {
        billing_interval: overview?.subscription?.billing_interval || 'monthly',
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not start the 60-day trial.')
        return
      }
      if (data?.authorization_url) {
        window.location.assign(data.authorization_url)
        return
      }
      setError('Paystack did not return a checkout URL.')
    } catch {
      setError('Unable to reach Paystack right now. Please try again.')
    } finally {
      setStartingTrial(false)
    }
  }

  async function handleCardCheckout(mode = 'pay') {
    setError('')
    setNotice('')
    setStartingCardPay(true)
    try {
      const { response, data } = await initiateCardSeatPayment(workspaceSlug, {
        mode,
        billing_interval: overview?.subscription?.billing_interval || 'monthly',
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not start card checkout.')
        return
      }
      if (data?.authorization_url) {
        window.location.assign(data.authorization_url)
        return
      }
      setError('Paystack did not return a checkout URL.')
    } catch {
      setError('Unable to reach Paystack right now. Please try again.')
    } finally {
      setStartingCardPay(false)
    }
  }

  async function handleMobileMoneyCheckout(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setInitiatingMomo(true)
    try {
      const { response, data } = await initiateMobileMoneyPrepay(workspaceSlug, {
        provider: momoProvider,
        billing_interval: momoInterval,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not start mobile money checkout.')
        return
      }
      if (data?.authorization_url) {
        window.location.assign(data.authorization_url)
        return
      }
      setError('Paystack did not return a checkout URL.')
    } catch {
      setError('Unable to reach Paystack right now. Please try again.')
    } finally {
      setInitiatingMomo(false)
    }
  }

  if (loading && !overview) {
    return (
      <Card className="p-6">
        <CardListSkeleton count={4} label="Loading seat billing status" />
      </Card>
    )
  }

  if (loadError) {
    return (
      <Card className="p-6 space-y-3">
        <FeedbackNotice tone="danger" message={loadError} />
        <Button type="button" variant="secondary" className="px-3 py-1.5 text-xs" onClick={loadOverview}>
          Retry
        </Button>
      </Card>
    )
  }

  const sub = overview?.subscription || {}
  const seats = overview?.seats || {}
  const pricing = overview?.pricing || {}
  const card = overview?.card || {}
  const trialEligibility = overview?.trial_eligibility || {}
  const payments = Array.isArray(overview?.payments) ? overview.payments : []
  const statusMeta = formatBillingStatusBadge(sub.status)
  const canManage = Boolean(overview?.permissions?.can_manage_seat_plan && isOwner)
  const billingReady = Boolean(pricing.billing_ready)
  const momoUnitPrice =
    momoInterval === 'yearly' ? pricing.yearly_price_ghs : pricing.monthly_price_ghs
  const minSeats = Number(seats.minimum_billable_seats || pricing.minimum_billable_seats || 5)
  const billableSeats = Number(seats.billable_seat_count || minSeats)
  const momoTotal =
    momoUnitPrice != null ? (Number(momoUnitPrice) * billableSeats).toFixed(2) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-main tracking-tight">
            Seat Billing
          </h2>
          <p className="text-xs text-sub mt-0.5">
            Per-seat jojoCRM subscription in GHS via Paystack. Every feature is included.
          </p>
        </div>
        <span className={statusMeta.className}>{statusMeta.label}</span>
      </div>

      {verifyingRef ? (
        <FeedbackNotice tone="info" message="Confirming your Paystack payment..." />
      ) : null}
      <FeedbackNotice tone="success" message={notice} />
      <FeedbackNotice tone="danger" message={error} />

      {overview?.expiry_warning && canManage ? (
        <FeedbackNotice
          tone={overview.expiry_warning.severity === 'danger' ? 'danger' : 'warn'}
          message={`${overview.expiry_warning.title}: ${overview.expiry_warning.message}`}
        />
      ) : null}

      {!billingReady ? (
        <FeedbackNotice
          tone="warn"
          message={
            !pricing.paystack_configured
              ? 'Paystack is not configured on this server yet. Add PAYSTACK_SECRET_KEY to enable checkout.'
              : 'Per-seat GHS pricing is not configured yet. Add SEAT_PRICE_MONTHLY_GHS and SEAT_PRICE_YEARLY_GHS to enable checkout.'
          }
        />
      ) : null}

      {sub.last_charge_status === 'failed' && canManage ? (
        <FeedbackNotice
          tone="danger"
          message={`Last card charge failed${
            sub.last_charge_amount_ghs ? ` (${formatGhs(sub.last_charge_amount_ghs)})` : ''
          }${
            sub.last_charge_error ? `: ${sub.last_charge_error}` : '.'
          } Paystack does not retry a failed card charge. Update your card or pay by mobile money prepay.`}
        />
      ) : null}

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5 space-y-1">
          <div className="text-[11px] uppercase text-sub font-medium">Active seats</div>
          <div className="text-xl font-semibold text-main num-tabular">
            {seats.active_seat_count ?? 0}
          </div>
          <div className="text-[11px] text-sub">
            {seats.pending_invite_count
              ? `${seats.pending_invite_count} pending invite(s) excluded · ${billableSeats} billed`
              : `${billableSeats} seats billed (${minSeats} min)`}
          </div>
        </Card>

        <Card className="p-3.5 space-y-1">
          <div className="text-[11px] uppercase text-sub font-medium">Per-seat price</div>
          <div className="text-xl font-semibold text-main num-tabular">
            {seats.unit_price_ghs != null ? formatGhs(seats.unit_price_ghs) : 'Unconfigured'}
          </div>
          <div className="text-[11px] text-sub capitalize">
            {sub.billing_interval || 'monthly'} interval
          </div>
        </Card>

        <Card className="p-3.5 space-y-1">
          <div className="text-[11px] uppercase text-sub font-medium">Next charge estimate</div>
          <div className="text-xl font-semibold text-main num-tabular">
            {seats.estimated_next_total_ghs != null
              ? formatGhs(seats.estimated_next_total_ghs)
              : canManage
                ? 'Unconfigured'
                : 'Owner only'}
          </div>
          <div className="text-[11px] text-sub">
            {sub.payment_method === 'mobile_money'
              ? 'Prepaid — no auto-renewal'
              : sub.auto_renew
                ? 'Auto-renews by card'
                : 'Auto-renew off'}
          </div>
        </Card>

        <Card className="p-3.5 space-y-1">
          <div className="text-[11px] uppercase text-sub font-medium">
            {sub.status === 'trialing'
              ? 'Trial ends'
              : sub.payment_method === 'mobile_money'
                ? 'Prepaid until'
                : 'Next billing date'}
          </div>
          <div className="text-base font-semibold text-main num-tabular">
            {formatDateOnly(sub.next_charge_at, userTimezone)}
          </div>
          <div className="text-[11px] text-sub">
            {sub.status === 'trialing'
              ? 'First charge runs on day 60'
              : sub.payment_method === 'mobile_money'
                ? sub.mobile_money_provider_label
                  ? `Paid via ${sub.mobile_money_provider_label}`
                  : 'Paid via mobile money'
                : 'All features included'}
          </div>
        </Card>
      </div>

      {!canManage ? (
        <Card className="p-4 text-xs text-sub">
          Only the workspace Owner can manage the seat plan, payment methods, and billing history.
        </Card>
      ) : (
        <>
          {/* Plan & Trial Controls */}
          <Card className="p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-main">Plan & Billing Interval</h3>
                <p className="text-xs text-sub mt-0.5">
                  No free plan. Switching between monthly and yearly takes effect at the next billing boundary.
                </p>
              </div>
              <div className="w-40">
                <Select
                  value={sub.billing_interval || 'monthly'}
                  options={INTERVAL_OPTIONS}
                  disabled={savingSettings}
                  onChange={(nextVal) =>
                    handleUpdateSettings(
                      { billing_interval: nextVal },
                      `Billing interval updated to ${nextVal}. Takes effect on your next charge.`,
                    )
                  }
                  ariaLabel="Billing interval"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border crm-border p-3 flex items-center justify-between">
                <span className="text-sub">Monthly per seat (min {minSeats})</span>
                <span className="font-semibold text-main num-tabular">
                  {pricing.monthly_price_ghs != null
                    ? `${formatGhs(pricing.monthly_price_ghs)}${
                        pricing.minimum_monthly_total_ghs != null
                          ? ` · min ${formatGhs(pricing.minimum_monthly_total_ghs)}`
                          : ''
                      }`
                    : 'Not configured'}
                </span>
              </div>
              <div className="rounded-lg border crm-border p-3 flex items-center justify-between">
                <span className="text-sub">Yearly per seat (min {minSeats})</span>
                <span className="font-semibold text-main num-tabular">
                  {pricing.yearly_price_ghs != null
                    ? `${formatGhs(pricing.yearly_price_ghs)}${
                        pricing.minimum_yearly_total_ghs != null
                          ? ` · min ${formatGhs(pricing.minimum_yearly_total_ghs)}`
                          : ''
                      }`
                    : 'Not configured'}
                </span>
              </div>
            </div>

            <div className="rounded-lg border crm-border p-3.5 flex flex-wrap items-end justify-between gap-3 text-xs">
              <div className="space-y-0.5 max-w-md">
                <div className="font-semibold text-main">Selected / Committed Seats</div>
                <p className="text-sub">
                  Minimum {Math.max(minSeats, Number(seats.active_seat_count || 0))} seat(s).
                  You pay for selected seats even if unfilled until lowered here. Inviting users mid-cycle is never blocked.
                  {Number(seats.period_peak_active_seats || 0) > Number(seats.active_seat_count || 0) ? (
                    <span className="block mt-1 text-main num-tabular">
                      Current cycle peak active seats: {seats.period_peak_active_seats} (applies to this cycle&apos;s bill).
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="flex items-end gap-2">
                <div className="w-28">
                  <NumberInput
                    id="billing-selected-seats-input"
                    min={String(Math.max(minSeats, Number(seats.active_seat_count || 0)))}
                    max="10000"
                    step="1"
                    value={String(seatCountDraft ?? seats.selected_seat_count ?? minSeats)}
                    disabled={savingSettings}
                    onChange={(v) => setSeatCountDraft(v)}
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  loading={savingSettings}
                  disabled={
                    savingSettings ||
                    seatCountDraft === null ||
                    Number(seatCountDraft) === Number(seats.selected_seat_count ?? minSeats)
                  }
                  onClick={async () => {
                    const parsed = parseInt(String(seatCountDraft), 10)
                    const floor = Math.max(minSeats, Number(seats.active_seat_count || 0))
                    if (!Number.isFinite(parsed) || parsed < floor) {
                      setError(`Selected seats cannot be lower than ${floor}.`)
                      return
                    }
                    await handleUpdateSettings(
                      { selected_seat_count: parsed },
                      `Selected seats updated to ${parsed}. Takes effect on your next charge.`,
                    )
                    setSeatCountDraft(null)
                  }}
                  className="px-3 py-1.5 text-xs font-medium"
                >
                  Save seats
                </Button>
              </div>
            </div>

            {sub.status === 'pending_setup' ? (
              <div className="rounded-lg border crm-border p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-main">
                    {trialEligibility.eligible
                      ? `Start your ${pricing.trial_days || 60}-day card trial`
                      : 'Trial not available for this email'}
                  </div>
                  <div className="text-sub">
                    {trialEligibility.eligible
                      ? `Requires a card authorization via Paystack (${formatGhs(
                          pricing.trial_card_auth_amount_ghs || '1.00',
                        )} verification charge${
                          pricing.trial_card_auth_auto_refund ? ', auto-refunded' : ''
                        }). First seat charge is on day ${pricing.trial_days || 60}.`
                      : trialEligibility.reason || 'Only one trial is allowed per email address.'}
                  </div>
                </div>
                {trialEligibility.eligible ? (
                  <Button
                    type="button"
                    variant="primary"
                    loading={startingTrial}
                    disabled={!billingReady || startingTrial}
                    onClick={handleStartTrial}
                    className="px-3 py-1.5 text-xs font-medium"
                  >
                    Authorize Card & Start Trial
                  </Button>
                ) : null}
              </div>
            ) : null}
          </Card>

          {/* Card & Mobile Money Payment Methods */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-main">Card (Auto-renew)</h3>
                  <p className="text-xs text-sub mt-0.5">
                    Card numbers stay at Paystack. jojoCRM stores only subscription status and masked card details.
                  </p>
                </div>
                <span className={card.has_card ? 'badge badge-info' : 'badge badge-neutral'}>
                  {card.has_card ? 'Saved' : 'No card'}
                </span>
              </div>

              {card.has_card ? (
                <div className="rounded-lg border crm-border p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-main">
                      {card.brand || 'Card'} {card.last4 ? `•••• ${card.last4}` : ''}
                    </span>
                    {card.exp_month && card.exp_year ? (
                      <span className="text-sub num-tabular">
                        Exp {card.exp_month}/{card.exp_year}
                      </span>
                    ) : null}
                  </div>
                  {!card.reusable ? (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400">
                      Paystack marked this card as non-reusable. The day-60 or renewal charge may fail unless replaced.
                    </div>
                  ) : null}
                </div>
              ) : null}

              {card.has_card ? (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div className="text-xs">
                    <div className="font-medium text-main">Auto-renew on saved card</div>
                    <div className="text-sub text-[11px]">
                      Paystack does not retry a failed card charge.
                    </div>
                  </div>
                  <Switch
                    checked={Boolean(sub.auto_renew && sub.payment_method === 'card')}
                    disabled={savingSettings}
                    onChange={(nextChecked) =>
                      handleUpdateSettings(
                        { auto_renew: nextChecked },
                        nextChecked
                          ? 'Card auto-renewal enabled for your next billing date.'
                          : 'Card auto-renewal paused. Your plan will become unpaid when the current period ends.',
                      )
                    }
                    label="Toggle card auto-renewal"
                  />
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  type="button"
                  variant="primary"
                  loading={startingCardPay}
                  disabled={!billingReady || startingCardPay}
                  onClick={() => handleCardCheckout('pay')}
                  className="px-3 py-1.5 text-xs font-medium"
                >
                  Pay by Card
                </Button>
                {card.has_card ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!billingReady || startingCardPay}
                    onClick={() => handleCardCheckout('update_card')}
                    className="px-3 py-1.5 text-xs"
                  >
                    Update Card
                  </Button>
                ) : null}
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-main">Mobile Money Prepay</h3>
                <p className="text-xs text-sub mt-0.5">
                  Buy one prepaid month or year via MTN, Telecel, or AirtelTigo. Extends your paid period once and does not auto-renew.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOMO_PROVIDER_OPTIONS.map((opt) => (
                  <span key={opt.value} className="badge badge-neutral">
                    {opt.label}
                  </span>
                ))}
              </div>
              <div className="text-xs text-sub">
                If you are currently trialing or active, the prepaid period extends from your current period end date.
              </div>
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={!billingReady}
                  onClick={() => setMomoModalOpen(true)}
                  className="px-3 py-1.5 text-xs font-medium"
                >
                  Prepay with Mobile Money
                </Button>
              </div>
            </Card>
          </div>

          {/* Privacy Visibility Toggle */}
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-main">Non-Owner Visibility</h3>
              <p className="text-xs text-sub mt-0.5">
                Hide the Billing tab completely from non-Owners (also blocks read access on the billing API).
              </p>
            </div>
            <Switch
              checked={Boolean(sub.hide_billing_from_non_owners)}
              disabled={savingSettings}
              onChange={(nextChecked) =>
                handleUpdateSettings(
                  { hide_billing_from_non_owners: nextChecked },
                  nextChecked
                    ? 'Billing tab is now hidden from non-Owners.'
                    : 'Non-Owners can now view read-only seat billing status.',
                )
              }
              label="Hide Billing tab from non-Owners"
            />
          </Card>

          {/* Payment History Table */}
          <Card className="p-4 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-main">Billing History</h3>
              <p className="text-xs text-sub mt-0.5">
                Recent trial authorizations, card charges, failures, and mobile money prepayments.
              </p>
            </div>
            {payments.length === 0 ? (
              <p className="text-xs text-sub">No billing payments yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase text-sub border-b crm-border">
                      <th className="py-2 pr-3 font-medium">Reference</th>
                      <th className="py-2 pr-3 font-medium">Type</th>
                      <th className="py-2 pr-3 font-medium">Channel</th>
                      <th className="py-2 pr-3 font-medium">Seats</th>
                      <th className="py-2 pr-3 font-medium">Amount</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 font-medium text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y crm-border">
                    {payments.map((item) => {
                      const badge = paymentStatusBadge(item.status)
                      const receiptUrl =
                        item.status === 'succeeded' || item.receipt_available
                          ? getSeatBillingReceiptPdfUrl(workspaceSlug, item.id)
                          : ''
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-main">
                            {item.reference}
                          </td>
                          <td className="py-2.5 pr-3 text-body">
                            {paymentKindLabel(item.kind)}
                            {item.refund_status === 'succeeded' || item.refund_status === 'pending' ? (
                              <span className="ml-1.5 text-[10px] text-sub">
                                (refund {item.refund_status})
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 pr-3 text-sub capitalize">
                            {item.mobile_money_provider_label || item.payment_channel || '-'}
                          </td>
                          <td className="py-2.5 pr-3 text-sub num-tabular">
                            {item.seat_count}
                          </td>
                          <td className="py-2.5 pr-3 text-main font-medium num-tabular">
                            {formatGhs(item.amount_ghs)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className={badge.className}>{badge.label}</span>
                            {item.failure_reason ? (
                              <div className="text-[10px] text-sub mt-0.5 max-w-[200px] truncate" title={item.failure_reason}>
                                {item.failure_reason}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-2.5 pr-3 text-sub num-tabular whitespace-nowrap">
                            {formatDateTime(item.paid_at || item.created_at, userTimezone)}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            {receiptUrl ? (
                              <a
                                href={receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-medium hover:underline"
                                style={{ color: 'var(--brand-text)' }}
                              >
                                Download PDF
                              </a>
                            ) : (
                              <span className="text-[11px] text-sub">-</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Mobile Money Prepay Modal */}
      <Modal
        open={momoModalOpen}
        title="Mobile Money Prepay"
        subtitle="Buy a prepaid seat period with no auto-renewal"
        onClose={() => {
          if (!initiatingMomo) setMomoModalOpen(false)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={initiatingMomo}
              onClick={() => setMomoModalOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="seat-momo-prepay-form"
              variant="primary"
              loading={initiatingMomo}
              disabled={initiatingMomo || !billingReady}
              className="px-3 py-1.5 text-xs font-medium"
            >
              Continue to Paystack
            </Button>
          </>
        }
      >
        <form id="seat-momo-prepay-form" onSubmit={handleMobileMoneyCheckout} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-body mb-1">Provider</label>
            <Select
              value={momoProvider}
              options={MOMO_PROVIDER_OPTIONS}
              onChange={setMomoProvider}
              ariaLabel="Mobile money provider"
            />
          </div>
          <div>
            <label className="block font-medium text-body mb-1">Prepaid period</label>
            <Select
              value={momoInterval}
              options={INTERVAL_OPTIONS}
              onChange={setMomoInterval}
              ariaLabel="Prepaid period"
            />
          </div>
          <div className="rounded-lg border crm-border p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-sub">Billable active seats</span>
              <span className="font-medium text-main num-tabular">{billableSeats}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sub">Per-seat price</span>
              <span className="font-medium text-main num-tabular">
                {momoUnitPrice != null ? formatGhs(momoUnitPrice) : 'Not configured'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t crm-border">
              <span className="font-semibold text-main">Total prepaid amount</span>
              <span className="font-semibold text-main num-tabular">
                {momoTotal != null ? formatGhs(momoTotal) : 'Not configured'}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-sub">
            Mobile money buys one prepaid {momoInterval === 'yearly' ? 'year' : 'month'} and does not auto-renew when it ends.
          </p>
        </form>
      </Modal>
    </div>
  )
}
