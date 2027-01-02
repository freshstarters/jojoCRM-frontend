import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { ArrowRightIcon } from '../components/Icons.jsx'
import { BusinessPacksShowcase } from '../components/marketing/BusinessPacksShowcase.jsx'
import { IndustryPeopleShowcase } from '../components/marketing/IndustryPeopleShowcase.jsx'
import {
  MagneticButton,
  ScrollReveal,
  SpotlightBentoCard,
} from '../components/marketing/MotionPrimitives.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'
import { MARKETING_PHOTOS } from '../utils/marketingMedia.js'

const PRINCIPLES = [
  {
    badge: 'Single Catalog',
    tone: 'badge-info',
    title: '20 Industry Packs Built on One Clean Engine',
    body: 'Instead of forcing teams to assemble a CRM from blank tables—or trapping them in rigid vertical silos—jojoCRM starts every workspace with 5 shared core objects plus 12 industry-specific objects from one unified catalog. Turn on additional packs or create custom tables as your business grows.',
  },
  {
    badge: 'Ghana Operations',
    tone: 'badge-success',
    title: 'Native GHS Billing, Mobile Money & Local SMS',
    body: 'Every workspace operates in Ghana cedis (GHS) with Paystack card and MTN, Telecel, and AirtelTigo mobile-money prepay, plus Arkesel SMS v2 with tenant-owned Sender IDs and strict consent and opt-out controls.',
  },
  {
    badge: 'Connection-Location Check',
    tone: 'badge-indigo',
    title: 'Accurate, Transparent Eligibility Rules',
    body: 'Workspace creation runs a one-time IP geolocation connection-location check confirming the connection is clearly in Ghana—not a nationality or Ghana Card check. Once a workspace exists, invited teammates join without a location check and every user can sign in from anywhere in the world.',
  },
  {
    badge: 'Ghana Act 843',
    tone: 'badge-violet',
    title: 'Transparent Data Processing & Ownership',
    body: 'Under Ghana’s Data Protection Act, 2012 (Act 843), the tenant organization is the Data Controller and jojoCRM is the Data Processor for CRM records. Hosting countries and active sub-processors are published openly, and Owners can export full ZIP archives or delete their workspace cleanly at any time.',
  },
]

