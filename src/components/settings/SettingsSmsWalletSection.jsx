import { useCallback, useEffect, useMemo, useState } from 'react'
import { getObjectRights, listCrmRecords } from '../../service/crmService.js'
import {
  analyzeSmsEncoding,
  appendOptOutPreview,
  fetchSmsWalletOverview,
  formatGhs,
  initiateSmsWalletTopUp,
  notifySmsWalletUpdated,
  sendSmsToRecipients,
  submitSmsSenderId,
  updateSmsWalletSettings,
  verifySmsWalletTopUp,
} from '../../service/smsWalletService.js'
import { formatDateTime } from '../../utils/formatters.js'
import { TableSkeleton } from '../LoadingSkeleton.jsx'
import { Button } from '../Button.jsx'
import { Card } from '../Card.jsx'
import { FeedbackNotice } from '../FeedbackNotice.jsx'
import { ClearFilterIcon } from '../Icons.jsx'
import { Modal } from '../Modal.jsx'
import { Select } from '../Select.jsx'

const PRESET_TOPUP_AMOUNTS = ['20.00', '50.00', '100.00', '250.00']

function senderBadgeMeta(wallet) {
  if (!wallet) return { label: 'Not set', className: 'badge badge-neutral' }
  if (wallet.approved_sender_id) {
    return {
      label: `Approved: ${wallet.approved_sender_id}`,
      className: 'badge badge-success',
    }
  }
  if (wallet.pending_sender_id_status === 'pending') {
    return {
      label: `Pending: ${wallet.pending_sender_id}`,
      className: 'badge badge-warn',
    }
  }
  if (wallet.pending_sender_id_status === 'rejected') {
    return {
      label: `Rejected: ${wallet.pending_sender_id}`,
      className: 'badge badge-danger',
    }
  }
  return { label: 'Not submitted', className: 'badge badge-neutral' }
}

function transactionBadgeMeta(kind) {
  if (kind === 'top_up') return { label: 'Top-up', className: 'badge badge-success' }
  if (kind === 'sms_refund') return { label: 'Refund', className: 'badge badge-info' }
  return { label: 'SMS debit', className: 'badge badge-neutral' }
}

function topupStatusBadgeMeta(status) {
  if (status === 'succeeded') return { label: 'Paid', className: 'badge badge-success' }
  if (status === 'failed') return { label: 'Failed', className: 'badge badge-danger' }
  return { label: 'Pending', className: 'badge badge-warn' }
}

