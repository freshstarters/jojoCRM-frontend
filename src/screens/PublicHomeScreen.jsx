import { useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { ArrowRightIcon } from '../components/Icons.jsx'
import { Select } from '../components/Select.jsx'
import { BusinessPacksShowcase } from '../components/marketing/BusinessPacksShowcase.jsx'
import { HeroSpatial3DStage } from '../components/marketing/HeroSpatial3DStage.jsx'
import { IndustryPeopleShowcase } from '../components/marketing/IndustryPeopleShowcase.jsx'
import { InteractiveProductTour } from '../components/marketing/InteractiveProductTour.jsx'
import { HERO_PEOPLE_AVATARS } from '../utils/marketingMedia.js'
import {
  KineticWordCycle,
  MagneticButton,
  ScrollReveal,
  SpotlightBentoCard,
} from '../components/marketing/MotionPrimitives.jsx'
import { PricingBreakdownSection } from '../components/marketing/PricingBreakdownSection.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'
import {
  FONT_OPTIONS,
  applyEffectiveTheme,
  readCurrentAccent,
  readCurrentFont,
  readCurrentTheme,
} from '../utils/theme.js'

const KINETIC_INDUSTRIES = [
  'Retail & Trading',
  'Healthcare Clinics',
  'Logistics Fleets',
  'Financial Services',
  'Schools & Academies',
  'Creative Agencies',
]

const HERO_ACCENT_ORBS = [
  { id: 'blue', label: 'Blue', swatch: '#2563EB' },
  { id: 'emerald', label: 'Emerald', swatch: '#059669' },
  { id: 'indigo', label: 'Indigo', swatch: '#4F46E5' },
  { id: 'violet', label: 'Violet', swatch: '#7C3AED' },
  { id: 'amber', label: 'Amber', swatch: '#D97706' },
  { id: 'teal', label: 'Teal', swatch: '#0D9488' },
]

const MARQUEE_PACKS = [
  'Retail & Trading',
  'Wholesale & Distribution',
  'Agriculture & Agribusiness',
  'Food & Beverage',
  'Financial Services',
  'Education',
  'Healthcare & Wellness',
  'Construction & Real Estate',
  'Transport & Logistics',
  'ICT & Digital Services',
  'Professional Services',
  'Hospitality & Tourism',
  'Manufacturing',
  'Telecom & Airtime',
  'Nonprofit & Faith',
  'Beauty & Personal Care',
  'Automotive',
  'Media & Creative',
  'Energy & Fuel',
  'General Services',
]

export function PublicHomeScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  const isAuthenticated = Boolean(authenticatedWorkspaceSlug)
  const [heroPackKey, setHeroPackKey] = useState('retail_trading')
  const [activeAccent, setActiveAccent] = useState(() => readCurrentAccent())
  const [activeFont, setActiveFont] = useState(() => readCurrentFont())

  // Interactive Bento micro-demo states
  const [roleFieldMode, setRoleFieldMode] = useState('editable')
  const [scriptUrlTarget, setScriptUrlTarget] = useState('public')
  const [dedupeScenario, setDedupeScenario] = useState('exact')

  const fontSelectOptions = FONT_OPTIONS.map((f) => ({
    value: f.id,
    label: f.label.split(' (')[0],
  }))

  function handleSelectAccent(accentId) {
    setActiveAccent(accentId)
    applyEffectiveTheme({
      mode: readCurrentTheme(),
      accent_preset: accentId,
      font_key: activeFont,
    })
  }

  function handleSelectFont(fontKey) {
    setActiveFont(fontKey)
    applyEffectiveTheme({
      mode: readCurrentTheme(),
      accent_preset: activeAccent,
      font_key: fontKey,
    })
  }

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
      <div className="space-y-16 sm:space-y-24">
        {/* ASYMMETRIC SPLIT HERO WITH TRUE 3D SPATIAL WORKSPACE STAGE */}
        <section className="pt-3 sm:pt-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Thesis & Controls (5 cols) */}
            <div className="lg:col-span-5 space-y-5">
              <div className="inline-flex flex-wrap items-center gap-2">
                <span className="badge badge-info">Built for Ghana</span>
                <span className="badge badge-success">60-Day Card Trial</span>
                <span className="badge badge-neutral">Per-Seat GHS</span>
              </div>

              <h1 className="text-3xl sm:text-4xl xl:text-[2.75rem] font-bold text-main tracking-tight leading-[1.12]">
                One CRM workspace built for Ghana&apos;s{' '}
                <KineticWordCycle
                  words={KINETIC_INDUSTRIES}
                  className="block mt-1 sm:whitespace-nowrap"
                />
              </h1>

              <p className="text-sm text-sub leading-relaxed">
                Start with one of 20 ready-to-run industry packs (17 tables on day one), issue GHS invoices tied to warehouse stock, sync Gmail, Outlook, Arkesel SMS &amp; WhatsApp, and run permission-scoped Jojo AI.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {isAuthenticated ? (
                  <MagneticButton
                    variant="primary"
                    onClick={() => onNavigate?.(`/${authenticatedWorkspaceSlug}`)}
                    className="px-5 py-2.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
                  >
                    <span>Open My Dashboard</span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </MagneticButton>
                ) : (
                  <>
                    <MagneticButton
                      variant="primary"
                      onClick={() =>
                        onNavigate?.(
                          `/signup?business_type=${encodeURIComponent(heroPackKey)}`,
                        )
                      }
                      className="px-5 py-2.5 text-xs sm:text-sm font-medium inline-flex items-center gap-2"
                    >
                      <span>Start 60-day trial</span>
                      <ArrowRightIcon className="w-4 h-4" />
                    </MagneticButton>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => onNavigate?.('/login')}
                      className="px-4 py-2.5 text-xs sm:text-sm"
                    >
                      Sign in
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onNavigate?.('/pricing')}
                  className="px-4 py-2.5 text-xs sm:text-sm"
                >
                  GHS pricing
                </Button>
              </div>

              {/* Interactive Live Accent & Font Previewers right in the Hero */}
              <div className="pt-2 space-y-2.5 text-[11px] text-sub">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-medium text-body">Preview live accent:</span>
                  <div className="inline-flex items-center gap-1.5">
                    {HERO_ACCENT_ORBS.map((orb) => {
                      const selected = activeAccent === orb.id
                      return (
                        <button
                          key={orb.id}
                          type="button"
                          aria-label={`Preview ${orb.label} accent`}
                          data-tooltip={orb.label}
                          onClick={() => handleSelectAccent(orb.id)}
                          className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                            selected
                              ? 'ring-2 ring-offset-2 ring-[var(--text-primary)] scale-110'
                              : 'hover:scale-110 opacity-85 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: orb.swatch }}
                        />
                      )
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label
                    htmlFor="heroFontSelect"
                    className="font-medium text-body shrink-0"
                  >
                    Preview live font:
                  </label>
                  <div className="w-48">
                    <Select
                      id="heroFontSelect"
                      value={activeFont}
                      options={fontSelectOptions}
                      onChange={handleSelectFont}
                      ariaLabel="Preview live font style"
                    />
                  </div>
                </div>
              </div>

              {/* Human presence strip: circular profession portraits */}
              <div className="pt-1 flex items-center gap-3">
                <div className="flex -space-x-2.5 shrink-0">
                  {HERO_PEOPLE_AVATARS.map((person) => (
                    <img
                      key={person.label}
                      src={person.src}
                      alt={person.alt}
                      loading="eager"
                      decoding="async"
                      className="w-9 h-9 rounded-full object-cover object-top ring-2 ring-[var(--bg-canvas)] shadow-sm"
                    />
                  ))}
                </div>
                <p className="text-[11px] text-sub leading-snug">
                  Built for <span className="text-main font-medium">clinics, schools, job sites, kitchens,</span> and <span className="text-main font-medium">business teams</span> across Ghana.
                </p>
              </div>

              <p className="text-[11px] text-sub leading-relaxed">
                Workspace creation verifies a Ghana connection location at signup. Invited teammates join without a location check and sign in worldwide.
              </p>
            </div>

            {/* Right True Multi-Plane 3D Spatial Workspace Stage (7 cols) */}
            <div className="lg:col-span-7">
              <HeroSpatial3DStage
                activePackKey={heroPackKey}
                onSelectPack={setHeroPackKey}
                onTrySignup={handleSelectPack}
              />
            </div>
          </div>
        </section>

        {/* CONTINUOUS 20-PACK INDUSTRY MARQUEE STRIP */}
        <section aria-label="20 Ghana-ready industry packs" className="overflow-hidden py-2">
          <div className="mkt-marquee-track">
            {[...MARQUEE_PACKS, ...MARQUEE_PACKS].map((label, idx) => (
              <span
                key={`${label}-${idx}`}
                className="crm-subtle px-3.5 py-1.5 text-xs font-medium text-body whitespace-nowrap"
              >
                {label}
              </span>
            ))}
          </div>
        </section>

        {/* INTERACTIVE EXPANDING COLUMNS — REAL PROFESSIONS USING JOJOCRM */}
        <ScrollReveal as="section" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                Built for Real Teams Across Ghana
              </span>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                From hospital desks and classrooms to job sites and boardrooms
              </h2>
            </div>
            <p className="text-xs text-sub max-w-sm">
              Hover or tap any profession to inspect the starter tables jojoCRM turns on automatically on day one.
            </p>
          </div>

          <IndustryPeopleShowcase
            variant="expanding"
            onSelectPack={handleSelectPack}
            isAuthenticated={isAuthenticated}
          />
        </ScrollReveal>

        {/* SCROLL-UNFOLDING 5-TAB INTERACTIVE WORKSPACE STUDIO */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                Interactive Workspace Studio
              </span>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Test real CRM workflows before creating an account
              </h2>
            </div>
            <p className="text-xs text-sub max-w-md">
              Move deals across stages, issue/void a GHS invoice against Accra &amp; Kumasi stock, simulate if/else automations, and ask Jojo AI.
            </p>
          </div>

          <InteractiveProductTour onNavigate={onNavigate} />
        </section>

        {/* INTERACTIVE MICRO-DEMO SPOTLIGHT BENTO GRID */}
        <ScrollReveal as="section" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
                Engineered for Control
              </span>
              <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
                Interactive guardrails built into every layer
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
            {/* Micro-Demo 1: Field-Level Role Permissions */}
            <SpotlightBentoCard className="lg:col-span-6 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="badge badge-indigo">Field-Level Roles</span>
                <div className="inline-flex gap-1">
                  {['editable', 'readonly', 'hidden'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setRoleFieldMode(mode)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                        roleFieldMode === mode
                          ? 'btn-primary'
                          : 'crm-subtle text-sub hover:text-main'
                      }`}
                    >
                      {mode === 'readonly' ? 'Read-only' : mode}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-main tracking-tight">
                  Hide or lock sensitive fields per cloned role
                </h3>
                <p className="text-xs text-sub leading-relaxed">
                  Clone Staff or starter roles, control CRUD per table, and toggle any field between editable, read-only, or hidden—enforced live on API, search, AI, and audit logs.
                </p>
              </div>
              <div className="rounded-xl border crm-border bg-[var(--bg-modal)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-body">Deal Margin (GHS)</span>
                {roleFieldMode === 'hidden' ? (
                  <span className="badge badge-danger">Omitted from API &amp; UI</span>
                ) : roleFieldMode === 'readonly' ? (
                  <span className="badge badge-neutral num-tabular">GHS 28,400.00 (Locked)</span>
                ) : (
                  <span className="badge badge-success num-tabular">GHS 28,400.00 (Editable)</span>
                )}
              </div>
            </SpotlightBentoCard>

            {/* Micro-Demo 2: 1-Second Script Sandbox & SSRF Guard */}
            <SpotlightBentoCard className="lg:col-span-6 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="badge badge-teal">1-Second Script Sandbox</span>
                <div className="inline-flex gap-1">
                  <button
                    type="button"
                    onClick={() => setScriptUrlTarget('public')}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      scriptUrlTarget === 'public'
                        ? 'btn-primary'
                        : 'crm-subtle text-sub hover:text-main'
                    }`}
                  >
                    Allowlisted HTTPS
                  </button>
                  <button
                    type="button"
                    onClick={() => setScriptUrlTarget('private')}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      scriptUrlTarget === 'private'
                        ? 'btn-primary'
                        : 'crm-subtle text-sub hover:text-main'
                    }`}
                  >
                    Private IP Test
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-main tracking-tight">
                  Safe workspace scripts &amp; SSRF-protected webhooks
                </h3>
                <p className="text-xs text-sub leading-relaxed">
                  Compute rollups (`SUM`, `COUNT`, `MIN`, `MAX`) or call Owner-allowlisted HTTPS endpoints within 1 second—private, loopback, and link-local addresses are strictly refused.
                </p>
              </div>
              <div className="rounded-xl border crm-border bg-[var(--bg-modal)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-[11px] text-main break-all min-w-0">
                  {scriptUrlTarget === 'public'
                    ? 'https://erp.kora-gh.example/hooks/deal'
                    : 'http://127.0.0.1:8080/internal'}
                </span>
                {scriptUrlTarget === 'public' ? (
                  <span className="badge badge-success">200 Allowed · 142ms</span>
                ) : (
                  <span className="badge badge-danger">Refused · Loopback Blocked</span>
                )}
              </div>
            </SpotlightBentoCard>

            {/* Micro-Demo 3: Exact-Match Auto-Merge vs Fuzzy Guard */}
            <SpotlightBentoCard className="lg:col-span-6 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="badge badge-violet">Jojo Duplicate Guard</span>
                <div className="inline-flex gap-1">
                  <button
                    type="button"
                    onClick={() => setDedupeScenario('exact')}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      dedupeScenario === 'exact'
                        ? 'btn-primary'
                        : 'crm-subtle text-sub hover:text-main'
                    }`}
                  >
                    Exact Phone/Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setDedupeScenario('fuzzy')}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer ${
                      dedupeScenario === 'fuzzy'
                        ? 'btn-primary'
                        : 'crm-subtle text-sub hover:text-main'
                    }`}
                  >
                    Similar Name
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-main tracking-tight">
                  Zero accidental merges — audited on both sides
                </h3>
                <p className="text-xs text-sub leading-relaxed">
                  Exact email or phone duplicates merge automatically with full audit trails. Fuzzy similarities always stay queued as suggestions until a human confirms.
                </p>
              </div>
              <div className="rounded-xl border crm-border bg-[var(--bg-modal)] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-body">
                  {dedupeScenario === 'exact'
                    ? 'efua@kora.gh === efua@kora.gh'
                    : '"Kora Industrial" vs "Kora Ind. Ltd"'}
                </span>
                {dedupeScenario === 'exact' ? (
                  <span className="badge badge-success">Auto-merged &amp; Audited</span>
                ) : (
                  <span className="badge badge-warn">Awaiting Human Confirm</span>
                )}
              </div>
            </SpotlightBentoCard>

            {/* Micro-Demo 4: Ghana Payment & Messaging Stack */}
            <SpotlightBentoCard className="lg:col-span-6 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="badge badge-success">Ghana-Native Rails</span>
                <span className="badge badge-neutral">Zero Card PAN Stored</span>
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-main tracking-tight">
                  Paystack GHS, MTN/Telecel/AirtelTigo, Arkesel &amp; WhatsApp
                </h3>
                <p className="text-xs text-sub leading-relaxed">
                  Pay per seat via Paystack card or Mobile Money prepay, top up your separate Arkesel SMS wallet with your own Sender ID, and sync matching Gmail, Outlook, and Meta WhatsApp timelines.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="badge badge-info">Paystack Card (60d Trial)</span>
                <span className="badge badge-teal">MTN · Telecel · AirtelTigo</span>
                <span className="badge badge-warn">Arkesel SMS v2</span>
                <span className="badge badge-success">WhatsApp Audio &amp; Calls</span>
              </div>
            </SpotlightBentoCard>
          </div>
        </ScrollReveal>

        {/* INTERACTIVE 20 GHANA-READY BUSINESS PACKS EXPLORER */}
        <ScrollReveal as="section" className="space-y-5">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sub">
              20 Starter Business Types
            </span>
            <h2 className="text-xl sm:text-2xl font-semibold text-main tracking-tight">
              Inspect every table in your industry pack
            </h2>
          </div>

          <BusinessPacksShowcase onSelectPack={handleSelectPack} compact />
        </ScrollReveal>

        {/* LIVE GHS PRICING BREAKDOWN DIRECTLY ON HOME */}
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

        {/* PRIVACY, ACT 843 & DATA OWNERSHIP STRIP */}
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
