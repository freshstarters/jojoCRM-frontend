import { useEffect, useState } from 'react'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ArrowRightIcon } from '../Icons.jsx'
import { CardListSkeleton } from '../LoadingSkeleton.jsx'
import { Subtabs } from '../Subtabs.jsx'
import { fetchPublicSeatPricing } from '../../service/seatBillingService.js'
import {
  AnimatedGhsNumber,
  MagneticButton,
  SpotlightBentoCard,
} from './MotionPrimitives.jsx'

const INTERVAL_TABS = [
  { id: 'monthly', label: 'Monthly Billing' },
  { id: 'yearly', label: 'Yearly Billing' },
]

export function PricingBreakdownSection({
  onNavigate,
  authenticatedWorkspaceSlug = '',
  showFullPolicyGrid = true,
}) {
  const [pricing, setPricing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [interval, setInterval] = useState('monthly')
  const [seatCount, setSeatCount] = useState(5)
  const [isDraggingSlider, setIsDraggingSlider] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchPublicSeatPricing()
      .then(({ response, data }) => {
        if (cancelled) return
        if (!response.ok) {
          setError(data?.error || 'Could not load configured GHS seat pricing.')
          return
        }
        setPricing(data)
        const floor = Math.max(1, Number(data?.minimum_billable_seats || 5))
        setSeatCount((prev) => Math.max(floor, prev))
        setError('')
      })
      .catch(() => {
        if (!cancelled) {
          setError('Unable to reach the server to load configured GHS seat pricing.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const minSeats = Math.max(1, Number(pricing?.minimum_billable_seats || 5))
  const effectiveSeats = Math.max(minSeats, Number(seatCount) || minSeats)
  const trialDays = Number(pricing?.trial_days || 60)
  const pricingConfigured = Boolean(
    pricing?.pricing_configured &&
      pricing?.monthly_price_ghs != null &&
      pricing?.yearly_price_ghs != null,
  )

  const monthlyUnit = pricingConfigured ? Number(pricing.monthly_price_ghs) : null
  const yearlyUnit = pricingConfigured ? Number(pricing.yearly_price_ghs) : null
  const activeUnit = interval === 'yearly' ? yearlyUnit : monthlyUnit
  const activeTotal = activeUnit !== null ? activeUnit * effectiveSeats : null
  const annualSavings =
    monthlyUnit !== null && yearlyUnit !== null
      ? Math.max(0, monthlyUnit * 12 * effectiveSeats - yearlyUnit * effectiveSeats)
      : 0

  const momoProviders =
    Array.isArray(pricing?.mobile_money_providers) && pricing.mobile_money_providers.length > 0
      ? pricing.mobile_money_providers.map((p) => p.label).join(', ')
      : 'MTN, Telecel, AirtelTigo'

  function handleStartTrial() {
    if (!onNavigate) return
    if (authenticatedWorkspaceSlug) {
      onNavigate(`/${authenticatedWorkspaceSlug}/settings/billing`)
      return
    }
    const params = new URLSearchParams({
      seats: String(effectiveSeats),
      interval,
    })
    onNavigate(`/signup?${params.toString()}`)
  }

  return (
    <div className="space-y-6">
      {loading ? (
        <CardListSkeleton count={2} label="Loading configured GHS seat pricing" />
      ) : error ? (
        <FeedbackNotice tone="danger" message={error} />
      ) : !pricingConfigured ? (
        <FeedbackNotice
          tone="warn"
          message="GHS per-seat pricing rates (SEAT_PRICE_MONTHLY_GHS and SEAT_PRICE_YEARLY_GHS) are not yet configured in this environment. Contact us or check back once seat pricing is enabled."
        />
      ) : (
        <SpotlightBentoCard className="p-5 sm:p-7 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b crm-border pb-5">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-info">All Features Included</span>
                <span className="badge badge-neutral">No Free Plan</span>
                <span className="badge badge-success num-tabular">
                  {trialDays}-Day Card Trial
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-semibold text-main tracking-tight">
                Transparent Per-Seat GHS Pricing
              </h3>
              <p className="text-xs text-sub max-w-xl">
                Every workspace includes all 20 industry packs, custom tables, automations, scripts, Jojo AI assists, and audit history. Billed per active verified seat in Ghana cedis (GHS) via Paystack.
              </p>
            </div>

            <Subtabs
              tabs={INTERVAL_TABS}
              activeId={interval}
              onChange={setInterval}
              ariaLabel="Billing interval"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Interactive seat calculator */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label
                    htmlFor="mktSeatCountInput"
                    className="block text-xs font-semibold text-main"
                  >
                    Active verified seats
                  </label>
                  <p className="text-[11px] text-sub num-tabular">
                    Minimum billable seat floor: {minSeats} seats per workspace
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease seats"
                    disabled={effectiveSeats <= minSeats}
                    onClick={() =>
                      setSeatCount((prev) => Math.max(minSeats, (Number(prev) || minSeats) - 1))
                    }
                    className="btn-secondary w-9 h-9 flex items-center justify-center text-sm font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    id="mktSeatCountInput"
                    type="number"
                    min={minSeats}
                    max={500}
                    step={1}
                    value={effectiveSeats}
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10)
                      if (Number.isNaN(parsed)) {
                        setSeatCount(minSeats)
                      } else {
                        setSeatCount(Math.min(500, Math.max(minSeats, parsed)))
                      }
                    }}
                    className="crm-input w-20 h-9 text-center text-sm font-semibold num-tabular px-2"
                  />
                  <button
                    type="button"
                    aria-label="Increase seats"
                    disabled={effectiveSeats >= 500}
                    onClick={() =>
                      setSeatCount((prev) => Math.min(500, (Number(prev) || minSeats) + 1))
                    }
                    className="btn-secondary w-9 h-9 flex items-center justify-center text-sm font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {(() => {
                const sliderMax = 100
                const sliderVal = Math.min(sliderMax, effectiveSeats)
                const span = Math.max(1, sliderMax - minSeats)
                const pct = Math.max(0, Math.min(100, ((sliderVal - minSeats) / span) * 100))
                const bubblePct = Math.max(8, Math.min(92, pct))
                const milestones = [minSeats, 25, 50, 75, 100].filter(
                  (val, idx, arr) => val >= minSeats && arr.indexOf(val) === idx,
                )
                const presets = [minSeats, 10, 25, 50, 100].filter(
                  (val, idx, arr) => val >= minSeats && arr.indexOf(val) === idx,
                )

                return (
                  <div className="space-y-3">
                    <div
                      className={`mkt-slider-wrap ${isDraggingSlider ? 'is-dragging' : ''}`.trim()}
                    >
                      {/* Floating live seat count pill tracking the thumb */}
                      <div
                        className="mkt-slider-bubble num-tabular"
                        style={{ left: `${bubblePct}%` }}
                        aria-hidden="true"
                      >
                        {effectiveSeats >= 100 ? `${effectiveSeats} seats` : `${effectiveSeats} seats`}
                        {activeTotal !== null ? (
                          <span className="text-sub font-normal ml-1.5">
                            GHS {Math.round(activeTotal).toLocaleString('en-GH')}
                          </span>
                        ) : null}
                      </div>

                      {/* Frosted capsule track + glowing fill + milestone dots + thumb */}
                      <div className="mkt-slider-track-shell">
                        <div
                          className="mkt-slider-fill"
                          style={{ width: `calc(${pct}% + 1px)` }}
                        />
                        {milestones.map((mark) => {
                          const markPct = Math.max(
                            0,
                            Math.min(100, ((mark - minSeats) / span) * 100),
                          )
                          return (
                            <span
                              key={mark}
                              className={`mkt-slider-tick ${sliderVal >= mark ? 'is-passed' : ''}`}
                              style={{ left: `${markPct}%` }}
                              aria-hidden="true"
                            />
                          )
                        })}
                        <div
                          className="mkt-slider-thumb-visual"
                          style={{ left: `${pct}%` }}
                          aria-hidden="true"
                        />
                        <input
                          type="range"
                          min={minSeats}
                          max={sliderMax}
                          step={1}
                          value={sliderVal}
                          onChange={(e) => setSeatCount(Number(e.target.value))}
                          onPointerDown={() => setIsDraggingSlider(true)}
                          onPointerUp={() => setIsDraggingSlider(false)}
                          onPointerCancel={() => setIsDraggingSlider(false)}
                          onBlur={() => setIsDraggingSlider(false)}
                          aria-label="Slide to choose seat count"
                          className="mkt-slider-native"
                        />
                      </div>

                      {/* Clickable milestone labels */}
                      <div className="flex justify-between text-[11px] text-sub num-tabular pt-3">
                        {milestones.map((mark) => (
                          <button
                            key={mark}
                            type="button"
                            onClick={() => setSeatCount(mark)}
                            className={`transition-colors cursor-pointer ${
                              effectiveSeats === mark
                                ? 'text-main font-semibold'
                                : 'hover:text-main'
                            }`}
                          >
                            {mark === minSeats
                              ? `${mark} min`
                              : mark === 100
                                ? '100+'
                                : mark}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Quick team-size presets */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-sub mr-1">Quick select:</span>
                      {presets.map((val) => {
                        const isSelected = effectiveSeats === val
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setSeatCount(val)}
                            className={`px-2.5 py-1 rounded-lg border font-medium num-tabular transition-all cursor-pointer ${
                              isSelected
                                ? 'brand-soft border-[var(--brand-primary)] text-main'
                                : 'crm-subtle text-sub hover:text-main hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            {val} seats
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <Card variant="subtle" className="p-3 space-y-0.5">
                  <div className="text-[11px] text-sub">Per active seat</div>
                  <div className="font-semibold text-main num-tabular">
                    <AnimatedGhsNumber value={activeUnit} /> / seat /{' '}
                    {interval === 'yearly' ? 'year' : 'month'}
                  </div>
                </Card>
                <Card variant="subtle" className="p-3 space-y-0.5">
                  <div className="text-[11px] text-sub">
                    Workspace floor ({minSeats} seats)
                  </div>
                  <div className="font-semibold text-main num-tabular">
                    <AnimatedGhsNumber
                      value={
                        interval === 'yearly'
                          ? pricing.minimum_yearly_total_ghs
                          : pricing.minimum_monthly_total_ghs
                      }
                    />{' '}
                    / {interval === 'yearly' ? 'year' : 'month'}
                  </div>
                </Card>
              </div>
            </div>

            {/* Total summary + CTA */}
            <Card variant="subtle" className="lg:col-span-5 p-5 space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-sub">
                    Estimated total ({effectiveSeats} seats)
                  </span>
                  {interval === 'yearly' && annualSavings > 0 ? (
                    <span className="badge badge-success num-tabular">
                      Save GHS{' '}
                      {annualSavings.toLocaleString('en-GH', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                      /yr
                    </span>
                  ) : null}
                </div>
                <div className="text-3xl font-bold text-main tracking-tight num-tabular">
                  <AnimatedGhsNumber value={activeTotal} />
                </div>
                <div className="text-xs text-sub num-tabular">
                  per {interval === 'yearly' ? 'year' : 'month'} · first charge on day {trialDays} with card trial
                </div>
              </div>

              <ul className="space-y-1.5 text-xs text-body border-t crm-border pt-3">
                <li>
                  • {trialDays}-day card trial (one per email; refundable GHS{' '}
                  {pricing.trial_card_auth_amount_ghs || '1.00'} Paystack card verification)
                </li>
                <li>
                  • Or prepay a month/year via Mobile Money ({momoProviders}) — no auto-renewal
                </li>
                <li>
                  • Cycle high-water mark protection ({minSeats}-seat minimum floor)
                </li>
              </ul>

              <div className="space-y-2 pt-1">
                <MagneticButton
                  variant="primary"
                  onClick={handleStartTrial}
                  wrapperClassName="w-full"
                  className="w-full py-2.5 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <span>
                    {authenticatedWorkspaceSlug
                      ? 'Manage Workspace Billing'
                      : `Start ${trialDays}-day trial (${effectiveSeats} seats)`}
                  </span>
                  <ArrowRightIcon className="w-3.5 h-3.5" />
                </MagneticButton>
                {onNavigate ? (
                  <div className="flex items-center justify-between text-[11px] text-sub pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('/faq')}
                      className="hover:text-main underline underline-offset-2 cursor-pointer"
                    >
                      Read billing FAQ
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('/privacy')}
                      className="hover:text-main underline underline-offset-2 cursor-pointer"
                    >
                      Privacy &amp; Act 843 notice
                    </button>
                  </div>
                ) : null}
              </div>
            </Card>
          </div>
        </SpotlightBentoCard>
      )}

      {/* Transparent policy breakdown Bento cards */}
      {showFullPolicyGrid ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <SpotlightBentoCard className="p-4 space-y-2">
            <span className="badge badge-info">Minimum Seat Floor</span>
            <h4 className="text-sm font-semibold text-main">
              {minSeats}-Seat Minimum &amp; Active Seat Counting
            </h4>
            <p className="text-xs text-sub leading-relaxed">
              An active seat is a verified, active user who can sign in. Unaccepted invites and deactivated users do not count. Every workspace bills at least {minSeats} seats so every feature stays unlocked with zero tier limits.
            </p>
          </SpotlightBentoCard>

          <SpotlightBentoCard className="p-4 space-y-2">
            <span className="badge badge-violet">High-Water Mark Policy</span>
            <h4 className="text-sm font-semibold text-main">
              Cycle Peak Active-Seat Protection
            </h4>
            <p className="text-xs text-sub leading-relaxed">
              {pricing?.high_water_mark_policy ||
                'Each billing cycle bills the higher of the minimum seat floor, your selected seat count, active verified seats, and the highest active verified seat count reached during that cycle.'}{' '}
              Deactivating users right before renewal does not lower that cycle&apos;s charge; the peak resets once a new cycle payment succeeds.
            </p>
          </SpotlightBentoCard>

          <SpotlightBentoCard className="p-4 space-y-2">
            <span className="badge badge-success">{trialDays}-Day Card Trial</span>
            <h4 className="text-sm font-semibold text-main">
              One Trial Per Email · Card Auto-Renewal
            </h4>
            <p className="text-xs text-sub leading-relaxed">
              Authorize a card on Paystack after email verification to start your {trialDays}-day trial. First subscription charge runs on day {trialDays}. Card numbers stay at Paystack, and Paystack does not retry a failed card charge.
            </p>
          </SpotlightBentoCard>

          <SpotlightBentoCard className="p-4 space-y-2">
            <span className="badge badge-teal">Mobile Money Prepay</span>
            <h4 className="text-sm font-semibold text-main">
              {momoProviders} — No Auto-Renew
            </h4>
            <p className="text-xs text-sub leading-relaxed">
              Prefer not to save a card? Purchase a prepaid month or year via Paystack Mobile Money. Prepaid periods do not auto-renew; Owners receive proactive 7-day and 3-day reminders before expiry.
            </p>
          </SpotlightBentoCard>

          <SpotlightBentoCard className="p-4 space-y-2">
            <span className="badge badge-warn">Separate SMS Wallet</span>
            <h4 className="text-sm font-semibold text-main">
              Prepaid GHS Arkesel SMS Credits
            </h4>
            <p className="text-xs text-sub leading-relaxed">
              Campaign SMS runs on a separate prepaid GHS wallet topped up via Paystack card or mobile money (not included in seat pricing). Each workspace registers its own Arkesel-approved Sender ID (up to 11 characters).
              {pricing?.sms_rate_per_segment_ghs
                ? ` Configured rate: GHS ${pricing.sms_rate_per_segment_ghs} per SMS segment.`
                : ''}
            </p>
          </SpotlightBentoCard>

          <SpotlightBentoCard className="p-4 space-y-2">
            <span className="badge badge-neutral">Unpaid Read-Only State</span>
            <h4 className="text-sm font-semibold text-main">
              Your Data Stays Viewable &amp; Exportable
            </h4>
            <p className="text-xs text-sub leading-relaxed">
              If a card charge fails or a prepaid period lapses, your workspace switches to read-only mode. You can still sign in, view records, download full ZIP exports, or pay to restore editing immediately.
            </p>
          </SpotlightBentoCard>
        </div>
      ) : null}

      {onNavigate ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sub">
          <span>
            Review hosting regions, Paystack/Arkesel/AI sub-processors, and Ghana Act 843 terms before creating a workspace.
          </span>
          <Button
            type="button"
            variant="secondary"
            onClick={() => onNavigate('/privacy')}
            className="px-3 py-1.5 text-xs"
          >
            View Privacy Notice &amp; Act 843 Terms
          </Button>
        </div>
      ) : null}
    </div>
  )
}
