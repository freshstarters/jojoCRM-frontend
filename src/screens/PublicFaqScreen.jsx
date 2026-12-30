import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { ArrowRightIcon, ChevronDownIcon } from '../components/Icons.jsx'
import { Subtabs } from '../components/Subtabs.jsx'
import { ScrollReveal } from '../components/marketing/MotionPrimitives.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'
import { fetchPublicSeatPricing } from '../service/seatBillingService.js'

const FAQ_CATEGORIES = [
  { id: 'all', label: 'All Topics' },
  { id: 'eligibility', label: 'Ghana Check & Access' },
  { id: 'billing', label: 'Pricing & Seat Billing' },
  { id: 'packs', label: 'Packs & Customization' },
  { id: 'channels', label: 'Mail, SMS & AI' },
  { id: 'privacy', label: 'Privacy & Act 843' },
]

export function PublicFaqScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  const [pricing, setPricing] = useState(null)
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [openIds, setOpenIds] = useState(() => new Set(['ghana-check', 'no-free-plan', 'high-water-mark']))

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
  const rateSentence =
    pricing?.pricing_configured && pricing?.monthly_price_ghs && pricing?.yearly_price_ghs
      ? `Current configured rates are GHS ${pricing.monthly_price_ghs}/seat/month (minimum GHS ${pricing.minimum_monthly_total_ghs}/month for ${minSeats} seats) or GHS ${pricing.yearly_price_ghs}/seat/year (minimum GHS ${pricing.minimum_yearly_total_ghs}/year for ${minSeats} seats).`
      : `Per-seat monthly and yearly GHS rates are loaded dynamically from environment configuration, with a minimum billable seat floor of ${minSeats} seats per workspace.`

  const faqItems = useMemo(
    () => [
      {
        id: 'ghana-check',
        category: 'eligibility',
        question: 'How does the Ghana connection-location check at signup work?',
        answer:
          'When someone creates a new workspace on /signup, jojoCRM calls an IP geolocation lookup to confirm the connection is clearly located in Ghana (GH). It checks connection location only—it does not verify citizenship or require a Ghana Card. If the lookup fails, returns an unknown location, or resolves outside Ghana, workspace creation is refused.',
      },
      {
        id: 'invited-global-login',
        category: 'eligibility',
        question: 'Can invited team members or traveling staff sign in from outside Ghana?',
        answer:
          'Yes. People invited by email into an existing workspace are not location-checked when accepting their invite, and once a workspace exists, any verified member can sign in from any country with email and password, Google, Microsoft, or a registered passkey.',
      },
      {
        id: 'no-free-plan',
        category: 'billing',
        question: 'Is there a free plan or are features gated across pricing tiers?',
        answer:
          `No. There is no free plan and no feature-gated tier matrix. Every paid workspace receives the full jojoCRM platform—all 20 packs, custom tables, automations, scripts, Jojo AI, and audit history. ${rateSentence}`,
      },
      {
        id: 'high-water-mark',
        category: 'billing',
        question: `How do the ${minSeats}-seat minimum floor and cycle high-water mark work?`,
        answer:
          `An active seat is an active, email-verified user who can log in (unaccepted invites and deactivated members do not count). Every workspace includes a configured minimum billable seat floor of ${minSeats} seats. During each billing cycle, jojoCRM also tracks the cycle active-seat high-water mark—the highest active verified seat count reached in that cycle—so deactivating users right before billing and reactivating them after payment cannot reduce the cycle charge. The peak resets to your active seat count once a new cycle payment succeeds.`,
      },
      {
        id: 'trial-and-card-retry',
        category: 'billing',
        question: `How does the ${trialDays}-day card trial work, and what happens if a card charge fails?`,
        answer:
          `After verifying your email, the workspace Owner authorizes a payment card on Paystack (with a minimal refundable GHS ${pricing?.trial_card_auth_amount_ghs || '1.00'} verification) to start a one-time ${trialDays}-day trial. One trial is allowed per email address (even if a workspace is later deleted). The first subscription charge runs on day ${trialDays}. Card numbers stay at Paystack, and Paystack does not retry a failed card charge—if a charge fails, the workspace enters the read-only unpaid state until the Owner completes payment.`,
      },
      {
        id: 'mobile-money-prepay',
        category: 'billing',
        question: 'Can we pay with Mobile Money instead of saving a card?',
        answer:
          'Yes. Workspace Owners can buy a prepaid month or year via Paystack Mobile Money on MTN, Telecel, or AirtelTigo. Because mobile money cannot auto-charge recurring subscriptions, prepaid periods do not auto-renew. Owners receive proactive in-app warnings 7 days and 3 days before expiry, plus printable GHS PDF receipts for every succeeded payment.',
      },
      {
        id: 'unpaid-readonly',
        category: 'billing',
        question: 'What happens to our CRM data if a payment lapses?',
        answer:
          'Your workspace enters read-only unpaid mode—your data is never locked away. Members can still sign in, view records, and export CSV/PDFs or full workspace ZIP archives, while creating, editing, sending, automations, scripts, and AI actions stay paused until the Owner restores payment in Settings > Billing.',
      },
      {
        id: 'sms-wallet',
        category: 'channels',
        question: 'Are SMS campaigns included in the seat price?',
        answer:
          'No. SMS campaigns run on a separate prepaid GHS SMS wallet powered by Arkesel SMS API v2 and topped up via Paystack card or mobile money (including during the 60-day trial). Each workspace submits its own Sender ID (up to 11 characters) for Arkesel approval, sends only to Contacts or Leads with SMS consent enabled, includes opt-out instructions, and blocks sends when wallet balance is insufficient.',
      },
      {
        id: 'packs-and-custom-tables',
        category: 'packs',
        question: 'Can we turn on more business packs or build custom tables later?',
        answer:
          'Yes. Your business type chooses the 12 pack tables turned on beside the 5 core tables on day one. Later, Owners can enable additional packs from the same catalog, turn off empty pack tables (tables holding records stay enabled), rename the business-type label, and create custom tables with text, number, date, select, checkbox, many-to-one relation, and 1-second sandboxed script fields.',
      },
      {
        id: 'invoicing-gra',
        category: 'packs',
        question: 'Does jojoCRM file GRA electronic invoices or charge our customers by card?',
        answer:
          'No. jojoCRM generates commercial GHS PDF invoices, tracks payments against balances, and updates warehouse stock on issue and void, but it does not file invoices with the Ghana Revenue Authority (GRA) and does not collect card payments from your customers. Paystack card/mobile-money collection is strictly for your workspace seat plan and SMS wallet.',
      },
      {
        id: 'mail-whatsapp-ai',
        category: 'channels',
        question: 'How do mailbox sync, WhatsApp sync, and Jojo AI respect privacy and permissions?',
        answer:
          'Two-way Google/Microsoft mailbox sync only copies emails matching a Contact or enabled Lead (without storing email file attachments). Meta WhatsApp Business Cloud API sync logs matching text chats, voice audio, and call logs only—ignoring unmatched numbers and non-audio media. Jojo AI honors your exact role, field, and sharing permissions, requires confirmation before sending or editing on-demand, auto-merges only exact email/phone duplicates, and keeps unattended automation agents blocked from billing, roles, scripts, and automations.',
      },
      {
        id: 'privacy-act-843',
        category: 'privacy',
        question: 'Where is our data hosted, and how does jojoCRM comply with Ghana Act 843?',
        answer:
          'Application databases and Cloudflare R2 file storage may be hosted outside Ghana; the exact configured hosting countries and all active sub-processors (email, Arkesel SMS, Meta WhatsApp when enabled, Paystack, AI model provider, Cloudflare R2, and IPinfo) are published live on our Privacy Notice page. Under Ghana’s Data Protection Act, 2012 (Act 843), your organization is the Data Controller and jojoCRM is the Data Processor. Owners can download a complete ZIP export or permanently delete their workspace and R2 files from Settings > Privacy.',
        linkToPrivacy: true,
      },
    ],
    [minSeats, pricing, rateSentence, trialDays],
  )

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return faqItems.filter((item) => {
      if (category !== 'all' && item.category !== category) return false
      if (!q) return true
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      )
    })
  }, [faqItems, category, search])

  function toggleItem(id) {
    setOpenIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <PublicSiteShell
      activeRoute="faq"
      authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
      authenticatedWorkspaceName={authenticatedWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="space-y-10 pt-4">
        <section className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-info">FAQ</span>
            <span className="badge badge-neutral">Aligned with Product Terms</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-main tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="text-sm text-sub leading-relaxed">
            Straight answers on Ghana signup eligibility, per-seat GHS billing, minimum seat floors, high-water mark protection, 60-day trials, Mobile Money prepay, SMS wallets, AI permissions, and Act 843 privacy.
          </p>
        </section>

        {/* Filter bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <Subtabs
            tabs={FAQ_CATEGORIES}
            activeTab={category}
            onChange={setCategory}
            ariaLabel="FAQ categories"
          />
          <div className="w-full lg:w-72">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              aria-label="Search FAQ"
              className="crm-input w-full px-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Accordion list */}
        <ScrollReveal className="space-y-2.5">
          {filteredFaqs.length === 0 ? (
            <Card variant="subtle" className="p-5 text-xs text-sub">
              No questions matched &ldquo;{search}&rdquo;. Try another keyword or contact our team below.
            </Card>
          ) : (
            filteredFaqs.map((item) => {
              const isOpen = openIds.has(item.id)
              return (
                <Card key={item.id} className="overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleItem(item.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-main">
                      {item.question}
                    </span>
                    <ChevronDownIcon
                      className={`w-4 h-4 text-sub transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-5 pb-4 pt-1 border-t crm-border text-xs text-body leading-relaxed space-y-2.5">
                      <p>{item.answer}</p>
                      {item.linkToPrivacy ? (
                        <div>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => onNavigate?.('/privacy')}
                            className="px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                          >
                            <span>Read live Privacy Notice &amp; Act 843 disclosures</span>
                            <ArrowRightIcon className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </Card>
              )
            })
          )}
        </ScrollReveal>

        {/* Bottom links */}
        <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-main">
              Still have a question for your business?
            </h2>
            <p className="text-xs text-sub">
              Inspect live{' '}
              <button
                type="button"
                onClick={() => onNavigate?.('/pricing')}
                className="text-main underline underline-offset-2 cursor-pointer"
              >
                GHS seat pricing
              </button>{' '}
              or{' '}
              <button
                type="button"
                onClick={() => onNavigate?.('/privacy')}
                className="text-main underline underline-offset-2 cursor-pointer"
              >
                hosting &amp; sub-processor disclosures
              </button>
              , or send us a direct inquiry.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigate?.('/privacy')}
              className="px-3.5 py-2 text-xs"
            >
              Privacy Notice
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => onNavigate?.('/contact')}
              className="px-4 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <span>Contact our team</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>
      </div>
    </PublicSiteShell>
  )
}