export function SettingsSmsWalletSection({
  workspace,
  permissions,
  userTimezone = 'Africa/Accra',
  onAuditRecorded,
  onSessionExpired,
}) {
  const workspaceSlug = workspace?.slug || ''
  const contactLabel = workspace?.contact_label || 'Contact'

  const [overview, setOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  // Sender ID state
  const [senderInput, setSenderInput] = useState('')
  const [submittingSender, setSubmittingSender] = useState(false)

  // Opt-out instruction state
  const [optOutInput, setOptOutInput] = useState('')
  const [inboundShortcodeInput, setInboundShortcodeInput] = useState('')
  const [savingOptOut, setSavingOptOut] = useState(false)

  // Top-up modal state
  const [topUpModalOpen, setTopUpModalOpen] = useState(false)
  const [topUpAmount, setTopUpAmount] = useState('50.00')
  const [initiatingTopUp, setInitiatingTopUp] = useState(false)
  const [verifyingTopUp, setVerifyingTopUp] = useState(false)

  // Send SMS panel state
  const [recipientType, setRecipientType] = useState('contact')
  const [searchQuery, setSearchQuery] = useState('')
  const [candidateState, setCandidateState] = useState({ key: '', rows: [] })
  const [selectedRecipients, setSelectedRecipients] = useState([])
  const [smsBody, setSmsBody] = useState('')
  const [sendingSms, setSendingSms] = useState(false)
  const [sendResult, setSendResult] = useState(null)

  const applyOverviewResponse = useCallback(
    ({ response, data }) => {
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setLoadError(data?.error || 'Could not load SMS wallet.')
        return
      }
      setLoadError('')
      setOverview(data)
      setOptOutInput(data?.wallet?.opt_out_text ?? '')
      setInboundShortcodeInput(data?.wallet?.inbound_shortcode ?? '')
    },
    [onSessionExpired],
  )

  const loadOverview = useCallback(async () => {
    if (!workspaceSlug) return
    setLoading(true)
    try {
      const res = await fetchSmsWalletOverview(workspaceSlug, { force: true })
      applyOverviewResponse(res)
    } catch {
      setLoadError('Unable to reach the server to load SMS wallet.')
    } finally {
      setLoading(false)
    }
  }, [workspaceSlug, applyOverviewResponse])

  // Verify Paystack redirect ?sms_topup_reference=...
  useEffect(() => {
    if (!workspaceSlug) return undefined
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    const ref = params.get('sms_topup_reference') || params.get('reference') || ''

    async function init() {
      if (ref) {
        setVerifyingTopUp(true)
        try {
          const { response, data } = await verifySmsWalletTopUp(workspaceSlug, ref)
          if (cancelled) return
          if (response.ok) {
            setNotice(data?.message || 'Verified Paystack top-up.')
            notifySmsWalletUpdated()
            onAuditRecorded?.()
          } else if (response.status === 401) {
            onSessionExpired?.(data?.error || data?.detail)
            return
          } else {
            setError(data?.error || 'Could not verify Paystack top-up.')
          }
        } catch {
          if (!cancelled) {
            setError('Unable to verify Paystack payment right now.')
          }
        } finally {
          if (!cancelled) {
            setVerifyingTopUp(false)
            params.delete('sms_topup_reference')
            params.delete('reference')
            params.delete('trxref')
            const nextSearch = params.toString()
            const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash || ''}`
            window.history.replaceState({}, '', nextUrl)
          }
        }
      }
      if (cancelled) return
      try {
        const res = await fetchSmsWalletOverview(workspaceSlug)
        if (!cancelled) applyOverviewResponse(res)
      } catch {
        if (!cancelled) {
          setLoadError('Unable to reach the server to load SMS wallet.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    init()
    return () => {
      cancelled = true
    }
  }, [workspaceSlug, applyOverviewResponse, onAuditRecorded, onSessionExpired])

  const wallet = overview?.wallet || null
  const walletPerms = overview?.permissions || {}
  const canManageWallet = Boolean(
    walletPerms.can_manage_sms_wallet ?? permissions?.can_manage_sms_wallet ?? permissions?.is_owner,
  )
  const canSendSmsRight = Boolean(
    walletPerms.can_send_sms ?? canManageWallet ?? getObjectRights(permissions, 'activity').canCreate,
  )
  const leadEnabled = Boolean(walletPerms.lead_enabled)

  const contactReadable = getObjectRights(permissions, 'contact').canRead
  const leadReadable = leadEnabled && getObjectRights(permissions, 'lead').canRead

  const recipientTypeOptions = useMemo(() => {
    const opts = []
    if (contactReadable) opts.push({ value: 'contact', label: contactLabel })
    if (leadReadable) opts.push({ value: 'lead', label: 'Lead' })
    return opts
  }, [contactReadable, leadReadable, contactLabel])

  const activeRecipientType =
    recipientType === 'lead' && !leadReadable
      ? 'contact'
      : recipientType === 'contact' && !contactReadable && leadReadable
        ? 'lead'
        : recipientType

  const candidateQueryKey = `${workspaceSlug}:${activeRecipientType}:${searchQuery.trim()}`
  const loadingCandidates =
    Boolean(workspaceSlug && canSendSmsRight) &&
    (activeRecipientType === 'contact' ? contactReadable : leadReadable) &&
    candidateState.key !== candidateQueryKey
  const candidateRows = candidateState.key === candidateQueryKey ? candidateState.rows : []

  useEffect(() => {
    if (!workspaceSlug || !canSendSmsRight) return undefined
    if (activeRecipientType === 'contact' && !contactReadable) return undefined
    if (activeRecipientType === 'lead' && !leadReadable) return undefined

    let cancelled = false
    listCrmRecords(workspaceSlug, activeRecipientType, {
      q: searchQuery.trim(),
      page: 1,
      page_size: 12,
    })
      .then(({ response, data }) => {
        if (cancelled) return
        setCandidateState({
          key: candidateQueryKey,
          rows: response.ok && Array.isArray(data?.results) ? data.results : [],
        })
      })
      .catch(() => {
        if (!cancelled) {
          setCandidateState({ key: candidateQueryKey, rows: [] })
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    workspaceSlug,
    activeRecipientType,
    searchQuery,
    candidateQueryKey,
    canSendSmsRight,
    contactReadable,
    leadReadable,
  ])

  async function handleSubmitSenderId(event) {
    event.preventDefault()
    if (!canManageWallet || submittingSender) return
    setError('')
    setNotice('')
    setSubmittingSender(true)
    try {
      const { response, data } = await submitSmsSenderId(workspaceSlug, senderInput)
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not submit Sender ID.')
        return
      }
      setSenderInput('')
      setNotice(data?.message || 'Sender ID submitted for Arkesel approval.')
      notifySmsWalletUpdated()
      onAuditRecorded?.()
      await loadOverview()
    } catch {
      setError('Unable to reach the server while submitting Sender ID.')
    } finally {
      setSubmittingSender(false)
    }
  }

  async function handleSaveOptOut(event) {
    event.preventDefault()
    if (!canManageWallet || savingOptOut) return
    setError('')
    setNotice('')
    setSavingOptOut(true)
    try {
      const { response, data } = await updateSmsWalletSettings(workspaceSlug, {
        opt_out_text: optOutInput,
        inbound_shortcode: inboundShortcodeInput,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not save opt-out instruction.')
        return
      }
      setNotice(data?.message || 'Updated opt-out instruction.')
      onAuditRecorded?.()
      await loadOverview()
    } catch {
      setError('Unable to reach the server while saving opt-out instruction.')
    } finally {
      setSavingOptOut(false)
    }
  }

  async function handleInitiateTopUp(event) {
    event.preventDefault()
    if (!canManageWallet || initiatingTopUp) return
    setError('')
    setNotice('')
    setInitiatingTopUp(true)
    try {
      const { response, data } = await initiateSmsWalletTopUp(workspaceSlug, {
        amount_ghs: topUpAmount,
        channels: ['card', 'mobile_money'],
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not start Paystack top-up.')
        return
      }
      if (data?.authorization_url) {
        window.location.assign(data.authorization_url)
        return
      }
      setError('Paystack did not return a checkout URL.')
    } catch {
      setError('Unable to reach the server while starting Paystack checkout.')
    } finally {
      setInitiatingTopUp(false)
    }
  }

  function handleAddRecipient(row) {
    const key = `${activeRecipientType}:${row.id}`
    setSelectedRecipients((prev) => {
      if (prev.some((item) => item.key === key)) return prev
      return [
        ...prev,
        {
          key,
          object_type: activeRecipientType,
          object_id: row.id,
          name: row.name || row.display_label || `${activeRecipientType} #${row.id}`,
          phone: row.phone || '',
          sms_consent: Boolean(row.sms_consent),
        },
      ]
    })
  }

  function handleRemoveRecipient(key) {
    setSelectedRecipients((prev) => prev.filter((item) => item.key !== key))
  }

  const rateConfigured = Boolean(wallet?.rate_configured)
  const rateNumber = Number(wallet?.rate_per_segment_ghs || 0)
  const balanceNumber = Number(wallet?.balance_ghs || 0)
  const effectiveOptOut = wallet?.effective_opt_out_text || 'Reply STOP to opt out.'
  const previewBody = useMemo(
    () => appendOptOutPreview(smsBody, effectiveOptOut),
    [smsBody, effectiveOptOut],
  )
  const smsMetrics = useMemo(() => analyzeSmsEncoding(previewBody), [previewBody])

  const billableCount = useMemo(
    () =>
      selectedRecipients.filter(
        (item) => item.sms_consent && String(item.phone || '').trim(),
      ).length,
    [selectedRecipients],
  )
  const estimatedTotal = useMemo(() => {
    if (!rateConfigured || smsMetrics.segments <= 0 || billableCount <= 0) return 0
    return Math.round(billableCount * smsMetrics.segments * rateNumber * 100) / 100
  }, [rateConfigured, smsMetrics.segments, billableCount, rateNumber])

  const insufficientBalance =
    rateConfigured && estimatedTotal > 0 && balanceNumber < estimatedTotal

  async function handleSendSms(event) {
    event.preventDefault()
    if (!canSendSmsRight || sendingSms || selectedRecipients.length === 0) return
    setError('')
    setNotice('')
    setSendResult(null)
    setSendingSms(true)
    try {
      const { response, data } = await sendSmsToRecipients(workspaceSlug, {
        recipients: selectedRecipients.map((item) => ({
          object_type: item.object_type,
          object_id: item.object_id,
        })),
        message: smsBody,
      })
      if (!response.ok) {
        if (response.status === 401) {
          onSessionExpired?.(data?.error || data?.detail)
          return
        }
        setError(data?.error || 'Could not send SMS.')
        return
      }
      setSendResult(data)
      setNotice(data?.message || 'SMS batch processed.')
      if (data?.sent_count > 0) {
        setSmsBody('')
      }
      notifySmsWalletUpdated()
      onAuditRecorded?.()
      await loadOverview()
    } catch {
      setError('Unable to reach the server while sending SMS.')
    } finally {
      setSendingSms(false)
    }
  }

  const badge = senderBadgeMeta(wallet)
  const arkeselReady = Boolean(wallet?.providers?.arkesel_configured)
  const paystackReady = Boolean(wallet?.providers?.paystack_configured)
  const transactions = overview?.transactions || []
  const topUps = overview?.top_ups || []

  return (
    <div className="space-y-4">
      <FeedbackNotice tone="danger" message={loadError} />
      <FeedbackNotice tone="danger" message={error} />
      <FeedbackNotice tone="success" message={notice} />

      {verifyingTopUp ? (
        <Card className="p-4">
          <p className="text-xs text-sub">Verifying Paystack top-up...</p>
        </Card>
      ) : null}

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b crm-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-main">Prepaid SMS Wallet</h2>
              <span className={badge.className}>{badge.label}</span>
              <span className="badge badge-info">Arkesel SMS</span>
            </div>
            <p className="text-xs text-sub mt-1">
              Prepaid GHS wallet topped up via Paystack (card or mobile money). Separate from your seat plan and 60-day trial.
            </p>
          </div>
          {canManageWallet ? (
            <Button
              type="button"
              variant="primary"
              disabled={loading || !paystackReady}
              onClick={() => {
                setError('')
                setTopUpModalOpen(true)
              }}
              className="px-3 py-1.5 text-xs font-medium shrink-0"
            >
              + Top up wallet
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="crm-subtle p-3.5 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-sub">Wallet balance</div>
            <div className="text-xl font-bold text-main num-tabular">
              {loading ? '...' : formatGhs(wallet?.balance_ghs || 0)}
            </div>
            <div className="text-[11px] text-sub">Prepaid GHS balance</div>
          </div>
          <div className="crm-subtle p-3.5 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-sub">Rate per segment</div>
            <div className="text-xl font-bold text-main num-tabular">
              {loading
                ? '...'
                : wallet?.rate_configured
                  ? `GHS ${wallet.rate_per_segment_ghs}`
                  : 'Not set'}
            </div>
            <div className="text-[11px] text-sub">
              {wallet?.rate_configured
                ? 'Configured per-segment SMS rate'
                : 'Set SMS_RATE_PER_SEGMENT_GHS in .env'}
            </div>
          </div>
          <div className="crm-subtle p-3.5 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-sub">Gateway readiness</div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className={`badge ${arkeselReady ? 'badge-success' : 'badge-warn'}`}>
                {arkeselReady ? 'Arkesel ready' : 'Arkesel key missing'}
              </span>
              <span className={`badge ${paystackReady ? 'badge-success' : 'badge-warn'}`}>
                {paystackReady ? 'Paystack ready' : 'Paystack key missing'}
              </span>
            </div>
            <div className="text-[11px] text-sub pt-0.5">
              Missing keys fail closed.
            </div>
          </div>
        </div>

        {!canManageWallet ? (
          <FeedbackNotice
            tone="info"
            message="Only the workspace Owner can top up the SMS wallet, submit Sender IDs, or edit opt-out instructions."
          />
        ) : null}
      </Card>

      {/* Sender ID Management (Dual-Track) */}
      <Card className="p-5 space-y-4">
        <div className="border-b crm-border pb-3">
          <h3 className="text-sm font-semibold text-main">Sender ID (max 11 characters)</h3>
          <p className="text-xs text-sub mt-0.5">
            Recipients see your approved Sender ID. Sending stays blocked until Arkesel approves a Sender ID; submitting a replacement keeps your existing approved ID active until approved.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="crm-subtle p-3 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-sub">Active approved ID</div>
            <div className="flex items-center gap-2">
              {wallet?.approved_sender_id ? (
                <span className="badge badge-success">{wallet.approved_sender_id}</span>
              ) : (
                <span className="text-sub">None approved yet</span>
              )}
            </div>
            {wallet?.approved_sender_id_at ? (
              <div className="text-[11px] text-sub num-tabular">
                Approved {formatDateTime(wallet.approved_sender_id_at, userTimezone)}
              </div>
            ) : null}
          </div>

          <div className="crm-subtle p-3 space-y-1">
            <div className="text-[11px] uppercase tracking-wider text-sub">Pending / review status</div>
            {wallet?.pending_sender_id ? (
              <>
                <div className="flex items-center gap-2">
                  <span
                    className={`badge ${
                      wallet.pending_sender_id_status === 'rejected'
                        ? 'badge-danger'
                        : 'badge-warn'
                    }`}
                  >
                    {wallet.pending_sender_id} ({wallet.pending_sender_id_status})
                  </span>
                </div>
                {wallet.pending_sender_id_rejection_reason ? (
                  <p className="text-[11px] text-rose-600">
                    {wallet.pending_sender_id_rejection_reason}
                  </p>
                ) : (
                  <p className="text-[11px] text-sub">
                    Waiting for Arkesel approval callback or operator review.
                  </p>
                )}
              </>
            ) : (
              <div className="text-sub">No pending Sender ID change.</div>
            )}
          </div>
        </div>

        {canManageWallet ? (
          <form onSubmit={handleSubmitSenderId} className="flex flex-col sm:flex-row gap-2 items-start sm:items-end">
            <div className="flex-1 w-full">
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="sms-sender-id-input" className="text-[11px] font-medium text-sub">
                  Submit Sender ID
                </label>
                <span className="text-[11px] text-sub num-tabular">
                  {senderInput.trim().length}/11
                </span>
              </div>
              <input
                id="sms-sender-id-input"
                type="text"
                maxLength={11}
                value={senderInput}
                onChange={(e) => setSenderInput(e.target.value)}
                placeholder="e.g. KORAIND"
                disabled={submittingSender}
                className="crm-input w-full px-3 py-1.5 text-xs"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              disabled={submittingSender || !senderInput.trim()}
              className="px-3 py-1.5 text-xs font-medium shrink-0"
            >
              {submittingSender ? 'Submitting...' : 'Submit for approval'}
            </Button>
          </form>
        ) : null}
      </Card>

      {/* Per-workspace Opt-Out Text */}
      <Card className="p-5 space-y-3">
        <div className="border-b crm-border pb-3">
          <h3 className="text-sm font-semibold text-main">Opt-out instructions</h3>
          <p className="text-xs text-sub mt-0.5">
            Automatically appended to every outbound SMS so recipients can opt out. Leave blank to use the platform default ({wallet?.default_opt_out_text || 'Reply STOP to opt out.'}).
          </p>
        </div>

        {canManageWallet ? (
          <form onSubmit={handleSaveOptOut} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sms-opt-out-input" className="block text-[11px] font-medium text-sub mb-1">
                  Workspace opt-out text (max 120 characters)
                </label>
                <input
                  id="sms-opt-out-input"
                  type="text"
                  maxLength={120}
                  value={optOutInput}
                  onChange={(e) => setOptOutInput(e.target.value)}
                  placeholder={wallet?.default_opt_out_text || 'Reply STOP to opt out.'}
                  disabled={savingOptOut}
                  className="crm-input w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label htmlFor="sms-inbound-shortcode-input" className="block text-[11px] font-medium text-sub mb-1">
                  Two-way inbound shortcode / number (optional)
                </label>
                <input
                  id="sms-inbound-shortcode-input"
                  type="text"
                  maxLength={32}
                  value={inboundShortcodeInput}
                  onChange={(e) => setInboundShortcodeInput(e.target.value)}
                  placeholder="e.g. 1404 or +233240000000"
                  disabled={savingOptOut}
                  className="crm-input w-full px-3 py-1.5 text-xs num-tabular"
                />
                <p className="text-[11px] text-sub mt-1">
                  When provisioned on Arkesel, non-opt-out inbound SMS replies to this number log onto matching Contacts and open Leads.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="secondary"
                disabled={savingOptOut}
                className="px-3 py-1.5 text-xs shrink-0"
              >
                {savingOptOut ? 'Saving...' : 'Save SMS settings'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="crm-subtle px-3 py-2 text-xs text-main">
            Active instruction: <span className="font-medium">{effectiveOptOut}</span>
          </div>
        )}
      </Card>

      {/* Send SMS to Consented Contacts & Leads */}
      {canSendSmsRight ? (
        <Card className="p-5 space-y-4">
          <div className="border-b crm-border pb-3">
            <h3 className="text-sm font-semibold text-main">Send SMS (Consented Contacts & Leads)</h3>
            <p className="text-xs text-sub mt-0.5">
              Recipients with SMS consent on are charged at the configured rate; recipients with SMS consent off are automatically skipped with zero charge.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <div className="flex gap-2">
                {recipientTypeOptions.length > 1 ? (
                  <div className="w-32 shrink-0">
                    <Select
                      ariaLabel="Recipient type"
                      value={activeRecipientType}
                      onChange={setRecipientType}
                      options={recipientTypeOptions}
                    />
                  </div>
                ) : null}
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${activeRecipientType === 'lead' ? 'Leads' : `${contactLabel}s`}...`}
                  aria-label="Search SMS recipients"
                  className="crm-input flex-1 px-3 py-1.5 text-xs"
                />
              </div>

              <div className="crm-subtle rounded-lg divide-y divide-[var(--border-subtle)] max-h-56 overflow-y-auto">
                {loadingCandidates ? (
                  <TableSkeleton rows={3} label="Loading recipients" />
                ) : candidateRows.length === 0 ? (
                  <p className="p-3 text-xs text-sub">No matching records found.</p>
                ) : (
                  candidateRows.map((row) => {
                    const key = `${activeRecipientType}:${row.id}`
                    const isAdded = selectedRecipients.some((r) => r.key === key)
                    return (
                      <div
                        key={key}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-main truncate">
                            {row.name || row.display_label}
                          </div>
                          <div className="text-[11px] text-sub num-tabular flex flex-wrap items-center gap-1.5">
                            <span>{row.phone || 'No phone'}</span>
                            <span
                              className={`badge ${
                                row.sms_consent ? 'badge-success' : 'badge-warn'
                              }`}
                            >
                              {row.sms_consent ? 'Consent on' : 'Consent off'}
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isAdded}
                          onClick={() => handleAddRecipient(row)}
                          className="px-2.5 py-1 text-[11px] shrink-0"
                        >
                          {isAdded ? 'Added' : 'Add'}
                        </Button>
                      </div>
                    )
                  })
                )}
              </div>

              {selectedRecipients.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-sub">
                    Selected recipients ({selectedRecipients.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRecipients.map((item) => (
                      <span
                        key={item.key}
                        className={`badge ${
                          item.sms_consent ? 'badge-info' : 'badge-warn'
                        } inline-flex items-center gap-1.5`}
                      >
                        <span>
                          {item.name}
                          {!item.sms_consent ? ' (no consent — skips)' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRecipient(item.key)}
                          className="hover:opacity-75 inline-flex items-center"
                          aria-label={`Remove ${item.name}`}
                        >
                          <ClearFilterIcon className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <form onSubmit={handleSendSms} className="space-y-3">
              <div>
                <label htmlFor="wallet-sms-message" className="block text-[11px] font-medium text-sub mb-1">
                  Message body
                </label>
                <textarea
                  id="wallet-sms-message"
                  rows={4}
                  value={smsBody}
                  onChange={(e) => setSmsBody(e.target.value)}
                  placeholder="Write your SMS message..."
                  disabled={sendingSms}
                  className="crm-input w-full px-3 py-2 text-xs"
                />
              </div>

              {previewBody ? (
                <div className="crm-subtle p-2.5 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sub">
                    <span>Preview with opt-out</span>
                    <span className="num-tabular">
                      {smsMetrics.encoding} · {smsMetrics.segments}{' '}
                      {smsMetrics.segments === 1 ? 'seg' : 'segs'} · {billableCount}{' '}
                      billable · {formatGhs(estimatedTotal)}
                    </span>
                  </div>
                  <p className="text-main whitespace-pre-wrap leading-relaxed">{previewBody}</p>
                </div>
              ) : null}

              {!wallet?.approved_sender_id ? (
                <FeedbackNotice
                  tone="warn"
                  message="Submit and get an approved Sender ID before sending SMS."
                />
              ) : insufficientBalance ? (
                <FeedbackNotice
                  tone="danger"
                  message={`Wallet balance (${formatGhs(balanceNumber)}) cannot cover this send (${formatGhs(estimatedTotal)}).`}
                />
              ) : null}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={
                    sendingSms ||
                    !wallet?.approved_sender_id ||
                    !arkeselReady ||
                    !rateConfigured ||
                    selectedRecipients.length === 0 ||
                    !smsBody.trim() ||
                    insufficientBalance
                  }
                  className="px-3.5 py-1.5 text-xs font-medium"
                >
                  {sendingSms
                    ? 'Sending...'
                    : `Send SMS${estimatedTotal > 0 ? ` (${formatGhs(estimatedTotal)})` : ''}`}
                </Button>
              </div>

              {sendResult ? (
                <div className="crm-subtle p-3 text-xs space-y-1">
                  <div className="font-medium text-main">{sendResult.message}</div>
                  {sendResult.skipped?.length > 0 ? (
                    <div className="text-[11px] text-sub">
                      Skipped: {sendResult.skipped.map((s) => `${s.name} (${s.detail})`).join(', ')}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </form>
          </div>
        </Card>
      ) : null}

      {/* Wallet Ledger */}
      <Card className="p-5 space-y-3">
        <div className="border-b crm-border pb-3">
          <h3 className="text-sm font-semibold text-main">Wallet ledger</h3>
          <p className="text-xs text-sub mt-0.5">
            Every top-up, per-recipient SMS debit, and automatic refund on failed delivery.
          </p>
        </div>

        {transactions.length === 0 ? (
          <p className="text-xs text-sub">No SMS wallet transactions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b crm-border text-[11px] uppercase text-sub">
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 pr-3 text-right">Balance</th>
                  <th className="py-2 text-right">When</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {transactions.map((txn) => {
                  const meta = transactionBadgeMeta(txn.kind)
                  const amountNum = Number(txn.amount_ghs || 0)
                  return (
                    <tr key={txn.id}>
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <span className={meta.className}>{meta.label}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-main">{txn.description}</td>
                      <td
                        className={`py-2.5 pr-3 text-right font-medium num-tabular whitespace-nowrap ${
                          amountNum >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-main'
                        }`}
                      >
                        {amountNum >= 0 ? `+${formatGhs(amountNum)}` : `-${formatGhs(Math.abs(amountNum))}`}
                      </td>
                      <td className="py-2.5 pr-3 text-right text-sub num-tabular whitespace-nowrap">
                        {formatGhs(txn.balance_after_ghs)}
                      </td>
                      <td className="py-2.5 text-right text-sub num-tabular whitespace-nowrap">
                        {formatDateTime(txn.created_at, userTimezone)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Owner-Only Paystack Top-up Receipts */}
      {canManageWallet && topUps.length > 0 ? (
        <Card className="p-5 space-y-3">
          <div className="border-b crm-border pb-3">
            <h3 className="text-sm font-semibold text-main">Paystack top-up history</h3>
            <p className="text-xs text-sub mt-0.5">
              Card and mobile money top-up references initiated by the workspace Owner.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b crm-border text-[11px] uppercase text-sub">
                  <th className="py-2 pr-3">Reference</th>
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3 text-right">Amount</th>
                  <th className="py-2 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {topUps.map((item) => {
                  const meta = topupStatusBadgeMeta(item.status)
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-main">
                        {item.reference}
                      </td>
                      <td className="py-2.5 pr-3 text-sub">
                        {item.payment_channel || (item.channels || []).join(', ')}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={meta.className}>{meta.label}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-main num-tabular">
                        {formatGhs(item.amount_ghs)}
                      </td>
                      <td className="py-2.5 text-right text-sub num-tabular whitespace-nowrap">
                        {formatDateTime(item.paid_at || item.created_at, userTimezone)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {/* Owner Paystack Top-up Modal */}
      <Modal
        open={topUpModalOpen}
        title="Top up SMS wallet"
        subtitle="Pay in GHS via Paystack (Card or Mobile Money)"
        onClose={() => {
          if (!initiatingTopUp) setTopUpModalOpen(false)
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={initiatingTopUp}
              onClick={() => setTopUpModalOpen(false)}
              className="px-3 py-1.5 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="sms-wallet-topup-form"
              variant="primary"
              disabled={initiatingTopUp || !paystackReady}
              className="px-3 py-1.5 text-xs font-medium"
            >
              {initiatingTopUp ? 'Redirecting to Paystack...' : 'Continue to Paystack'}
            </Button>
          </>
        }
      >
        <form id="sms-wallet-topup-form" onSubmit={handleInitiateTopUp} className="space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            {PRESET_TOPUP_AMOUNTS.map((preset) => (
              <Button
                key={preset}
                type="button"
                variant={topUpAmount === preset ? 'primary' : 'secondary'}
                onClick={() => setTopUpAmount(preset)}
                className="px-2.5 py-1 text-xs num-tabular"
              >
                {formatGhs(preset)}
              </Button>
            ))}
          </div>
          <div>
            <label htmlFor="sms-topup-amount" className="block text-[11px] font-medium text-sub mb-1">
              Amount (GHS, minimum {formatGhs(wallet?.min_topup_ghs || 5)})
            </label>
            <input
              id="sms-topup-amount"
              type="number"
              step="0.01"
              min={wallet?.min_topup_ghs || '5.00'}
              required
              value={topUpAmount}
              onChange={(e) => setTopUpAmount(e.target.value)}
              disabled={initiatingTopUp}
              className="crm-input w-full px-3 py-1.5 text-xs num-tabular"
            />
          </div>
          <p className="text-[11px] text-sub">
            Supports Visa/Mastercard and Ghana Mobile Money (MTN, Telecel, AirtelTigo) through Paystack.
          </p>
        </form>
      </Modal>
    </div>
  )
}
