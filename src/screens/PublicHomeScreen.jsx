import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { ArrowRightIcon } from '../components/Icons.jsx'
import { BusinessPacksShowcase } from '../components/marketing/BusinessPacksShowcase.jsx'
import { InteractiveProductTour } from '../components/marketing/InteractiveProductTour.jsx'
import {
  KineticWordCycle,
  MagneticButton,
  ScrollReveal,
  SpotlightBentoCard,
} from '../components/marketing/MotionPrimitives.jsx'
import { PricingBreakdownSection } from '../components/marketing/PricingBreakdownSection.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'

const KINETIC_INDUSTRIES = [
  'Retail & Trading',
  'Healthcare Clinics',
  'Logistics Fleets',
  'Financial Services',
  'Creative Agencies',
  'Schools & Academies',
]

const PLATFORM_BENTO = [
  {
    badge: '20 Business Packs',
    badgeTone: 'badge-info',
    title: 'Day-One Industry Workspace + Custom Tables',
    body: 'Choose one of 20 Ghana-ready business types at signup to launch with 5 core objects and 12 tailored pack tables (17 tables total). Add extra packs or custom tables with many-to-one relations anytime.',
    span: 'lg:col-span-6',
  },
  {
    badge: 'Commercial & Stock',
    badgeTone: 'badge-success',
    title: 'Pipelines, GHS Invoicing & Multi-Warehouse Stock',
    body: 'Convert leads into accounts, contacts, and deals on editable kanban pipelines. Issue commercial PDF invoices in GHS, record partial or full payments, and move stock across warehouses automatically on issue and void.',
    span: 'lg:col-span-6',
  },
  {
    badge: 'Messaging',
    badgeTone: 'badge-teal',
    title: 'Gmail, Outlook, Arkesel SMS & WhatsApp Sync',
    body: 'Send and two-way sync matching contact emails from Google or Microsoft, run consent-checked SMS campaigns from your Arkesel-approved Sender ID against a prepaid GHS wallet, and sync WhatsApp chats, voice audio, and calls.',
    span: 'lg:col-span-4',
  },
  {
    badge: 'Jojo AI',
    badgeTone: 'badge-violet',
    title: 'Permission-Scoped AI Assists & Safe Agent',
    body: 'Summarize records, draft replies, score leads, detect duplicates, and chat with Jojo strictly within your role permissions. On-demand edits always ask for confirmation; unattended automation agents stay fenced off from billing and roles.',
    span: 'lg:col-span-4',
  },
  {
    badge: 'Control & Audit',
    badgeTone: 'badge-indigo',
    title: 'Field-Level Roles, Sharing & Complete Audit Log',
    body: 'Clone starter roles, set field visibility to hidden, read-only, or editable, share records by owner, role, or workspace, and audit every human, script, automation, and AI change.',
    span: 'lg:col-span-4',
  },
]

