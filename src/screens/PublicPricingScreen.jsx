import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { ArrowRightIcon } from '../components/Icons.jsx'
import {
  MagneticButton,
  ScrollReveal,
  SpotlightBentoCard,
} from '../components/marketing/MotionPrimitives.jsx'
import { PricingBreakdownSection } from '../components/marketing/PricingBreakdownSection.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'

const PAYMENT_CHANNELS = [
  {
    channel: 'Card Subscription (Paystack)',
    trial: 'Eligible for 60-day trial (one per email)',
    renewal: 'Auto-renews monthly or yearly on day 60+',
    failure: 'Paystack does not retry a failed card charge; workspace moves to read-only unpaid state until paid.',
    receipts: 'Printable GHS PDF receipt per payment',
  },
  {
    channel: 'Mobile Money Prepay (MTN, Telecel, AirtelTigo)',
    trial: 'Direct prepaid activation without saving a card',
    renewal: 'Does not auto-renew (one prepaid month or year)',
    failure: '7-day and 3-day Owner expiry warnings; unpaid read-only state if not renewed before expiry.',
    receipts: 'Printable GHS PDF receipt per payment',
  },
  {
    channel: 'Prepaid SMS Wallet (Arkesel + Paystack)',
    trial: 'Separate from seat subscription (including during trial)',
    renewal: 'On-demand GHS top-ups by card or mobile money',
    failure: 'Campaigns that exceed wallet balance do not send; consent & opt-out enforced.',
    receipts: 'Wallet transaction ledger in Settings > SMS Wallet',
  },
]

const INCLUDED_FEATURES = [
  'All 20 Ghana-ready industry packs & 5 core objects',
  'Unlimited custom tables, fields & many-to-one relations',
  'Editable deal pipelines, kanban & conversion analytics',
  'Commercial GHS PDF invoices, payments & multi-warehouse stock',
  'Contracts, Policies, Customer Subscriptions, Jobs & Visits',
  'Role cloning, field-level permissions & record sharing',
  'If/else automations & 1-second allowlisted script sandbox',
  'Two-way Gmail/Outlook sync & Meta WhatsApp audio/chat/call sync',
  'Jojo AI assists, duplicate auto-merge & automation agent',
  'Full workspace ZIP export, audit history & custom branding',
]

export function PublicPricingScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  return (
    <PublicSiteShell
      activeRoute="pricing"
      authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
      authenticatedWorkspaceName={authenticatedWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="space-y-12 pt-4">
        {/* Header */}
        <section className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-info">Per-Seat GHS Billing</span>
            <span className="badge badge-neutral">No Free Plan</span>
            <span className="badge badge-success">Every Feature Included</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-main tracking-tight">
            One all-inclusive seat price, billed transparently in GHS
          </h1>
          <p className="text-sm text-sub leading-relaxed">
            jojoCRM never locks workflows, custom tables, automations, or Jojo AI behind enterprise paywalls. Pay per active verified seat through Paystack with a configurable minimum seat floor, cycle high-water mark protection, a 60-day card trial, or prepaid Mobile Money.
          </p>
        </section>

        {/* Live Pricing Calculator & Policy Cards */}
        <ScrollReveal>
          <PricingBreakdownSection
            onNavigate={onNavigate}
            authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
            showFullPolicyGrid
          />
        </ScrollReveal>

        {/* Payment Channels Comparison Table */}
        <ScrollReveal as="section" className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-main tracking-tight">
              Card trial, Mobile Money prepay, and SMS wallet compared
            </h2>
            <p className="text-xs text-sub">
              Card numbers stay at Paystack—jojoCRM stores subscription status and masked card display metadata only.
            </p>
          </div>

          <div className="crm-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b crm-border text-[11px] uppercase tracking-wider text-sub">
                    <th className="py-3 px-4 font-medium">Channel</th>
                    <th className="py-3 px-4 font-medium">Trial &amp; Setup</th>
                    <th className="py-3 px-4 font-medium">Renewal Behavior</th>
                    <th className="py-3 px-4 font-medium">Lapse / Guardrails</th>
                    <th className="py-3 px-4 font-medium">Records</th>
                  </tr>
                </thead>
                <tbody className="divide-y crm-border">
                  {PAYMENT_CHANNELS.map((row) => (
                    <tr key={row.channel}>
                      <td className="py-3 px-4 font-semibold text-main whitespace-nowrap">
                        {row.channel}
                      </td>
                      <td className="py-3 px-4 text-body leading-relaxed">
                        {row.trial}
                      </td>
                      <td className="py-3 px-4 text-body leading-relaxed">
                        {row.renewal}
                      </td>
                      <td className="py-3 px-4 text-sub leading-relaxed">
                        {row.failure}
                      </td>
                      <td className="py-3 px-4 text-sub leading-relaxed">
                        {row.receipts}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </ScrollReveal>

        {/* Included Features Grid */}
        <ScrollReveal as="section" className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-main tracking-tight">
              Included on every paid workspace
            </h2>
            <p className="text-xs text-sub">
              No seat tier matrix, no add-on feature paywalls.
            </p>
          </div>

          <SpotlightBentoCard className="p-5 sm:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-body">
              {INCLUDED_FEATURES.map((item) => (
                <div key={item} className="flex items-start gap-2.5">
                  <svg
                    className="w-4 h-4 shrink-0 text-[var(--brand-text)] mt-0.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </SpotlightBentoCard>
        </ScrollReveal>

        {/* Bottom CTA & Privacy Disclosure */}
        <ScrollReveal as="section">
          <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-main">
                Need help estimating seats or planning your rollout?
              </h3>
              <p className="text-xs text-sub">
                Review our{' '}
                <button
                  type="button"
                  onClick={() => onNavigate?.('/faq')}
                  className="text-main underline underline-offset-2 cursor-pointer"
                >
                  Pricing &amp; Billing FAQ
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => onNavigate?.('/privacy')}
                  className="text-main underline underline-offset-2 cursor-pointer"
                >
                  Privacy Notice &amp; Act 843 disclosures
                </button>
                , or send us your team details.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="secondary"
                onClick={() => onNavigate?.('/contact')}
                className="px-4 py-2 text-xs"
              >
                Contact us
              </Button>
              <MagneticButton
                variant="primary"
                onClick={() =>
                  onNavigate?.(
                    authenticatedWorkspaceSlug
                      ? `/${authenticatedWorkspaceSlug}/settings/billing`
                      : '/signup',
                  )
                }
                className="px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <span>
                  {authenticatedWorkspaceSlug ? 'Open Workspace Billing' : 'Create workspace'}
                </span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </MagneticButton>
            </div>
          </Card>
        </ScrollReveal>
      </div>
    </PublicSiteShell>
  )
}
