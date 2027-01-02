import { useEffect, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { ArrowRightIcon } from '../components/Icons.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'
import { ScrollReveal } from '../components/marketing/MotionPrimitives.jsx'
import { fetchPublicSeatPricing } from '../service/seatBillingService.js'

const TERMS_SECTIONS = [
  { id: 'eligibility', title: '1. Account Eligibility & Ghana Connection Check' },
  { id: 'billing', title: '2. Seat Subscriptions, Minimum Floor & High-Water Mark' },
  { id: 'unpaid', title: '3. Unpaid Read-Only State & Payment Recovery' },
  { id: 'messaging', title: '4. SMS Wallet, Mailbox & WhatsApp Integrations' },
  { id: 'acceptable-use', title: '5. Acceptable Use, Scripts, Automations & AI Guardrails' },
  { id: 'exclusions', title: '6. Commercial Scope & Exclusions' },
  { id: 'data-ownership', title: '7. Data Ownership, Ghana Act 843, Export & Deletion' },
  { id: 'contact', title: '8. Updates, Notices & Contact' },
]

export function PublicTermsScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  const [pricing, setPricing] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchPublicSeatPricing()
      .then(({ response, data }) => {
        if (!cancelled && response.ok && data) {
          setPricing(data)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const minSeats = Math.max(1, Number(pricing?.minimum_billable_seats || 5))
  const trialDays = Number(pricing?.trial_days || 60)
  const cardAuthAmount = pricing?.trial_card_auth_amount_ghs || '1.00'
  const pricingSummary =
    pricing?.pricing_configured && pricing?.monthly_price_ghs && pricing?.yearly_price_ghs
      ? `Current configured rates are GHS ${pricing.monthly_price_ghs}/seat/month (minimum GHS ${pricing.minimum_monthly_total_ghs}/month for ${minSeats} seats) or GHS ${pricing.yearly_price_ghs}/seat/year (minimum GHS ${pricing.minimum_yearly_total_ghs}/year for ${minSeats} seats).`
      : `Monthly and yearly per-seat GHS rates are loaded dynamically from deployment configuration, subject to the configured minimum billable seat floor (${minSeats} seats per workspace).`

  function scrollToSection(sectionId) {
    const el = document.getElementById(sectionId)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <PublicSiteShell
      activeRoute="terms"
      authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
      authenticatedWorkspaceName={authenticatedWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="max-w-5xl mx-auto pt-4 space-y-8">
        {/* Header Card */}
        <Card className="p-6 sm:p-8 space-y-4">
          <div className="space-y-1.5 border-b crm-border pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                jojoCRM Legal &amp; Terms
              </span>
              <span className="badge badge-info">GHS Seat Billing Terms</span>
              <span className="badge badge-neutral">Act 843 Aligned</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-main tracking-tight">
              Terms &amp; Agreement
            </h1>
            <p className="text-xs sm:text-sm text-sub leading-relaxed max-w-3xl">
              These terms govern your organization&apos;s access to and use of jojoCRM workspaces, per-seat GHS billing, third-party messaging and AI integrations, and data processing responsibilities under Ghana&apos;s Data Protection Act, 2012 (Act 843).
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-sub">
            <span>
              By creating a workspace or signing in to jojoCRM, you agree to these terms alongside our{' '}
              <button
                type="button"
                onClick={() => onNavigate?.('/privacy')}
                className="text-main underline underline-offset-2 cursor-pointer"
              >
                Privacy Notice &amp; Data Processing Terms
              </button>
              .
            </span>
            <span className="badge badge-neutral num-tabular">Version 2026-01</span>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sticky Table of Contents */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20">
            <Card variant="subtle" className="p-4 space-y-2.5 text-xs">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-main">
                On this page
              </h2>
              <nav aria-label="Terms sections" className="flex flex-col gap-1">
                {TERMS_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className="text-left rounded-lg px-2.5 py-1.5 text-sub hover:text-main hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                  >
                    {sec.title}
                  </button>
                ))}
              </nav>
            </Card>
          </aside>

          {/* Main Agreement Content */}
          <div className="lg:col-span-8 space-y-4 text-xs leading-relaxed">
            <ScrollReveal>
              <Card id="eligibility" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  1. Account Eligibility &amp; Ghana Connection Check
                </h2>
                <p className="text-body">
                  Creating a new jojoCRM workspace requires a one-time IP geolocation connection-location check confirming the request originates clearly from Ghana (<span className="font-medium text-main">GH</span>). If the lookup fails, returns an unknown location, or resolves outside Ghana, workspace creation is refused. This is strictly a connection-location check and not a citizenship or Ghana Card verification.
                </p>
                <p className="text-sub">
                  Each workspace has one permanent Owner who cannot be removed. Additional team members join by email invitation without a location check, and verified users can sign in from any country using email and password, Google, Microsoft, or a registered passkey.
                </p>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="billing" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  2. Seat Subscriptions, Minimum Floor &amp; High-Water Mark
                </h2>
                <p className="text-body">
                  jojoCRM has no free plan and no feature-gated pricing tiers: every paid workspace includes the full platform (all 20 business packs, custom tables, automations, scripts, Jojo AI, and audit history). {pricingSummary}
                </p>
                <ul className="space-y-1.5 text-sub list-disc pl-4">
                  <li>
                    <span className="text-main font-medium">Active seat counting:</span> An active seat is an active, email-verified user who can sign in. Unaccepted invites and deactivated members do not count.
                  </li>
                  <li>
                    <span className="text-main font-medium">Minimum seat floor &amp; high-water mark:</span> Every cycle bills the higher of the minimum seat floor ({minSeats} seats), your selected seat count, current active verified seats, and the highest active verified seat count reached during that cycle (<span className="font-mono text-[11px] text-main">period_peak_active_seats</span>). The peak resets to your active seat count after a cycle payment succeeds.
                  </li>
                  <li>
                    <span className="text-main font-medium">{trialDays}-day card trial:</span> Requires a Paystack card authorization (minimal refundable GHS {cardAuthAmount} verification) after email verification. One trial is allowed per email address, even if a workspace is later deleted. The first subscription charge runs on day {trialDays}.
                  </li>
                  <li>
                    <span className="text-main font-medium">Card renewals &amp; Mobile Money prepay:</span> Saved cards auto-renew via Paystack; Paystack does not retry a failed card charge. Mobile Money (MTN, Telecel, AirtelTigo) buys a single prepaid month or year and does not auto-renew. Card numbers (PAN) and CVVs stay at Paystack and are never stored by jojoCRM.
                  </li>
                </ul>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="unpaid" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  3. Unpaid Read-Only State &amp; Payment Recovery
                </h2>
                <p className="text-body">
                  When a card renewal charge fails, a prepaid Mobile Money period ends without renewal, or the initial pending-setup grace window expires without setup, the workspace transitions into read-only unpaid mode.
                </p>
                <p className="text-sub">
                  While unpaid, authorized members can still sign in, view records, download CSV/PDF exports, download a complete workspace ZIP export, and manage Owner billing or permanent workspace deletion. Creating, editing, deleting CRM records, importing CSVs, sending campaigns/messages, running automations, executing scripts, and invoking Jojo AI remain paused until the Owner completes payment in Settings &gt; Billing.
                </p>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="messaging" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  4. SMS Wallet, Mailbox &amp; WhatsApp Integrations
                </h2>
                <ul className="space-y-1.5 text-body list-disc pl-4">
                  <li>
                    <span className="text-main font-medium">Prepaid SMS Wallet:</span> SMS campaigns are separate from seat billing (including during the {trialDays}-day trial) and run against a prepaid GHS wallet topped up through Paystack. Each workspace submits its own Sender ID (up to 11 characters) for Arkesel approval. Messages go only to Contacts or Leads with SMS consent enabled and must include opt-out instructions; sends exceeding wallet balance are blocked.
                  </li>
                  <li>
                    <span className="text-main font-medium">Connected Mailboxes:</span> Connecting a Google or Microsoft mailbox is separate consent from sign-in. Two-way sync copies only messages matching workspace Contacts or enabled Leads and does not store email file attachments.
                  </li>
                  <li>
                    <span className="text-main font-medium">WhatsApp Business Cloud API:</span> When connected, jojoCRM logs matching text chats, voice audio recordings (the only synced media stored), and call logs against matching Contacts or enabled Leads. Unmatched numbers and non-audio files are skipped.
                  </li>
                </ul>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="acceptable-use" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  5. Acceptable Use, Scripts, Automations &amp; AI Guardrails
                </h2>
                <p className="text-body">
                  You agree not to use jojoCRM for unlawful messaging, unauthorized data access, or attempts to bypass tenant isolation or network security boundaries.
                </p>
                <ul className="space-y-1.5 text-sub list-disc pl-4">
                  <li>
                    <span className="text-main font-medium">Scripts &amp; webhooks:</span> Workspace scripts run within a 1-second sandbox scoped strictly to your workspace, with no filesystem access. Outbound HTTPS calls are restricted to Owner-allowlisted URLs; private, loopback, and link-local IP addresses are refused.
                  </li>
                  <li>
                    <span className="text-main font-medium">Automations &amp; audit trail:</span> Automations are non-looping if/else rules. Every change records actor kind (person, script, automation, or AI agent), previous value, new value, and timestamp.
                  </li>
                  <li>
                    <span className="text-main font-medium">Jojo AI:</span> On-demand assists honor your role, field, and sharing permissions and require explicit human confirmation before sending messages or editing records (except exact email/phone duplicate auto-merges within the same workspace). The unattended automation agent cannot alter billing, roles, scripts, or automations.
                  </li>
                </ul>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="exclusions" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  6. Commercial Scope &amp; Exclusions
                </h2>
                <p className="text-body">
                  jojoCRM generates commercial GHS PDF invoices, tracks payments against invoice balances, and adjusts warehouse stock on issue and void. jojoCRM does <span className="font-medium text-main">not</span> file electronic invoices with the Ghana Revenue Authority (GRA), and does <span className="font-medium text-main">not</span> collect card payments from a tenant&apos;s own customers. Paystack card and mobile-money payments apply exclusively to your workspace seat plan and SMS wallet.
                </p>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="data-ownership" className="p-5 sm:p-6 space-y-2.5 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  7. Data Ownership, Ghana Act 843, Export &amp; Deletion
                </h2>
                <p className="text-body">
                  Under Ghana&apos;s Data Protection Act, 2012 (Act 843), your organization is the <span className="font-medium text-main">Data Controller</span> and jojoCRM is the <span className="font-medium text-main">Data Processor</span> for workspace CRM records. Application databases and Cloudflare R2 file storage may be hosted outside Ghana; the exact configured hosting countries and active sub-processors are published live on our Privacy Notice page.
                </p>
                <p className="text-sub">
                  The workspace Owner may export a full ZIP archive of workspace data (starter records, custom tables, layouts, theme logo, file metadata, and audit history) or permanently delete the workspace—removing all database records and associated R2 file attachments—even when the workspace is in unpaid read-only mode.
                </p>
                <div className="pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onNavigate?.('/privacy')}
                    className="px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <span>Read live Privacy Notice &amp; Sub-processor List</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            </ScrollReveal>

            <ScrollReveal>
              <Card id="contact" className="p-5 sm:p-6 space-y-3 scroll-mt-24">
                <h2 className="text-sm sm:text-base font-semibold text-main">
                  8. Updates, Notices &amp; Contact
                </h2>
                <p className="text-body">
                  Material updates to these terms or the Privacy Notice are reflected by updating the published version reference. Questions about these terms, seat billing, or Act 843 data processing can be submitted through our Contact page.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onNavigate?.('/contact')}
                    className="px-4 py-2 text-xs"
                  >
                    Contact us
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onNavigate?.('/pricing')}
                    className="px-4 py-2 text-xs"
                  >
                    View GHS pricing
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() =>
                      onNavigate?.(
                        authenticatedWorkspaceSlug
                          ? `/${authenticatedWorkspaceSlug}`
                          : '/signup',
                      )
                    }
                    className="px-4 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <span>
                      {authenticatedWorkspaceSlug ? 'My Dashboard' : 'Create workspace'}
                    </span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </Card>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </PublicSiteShell>
  )
}
