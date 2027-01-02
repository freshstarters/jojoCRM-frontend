import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button.jsx'
import { Card } from '../components/Card.jsx'
import { FeedbackNotice } from '../components/FeedbackNotice.jsx'
import { ArrowRightIcon } from '../components/Icons.jsx'
import { Select } from '../components/Select.jsx'
import {
  ScrollReveal,
  SpotlightBentoCard,
} from '../components/marketing/MotionPrimitives.jsx'
import { PublicSiteShell } from '../components/marketing/PublicSiteShell.jsx'
import {
  fetchPublicContactConfig,
  submitContactInquiry,
} from '../service/publicMarketingService.js'
import { fetchBusinessTypesCatalog } from '../utils/api.js'

const DEFAULT_TOPICS = [
  { value: 'sales_demo', label: 'Sales & product walkthrough' },
  { value: 'pricing_billing', label: 'Pricing & seat billing' },
  { value: 'onboarding_packs', label: 'Business packs & onboarding' },
  { value: 'privacy_compliance', label: 'Privacy & Act 843 compliance' },
  { value: 'support', label: 'Technical or account support' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other inquiry' },
]

const DEFAULT_TEAM_SIZES = [
  { value: '', label: 'Select team size (optional)' },
  { value: '1-5', label: '1–5 team members (minimum seat floor)' },
  { value: '6-15', label: '6–15 team members' },
  { value: '16-50', label: '16–50 team members' },
  { value: '51-150', label: '51–150 team members' },
  { value: '151+', label: '151+ team members' },
]

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function PublicContactScreen({
  authenticatedWorkspaceSlug = '',
  authenticatedWorkspaceName = '',
  onNavigate,
}) {
  const [contactConfig, setContactConfig] = useState(null)
  const [businessTypes, setBusinessTypes] = useState([])

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [phone, setPhone] = useState('')
  const [businessType, setBusinessType] = useState('')
  const [teamSize, setTeamSize] = useState('')
  const [topic, setTopic] = useState('sales_demo')
  const [message, setMessage] = useState('')
  const [honeypot, setHoneypot] = useState('')

  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmation, setConfirmation] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchPublicContactConfig()
      .then(({ response, data }) => {
        if (!cancelled && response.ok && data) {
          setContactConfig(data)
        }
      })
      .catch(() => {})

    fetchBusinessTypesCatalog()
      .then(({ response, data }) => {
        if (!cancelled && response.ok && Array.isArray(data?.business_types)) {
          setBusinessTypes(data.business_types)
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  const topicOptions = useMemo(() => {
    if (Array.isArray(contactConfig?.topics) && contactConfig.topics.length > 0) {
      return contactConfig.topics
    }
    return DEFAULT_TOPICS
  }, [contactConfig])

  const teamSizeOptions = useMemo(() => {
    if (Array.isArray(contactConfig?.team_sizes) && contactConfig.team_sizes.length > 0) {
      return [
        { value: '', label: 'Select team size (optional)' },
        ...contactConfig.team_sizes,
      ]
    }
    return DEFAULT_TEAM_SIZES
  }, [contactConfig])

  const businessTypeOptions = useMemo(
    () => [
      { value: '', label: 'Select business type (optional)' },
      ...businessTypes.map((bt) => ({ value: bt.key, label: bt.label })),
    ],
    [businessTypes],
  )

  function validateLocally() {
    const errors = {}
    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim()
    const trimmedMessage = message.trim()

    if (!trimmedName) {
      errors.full_name = 'Enter your full name.'
    } else if (trimmedName.length < 2) {
      errors.full_name = 'Full name must be at least 2 characters.'
    }

    if (!trimmedEmail) {
      errors.email = 'Enter your work email address.'
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.'
    }

    if (!topic) {
      errors.topic = 'Choose an inquiry topic.'
    }

    if (!trimmedMessage) {
      errors.message = 'Enter a message describing how we can help.'
    } else if (trimmedMessage.length < 10) {
      errors.message = 'Please provide at least 10 characters so our team can assist.'
    }

    return errors
  }

  function clearFieldError(key) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const localErrors = validateLocally()
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors)
      setFormError('Please fix the highlighted fields before submitting your inquiry.')
      return
    }

    setFieldErrors({})
    setSubmitting(true)

    try {
      const { response, data } = await submitContactInquiry({
        full_name: fullName.trim(),
        email: email.trim(),
        company_name: companyName.trim(),
        phone: phone.trim(),
        business_type: businessType,
        team_size: teamSize,
        topic,
        message: message.trim(),
        website: honeypot,
      })

      if (!response.ok) {
        if (data?.field_errors && typeof data.field_errors === 'object') {
          setFieldErrors(data.field_errors)
        }
        setFormError(
          data?.error || 'Could not submit your inquiry. Please try again.',
        )
        return
      }

      setConfirmation({
        referenceCode: data.reference_code || '',
        message:
          data.message || 'Thank you. Your inquiry has been received cleanly.',
        emailDispatched: Boolean(data.email_dispatched),
      })
    } catch {
      setFormError('Unable to reach the server right now. Please try again shortly.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleReset() {
    setFullName('')
    setEmail('')
    setCompanyName('')
    setPhone('')
    setBusinessType('')
    setTeamSize('')
    setTopic('sales_demo')
    setMessage('')
    setHoneypot('')
    setFieldErrors({})
    setFormError('')
    setConfirmation(null)
  }

  return (
    <PublicSiteShell
      activeRoute="contact"
      authenticatedWorkspaceSlug={authenticatedWorkspaceSlug}
      authenticatedWorkspaceName={authenticatedWorkspaceName}
      onNavigate={onNavigate}
    >
      <div className="space-y-10 pt-4">
        <section className="max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-info">Contact jojoCRM</span>
            <span className="badge badge-neutral">Sales, Packs &amp; Compliance</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-main tracking-tight">
            Talk to us about your workspace
          </h1>
          <p className="text-sm text-sub leading-relaxed">
            Have questions about choosing one of the 20 business packs, per-seat GHS billing, Mobile Money prepay, Arkesel SMS Sender IDs, or Ghana Act 843 compliance? Send us an inquiry below and we will follow up by email.
          </p>
        </section>

        <ScrollReveal className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Contact Form Card */}
          <Card className="lg:col-span-8 p-5 sm:p-7">
            {confirmation ? (
              <div className="space-y-5">
                <FeedbackNotice
                  tone="success"
                  message={confirmation.message}
                />

                <Card variant="subtle" className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sub">Inquiry reference</span>
                    <span className="badge badge-info num-tabular font-semibold">
                      {confirmation.referenceCode}
                    </span>
                  </div>
                  <p className="text-sub leading-relaxed">
                    Your inquiry has been logged securely in our system. Save your reference code if you need to follow up.
                  </p>
                </Card>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleReset}
                    className="px-4 py-2 text-xs"
                  >
                    Send another inquiry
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
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4 text-xs">
                <FeedbackNotice tone="danger" message={formError} />

                {/* Anti-spam honeypot (visually hidden from human visitors) */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '-9999px',
                    width: '1px',
                    height: '1px',
                    overflow: 'hidden',
                  }}
                >
                  <label htmlFor="contactWebsiteField">Website</label>
                  <input
                    id="contactWebsiteField"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="contactFullName"
                      className="block font-medium text-body"
                    >
                      Full name <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contactFullName"
                      name="full_name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value)
                        clearFieldError('full_name')
                      }}
                      placeholder="e.g. Efua Mensah"
                      className="crm-input w-full px-3 py-2"
                    />
                    {fieldErrors.full_name ? (
                      <p className="text-[11px] text-red-500">{fieldErrors.full_name}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="contactEmail"
                      className="block font-medium text-body"
                    >
                      Work email <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="contactEmail"
                      name="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        clearFieldError('email')
                      }}
                      placeholder="name@company.com"
                      className="crm-input w-full px-3 py-2"
                    />
                    {fieldErrors.email ? (
                      <p className="text-[11px] text-red-500">{fieldErrors.email}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="contactCompany"
                      className="block font-medium text-body"
                    >
                      Company / Organization
                    </label>
                    <input
                      id="contactCompany"
                      name="company_name"
                      type="text"
                      value={companyName}
                      onChange={(e) => {
                        setCompanyName(e.target.value)
                        clearFieldError('company_name')
                      }}
                      placeholder="Optional"
                      className="crm-input w-full px-3 py-2"
                    />
                    {fieldErrors.company_name ? (
                      <p className="text-[11px] text-red-500">{fieldErrors.company_name}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="contactPhone"
                      className="block font-medium text-body"
                    >
                      Phone number
                    </label>
                    <input
                      id="contactPhone"
                      name="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value)
                        clearFieldError('phone')
                      }}
                      placeholder="Optional (e.g. +233 ...)"
                      className="crm-input w-full px-3 py-2"
                    />
                    {fieldErrors.phone ? (
                      <p className="text-[11px] text-red-500">{fieldErrors.phone}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="contactTopic"
                      className="block font-medium text-body"
                    >
                      Topic <span className="text-red-500">*</span>
                    </label>
                    <Select
                      id="contactTopic"
                      value={topic}
                      options={topicOptions}
                      onChange={(val) => {
                        setTopic(val)
                        clearFieldError('topic')
                      }}
                    />
                    {fieldErrors.topic ? (
                      <p className="text-[11px] text-red-500">{fieldErrors.topic}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="contactBusinessType"
                      className="block font-medium text-body"
                    >
                      Business type
                    </label>
                    <Select
                      id="contactBusinessType"
                      value={businessType}
                      options={businessTypeOptions}
                      onChange={(val) => {
                        setBusinessType(val)
                        clearFieldError('business_type')
                      }}
                    />
                    {fieldErrors.business_type ? (
                      <p className="text-[11px] text-red-500">
                        {fieldErrors.business_type}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="contactTeamSize"
                      className="block font-medium text-body"
                    >
                      Team size
                    </label>
                    <Select
                      id="contactTeamSize"
                      value={teamSize}
                      options={teamSizeOptions}
                      onChange={(val) => {
                        setTeamSize(val)
                        clearFieldError('team_size')
                      }}
                    />
                    {fieldErrors.team_size ? (
                      <p className="text-[11px] text-red-500">{fieldErrors.team_size}</p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="contactMessage"
                    className="block font-medium text-body"
                  >
                    Message <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="contactMessage"
                    name="message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value)
                      clearFieldError('message')
                    }}
                    placeholder="Tell us about your team, workflow, or question..."
                    className="crm-input w-full px-3 py-2 resize-y"
                  />
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    {fieldErrors.message ? (
                      <span className="text-red-500">{fieldErrors.message}</span>
                    ) : (
                      <span className="text-sub">Minimum 10 characters</span>
                    )}
                    <span className="text-sub num-tabular">
                      {message.trim().length} / 4000
                    </span>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t crm-border">
                  <p className="text-[11px] text-sub">
                    Inquiries are handled in line with our{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate?.('/privacy')}
                      className="text-main underline underline-offset-2 cursor-pointer"
                    >
                      Privacy Notice &amp; Act 843 terms
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => onNavigate?.('/terms')}
                      className="text-main underline underline-offset-2 cursor-pointer"
                    >
                      Terms &amp; Agreement
                    </button>
                    .
                  </p>
                  <Button
                    type="submit"
                    variant="primary"
                    loading={submitting}
                    className="px-5 py-2 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <span>Send inquiry</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </form>
            )}
          </Card>

          {/* Right helpful links & transparency panel */}
          <div className="lg:col-span-4 space-y-4">
            <SpotlightBentoCard className="p-5 space-y-3 text-xs">
              <span className="badge badge-info">Quick Resources</span>
              <h2 className="text-sm font-semibold text-main">
                Self-serve before you write
              </h2>
              <ul className="space-y-2 text-sub">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/pricing')}
                    className="text-main font-medium hover:underline cursor-pointer"
                  >
                    GHS Per-Seat Pricing Calculator
                  </button>
                  <p className="text-[11px] text-sub">
                    Estimate monthly or yearly totals with the minimum seat floor and 60-day trial terms.
                  </p>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/faq')}
                    className="text-main font-medium hover:underline cursor-pointer"
                  >
                    Frequently Asked Questions
                  </button>
                  <p className="text-[11px] text-sub">
                    Ghana connection-location check, Mobile Money prepay, SMS wallet, and AI rules.
                  </p>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/privacy')}
                    className="text-main font-medium hover:underline cursor-pointer"
                  >
                    Privacy Notice &amp; Act 843 Disclosures
                  </button>
                  <p className="text-[11px] text-sub">
                    Live database &amp; Cloudflare R2 hosting regions and active sub-processors.
                  </p>
                </li>
              </ul>
            </SpotlightBentoCard>

            {contactConfig?.public_support_email ? (
              <Card variant="subtle" className="p-5 space-y-1.5 text-xs">
                <div className="text-[11px] uppercase tracking-wider text-sub">
                  Direct Email
                </div>
                <a
                  href={`mailto:${contactConfig.public_support_email}`}
                  className="text-sm font-semibold text-main hover:underline break-all"
                >
                  {contactConfig.public_support_email}
                </a>
              </Card>
            ) : null}

            <Card variant="subtle" className="p-5 space-y-2 text-xs">
              <div className="font-semibold text-main">
                Ready to start directly?
              </div>
              <p className="text-sub leading-relaxed">
                Workspace creation is self-serve from a Ghana connection. Pick one of 20 packs and authorize your 60-day card trial or Mobile Money prepay right inside Settings &gt; Billing.
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  onNavigate?.(
                    authenticatedWorkspaceSlug
                      ? `/${authenticatedWorkspaceSlug}`
                      : '/signup',
                  )
                }
                className="w-full py-2 text-xs mt-1"
              >
                {authenticatedWorkspaceSlug ? 'Open My Dashboard' : 'Create workspace now'}
              </Button>
            </Card>
          </div>
        </ScrollReveal>
      </div>
    </PublicSiteShell>
  )
}