export function PublicAboutScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  const isAuthenticated = Boolean(authenticatedWorkspaceSlug)

  function handleSelectPack(packKey) {
    onNavigate?.(
      isAuthenticated
        ? `/${authenticatedWorkspaceSlug}/settings/packs`
        : `/signup?business_type=${encodeURIComponent(packKey)}`,
    )
  }

  return (
    <PublicSiteShell
      activeRoute="about"
      authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
      authenticatedWorkspaceName={authenticatedWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="space-y-14 sm:space-y-18 pt-4">
        {/* Split Editorial Hero with 3-Photo Frosted Collage */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-info">About jojoCRM</span>
              <span className="badge badge-neutral">Multi-Tenant Workspace CRM</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-main tracking-tight leading-[1.12]">
              Practical, industry-ready CRM software designed for how Ghanaian teams actually work
            </h1>
            <p className="text-sm text-sub leading-relaxed">
              Most businesses, clinics, schools, and project teams in Ghana outgrow spreadsheets long before foreign enterprise CRMs fit their workflows, currency, or budget. jojoCRM combines day-one industry packs, GHS invoicing and stock control, local payment and messaging rails, and permission-scoped AI in one fast, auditable workspace.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <MagneticButton
                variant="primary"
                onClick={() =>
                  onNavigate?.(
                    isAuthenticated ? `/${authenticatedWorkspaceSlug}` : '/signup',
                  )
                }
                className="px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <span>{isAuthenticated ? 'My Dashboard' : 'Start 60-day trial'}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </MagneticButton>
              <Button
                type="button"
                variant="secondary"
                onClick={() => onNavigate?.('/pricing')}
                className="px-4 py-2 text-xs"
              >
                Explore GHS pricing
              </Button>
            </div>
          </div>

          {/* 3-Photo Layered Frosted Collage */}
          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="mkt-photo-card aspect-[16/10] p-4 flex flex-col justify-between">
              <img
                src={MARKETING_PHOTOS.businessTeam}
                alt="Business team collaborating around a conference table with laptops"
                loading="eager"
                decoding="async"
                className="mkt-photo-img object-center"
              />
              <div className="mkt-photo-scrim" aria-hidden="true" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <span className="mkt-photo-pill mkt-photo-pill-accent">
                  20 Industry Packs
                </span>
                <span className="mkt-photo-pill">Act 843 Ready</span>
              </div>
              <div className="relative z-10 text-white space-y-0.5">
                <div className="text-sm sm:text-base font-semibold tracking-tight">
                  One workspace engine for every growing organization
                </div>
                <p className="text-[11px] text-slate-200/90">
                  Shared core tables, tailored day-one packs, and complete audit visibility.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="mkt-photo-card aspect-[4/3] p-3.5 flex flex-col justify-between">
                <img
                  src={MARKETING_PHOTOS.businessLeader}
                  alt="Smiling Ghanaian business operations leader"
                  loading="eager"
                  decoding="async"
                  className="mkt-photo-img object-top"
                />
                <div className="mkt-photo-scrim" aria-hidden="true" />
                <div className="relative z-10">
                  <span className="mkt-photo-pill">Retail &amp; Business Teams</span>
                </div>
                <div className="relative z-10 text-white">
                  <div className="text-xs font-semibold">
                    Per-seat GHS billing via Paystack
                  </div>
                  <div className="text-[11px] text-slate-200/85">
                    Card auto-renew or MTN, Telecel &amp; AirtelTigo prepay
                  </div>
                </div>
              </div>

              <div className="mkt-photo-card aspect-[4/3] p-3.5 flex flex-col justify-between">
                <img
                  src={MARKETING_PHOTOS.healthcareClinician}
                  alt="Healthcare clinician smiling in a clinic office"
                  loading="eager"
                  decoding="async"
                  className="mkt-photo-img object-top"
                />
                <div className="mkt-photo-scrim" aria-hidden="true" />
                <div className="relative z-10">
                  <span className="mkt-photo-pill">Clinics &amp; Service Teams</span>
                </div>
                <div className="relative z-10 text-white">
                  <div className="text-xs font-semibold">
                    Contact adapts to Patient, Student, or Member
                  </div>
                  <div className="text-[11px] text-slate-200/85">
                    Role-scoped privacy with full ZIP export anytime
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Principles Bento Grid */}
        <ScrollReveal as="section" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PRINCIPLES.map((item) => (
            <SpotlightBentoCard key={item.title} className="p-5 sm:p-6 space-y-2.5">
              <span className={`badge ${item.tone}`}>{item.badge}</span>
              <h2 className="text-base font-semibold text-main tracking-tight">
                {item.title}
              </h2>
              <p className="text-xs text-sub leading-relaxed">{item.body}</p>
            </SpotlightBentoCard>
          ))}
        </ScrollReveal>

        {/* 4-Column People & Professions Spotlight Strip */}
        <ScrollReveal as="section" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                Every Sector Covered
              </span>
              <h2 className="text-xl font-semibold text-main tracking-tight">
                Built for the people running clinics, schools, job sites &amp; firms
              </h2>
            </div>
            <span className="text-xs text-sub">
              Click any profession to launch with its starter pack
            </span>
          </div>

          <IndustryPeopleShowcase
            variant="strip"
            onSelectPack={handleSelectPack}
            isAuthenticated={isAuthenticated}
          />
        </ScrollReveal>

        {/* Full 20 Business Types Catalog */}
        <ScrollReveal as="section" className="space-y-4">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
              Complete Catalog
            </span>
            <h2 className="text-xl font-semibold text-main tracking-tight">
              All 20 Ghana-ready business types
            </h2>
          </div>
          <BusinessPacksShowcase onSelectPack={handleSelectPack} />
        </ScrollReveal>

        {/* Privacy & Contact CTA */}
        <ScrollReveal as="section">
          <Card className="p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="text-lg font-semibold text-main tracking-tight">
                Ready to see jojoCRM running on your team&apos;s own data?
              </h2>
              <p className="text-xs text-sub leading-relaxed">
                Start with a 60-day card trial or prepaid Mobile Money, inspect our{' '}
                <button
                  type="button"
                  onClick={() => onNavigate?.('/privacy')}
                  className="text-main underline underline-offset-2 cursor-pointer"
                >
                  Privacy Notice &amp; Act 843 sub-processor disclosures
                </button>
                , or reach out to discuss your business pack.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
                    isAuthenticated ? `/${authenticatedWorkspaceSlug}` : '/signup',
                  )
                }
                className="px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <span>{isAuthenticated ? 'My Dashboard' : 'Create workspace'}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </MagneticButton>
            </div>
          </Card>
        </ScrollReveal>
      </div>
    </PublicSiteShell>
  )
}