export function PublicHomeScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  const isAuthenticated = Boolean(authenticatedWorkspaceSlug)

  function handleSelectPack(packKey) {
    if (isAuthenticated) {
      onNavigate?.(`/${authenticatedWorkspaceSlug}/settings/packs`)
      return
    }
    onNavigate?.(`/signup?business_type=${encodeURIComponent(packKey)}`)
  }

  return (
    <PublicSiteShell
      activeRoute="root"
      authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
      authenticatedWorkspaceName={authenticatedWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="space-y-16 sm:space-y-20">
        {/* Hero Section */}
        <section className="pt-4 sm:pt-8 space-y-8">
          <div className="max-w-4xl mx-auto text-center space-y-5">
            <div className="inline-flex flex-wrap items-center justify-center gap-2">
              <span className="badge badge-info">Built for Ghana</span>
              <span className="badge badge-success">60-Day Card Trial</span>
              <span className="badge badge-neutral">Per-Seat GHS Billing</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold text-main tracking-tight leading-[1.12]">
              The CRM built for Ghana&apos;s{' '}
              <KineticWordCycle
                words={KINETIC_INDUSTRIES}
                className="block sm:inline"
              />
            </h1>

            <p className="text-sm sm:text-base text-sub max-w-2xl mx-auto leading-relaxed">
              Launch a complete, AI-enhanced workspace in minutes. Pick one of 20 industry packs, bill transparently in Ghana cedis (GHS) through Paystack card or Mobile Money, and keep every team action audited under Ghana Act 843.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {isAuthenticated ? (
                <MagneticButton
                  variant="primary"
                  onClick={() => onNavigate?.(`/${authenticatedWorkspaceSlug}`)}
                  className="px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                >
                  <span>Open My Dashboard</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </MagneticButton>
              ) : (
                <>
                  <MagneticButton
                    variant="primary"
                    onClick={() => onNavigate?.('/signup')}
                    className="px-5 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                  >
                    <span>Start 60-day trial</span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </MagneticButton>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onNavigate?.('/login')}
                    className="px-4 py-2.5 text-sm"
                  >
                    Sign in to workspace
                  </Button>
                </>
              )}
              <Button
                type="button"
                variant="secondary"
                onClick={() => onNavigate?.('/pricing')}
                className="px-4 py-2.5 text-sm"
              >
                Explore GHS pricing
              </Button>
            </div>

            <p className="text-[11px] text-sub">
              Workspace creation verifies a Ghana connection location at signup. Invited team members join without a location check and sign in from anywhere.
            </p>
          </div>

          {/* 5-Tab Interactive 3D Product Tour */}
          <ScrollReveal delayMs={60}>
            <InteractiveProductTour onNavigate={onNavigate} />
          </ScrollReveal>
        </section>

        {/* Cursor-Tracked Spotlight Bento Capabilities */}
        <ScrollReveal as="section" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                One Unified Platform
              </span>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Everything your operations need — zero feature-gated tiers
              </h2>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigate?.('/about')}
              className="self-start sm:self-auto px-3.5 py-1.5 text-xs"
            >
              Read our architecture story
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {PLATFORM_BENTO.map((card) => (
              <SpotlightBentoCard
                key={card.title}
                className={`${card.span} p-5 space-y-2.5`}
              >
                <span className={`badge ${card.badgeTone}`}>{card.badge}</span>
                <h3 className="text-base font-semibold text-main tracking-tight">
                  {card.title}
                </h3>
                <p className="text-xs text-sub leading-relaxed">{card.body}</p>
              </SpotlightBentoCard>
            ))}
          </div>
        </ScrollReveal>

        {/* Interactive 20 Ghana-Ready Business Packs Explorer */}
        <ScrollReveal as="section" className="space-y-5">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
              20 Starter Business Types
            </span>
            <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
              Start with your exact industry pack on day one
            </h2>
          </div>

          <BusinessPacksShowcase
            onSelectPack={handleSelectPack}
            compact
          />
        </ScrollReveal>

        {/* Live GHS Pricing Breakdown directly on Home */}
        <ScrollReveal as="section" id="home-pricing" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                Pricing Breakdown
              </span>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Simple per-seat GHS billing with full transparency
              </h2>
            </div>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onNavigate?.('/pricing')}
              className="self-start sm:self-auto px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
            >
              <span>Full pricing comparison</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Button>
          </div>

          <PricingBreakdownSection
            onNavigate={onNavigate}
            authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
            showFullPolicyGrid
          />
        </ScrollReveal>

        {/* Privacy, Act 843 & Data Ownership Strip */}
        <ScrollReveal as="section">
          <Card className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-info">Ghana Act 843</span>
                <span className="badge badge-neutral">Full ZIP Export</span>
                <span className="badge badge-neutral">Clean Deletion</span>
              </div>
              <h2 className="text-lg sm:text-xl font-semibold text-main tracking-tight">
                Clear data roles, named hosting regions, and zero lock-in
              </h2>
              <p className="text-xs text-sub leading-relaxed">
                Under Ghana&apos;s Data Protection Act, 2012 (Act 843), your organization remains the Data Controller for all workspace CRM records and jojoCRM acts as the Data Processor. Inspect our live hosting locations and active sub-processors anytime, export your entire workspace as a ZIP archive, or permanently delete your workspace and R2 attachments cleanly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="secondary"
                onClick={() => onNavigate?.('/privacy')}
                className="px-4 py-2 text-xs"
              >
                Read Privacy Notice
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => onNavigate?.('/contact')}
                className="px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <span>Talk to our team</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Button>
            </div>
          </Card>
        </ScrollReveal>
      </div>
    </PublicSiteShell>
  )
}
